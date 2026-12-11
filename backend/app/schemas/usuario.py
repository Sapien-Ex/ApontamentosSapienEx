import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.usuario import Papel


class UsuarioRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    papel: Papel
    ativo: bool
    funcionario_id: uuid.UUID | None
    funcionario_nome: str | None
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
