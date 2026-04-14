from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import IndexModel, ASCENDING

from app.config import settings

client: AsyncIOMotorClient = None
db = None


async def connect_db():
    global client, db
    client = AsyncIOMotorClient(settings.mongodb_uri)
    db = client.get_default_database()

    # Create indexes
    await db.items.create_indexes([
        IndexModel([("project_id", ASCENDING), ("status", ASCENDING)]),
        IndexModel([("project_id", ASCENDING), ("difficulty", ASCENDING), ("status", ASCENDING)]),
    ])
    await db.annotators.create_indexes([
        IndexModel([("annotator_id", ASCENDING)], unique=True),
    ])


async def close_db():
    global client
    if client:
        client.close()


def get_db():
    return db
