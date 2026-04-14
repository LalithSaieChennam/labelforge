import asyncio
import json

from bson import ObjectId
from fastapi import APIRouter, HTTPException
from sse_starlette.sse import EventSourceResponse

from app.database import get_db
from app.services.quality import (
    judge_annotation,
    compute_annotator_accuracy,
    compute_agreement,
    get_flagged_annotators,
)

router = APIRouter(prefix="/api", tags=["quality"])


@router.post("/projects/{project_id}/judge")
async def judge_project(project_id: str):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    label_options = project["label_options"]

    # Get labeled items without a judge verdict yet
    items_to_judge = []
    cursor = db.items.find({
        "project_id": ObjectId(project_id),
        "status": "labeled",
        "llm_judge": None,
    })
    async for doc in cursor:
        items_to_judge.append(doc)

    if not items_to_judge:
        raise HTTPException(status_code=400, detail="No labeled items to judge")

    async def event_stream():
        total = len(items_to_judge)
        correct = 0
        incorrect = 0
        ambiguous = 0
        errors = 0

        yield {"event": "start", "data": json.dumps({"total": total})}

        for i, item in enumerate(items_to_judge):
            chosen_label = item.get("final_label", "")
            if not chosen_label and item.get("annotations"):
                chosen_label = item["annotations"][-1]["label"]

            verdict = await judge_annotation(
                item["text"], label_options, chosen_label
            )

            if verdict is None:
                errors += 1
            else:
                await db.items.update_one(
                    {"_id": item["_id"]},
                    {"$set": {"llm_judge": verdict}},
                )
                if verdict["label"] == "correct":
                    correct += 1
                elif verdict["label"] == "incorrect":
                    incorrect += 1
                else:
                    ambiguous += 1

            yield {
                "event": "progress",
                "data": json.dumps({
                    "current": i + 1,
                    "total": total,
                    "correct": correct,
                    "incorrect": incorrect,
                    "ambiguous": ambiguous,
                    "errors": errors,
                }),
            }

            if i < total - 1:
                await asyncio.sleep(0.05)

        # After judging, recompute accuracy and tiers
        await compute_annotator_accuracy(project_id)

        judged = correct + incorrect + ambiguous
        yield {
            "event": "complete",
            "data": json.dumps({
                "judged_count": judged,
                "correct_pct": round(correct / judged * 100, 1) if judged else 0,
                "incorrect_pct": round(incorrect / judged * 100, 1) if judged else 0,
                "ambiguous_pct": round(ambiguous / judged * 100, 1) if judged else 0,
                "errors": errors,
            }),
        }

    return EventSourceResponse(event_stream())


@router.get("/projects/{project_id}/quality")
async def get_quality_metrics(project_id: str):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    project = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    # Agreement
    agreement = await compute_agreement(project_id)

    # Judge stats from items
    pid = ObjectId(project_id)
    judged_items = await db.items.count_documents({
        "project_id": pid, "llm_judge": {"$ne": None},
    })
    correct_items = await db.items.count_documents({
        "project_id": pid, "llm_judge.label": "correct",
    })
    judge_correct_rate = round(correct_items / judged_items, 4) if judged_items else 0

    # Annotator stats
    annotators = []
    async for a in db.annotators.find():
        annotators.append(a)

    total_acc = []
    tier_dist = {"new": 0, "standard": 0, "expert": 0}
    for a in annotators:
        tier = a.get("tier", "new")
        tier_dist[tier] = tier_dist.get(tier, 0) + 1
        acc = a["stats"].get("accuracy_vs_ground_truth", 0)
        if acc > 0:
            total_acc.append(acc)

    avg_accuracy = round(sum(total_acc) / len(total_acc), 4) if total_acc else 0

    flagged = await get_flagged_annotators(project_id)

    return {
        "avg_accuracy": avg_accuracy,
        "agreement_rate": agreement,
        "judge_correct_rate": judge_correct_rate,
        "judged_count": judged_items,
        "flagged_count": len(flagged),
        "flagged_annotators": flagged,
        "tier_distribution": tier_dist,
    }


@router.get("/projects/{project_id}/flagged")
async def get_flagged(project_id: str):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    flagged = await get_flagged_annotators(project_id)
    return {"flagged": flagged}
