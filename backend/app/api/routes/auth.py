from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm

from app.api.autenticacao import UsuarioLogado
from app.core.database import SessionDep
from app.core.seguranca import criar_token
from app.schemas.usuario import Token, TrocaDeSenha, UsuarioRead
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


# Sem id na URL: sempre troca a senha de quem está logado, então não há como mexer
# na senha de outra pessoa. O usuario veio da mesma sessão (cache de dependência).
@router.post("/trocar-senha", status_code=HTTPStatus.NO_CONTENT)
def trocar_senha(session: SessionDep, usuario: UsuarioLogado, dados: TrocaDeSenha):
    usuario_service.trocar_senha(session, usuario, dados)
