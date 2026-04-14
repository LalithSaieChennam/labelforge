import asyncio
import csv
import io
import json

from bson import ObjectId
from fastapi import APIRouter, HTTPException, UploadFile, File, Query
from sse_starlette.sse import EventSourceResponse

from pydantic import BaseModel

from app.database import get_db
from app.models.item import ItemResponse
from app.services.prelabel import classify_text, compute_difficulty
from app.services.routing import get_next_task

router = APIRouter(prefix="/api", tags=["items"])


@router.post("/projects/{project_id}/upload")
async def upload_dataset(project_id: str, file: UploadFile = File(...)):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    content = await file.read()
    text = content.decode("utf-8")

    rows = []
    filename = file.filename or ""
    if filename.endswith(".json"):
        data = json.loads(text)
        if isinstance(data, list):
            rows = data
        else:
            raise HTTPException(status_code=400, detail="JSON must be an array of objects")
    else:
        reader = csv.DictReader(io.StringIO(text))
        rows = list(reader)

    if not rows:
        raise HTTPException(status_code=400, detail="File contains no data rows")

    items = []
    for row in rows:
        if "text" not in row or not row["text"].strip():
            continue
        items.append({
            "project_id": ObjectId(project_id),
            "text": row["text"].strip(),
            "ground_truth": row.get("ground_truth", "").strip() or None,
            "llm_prediction": None,
            "status": "pending",
            "annotations": [],
            "final_label": None,
            "llm_judge": None,
            "difficulty": None,
        })

    if not items:
        raise HTTPException(status_code=400, detail="No valid items found (each row needs a 'text' field)")

    await db.items.insert_many(items)

    await db.projects.update_one(
        {"_id": ObjectId(project_id)},
        {"$inc": {"stats.total_items": len(items), "stats.pending": len(items)}},
    )

    return {"items_created": len(items)}


@router.get("/projects/{project_id}/items", response_model=list[ItemResponse])
async def list_items(
    project_id: str,
    status: str | None = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    query: dict = {"project_id": ObjectId(project_id)}
    if status:
        query["status"] = status

    cursor = db.items.find(query).skip(skip).limit(limit)
    items = []
    async for doc in cursor:
        items.append(ItemResponse.from_mongo(doc))
    return items


@router.get("/items/{item_id}", response_model=ItemResponse)
async def get_item(item_id: str):
    db = get_db()
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="Invalid item ID")
    doc = await db.items.find_one({"_id": ObjectId(item_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Item not found")
    return ItemResponse.from_mongo(doc)


@router.post("/projects/{project_id}/prelabel")
async def prelabel_project(project_id: str):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    label_options = project["label_options"]
    threshold = project.get("confidence_threshold", 0.9)

    # Get all pending items (no prediction yet)
    pending_items = []
    cursor = db.items.find({
        "project_id": ObjectId(project_id),
        "status": "pending",
        "llm_prediction": None,
    })
    async for doc in cursor:
        pending_items.append(doc)

    if not pending_items:
        raise HTTPException(status_code=400, detail="No pending items to pre-label")

    async def event_stream():
        total = len(pending_items)
        auto_approved = 0
        needs_review = 0
        errors = 0
        confidence_sum = 0.0

        yield {"event": "start", "data": json.dumps({"total": total})}

        for i, item in enumerate(pending_items):
            prediction = await classify_text(item["text"], label_options)

            if prediction is None:
                errors += 1
                yield {
                    "event": "progress",
                    "data": json.dumps({
                        "current": i + 1,
                        "total": total,
                        "auto_approved": auto_approved,
                        "needs_review": needs_review,
                        "errors": errors,
                    }),
                }
                continue

            confidence = prediction["confidence"]
            confidence_sum += confidence
            difficulty = compute_difficulty(confidence)

            update: dict = {
                "llm_prediction": prediction,
                "difficulty": difficulty,
            }

            if confidence >= threshold:
                update["status"] = "auto_approved"
                update["final_label"] = prediction["label"]
                auto_approved += 1
            else:
                needs_review += 1

            await db.items.update_one(
                {"_id": item["_id"]},
                {"$set": update},
            )

            yield {
                "event": "progress",
                "data": json.dumps({
                    "current": i + 1,
                    "total": total,
                    "auto_approved": auto_approved,
                    "needs_review": needs_review,
                    "errors": errors,
                }),
            }

            # Small delay to avoid rate limits
            if i < total - 1:
                await asyncio.sleep(0.05)

        # Update project stats
        processed = auto_approved + needs_review
        await db.projects.update_one(
            {"_id": ObjectId(project_id)},
            {
                "$inc": {
                    "stats.auto_approved": auto_approved,
                    "stats.pending": -auto_approved,
                },
            },
        )

        avg_confidence = confidence_sum / processed if processed > 0 else 0

        yield {
            "event": "complete",
            "data": json.dumps({
                "total_processed": total,
                "auto_approved": auto_approved,
                "needs_review": needs_review,
                "avg_confidence": round(avg_confidence, 3),
                "errors": errors,
            }),
        }

    return EventSourceResponse(event_stream())


@router.get("/projects/{project_id}/next-task")
async def next_task(project_id: str, annotator_id: str = Query(...)):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    annotator = await db.annotators.find_one({"annotator_id": annotator_id})
    if not annotator:
        raise HTTPException(status_code=404, detail="Annotator not found")

    item = await get_next_task(project_id, annotator_id)
    if not item:
        return {"item": None, "remaining": 0}

    # Count remaining items for this annotator
    remaining = await db.items.count_documents({
        "project_id": ObjectId(project_id),
        "status": {"$in": ["pending", "in_review"]},
        "annotations.annotator_id": {"$ne": annotator_id},
    })

    item_resp = ItemResponse.from_mongo(item)
    return {
        "item": item_resp.model_dump(),
        "label_options": project["label_options"],
        "remaining": remaining,
    }


class AnnotateRequest(BaseModel):
    annotator_id: str
    label: str
    time_spent_ms: int


@router.post("/items/{item_id}/annotate")
async def annotate_item(item_id: str, body: AnnotateRequest):
    db = get_db()
    if not ObjectId.is_valid(item_id):
        raise HTTPException(status_code=400, detail="Invalid item ID")

    item = await db.items.find_one({"_id": ObjectId(item_id)})
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    # Validate label against project
    project = await db.projects.find_one({"_id": item["project_id"]})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    if body.label not in project["label_options"]:
        raise HTTPException(status_code=400, detail=f"Invalid label. Must be one of: {project['label_options']}")

    # Validate annotator exists
    annotator = await db.annotators.find_one({"annotator_id": body.annotator_id})
    if not annotator:
        raise HTTPException(status_code=404, detail="Annotator not found")

    from datetime import datetime, timezone
    annotation = {
        "annotator_id": body.annotator_id,
        "label": body.label,
        "timestamp": datetime.now(timezone.utc),
        "time_spent_ms": body.time_spent_ms,
    }

    # Update item
    await db.items.update_one(
        {"_id": ObjectId(item_id)},
        {
            "$push": {"annotations": annotation},
            "$set": {"status": "labeled", "final_label": body.label},
        },
    )

    # Update project stats
    old_status = item["status"]
    if old_status in ("pending", "in_review"):
        await db.projects.update_one(
            {"_id": item["project_id"]},
            {
                "$inc": {
                    "stats.labeled": 1,
                    "stats.pending": -1 if old_status == "pending" else 0,
                },
            },
        )

    # Update annotator stats
    difficulty = item.get("difficulty", "easy")
    diff_key = f"stats.tasks_by_difficulty.{difficulty}"

    # Compute new avg time
    old_total = annotator["stats"]["total_labeled"]
    old_avg = annotator["stats"]["avg_time_per_task_ms"]
    new_total = old_total + 1
    new_avg = ((old_avg * old_total) + body.time_spent_ms) / new_total

    await db.annotators.update_one(
        {"_id": annotator["_id"]},
        {
            "$inc": {
                "stats.total_labeled": 1,
                diff_key: 1,
            },
            "$set": {
                "stats.avg_time_per_task_ms": new_avg,
            },
        },
    )

    updated_item = await db.items.find_one({"_id": ObjectId(item_id)})
    return ItemResponse.from_mongo(updated_item)
