from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from app.core.database import SessionDep
from app.core.seguranca import ler_token
from app.models.usuario import Usuario

# Lê o cabeçalho "Authorization: Bearer <token>" e devolve só o token.
# tokenUrl: a rota de login que o botão "Authorize" do Swagger usa.
# auto_error=False: sem token devolve None, para a mensagem de 401 sair em português.
esquema_bearer = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

_CABECALHO_401 = {"WWW-Authenticate": "Bearer"}


def usuario_logado(
    session: SessionDep, token: Annotated[str | None, Depends(esquema_bearer)]
) -> Usuario:
    # 1. Não veio token nenhum.
    if token is None:
        raise HTTPException(
            status_code=401,
            detail="Faça login para continuar.",
            headers=_CABECALHO_401,
        )

    # 2. Veio um token, mas é inválido (vencido, alterado, assinado com outra chave...).
    usuario_id = ler_token(token)
    if usuario_id is None:
        raise HTTPException(
            status_code=401,
            detail="Sessão inválida ou expirada. Faça login de novo.",
            headers=_CABECALHO_401,
        )

    # 3. O token é válido, mas o usuário foi apagado ou desativado. Lendo do banco a
    # cada request, desativar um acesso derruba o login na hora.
    usuario = session.get(Usuario, usuario_id)
    if usuario is None or not usuario.ativo:
        raise HTTPException(
            status_code=401,
            detail="Sessão inválida ou expirada. Faça login de novo.",
            headers=_CABECALHO_401,
        )

    return usuario


UsuarioLogado = Annotated[Usuario, Depends(usuario_logado)]
