import pytest

from app import criar_admin
from tests.conftest import SENHA


@pytest.fixture
def digitar(monkeypatch, nova_sessao):
    """Simula o que a pessoa digita no terminal: o e-mail e as duas senhas."""

    def _digitar(email, senha=SENHA, confirmacao=SENHA):
        senhas = iter([senha, confirmacao])
        monkeypatch.setattr("builtins.input", lambda _: email)
        monkeypatch.setattr(criar_admin.getpass, "getpass", lambda _: next(senhas))

    monkeypatch.setattr(criar_admin, "Session", lambda engine: nova_sessao())
    return _digitar


def test_cria_admin_que_consegue_entrar(digitar, cliente):
    digitar("chefe@sapienex.com")

    assert criar_admin.main() == 0

    login = cliente.post(
        "/auth/login", data={"username": "chefe@sapienex.com", "password": SENHA}
    )
    token = login.json()["access_token"]
    eu = cliente.get("/auth/eu", headers={"Authorization": f"Bearer {token}"})
    assert eu.json()["papel"] == "ADMIN"


def test_email_repetido(digitar, usuario_admin, capsys):
    digitar(usuario_admin.email)

    assert criar_admin.main() == 1
    assert "Já existe um acesso com este e-mail." in capsys.readouterr().out


@pytest.mark.parametrize(
    "respostas",
    [
        pytest.param(("chefe@sapienex.com", SENHA, "diferente"), id="nao conferem"),
        pytest.param(("chefe@sapienex.com", "curta", "curta"), id="senha curta"),
        pytest.param(("nao-e-email",), id="email invalido"),
    ],
)
def test_dados_invalidos_nao_criam_admin(digitar, respostas):
    digitar(*respostas)

    assert criar_admin.main() == 1


@pytest.mark.parametrize("interrupcao", [KeyboardInterrupt, EOFError])
def test_cancelar_sai_sem_erro_na_tela(monkeypatch, capsys, interrupcao):
    def cancelar(_):
        raise interrupcao

    monkeypatch.setattr("builtins.input", cancelar)

    assert criar_admin.main() == 1
    assert "Cancelado." in capsys.readouterr().out
