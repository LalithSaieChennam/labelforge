from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, HTTPException

from app.database import get_db
from app.models.annotator import AnnotatorCreate, AnnotatorResponse, AnnotatorStats

router = APIRouter(prefix="/api/annotators", tags=["annotators"])


@router.post("", response_model=AnnotatorResponse, status_code=201)
async def create_annotator(body: AnnotatorCreate):
    db = get_db()

    # Auto-generate annotator_id
    count = await db.annotators.count_documents({})
    annotator_id = f"annotator_{count + 1}"

    doc = {
        "annotator_id": annotator_id,
        "display_name": body.display_name,
        "created_at": datetime.now(timezone.utc),
        "stats": AnnotatorStats().model_dump(),
        "tier": "new",
    }
    result = await db.annotators.insert_one(doc)
    doc["_id"] = result.inserted_id
    return AnnotatorResponse.from_mongo(doc)


@router.get("", response_model=list[AnnotatorResponse])
async def list_annotators():
    db = get_db()
    cursor = db.annotators.find().sort("created_at", -1)
    annotators = []
    async for doc in cursor:
        annotators.append(AnnotatorResponse.from_mongo(doc))
    return annotators


@router.get("/{annotator_id}", response_model=AnnotatorResponse)
async def get_annotator(annotator_id: str):
    db = get_db()
    doc = await db.annotators.find_one({"annotator_id": annotator_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Annotator not found")
    return AnnotatorResponse.from_mongo(doc)
