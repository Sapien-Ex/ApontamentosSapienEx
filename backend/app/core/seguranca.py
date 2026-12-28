import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

password_hash = PasswordHash.recommended()

ALGORITMO = "HS256"


def gerar_hash(senha: str) -> str:
    return password_hash.hash(senha)


# Senha que ninguém sabe. Serve para o login gastar o mesmo tempo quando o e-mail
# não existe: sem isso, a resposta mais rápida entregaria quem tem acesso.
HASH_FICTICIO = gerar_hash(secrets.token_urlsafe())


def senha_confere(senha: str, senha_hash: str) -> bool:
    return password_hash.verify(senha, senha_hash)


def criar_token(usuario_id: UUID) -> str:
    agora = datetime.now(UTC)

    dados = {
        "sub": str(usuario_id),
        "exp": agora + timedelta(minutes=settings.jwt_expiracao_minutos),
    }

    return jwt.encode(dados, settings.jwt_secret, algorithm=ALGORITMO)


def ler_token(token: str) -> UUID | None:
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret,
            algorithms=[ALGORITMO],
            options={"require": ["exp", "sub"]},
        )
        return UUID(payload["sub"])
    except jwt.InvalidTokenError, ValueError:
        return None
