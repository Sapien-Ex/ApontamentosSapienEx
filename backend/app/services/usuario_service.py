from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.seguranca import senha_confere
from app.models.usuario import Usuario


def autenticar(session: Session, email: str, senha: str) -> Usuario:
    email_normalizado = email.strip().lower()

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
