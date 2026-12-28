from http import HTTPStatus
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.autenticacao import (
    AdminLogado,
    UsuarioLogado,
    admin_logado,
    garantir_acesso_ao_funcionario,
)
from app.core.database import SessionDep
from app.models.usuario import Papel
from app.schemas.funcionario import (
    FuncionarioCreate,
    FuncionarioRead,
    FuncionarioUpdate,
)
from app.services import funcionario_service

router = APIRouter(prefix="/funcionarios", tags=["funcionários"])


@router.post(
    "/",
    response_model=FuncionarioRead,
    status_code=HTTPStatus.CREATED,
    dependencies=[Depends(admin_logado)],
)
def criar_funcionario(session: SessionDep, dados: FuncionarioCreate):
    return funcionario_service.criar(session, dados)


@router.get("/", response_model=list[FuncionarioRead], status_code=HTTPStatus.OK)
def listar_funcionarios(
    session: SessionDep, usuario: UsuarioLogado, ativo: bool | None = None
):
    # ADMIN: None, sem filtro (vê todos). FUNCIONARIO: a lista traz só ele.
    funcionario_id = None
    if usuario.papel == Papel.FUNCIONARIO:
        funcionario_id = usuario.funcionario_id
    return funcionario_service.listar(session, ativo, funcionario_id)


@router.get(
    "/{funcionario_id}", response_model=FuncionarioRead, status_code=HTTPStatus.OK
)
def obter_funcionario(
    session: SessionDep, funcionario_id: UUID, usuario: UsuarioLogado
):
    garantir_acesso_ao_funcionario(usuario, funcionario_id)
    return funcionario_service.obter(session, funcionario_id)


@router.patch(
    "/{funcionario_id}",
    response_model=FuncionarioRead,
    status_code=HTTPStatus.OK,
    dependencies=[Depends(admin_logado)],
)
def atualizar_funcionario(
    session: SessionDep, funcionario_id: UUID, dados: FuncionarioUpdate
):
    return funcionario_service.atualizar(session, funcionario_id, dados)


@router.delete(
    "/{funcionario_id}",
    response_model=FuncionarioRead,
    status_code=HTTPStatus.OK,
)
def desativar_funcionario(
    session: SessionDep, funcionario_id: UUID, admin: AdminLogado
):
    return funcionario_service.desativar(session, funcionario_id, admin)


# Rota própria, e não um "ativo" no PATCH: por lá daria para desativar o funcionário
# sem desativar o acesso dele.
@router.post(
    "/{funcionario_id}/reativar",
    response_model=FuncionarioRead,
    status_code=HTTPStatus.OK,
    dependencies=[Depends(admin_logado)],
)
def reativar_funcionario(session: SessionDep, funcionario_id: UUID):
    return funcionario_service.reativar(session, funcionario_id)
