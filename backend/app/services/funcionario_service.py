from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.funcionario import Funcionario
from app.models.usuario import Usuario
from app.schemas.funcionario import FuncionarioCreate, FuncionarioUpdate


def criar(session: Session, dados: FuncionarioCreate) -> Funcionario:
    funcionario = Funcionario(**dados.model_dump())
    session.add(funcionario)
    session.commit()
    session.refresh(funcionario)
    return funcionario


def listar(
    session: Session, ativo: bool | None = None, funcionario_id: UUID | None = None
) -> list[Funcionario]:
    consulta = select(Funcionario).order_by(Funcionario.nome)
    if ativo is not None:
        consulta = consulta.where(Funcionario.ativo == ativo)
    if funcionario_id is not None:
        consulta = consulta.where(Funcionario.id == funcionario_id)
    return list(session.scalars(consulta).all())


def obter(session: Session, funcionario_id: UUID) -> Funcionario:
    funcionario = session.get(Funcionario, funcionario_id)
    if funcionario is None:
        raise HTTPException(status_code=404, detail="Funcionário não encontrado!")
    return funcionario


def atualizar(
    session: Session, funcionario_id: UUID, dados: FuncionarioUpdate
) -> Funcionario:
    funcionario = obter(session, funcionario_id)
    for campo, valor in dados.model_dump(exclude_unset=True).items():
        setattr(funcionario, campo, valor)

    session.commit()
    session.refresh(funcionario)
    return funcionario


def desativar(session: Session, funcionario_id: UUID, admin: Usuario) -> Funcionario:
    funcionario = obter(session, funcionario_id)
    if admin.funcionario_id == funcionario.id:
        raise HTTPException(
            status_code=422, detail="Você não pode desativar o seu próprio funcionário."
        )
    funcionario.ativo = False

    usuario = session.scalars(
        select(Usuario).where(Usuario.funcionario_id == funcionario.id)
    ).first()

    if usuario is not None:
        usuario.ativo = False

    session.commit()
    session.refresh(funcionario)
    return funcionario


def reativar(session: Session, funcionario_id: UUID) -> Funcionario:
    # O acesso (usuario) continua desativado de propósito: ele pode ter sido desligado
    # por outro motivo. Quem decide se a pessoa volta a entrar é o admin, em /usuarios.
    funcionario = obter(session, funcionario_id)
    funcionario.ativo = True

    session.commit()
    session.refresh(funcionario)
    return funcionario
