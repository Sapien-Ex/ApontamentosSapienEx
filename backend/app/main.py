from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import apontamentos, auth, funcionarios, health, usuarios
from app.core.config import settings

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(funcionarios.router)
app.include_router(apontamentos.router)
app.include_router(auth.router)
app.include_router(usuarios.router)
