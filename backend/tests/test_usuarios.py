from uuid import uuid4

import pytest

from app.models import Papel
from tests.conftest import SENHA, cabecalho


def corpo_novo(**mudancas):
    corpo = {"email": "novo@sapienex.com", "senha": SENHA, "papel": "ADMIN"}
    return corpo | mudancas


def test_funcionario_nao_acessa_usuarios(como_ana, usuario_ana):
    rota = f"/usuarios/{usuario_ana.id}"

    assert como_ana.get("/usuarios/").status_code == 403
    assert como_ana.post("/usuarios/", json=corpo_novo()).status_code == 403
    assert como_ana.get(rota).status_code == 403
    assert como_ana.patch(rota, json={"papel": "ADMIN"}).status_code == 403


def test_admin_cria_acesso_de_funcionario(como_admin, ana):
    resposta = como_admin.post(
        "/usuarios/",
        json=corpo_novo(
            email="Ana@SapienEx.com", papel="FUNCIONARIO", funcionario_id=str(ana.id)
        ),
    )

    assert resposta.status_code == 201
    usuario = resposta.json()
    assert usuario["email"] == "ana@sapienex.com"
    assert usuario["funcionario_nome"] == "Ana"
    assert usuario["ativo"] is True
    assert "senha_hash" not in usuario
    assert como_admin.get(f"/usuarios/{usuario['id']}").json() == usuario
    assert usuario in como_admin.get("/usuarios/").json()


@pytest.mark.parametrize(
    "mudancas",
    [
        pytest.param({"email": "nao-e-email"}, id="email invalido"),
        pytest.param({"senha": "1234567"}, id="senha curta"),
        pytest.param({"senha": "a" * 129}, id="senha longa"),
        pytest.param({"papel": "GESTOR"}, id="papel inexistente"),
        pytest.param({"papel": "FUNCIONARIO"}, id="funcionario sem vinculo"),
        pytest.param({"funcionario_id": str(uuid4())}, id="funcionario inexistente"),
    ],
)
def test_criar_usuario_invalido_da_422(como_admin, mudancas):
    resposta = como_admin.post("/usuarios/", json=corpo_novo(**mudancas))

    assert resposta.status_code == 422


def test_criar_acesso_para_funcionario_inativo_da_422(como_admin, criar_funcionario):
    inativo = criar_funcionario("Inativo", ativo=False)

    resposta = como_admin.post(
        "/usuarios/", json=corpo_novo(funcionario_id=str(inativo.id))
    )

    assert resposta.status_code == 422


def test_email_repetido_ou_funcionario_com_acesso_da_409(como_admin, usuario_ana, ana):
    mesmo_email = como_admin.post(
        "/usuarios/", json=corpo_novo(email="ANA@sapienex.com")
    )
    mesmo_funcionario = como_admin.post(
        "/usuarios/", json=corpo_novo(funcionario_id=str(ana.id))
    )

    assert mesmo_email.status_code == 409
    assert mesmo_funcionario.status_code == 409


def test_usuario_inexistente_da_404(como_admin):
    rota = f"/usuarios/{uuid4()}"

    assert como_admin.get(rota).status_code == 404
    assert como_admin.patch(rota, json={"ativo": False}).status_code == 404


def test_admin_redefine_a_senha(como_admin, cliente, usuario_ana):
    resposta = como_admin.patch(
        f"/usuarios/{usuario_ana.id}", json={"senha": "redefinida-pelo-admin"}
    )

    assert resposta.status_code == 200
    login = cliente.post(
        "/auth/login",
        data={"username": usuario_ana.email, "password": "redefinida-pelo-admin"},
    )
    assert login.status_code == 200


def test_desativar_acesso_derruba_o_token_na_hora(como_admin, como_ana, usuario_ana):
    assert como_ana.get("/auth/eu").status_code == 200

    como_admin.patch(f"/usuarios/{usuario_ana.id}", json={"ativo": False})

    assert como_ana.get("/auth/eu").status_code == 401


@pytest.mark.parametrize(
    "corpo",
    [
        {"papel": None},
        {"ativo": None},
        {"senha": None},
        {"senha": "curta"},
        {"email": "outro@sapienex.com"},
    ],
)
def test_editar_usuario_invalido_da_422(como_admin, usuario_ana, corpo):
    resposta = como_admin.patch(f"/usuarios/{usuario_ana.id}", json=corpo)

    assert resposta.status_code == 422


@pytest.mark.parametrize("corpo", [{"ativo": False}, {"papel": "FUNCIONARIO"}])
def test_admin_nao_tira_o_proprio_acesso(cliente, criar_usuario, ana, corpo):
    # Ligado a um funcionário, para o 422 vir da regra "é você mesmo" e não da
    # regra "FUNCIONARIO precisa de vínculo".
    admin = criar_usuario("chefe@sapienex.com", Papel.ADMIN, ana)

    resposta = cliente.patch(
        f"/usuarios/{admin.id}", json=corpo, headers=cabecalho(admin)
    )

    assert resposta.status_code == 422
    assert "próprio" in resposta.json()["detail"]


def test_admin_sem_vinculo_nao_vira_funcionario(como_admin, criar_usuario):
    outro_admin = criar_usuario("outro@sapienex.com", Papel.ADMIN)

    resposta = como_admin.patch(
        f"/usuarios/{outro_admin.id}", json={"papel": "FUNCIONARIO"}
    )

    assert resposta.status_code == 422


def test_nao_reativa_acesso_de_funcionario_inativo(
    como_admin, criar_funcionario, criar_usuario
):
    inativo = criar_funcionario("Inativo", ativo=False)
    usuario = criar_usuario("inativo@sapienex.com", funcionario=inativo, ativo=False)

    resposta = como_admin.patch(f"/usuarios/{usuario.id}", json={"ativo": True})

    assert resposta.status_code == 422
