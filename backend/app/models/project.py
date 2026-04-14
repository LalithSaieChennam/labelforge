from datetime import datetime, timezone
from typing import Optional

from bson import ObjectId
from pydantic import BaseModel, Field, ConfigDict


class ProjectStats(BaseModel):
    total_items: int = 0
    labeled: int = 0
    auto_approved: int = 0
    pending: int = 0


class ProjectCreate(BaseModel):
    name: str
    description: str = ""
    label_options: list[str]
    confidence_threshold: float = 0.9


class ProjectResponse(BaseModel):
    id: str
    name: str
    description: str
    label_options: list[str]
    confidence_threshold: float
    created_at: datetime
    stats: ProjectStats

    @classmethod
    def from_mongo(cls, doc: dict) -> "ProjectResponse":
        doc["id"] = str(doc.pop("_id"))
        return cls(**doc)
