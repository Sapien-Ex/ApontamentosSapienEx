import uuid
from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base
from app.models.funcionario import Funcionario


class Papel(StrEnum):
    ADMIN = "ADMIN"
    FUNCIONARIO = "FUNCIONARIO"


class Usuario(Base):
    __tablename__ = "usuarios"
    __table_args__ = (
        UniqueConstraint("email", name="uq_usuario_email"),
        UniqueConstraint("funcionario_id", name="uq_usuario_funcionario"),
        CheckConstraint(
            "papel = 'ADMIN' OR funcionario_id IS NOT NULL",
            name="ck_usuario_funcionario_vinculado",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(254))
    senha_hash: Mapped[str] = mapped_column(String(254))
    papel: Mapped[Papel] = mapped_column(Enum(Papel, name="papel_enum"))
    funcionario_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("funcionarios.id", ondelete="RESTRICT")
    )
    funcionario: Mapped[Funcionario | None] = relationship()
    ativo: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    @property
    def funcionario_nome(self) -> str | None:
        return self.funcionario.nome if self.funcionario else None
