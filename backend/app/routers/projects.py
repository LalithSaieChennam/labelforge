from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, HTTPException

from app.database import get_db
from app.models.project import ProjectCreate, ProjectResponse, ProjectStats

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.post("", response_model=ProjectResponse, status_code=201)
async def create_project(body: ProjectCreate):
    db = get_db()
    doc = {
        **body.model_dump(),
        "created_at": datetime.now(timezone.utc),
        "stats": ProjectStats().model_dump(),
    }
    result = await db.projects.insert_one(doc)
    doc["_id"] = result.inserted_id
    return ProjectResponse.from_mongo(doc)


@router.get("", response_model=list[ProjectResponse])
async def list_projects():
    db = get_db()
    cursor = db.projects.find().sort("created_at", -1)
    projects = []
    async for doc in cursor:
        projects.append(ProjectResponse.from_mongo(doc))
    return projects


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(project_id: str):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    doc = await db.projects.find_one({"_id": ObjectId(project_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Project not found")
    return ProjectResponse.from_mongo(doc)


@router.delete("/{project_id}", status_code=204)
async def delete_project(project_id: str):
    db = get_db()
    if not ObjectId.is_valid(project_id):
        raise HTTPException(status_code=400, detail="Invalid project ID")
    result = await db.projects.delete_one({"_id": ObjectId(project_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Project not found")
    await db.items.delete_many({"project_id": ObjectId(project_id)})
