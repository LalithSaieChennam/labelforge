from datetime import datetime

from pydantic import BaseModel


class TasksByDifficulty(BaseModel):
    easy: int = 0
    medium: int = 0
    hard: int = 0


class AnnotatorStats(BaseModel):
    total_labeled: int = 0
    accuracy_vs_ground_truth: float = 0.0
    accuracy_vs_llm_judge: float = 0.0
    avg_time_per_task_ms: float = 0.0
    agreement_score: float = 0.0
    tasks_by_difficulty: TasksByDifficulty = TasksByDifficulty()


class AnnotatorCreate(BaseModel):
    display_name: str


class AnnotatorResponse(BaseModel):
    id: str
    annotator_id: str
    display_name: str
    created_at: datetime
    stats: AnnotatorStats
    tier: str = "new"

    @classmethod
    def from_mongo(cls, doc: dict) -> "AnnotatorResponse":
        doc["id"] = str(doc.pop("_id"))
        return cls(**doc)
