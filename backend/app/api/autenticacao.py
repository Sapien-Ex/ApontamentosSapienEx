from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from app.core.database import SessionDep
from app.core.seguranca import ler_token
from app.models.usuario import Papel, Usuario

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

    # 3. O token é válido, mas o usuário foi apagado ou desativado.
    usuario = session.get(Usuario, usuario_id)
    if usuario is None or not usuario.ativo:
        raise HTTPException(
            status_code=401,
            detail="Sessão inválida ou expirada. Faça login de novo.",
            headers=_CABECALHO_401,
        )

    return usuario


UsuarioLogado = Annotated[Usuario, Depends(usuario_logado)]


# Dependência em cima de outra: o FastAPI resolve primeiro o UsuarioLogado (401 se não
# souber quem é) e só depois confere o papel (403: sabe quem é, mas não pode).
def admin_logado(usuario: UsuarioLogado) -> Usuario:
    if usuario.papel != Papel.ADMIN:
        raise HTTPException(
            status_code=403,
            detail="Apenas administradores podem fazer isso.",
        )
    return usuario


AdminLogado = Annotated[Usuario, Depends(admin_logado)]


# Não é um Depends: o funcionario_id vem de lugares diferentes (URL, corpo ou do
# apontamento no banco), então a rota chama esta função à mão. Passa calada ou dá 403.
def garantir_acesso_ao_funcionario(usuario: Usuario, funcionario_id: UUID) -> None:
    if usuario.papel == Papel.ADMIN:
        return
    if usuario.funcionario_id != funcionario_id:
        raise HTTPException(
            status_code=403, detail="Você só pode acessar os seus próprios dados."
        )
