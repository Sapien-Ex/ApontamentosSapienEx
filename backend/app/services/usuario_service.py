import math
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.limite_login import limite_login
from app.core.seguranca import HASH_FICTICIO, gerar_hash, senha_confere
from app.models.funcionario import Funcionario
from app.models.usuario import Papel, Usuario
from app.schemas.usuario import TrocaDeSenha, UsuarioCreate, UsuarioUpdate


def normalizar_email(email: str) -> str:
    return email.strip().lower()


def autenticar(session: Session, email: str, senha: str) -> Usuario:
    email_normalizado = normalizar_email(email)

    # Vale também para e-mail que não existe: bloquear só os reais entregaria quais são.
    espera = limite_login.registrar_tentativa(email_normalizado)
    if espera > 0:
        minutos = math.ceil(espera / 60)
        raise HTTPException(
            status_code=429,
            detail="Muitas tentativas com a senha errada. Tente de novo em "
            f"{minutos} {'minuto' if minutos == 1 else 'minutos'} "
            "ou fale com o administrador.",
            headers={"Retry-After": str(espera)},
        )

    consulta = select(Usuario).where(Usuario.email == email_normalizado)
    usuario = session.scalars(consulta).first()

    # A senha é conferida mesmo sem usuário, para os dois casos levarem o mesmo tempo.
    senha_certa = senha_confere(senha, usuario.senha_hash if usuario else HASH_FICTICIO)
    if usuario is None or not senha_certa:
        raise HTTPException(
            status_code=401,
            detail="E-mail ou senha inválidos.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    limite_login.liberar(email_normalizado)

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


def atualizar(
    session: Session, usuario_id: UUID, dados: UsuarioUpdate, admin: Usuario
) -> Usuario:

    usuario = obter(session, usuario_id)
    dados_novos = dados.model_dump(exclude_unset=True)

    if usuario.id == admin.id:
        if dados_novos.get("ativo") is False:
            raise HTTPException(
                status_code=422, detail="Você não pode desativar o próprio acesso."
            )
        if "papel" in dados_novos and dados_novos["papel"] != Papel.ADMIN:
            raise HTTPException(
                status_code=422, detail="Você não pode tirar o próprio papel de ADMIN."
            )

    papel_final = dados_novos.get("papel", usuario.papel)
    if papel_final == Papel.FUNCIONARIO and usuario.funcionario_id is None:
        raise HTTPException(
            status_code=422,
            detail="Para ser FUNCIONARIO, o acesso precisa estar ligado a um funcionário.",
        )

    if (
        dados_novos.get("ativo") is True
        and usuario.funcionario is not None
        and not usuario.funcionario.ativo
    ):
        raise HTTPException(
            status_code=422, detail="O funcionário deste acesso está inativo."
        )

    if "senha" in dados_novos:
        usuario.senha_hash = gerar_hash(dados_novos.pop("senha"))

    for campo, valor in dados_novos.items():
        setattr(usuario, campo, valor)

    session.commit()
    if dados.senha is not None:
        # Quem errou a senha até bloquear entra com a nova na hora.
        limite_login.liberar(usuario.email)
    session.refresh(usuario)
    return usuario


def trocar_senha(session: Session, usuario: Usuario, dados: TrocaDeSenha) -> None:
    # 422 e não 401: o login continua válido, só a senha digitada está errada.
    # (No frontend, 401 vai significar "sessão caiu, volte para o login".)
    if not senha_confere(dados.senha_atual, usuario.senha_hash):
        raise HTTPException(status_code=422, detail="A senha atual está incorreta.")

    usuario.senha_hash = gerar_hash(dados.senha_nova)
    session.commit()
