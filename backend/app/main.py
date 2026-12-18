from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.admin_routes import admin_router
from app.api.auth_routes import auth_router
from app.api.consult_routes import consult_router
from app.api.doctor_routes import doctor_router
from app.api.routes import router
from app.api.saas_routes import saas_router
from app.config import get_settings
from app.db.database import Base, SessionLocal, engine
from app.db.seed import seed_doctors

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_doctors(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(consult_router)
app.include_router(auth_router)
app.include_router(saas_router)
app.include_router(doctor_router)
app.include_router(admin_router)
