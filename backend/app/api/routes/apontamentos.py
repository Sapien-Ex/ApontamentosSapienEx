from datetime import date
from http import HTTPStatus
from uuid import UUID

from fastapi import APIRouter

from app.api.autenticacao import UsuarioLogado, garantir_acesso_ao_funcionario
from app.core.database import SessionDep
from app.models.usuario import Papel
from app.schemas.apontamento import (
    ApontamentoCreate,
    ApontamentoRead,
    ApontamentoUpdate,
)
from app.services import apontamento_service

router = APIRouter(prefix="/apontamentos", tags=["apontamentos"])


@router.post("/", response_model=ApontamentoRead, status_code=HTTPStatus.CREATED)
def criar_apontamento(
    session: SessionDep, dados: ApontamentoCreate, usuario: UsuarioLogado
):
    garantir_acesso_ao_funcionario(usuario, dados.funcionario_id)
    return apontamento_service.criar(session, dados)


@router.get("/", response_model=list[ApontamentoRead], status_code=HTTPStatus.OK)
def listar_apontamentos(
    session: SessionDep,
    usuario: UsuarioLogado,
    funcionario_id: UUID | None = None,
    inicio: date | None = None,
    fim: date | None = None,
):
    # Pediu os de alguém específico: confere se pode (403 se não for dele).
    if funcionario_id is not None:
        garantir_acesso_ao_funcionario(usuario, funcionario_id)
    # O FUNCIONARIO sempre vê só os dele, mesmo sem mandar filtro.
    if usuario.papel == Papel.FUNCIONARIO:
        funcionario_id = usuario.funcionario_id
    return apontamento_service.listar(
        session, funcionario_id=funcionario_id, inicio=inicio, fim=fim
    )


@router.get(
    "/{apontamento_id}", response_model=ApontamentoRead, status_code=HTTPStatus.OK
)
def obter_apontamento(
    session: SessionDep, apontamento_id: UUID, usuario: UsuarioLogado
):
    apontamento = apontamento_service.obter(session, apontamento_id)
    garantir_acesso_ao_funcionario(usuario, apontamento.funcionario_id)
    return apontamento


@router.patch(
    "/{apontamento_id}", response_model=ApontamentoRead, status_code=HTTPStatus.OK
)
def atualizar_apontamento(
    session: SessionDep,
    apontamento_id: UUID,
    dados: ApontamentoUpdate,
    usuario: UsuarioLogado,
):
    apontamento = apontamento_service.obter(session, apontamento_id)
    garantir_acesso_ao_funcionario(usuario, apontamento.funcionario_id)
    return apontamento_service.atualizar(session, apontamento_id, dados)


@router.delete("/{apontamento_id}", status_code=HTTPStatus.NO_CONTENT)
def excluir_apontamento(
    session: SessionDep, apontamento_id: UUID, usuario: UsuarioLogado
):
    apontamento = apontamento_service.obter(session, apontamento_id)
    garantir_acesso_ao_funcionario(usuario, apontamento.funcionario_id)
    apontamento_service.excluir(session, apontamento_id)
