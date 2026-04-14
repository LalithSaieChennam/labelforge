from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import connect_db, close_db, get_db
from app.routers import projects, items, annotators, quality, analytics
from app.seed import seed_if_empty


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_db()
    await seed_if_empty()
    yield
    await close_db()


app = FastAPI(title="LabelForge API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(projects.router)
app.include_router(items.router)
app.include_router(annotators.router)
app.include_router(quality.router)
app.include_router(analytics.router)


@app.get("/api/health")
async def health():
    try:
        db = get_db()
        await db.command("ping")
        return {"status": "ok", "db": "connected"}
    except Exception:
        return {"status": "ok", "db": "disconnected"}
