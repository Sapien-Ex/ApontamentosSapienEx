from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm

from app.api.autenticacao import UsuarioLogado
from app.core.database import SessionDep
from app.core.seguranca import criar_token
from app.schemas.usuario import Token, UsuarioRead
from app.services import usuario_service

router = APIRouter(prefix="/auth", tags=["login"])


@router.post("/login", response_model=Token)
def login(
    session: SessionDep, formulario: Annotated[OAuth2PasswordRequestForm, Depends()]
):
    usuario = usuario_service.autenticar(
        session, formulario.username, formulario.password
    )
    return Token(access_token=criar_token(usuario.id))


@router.get("/eu", response_model=UsuarioRead)
def buscar_usuario(usuario: UsuarioLogado):
    return usuario
