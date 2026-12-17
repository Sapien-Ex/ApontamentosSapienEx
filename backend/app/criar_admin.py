"""Cria um usuário ADMIN pelo terminal.

Resolve o "ovo e a galinha": só um ADMIN cadastra usuários, então num banco novo
o primeiro admin precisa nascer por fora da API. Uso, na pasta backend:

    uv run python -m app.criar_admin
"""

import getpass

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.database import engine
from app.models.usuario import Papel, Usuario
from app.schemas.usuario import UsuarioCreate
from app.services import usuario_service


def criar_admin(session: Session, email: str, senha: str) -> Usuario:
    # Sem input nem print: dá para testar sem ninguém digitar nada.
    # Reaproveita o service, então valem as mesmas regras do POST /usuarios.
    dados = UsuarioCreate(email=email, senha=senha, papel=Papel.ADMIN)
    return usuario_service.criar(session, dados)


def main() -> int:
    try:
        email = input("E-mail do admin: ").strip()
        # getpass: a senha não aparece na tela nem fica no histórico do terminal.
        senha = getpass.getpass("Senha: ")
        confirmacao = getpass.getpass("Repita a senha: ")
    except KeyboardInterrupt, EOFError:
        # Ctrl+C, ou a entrada acabou antes de responder tudo.
        print("\nCancelado.")
        return 1

    if senha != confirmacao:
        print("As senhas não conferem.")
        return 1

    with Session(engine) as session:
        try:
            usuario = criar_admin(session, email, senha)
        except ValidationError as erro:
            # E-mail inválido ou senha fora de 8 a 128 caracteres.
            for detalhe in erro.errors():
                print(f"{detalhe['loc'][0]}: {detalhe['msg']}")
            return 1
        except HTTPException as erro:
            # O service avisa na "língua do HTTP" (ex.: 409 e-mail repetido).
            print(erro.detail)
            return 1

        print(f"Admin {usuario.email} criado.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
