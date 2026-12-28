import uuid
from datetime import datetime
from typing import Self

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)

from app.models.usuario import Papel


class UsuarioCreate(BaseModel):
    email: EmailStr
    senha: str = Field(min_length=8, max_length=128)
    papel: Papel
    funcionario_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def validar_vinculo(self) -> Self:
        if self.papel == Papel.FUNCIONARIO and self.funcionario_id is None:
            raise ValueError(
                "Um acesso de FUNCIONARIO precisa estar ligado a um funcionário."
            )
        return self


class UsuarioUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    papel: Papel | None = None
    ativo: bool | None = None
    senha: str | None = Field(default=None, min_length=8, max_length=128)

    @field_validator("papel", "ativo", "senha")
    @classmethod
    def nao_pode_ser_nulo(cls, valor):
        if valor is None:
            raise ValueError("Este campo não pode ser nulo.")
        return valor


class TrocaDeSenha(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Sem min_length: a senha atual só é comparada com a guardada.
    # O max_length evita mandar um texto enorme para o Argon2 calcular.
    senha_atual: str = Field(max_length=128)
    senha_nova: str = Field(min_length=8, max_length=128)

    # Só compara dois campos do próprio pedido, então fica no schema (sem banco).
    @model_validator(mode="after")
    def nova_diferente_da_atual(self) -> Self:
        if self.senha_nova == self.senha_atual:
            raise ValueError("A nova senha precisa ser diferente da atual.")
        return self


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
