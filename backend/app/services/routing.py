from bson import ObjectId

from app.database import get_db


async def get_next_task(project_id: str, annotator_id: str) -> dict | None:
    db = get_db()

    annotator = await db.annotators.find_one({"annotator_id": annotator_id})
    if not annotator:
        return None

    tier = annotator.get("tier", "new")
    pid = ObjectId(project_id)

    # Already-annotated by this annotator should be excluded
    base_filter = {
        "project_id": pid,
        "annotations.annotator_id": {"$ne": annotator_id},
    }

    # Try tier-appropriate difficulty first
    if tier == "new":
        item = await db.items.find_one(
            {**base_filter, "status": {"$in": ["pending"]}, "difficulty": "easy"},
            sort=[("llm_prediction.confidence", -1)],
        )
    elif tier == "expert":
        item = await db.items.find_one(
            {**base_filter, "status": {"$in": ["pending"]}, "difficulty": "hard"},
            sort=[("llm_prediction.confidence", 1)],
        )
    else:  # standard
        item = await db.items.find_one(
            {**base_filter, "status": {"$in": ["pending"]}, "difficulty": "medium"},
        )

    # Fallback: any pending item not yet annotated by this user
    if not item:
        item = await db.items.find_one(
            {**base_filter, "status": {"$in": ["pending"]}},
        )

    if not item:
        return None

    # Mark as in_review
    await db.items.update_one(
        {"_id": item["_id"]},
        {"$set": {"status": "in_review"}},
    )
    item["status"] = "in_review"

    return item
