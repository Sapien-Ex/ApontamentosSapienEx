from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.seguranca import gerar_hash, senha_confere
from app.models.funcionario import Funcionario
from app.models.usuario import Usuario
from app.schemas.usuario import UsuarioCreate


def normalizar_email(email: str) -> str:
    return email.strip().lower()


def autenticar(session: Session, email: str, senha: str) -> Usuario:
    email_normalizado = normalizar_email(email)

    consulta = select(Usuario).where(Usuario.email == email_normalizado)
    usuario = session.scalars(consulta).first()

    if usuario is None or not senha_confere(senha, usuario.senha_hash):
        raise HTTPException(
            status_code=401,
            detail="E-mail ou senha inválidos.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not usuario.ativo:
        raise HTTPException(
            status_code=403,
            detail="Este acesso está desativado. Fale com o administrador.",
        )
    return usuario


def criar(session: Session, dados: UsuarioCreate) -> Usuario:
    email = normalizar_email(dados.email)

    consulta = select(Usuario).where(Usuario.email == email)
    if session.scalars(consulta).first() is not None:
        raise HTTPException(
            status_code=409, detail="Já existe um acesso com este e-mail."
        )

    if dados.funcionario_id is not None:
        funcionario = session.get(Funcionario, dados.funcionario_id)
        if funcionario is None:
            raise HTTPException(
                status_code=422, detail="O funcionário informado não existe."
            )
        if not funcionario.ativo:
            raise HTTPException(
                status_code=422, detail="O funcionário informado está inativo."
            )

        consulta = select(Usuario).where(Usuario.funcionario_id == funcionario.id)
        if session.scalars(consulta).first() is not None:
            raise HTTPException(
                status_code=409, detail="Este funcionário já tem um acesso."
            )

    usuario = Usuario(
        email=email,
        senha_hash=gerar_hash(dados.senha),
        papel=dados.papel,
        funcionario_id=dados.funcionario_id,
    )
    session.add(usuario)

    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(
            status_code=409,
            detail="Já existe um acesso com este e-mail ou para este funcionário.",
        )

    session.refresh(usuario)
    return usuario


def listar(session: Session) -> list[Usuario]:
    # selectinload busca os funcionários de todos os usuários numa consulta só
    # (WHERE id IN (...)). Sem ele, cada funcionario_nome faria uma consulta: N+1.
    consulta = (
        select(Usuario)
        .options(selectinload(Usuario.funcionario))
        .order_by(Usuario.email)
    )
    return list(session.scalars(consulta).all())


def obter(session: Session, usuario_id: UUID) -> Usuario:
    usuario = session.get(Usuario, usuario_id)
    if usuario is None:
        raise HTTPException(status_code=404, detail="Usuário não encontrado.")
    return usuario
