from uuid import uuid4

import pytest

from app.models import Papel
from tests.conftest import cabecalho


def test_admin_cria_edita_e_consulta(como_admin):
    criado = como_admin.post(
        "/funcionarios/", json={"nome": "  Carla  ", "nivel": "JUNIOR"}
    )
    assert criado.status_code == 201
    assert criado.json()["nome"] == "Carla"
    assert criado.json()["ativo"] is True

    rota = f"/funcionarios/{criado.json()['id']}"
    editado = como_admin.patch(rota, json={"nome": "Carla Dias", "nivel": "PLENO"})
    assert editado.status_code == 200

    # Outra requisição: garante que os dois campos foram mesmo gravados.
    salvo = como_admin.get(rota).json()
    assert (salvo["nome"], salvo["nivel"]) == ("Carla Dias", "PLENO")


@pytest.mark.parametrize(
    "corpo", [{"nome": None}, {"nivel": None}, {"nome": "   "}, {"nivel": "CHEFE"}]
)
def test_editar_funcionario_invalido_da_422(como_admin, ana, corpo):
    assert como_admin.patch(f"/funcionarios/{ana.id}", json=corpo).status_code == 422


def test_admin_lista_todos_e_filtra_por_ativo(
    como_admin, ana, bruno, criar_funcionario
):
    criar_funcionario("Inativo", ativo=False)

    def nomes(**filtros):
        lista = como_admin.get("/funcionarios/", params=filtros).json()
        return [funcionario["nome"] for funcionario in lista]

    assert nomes() == ["Ana", "Bruno", "Inativo"]
    assert nomes(ativo=True) == ["Ana", "Bruno"]
    assert nomes(ativo=False) == ["Inativo"]


def test_admin_recebe_404_de_funcionario_inexistente(como_admin):
    rota = f"/funcionarios/{uuid4()}"

    assert como_admin.get(rota).status_code == 404
    assert como_admin.patch(rota, json={"nome": "X"}).status_code == 404
    assert como_admin.delete(rota).status_code == 404
    assert como_admin.post(f"{rota}/reativar").status_code == 404


def test_funcionario_ve_so_a_si_mesmo(como_ana, ana, bruno):
    lista = como_ana.get("/funcionarios/")

    assert [funcionario["id"] for funcionario in lista.json()] == [str(ana.id)]
    assert como_ana.get(f"/funcionarios/{ana.id}").status_code == 200
    assert como_ana.get(f"/funcionarios/{bruno.id}").status_code == 403
    # O 403 vem antes do 404: não revela quais ids existem.
    assert como_ana.get(f"/funcionarios/{uuid4()}").status_code == 403


def test_funcionario_nao_escreve_nem_nos_proprios_dados(como_ana, ana):
    rota = f"/funcionarios/{ana.id}"
    novo = {"nome": "X", "nivel": "SENIOR"}

    assert como_ana.post("/funcionarios/", json=novo).status_code == 403
    assert como_ana.patch(rota, json={"nivel": "SENIOR"}).status_code == 403
    assert como_ana.delete(rota).status_code == 403
    assert como_ana.post(f"{rota}/reativar").status_code == 403


def test_desativar_funcionario_desativa_o_acesso_dele(
    como_admin, como_ana, ana, usuario_ana
):
    resposta = como_admin.delete(f"/funcionarios/{ana.id}")

    assert resposta.status_code == 200
    assert resposta.json()["ativo"] is False
    assert como_admin.get(f"/usuarios/{usuario_ana.id}").json()["ativo"] is False
    assert como_ana.get("/auth/eu").status_code == 401


def test_reativar_funcionario_nao_devolve_o_acesso_sozinho(
    como_admin, como_ana, ana, usuario_ana
):
    como_admin.delete(f"/funcionarios/{ana.id}")

    resposta = como_admin.post(f"/funcionarios/{ana.id}/reativar")

    assert resposta.status_code == 200
    assert como_admin.get(f"/funcionarios/{ana.id}").json()["ativo"] is True
    assert como_ana.get("/auth/eu").status_code == 401

    # Agora o admin pode devolver o acesso (com o funcionário inativo, daria 422).
    rota_acesso = f"/usuarios/{usuario_ana.id}"
    assert como_admin.patch(rota_acesso, json={"ativo": True}).status_code == 200
    assert como_ana.get("/auth/eu").status_code == 200


def test_admin_nao_desativa_o_proprio_funcionario(cliente, criar_usuario, ana):
    admin = criar_usuario("chefe@sapienex.com", Papel.ADMIN, ana)

    resposta = cliente.delete(f"/funcionarios/{ana.id}", headers=cabecalho(admin))

    assert resposta.status_code == 422
