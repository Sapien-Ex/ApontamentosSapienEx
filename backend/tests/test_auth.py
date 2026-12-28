from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest

from app.core.config import settings
from app.core.seguranca import ALGORITMO
from tests.conftest import SENHA

NOVA_SENHA = "outra-senha-boa"


def entrar(cliente, email, senha=SENHA):
    return cliente.post("/auth/login", data={"username": email, "password": senha})


def test_login_devolve_token_que_funciona(cliente, usuario_ana):
    resposta = entrar(cliente, usuario_ana.email)

    assert resposta.status_code == 200
    token = resposta.json()["access_token"]
    eu = cliente.get("/auth/eu", headers={"Authorization": f"Bearer {token}"})
    assert eu.status_code == 200
    assert eu.json()["email"] == "ana@sapienex.com"
    assert eu.json()["funcionario_nome"] == "Ana"
    assert "senha_hash" not in eu.json()


def test_login_ignora_maiusculas_e_espacos_no_email(cliente, usuario_ana):
    assert entrar(cliente, "  ANA@SapienEx.com ").status_code == 200


def test_login_com_senha_errada_e_email_inexistente_dao_a_mesma_resposta(
    cliente, usuario_ana
):
    senha_errada = entrar(cliente, usuario_ana.email, "errada")
    email_inexistente = entrar(cliente, "ninguem@sapienex.com")

    assert senha_errada.status_code == email_inexistente.status_code == 401
    assert senha_errada.json() == email_inexistente.json()


def test_login_de_acesso_desativado_da_403(cliente, criar_usuario, ana):
    criar_usuario("ana@sapienex.com", funcionario=ana, ativo=False)

    assert entrar(cliente, "ana@sapienex.com").status_code == 403


@pytest.mark.parametrize(
    ("metodo", "rota"),
    [
        ("GET", "/auth/eu"),
        ("POST", "/auth/trocar-senha"),
        ("GET", "/usuarios/"),
        ("POST", "/usuarios/"),
        ("GET", f"/usuarios/{uuid4()}"),
        ("PATCH", f"/usuarios/{uuid4()}"),
        ("GET", "/funcionarios/"),
        ("POST", "/funcionarios/"),
        ("GET", f"/funcionarios/{uuid4()}"),
        ("PATCH", f"/funcionarios/{uuid4()}"),
        ("DELETE", f"/funcionarios/{uuid4()}"),
        ("POST", f"/funcionarios/{uuid4()}/reativar"),
        ("GET", "/apontamentos/"),
        ("POST", "/apontamentos/"),
        ("GET", f"/apontamentos/{uuid4()}"),
        ("PATCH", f"/apontamentos/{uuid4()}"),
        ("DELETE", f"/apontamentos/{uuid4()}"),
    ],
)
def test_sem_token_da_401(cliente, metodo, rota):
    assert cliente.request(metodo, rota).status_code == 401


def test_token_vencido_ou_com_outra_assinatura_da_401(cliente, usuario_ana):
    agora = datetime.now(UTC)
    sub = str(usuario_ana.id)
    vencido = jwt.encode(
        {"sub": sub, "exp": agora - timedelta(minutes=1)},
        settings.jwt_secret,
        algorithm=ALGORITMO,
    )
    falsificado = jwt.encode(
        {"sub": sub, "exp": agora + timedelta(hours=1)},
        "outra-chave-qualquer-com-mais-de-32-caracteres",
        algorithm=ALGORITMO,
    )

    for token in (vencido, falsificado, "nem-parece-um-token"):
        resposta = cliente.get("/auth/eu", headers={"Authorization": f"Bearer {token}"})
        assert resposta.status_code == 401


def test_trocar_senha(como_ana, cliente, usuario_ana):
    resposta = como_ana.post(
        "/auth/trocar-senha", json={"senha_atual": SENHA, "senha_nova": NOVA_SENHA}
    )

    assert resposta.status_code == 204
    assert resposta.content == b""
    assert entrar(cliente, usuario_ana.email, NOVA_SENHA).status_code == 200
    assert entrar(cliente, usuario_ana.email, SENHA).status_code == 401


@pytest.mark.parametrize(
    "corpo",
    [
        pytest.param(
            {"senha_atual": "errada", "senha_nova": NOVA_SENHA}, id="atual errada"
        ),
        pytest.param({"senha_atual": SENHA, "senha_nova": SENHA}, id="nova igual"),
        pytest.param({"senha_atual": SENHA, "senha_nova": "1234567"}, id="nova curta"),
        pytest.param({"senha_atual": SENHA, "senha_nova": "a" * 129}, id="nova longa"),
        pytest.param({"senha_nova": NOVA_SENHA}, id="sem a atual"),
        pytest.param(
            {"senha_atual": SENHA, "senha_nova": NOVA_SENHA, "papel": "ADMIN"},
            id="campo a mais",
        ),
    ],
)
def test_trocar_senha_invalida_da_422_e_mantem_a_antiga(
    como_ana, cliente, usuario_ana, corpo
):
    assert como_ana.post("/auth/trocar-senha", json=corpo).status_code == 422
    assert entrar(cliente, usuario_ana.email, SENHA).status_code == 200
