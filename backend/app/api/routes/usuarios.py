from http import HTTPStatus
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.autenticacao import AdminLogado, admin_logado
from app.core.database import SessionDep
from app.schemas.usuario import UsuarioCreate, UsuarioRead, UsuarioUpdate
from app.services import usuario_service

# dependencies vale para todas as rotas deste router: só ADMIN entra, inclusive nas
# rotas que forem criadas depois. Aqui vai a função (admin_logado), não o alias.
router = APIRouter(
    prefix="/usuarios",
    tags=["usuários"],
    dependencies=[Depends(admin_logado)],
)


@router.post("/", response_model=UsuarioRead, status_code=HTTPStatus.CREATED)
def criar_usuario(session: SessionDep, dados: UsuarioCreate):
    return usuario_service.criar(session, dados)


@router.get("/", response_model=list[UsuarioRead], status_code=HTTPStatus.OK)
def listar_usuarios(session: SessionDep):
    return usuario_service.listar(session)


@router.get("/{usuario_id}", response_model=UsuarioRead, status_code=HTTPStatus.OK)
def obter_usuario(session: SessionDep, usuario_id: UUID):
    return usuario_service.obter(session, usuario_id)


@router.patch("/{usuario_id}", response_model=UsuarioRead, status_code=HTTPStatus.OK)
def atualizar_usuario(
    session: SessionDep, usuario_id: UUID, dados: UsuarioUpdate, admin: AdminLogado
):
    return usuario_service.atualizar(session, usuario_id, dados, admin)
