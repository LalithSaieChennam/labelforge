import asyncio
import json
from datetime import datetime, timezone
from collections import defaultdict

from openai import AsyncOpenAI

from app.config import settings
from app.database import get_db

client = AsyncOpenAI(api_key=settings.openai_api_key)

JUDGE_SYSTEM = (
    "You are an expert data quality evaluator for a text classification task."
)


async def judge_annotation(
    text: str,
    label_options: list[str],
    chosen_label: str,
    max_retries: int = 3,
) -> dict | None:
    user_prompt = (
        f"Evaluate this annotation.\n"
        f"Text: '{text}'\n"
        f"Available labels: {', '.join(label_options)}\n"
        f"The annotator chose: '{chosen_label}'\n\n"
        f"Is this label correct for the given text? "
        f'Respond with ONLY JSON: {{"verdict": "correct"|"incorrect"|"ambiguous", '
        f'"confidence": 0.0-1.0, "reasoning": "brief explanation"}}'
    )

    for attempt in range(max_retries):
        try:
            response = await client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": JUDGE_SYSTEM},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                max_tokens=150,
            )
            content = response.choices[0].message.content or ""
            content = content.strip()
            if content.startswith("```"):
                content = content.split("\n", 1)[-1].rsplit("```", 1)[0].strip()

            result = json.loads(content)
            verdict = result.get("verdict", "").lower()
            if verdict not in ("correct", "incorrect", "ambiguous"):
                continue

            return {
                "label": verdict,
                "confidence": max(0.0, min(1.0, float(result.get("confidence", 0.5)))),
                "reasoning": result.get("reasoning", ""),
                "timestamp": datetime.now(timezone.utc),
            }
        except Exception:
            if attempt < max_retries - 1:
                await asyncio.sleep(2 ** attempt)
            continue

    return None


async def compute_annotator_accuracy(project_id: str):
    """Compute accuracy for all annotators who labeled items in this project."""
    db = get_db()
    from bson import ObjectId

    pid = ObjectId(project_id)

    # Get all labeled items in this project
    labeled_items = []
    cursor = db.items.find({
        "project_id": pid,
        "status": "labeled",
        "annotations": {"$ne": []},
    })
    async for doc in cursor:
        labeled_items.append(doc)

    # Group by annotator
    annotator_results: dict[str, dict] = defaultdict(lambda: {
        "gt_correct": 0, "gt_total": 0,
        "judge_score": 0.0, "judge_total": 0,
    })

    for item in labeled_items:
        for ann in item.get("annotations", []):
            aid = ann["annotator_id"]
            chosen = ann["label"]

            # vs ground truth
            if item.get("ground_truth"):
                annotator_results[aid]["gt_total"] += 1
                if chosen == item["ground_truth"]:
                    annotator_results[aid]["gt_correct"] += 1

            # vs LLM judge
            judge = item.get("llm_judge")
            if judge:
                annotator_results[aid]["judge_total"] += 1
                if judge["label"] == "correct":
                    annotator_results[aid]["judge_score"] += 1.0
                elif judge["label"] == "ambiguous":
                    annotator_results[aid]["judge_score"] += 0.5

    # Update each annotator
    for aid, results in annotator_results.items():
        update: dict = {}

        if results["gt_total"] > 0:
            acc_gt = results["gt_correct"] / results["gt_total"]
            update["stats.accuracy_vs_ground_truth"] = round(acc_gt, 4)

        if results["judge_total"] > 0:
            acc_judge = results["judge_score"] / results["judge_total"]
            update["stats.accuracy_vs_llm_judge"] = round(acc_judge, 4)

        if update:
            await db.annotators.update_one(
                {"annotator_id": aid},
                {"$set": update},
            )

    # Tier promotion/demotion
    async for annotator in db.annotators.find():
        total = annotator["stats"]["total_labeled"]
        acc_gt = annotator["stats"].get("accuracy_vs_ground_truth", 0)
        acc_judge = annotator["stats"].get("accuracy_vs_llm_judge", 0)

        # Combined accuracy: use whichever is available, prefer ground truth
        if acc_gt > 0 and acc_judge > 0:
            combined = acc_gt * 0.6 + acc_judge * 0.4
        elif acc_gt > 0:
            combined = acc_gt
        elif acc_judge > 0:
            combined = acc_judge
        else:
            continue

        current_tier = annotator.get("tier", "new")
        new_tier = current_tier

        if total >= 50 and combined > 0.85:
            new_tier = "expert"
        elif total >= 20 and combined > 0.75:
            new_tier = "standard"

        if new_tier != current_tier:
            await db.annotators.update_one(
                {"_id": annotator["_id"]},
                {"$set": {"tier": new_tier}},
            )


async def compute_agreement(project_id: str) -> float:
    """Compute inter-annotator agreement for items with 2+ annotations."""
    db = get_db()
    from bson import ObjectId

    items_with_multiple = []
    cursor = db.items.find({
        "project_id": ObjectId(project_id),
        "annotations.1": {"$exists": True},
    })
    async for doc in cursor:
        items_with_multiple.append(doc)

    if not items_with_multiple:
        return 0.0

    agree_count = 0
    for item in items_with_multiple:
        labels = [a["label"] for a in item["annotations"]]
        if len(set(labels)) == 1:
            agree_count += 1

    return round(agree_count / len(items_with_multiple), 4) if items_with_multiple else 0.0


async def get_flagged_annotators(project_id: str) -> list[dict]:
    """Return annotators flagged for low accuracy or suspiciously fast labeling."""
    db = get_db()

    flagged = []
    async for annotator in db.annotators.find():
        if annotator["stats"]["total_labeled"] == 0:
            continue

        reasons = []
        acc_gt = annotator["stats"].get("accuracy_vs_ground_truth", 0)
        acc_judge = annotator["stats"].get("accuracy_vs_llm_judge", 0)
        combined = max(acc_gt, acc_judge)

        if combined > 0 and combined < 0.7:
            reasons.append("low_accuracy")

        if annotator["stats"]["avg_time_per_task_ms"] < 2000 and annotator["stats"]["total_labeled"] >= 3:
            reasons.append("suspiciously_fast")

        if reasons:
            flagged.append({
                "annotator_id": annotator["annotator_id"],
                "display_name": annotator["display_name"],
                "tier": annotator.get("tier", "new"),
                "accuracy_vs_ground_truth": acc_gt,
                "accuracy_vs_llm_judge": acc_judge,
                "avg_time_per_task_ms": annotator["stats"]["avg_time_per_task_ms"],
                "total_labeled": annotator["stats"]["total_labeled"],
                "reasons": reasons,
            })

    return flagged
