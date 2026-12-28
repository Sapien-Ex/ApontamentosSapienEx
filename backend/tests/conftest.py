"""Preparação dos testes: banco separado, cada teste numa transação desfeita no fim.

Os testes usam o Postgres de verdade (as constraints também são testadas), mas nunca
o banco de dev: o conftest se recusa a rodar se TEST_DATABASE_URL não for seguro.
"""

from collections.abc import Callable, Generator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import make_url, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings


def _conferir_banco_de_teste() -> str:
    url_teste = settings.test_database_url
    if not url_teste:
        pytest.exit("Defina TEST_DATABASE_URL no .env para rodar os testes.", 2)

    banco_teste = make_url(url_teste).database or ""
    banco_dev = make_url(settings.database_url).database
    # O schema deste banco é apagado e recriado: ele não pode ser o de dev.
    if banco_teste == banco_dev or not banco_teste.endswith("_test"):
        pytest.exit(
            "TEST_DATABASE_URL precisa apontar para outro banco, "
            "com o nome terminado em _test.",
            2,
        )
    return url_teste


# Antes de importar o resto do app: o engine e as migrations leem settings.database_url.
# Assim, mesmo um código que use o engine direto cai no banco de teste.
settings.database_url = _conferir_banco_de_teste()

from fastapi.testclient import TestClient

from app.core.database import engine, get_db
from app.core.limite_login import limite_login
from app.core.seguranca import criar_token, gerar_hash
from app.main import app
from app.models import Funcionario, Nivel, Papel, Usuario

SENHA = "senha-de-teste"
# O Argon2 é lento de propósito. Calcular uma vez só deixa os testes rápidos.
SENHA_HASH = gerar_hash(SENHA)

FabricaDeSessao = Callable[[], Session]


@pytest.fixture(scope="session")
def tabelas() -> None:
    # Uma vez por execução: começa do zero e aplica as migrations reais.
    with engine.begin() as conexao:
        conexao.execute(text("DROP SCHEMA public CASCADE"))
        conexao.execute(text("CREATE SCHEMA public"))
    command.upgrade(Config(Path(__file__).parents[1] / "alembic.ini"), "head")


@pytest.fixture(autouse=True)
def sem_bloqueio_de_login() -> None:
    # A contagem fica na memória, então o rollback do banco não a desfaz.
    limite_login.limpar()


@pytest.fixture
def nova_sessao(tabelas) -> Generator[FabricaDeSessao]:
    # O commit() do código vira um SAVEPOINT dentro desta transação externa, e o
    # rollback do fim desfaz tudo.
    with engine.connect() as conexao:
        transacao = conexao.begin()
        yield sessionmaker(
            bind=conexao,
            join_transaction_mode="create_savepoint",
            expire_on_commit=False,
        )
        transacao.rollback()


@pytest.fixture
def cliente(nova_sessao) -> Generator[TestClient]:
    # Uma sessão nova por requisição, como em produção: se um service esquecer o
    # commit, a requisição seguinte não enxerga a mudança e o teste falha.
    def get_db_de_teste():
        with nova_sessao() as session:
            yield session

    app.dependency_overrides[get_db] = get_db_de_teste
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def criar_funcionario(nova_sessao) -> Callable[..., Funcionario]:
    def _criar(nome: str = "Ana", ativo: bool = True) -> Funcionario:
        with nova_sessao() as session:
            funcionario = Funcionario(nome=nome, nivel=Nivel.PLENO, ativo=ativo)
            session.add(funcionario)
            session.commit()
            return funcionario

    return _criar


@pytest.fixture
def criar_usuario(nova_sessao) -> Callable[..., Usuario]:
    def _criar(
        email: str,
        papel: Papel = Papel.FUNCIONARIO,
        funcionario: Funcionario | None = None,
        ativo: bool = True,
    ) -> Usuario:
        with nova_sessao() as session:
            usuario = Usuario(
                email=email,
                senha_hash=SENHA_HASH,
                papel=papel,
                funcionario_id=funcionario.id if funcionario else None,
                ativo=ativo,
            )
            session.add(usuario)
            session.commit()
            return usuario

    return _criar


@pytest.fixture
def ana(criar_funcionario) -> Funcionario:
    return criar_funcionario("Ana")


@pytest.fixture
def bruno(criar_funcionario) -> Funcionario:
    return criar_funcionario("Bruno")


@pytest.fixture
def usuario_admin(criar_usuario) -> Usuario:
    return criar_usuario("admin@sapienex.com", Papel.ADMIN)


@pytest.fixture
def usuario_ana(criar_usuario, ana) -> Usuario:
    return criar_usuario("ana@sapienex.com", funcionario=ana)


def cabecalho(usuario: Usuario) -> dict[str, str]:
    return {"Authorization": f"Bearer {criar_token(usuario.id)}"}


# "Quem está logado": o mesmo cliente HTTP, já com o token no cabeçalho.
@pytest.fixture
def como_admin(cliente, usuario_admin) -> TestClient:
    return TestClient(app, headers=cabecalho(usuario_admin))


@pytest.fixture
def como_ana(cliente, usuario_ana) -> TestClient:
    return TestClient(app, headers=cabecalho(usuario_ana))
