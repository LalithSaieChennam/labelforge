from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class LLMPrediction(BaseModel):
    label: str
    confidence: float
    model: str
    timestamp: datetime


class Annotation(BaseModel):
    annotator_id: str
    label: str
    timestamp: datetime
    time_spent_ms: int


class LLMJudge(BaseModel):
    label: str
    confidence: float
    reasoning: str
    timestamp: datetime


class ItemResponse(BaseModel):
    id: str
    project_id: str
    text: str
    ground_truth: Optional[str] = None
    llm_prediction: Optional[LLMPrediction] = None
    status: str = "pending"
    annotations: list[Annotation] = []
    final_label: Optional[str] = None
    llm_judge: Optional[LLMJudge] = None
    difficulty: Optional[str] = None

    @classmethod
    def from_mongo(cls, doc: dict) -> "ItemResponse":
        doc["id"] = str(doc.pop("_id"))
        doc["project_id"] = str(doc["project_id"])
        return cls(**doc)
