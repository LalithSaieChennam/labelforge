import time
from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query

from app.database import get_db
from app.services.quality import compute_agreement, get_flagged_annotators

router = APIRouter(prefix="/api", tags=["analytics"])

# Simple cache: {project_id: (timestamp, data)}
_cache: dict[str, tuple[float, dict]] = {}
CACHE_TTL = 30  # seconds


@router.get("/projects/{project_id}/analytics")
async def get_analytics(project_id: str):
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")

    # Check cache
    now = time.time()
    if project_id in _cache:
        ts, data = _cache[project_id]
        if now - ts < CACHE_TTL:
            return data

    db = get_db()
    pid = ObjectId(project_id)

    project = await db.projects.find_one({"_id": pid})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    stats = project["stats"]

    # Progress
    in_review_count = await db.items.count_documents({"project_id": pid, "status": "in_review"})
    progress = {
        "total": stats["total_items"],
        "auto_approved": stats["auto_approved"],
        "human_labeled": stats["labeled"],
        "pending": stats["pending"],
        "in_review": in_review_count,
    }

    # Quality
    flagged = await get_flagged_annotators(project_id)
    agreement = await compute_agreement(project_id)

    judged_count = await db.items.count_documents({"project_id": pid, "llm_judge": {"$ne": None}})
    correct_count = await db.items.count_documents({"project_id": pid, "llm_judge.label": "correct"})
    judge_correct_rate = round(correct_count / judged_count, 4) if judged_count else 0

    annotators = []
    total_acc_list = []
    async for a in db.annotators.find():
        annotators.append(a)
        acc = a["stats"].get("accuracy_vs_ground_truth", 0)
        if acc > 0:
            total_acc_list.append(acc)

    avg_accuracy = round(sum(total_acc_list) / len(total_acc_list), 4) if total_acc_list else 0

    quality = {
        "avg_accuracy": avg_accuracy,
        "agreement_kappa": agreement,
        "judge_correct_rate": judge_correct_rate,
        "flagged_count": len(flagged),
    }

    # Throughput
    total_annotations = 0
    total_time = 0
    async for item in db.items.find({"project_id": pid, "annotations": {"$ne": []}}):
        for ann in item.get("annotations", []):
            total_annotations += 1
            total_time += ann.get("time_spent_ms", 0)

    avg_time = round(total_time / total_annotations) if total_annotations else 0
    items_per_hour = round(3600000 / avg_time) if avg_time > 0 else 0

    throughput = {
        "total_annotations": total_annotations,
        "avg_time_per_task_ms": avg_time,
        "items_per_hour": items_per_hour,
    }

    # Cost comparison
    total = stats["total_items"]
    ai_cost = round(stats["auto_approved"] * 0.01 + stats["labeled"] * 0.15, 2)
    manual_cost = round(total * 0.50, 2)
    savings_pct = round((1 - ai_cost / manual_cost) * 100, 1) if manual_cost > 0 else 0

    cost_comparison = {
        "ai_assisted_cost": ai_cost,
        "manual_only_cost": manual_cost,
        "savings_pct": savings_pct,
    }

    # Difficulty distribution
    easy = await db.items.count_documents({"project_id": pid, "difficulty": "easy"})
    medium = await db.items.count_documents({"project_id": pid, "difficulty": "medium"})
    hard = await db.items.count_documents({"project_id": pid, "difficulty": "hard"})

    difficulty_distribution = {"easy": easy, "medium": medium, "hard": hard}

    # Annotator rankings
    rankings = []
    for a in annotators:
        if a["stats"]["total_labeled"] == 0:
            continue
        acc_gt = a["stats"].get("accuracy_vs_ground_truth", 0)
        acc_judge = a["stats"].get("accuracy_vs_llm_judge", 0)
        best_acc = max(acc_gt, acc_judge)
        rankings.append({
            "annotator_id": a["annotator_id"],
            "display_name": a["display_name"],
            "accuracy": round(best_acc, 4),
            "avg_time_ms": round(a["stats"]["avg_time_per_task_ms"]),
            "tier": a.get("tier", "new"),
            "total_labeled": a["stats"]["total_labeled"],
            "flagged": any(f["annotator_id"] == a["annotator_id"] for f in flagged),
        })

    rankings.sort(key=lambda x: x["accuracy"], reverse=True)

    result = {
        "progress": progress,
        "quality": quality,
        "throughput": throughput,
        "cost_comparison": cost_comparison,
        "difficulty_distribution": difficulty_distribution,
        "annotator_rankings": rankings,
    }

    _cache[project_id] = (now, result)
    return result


@router.get("/annotators/{annotator_id}/profile")
async def get_annotator_profile(annotator_id: str):
    db = get_db()

    annotator = await db.annotators.find_one({"annotator_id": annotator_id})
    if not annotator:
        raise HTTPException(status_code=404, detail="Annotator not found")

    # Get recent annotations
    recent = []
    async for item in db.items.find(
        {"annotations.annotator_id": annotator_id},
    ).sort("annotations.timestamp", -1).limit(20):
        for ann in item.get("annotations", []):
            if ann["annotator_id"] == annotator_id:
                judge = item.get("llm_judge")
                recent.append({
                    "item_id": str(item["_id"]),
                    "text": item["text"][:100],
                    "label": ann["label"],
                    "ground_truth": item.get("ground_truth"),
                    "time_spent_ms": ann["time_spent_ms"],
                    "judge_verdict": judge["label"] if judge else None,
                    "difficulty": item.get("difficulty"),
                })
                break

    return {
        "id": str(annotator["_id"]),
        "annotator_id": annotator["annotator_id"],
        "display_name": annotator["display_name"],
        "tier": annotator.get("tier", "new"),
        "created_at": annotator["created_at"].isoformat(),
        "stats": annotator["stats"],
        "recent_annotations": recent,
    }
