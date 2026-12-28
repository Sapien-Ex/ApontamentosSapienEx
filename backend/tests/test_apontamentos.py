from uuid import uuid4

import pytest


def corpo_novo(funcionario, **mudancas):
    corpo = {
        "funcionario_id": str(funcionario.id),
        "data": "2026-12-01",
        "hora_entrada": "08:00",
        "saida_almoco": "12:00",
        "volta_almoco": "13:00",
        "hora_saida": "17:30",
    }
    return corpo | mudancas


@pytest.fixture
def lancar(como_admin):
    def _lancar(funcionario, **mudancas):
        resposta = como_admin.post(
            "/apontamentos/", json=corpo_novo(funcionario, **mudancas)
        )
        assert resposta.status_code == 201
        return resposta.json()

    return _lancar


def test_funcionario_lanca_edita_e_exclui_o_proprio(como_ana, ana):
    criado = como_ana.post("/apontamentos/", json=corpo_novo(ana))
    assert criado.status_code == 201
    assert criado.json()["total_horas"] == "8.50"

    rota = f"/apontamentos/{criado.json()['id']}"
    assert como_ana.patch(rota, json={"hora_saida": "18:00"}).status_code == 200
    assert como_ana.get(rota).json()["total_horas"] == "9.00"

    assert como_ana.delete(rota).status_code == 204
    assert como_ana.get(rota).status_code == 404


def test_funcionario_nao_mexe_no_apontamento_de_outro(
    como_ana, como_admin, bruno, lancar
):
    do_bruno = lancar(bruno)
    rota = f"/apontamentos/{do_bruno['id']}"
    outro_dia = corpo_novo(bruno, data="2026-12-02")

    assert como_ana.post("/apontamentos/", json=outro_dia).status_code == 403
    assert como_ana.get(rota).status_code == 403
    assert como_ana.patch(rota, json={"hora_saida": "18:00"}).status_code == 403
    assert como_ana.delete(rota).status_code == 403
    assert como_admin.get(rota).json() == do_bruno


def test_listagem_do_funcionario_traz_so_os_dele(como_ana, ana, bruno, lancar):
    da_ana = lancar(ana)
    lancar(bruno)

    assert como_ana.get("/apontamentos/").json() == [da_ana]
    do_bruno = como_ana.get("/apontamentos/", params={"funcionario_id": str(bruno.id)})
    assert do_bruno.status_code == 403


def test_admin_filtra_por_funcionario_e_periodo(como_admin, ana, bruno, lancar):
    dia_1 = lancar(ana, data="2026-12-01")
    dia_2 = lancar(ana, data="2026-12-02")
    lancar(ana, data="2026-12-03")
    lancar(bruno, data="2026-12-02")

    assert len(como_admin.get("/apontamentos/").json()) == 4
    # inicio e fim são inclusivos.
    filtros = {
        "funcionario_id": str(ana.id),
        "inicio": "2026-12-01",
        "fim": "2026-12-02",
    }
    assert como_admin.get("/apontamentos/", params=filtros).json() == [dia_1, dia_2]


def test_dia_repetido_da_409(como_admin, ana, bruno, lancar):
    lancar(ana)
    outro = lancar(ana, data="2026-12-02")

    repetido = como_admin.post("/apontamentos/", json=corpo_novo(ana))
    movido = como_admin.patch(
        f"/apontamentos/{outro['id']}", json={"data": "2026-12-01"}
    )

    assert repetido.status_code == 409
    assert movido.status_code == 409
    # A regra é por funcionário: o Bruno pode lançar o mesmo dia.
    lancar(bruno)


@pytest.mark.parametrize(
    "mudancas",
    [
        pytest.param({"hora_saida": "07:00"}, id="saida antes da entrada"),
        pytest.param({"volta_almoco": None}, id="almoco pela metade"),
        pytest.param({"saida_almoco": "13:30"}, id="almoco invertido"),
        pytest.param({"volta_almoco": "18:00"}, id="almoco depois da saida"),
        pytest.param({"data": None}, id="data nula"),
        pytest.param({"hora_entrada": None}, id="entrada nula"),
        pytest.param({"hora_saida": None}, id="saida nula"),
    ],
)
def test_horarios_invalidos_dao_422_ao_criar_e_ao_editar(
    como_admin, ana, lancar, mudancas
):
    existente = lancar(ana, data="2026-12-10")
    rota = f"/apontamentos/{existente['id']}"

    criar = como_admin.post("/apontamentos/", json=corpo_novo(ana, **mudancas))
    editar = como_admin.patch(rota, json=mudancas)

    assert criar.status_code == 422
    assert editar.status_code == 422
    assert como_admin.get(rota).json() == existente


def test_editar_com_null_tira_o_almoco(como_admin, ana, lancar):
    rota = f"/apontamentos/{lancar(ana)['id']}"

    resposta = como_admin.patch(rota, json={"saida_almoco": None, "volta_almoco": None})

    assert resposta.status_code == 200
    assert resposta.json()["total_horas"] == "9.50"


def test_funcionario_inativo_ou_inexistente(como_admin, ana, criar_funcionario):
    inativo = criar_funcionario("Inativo", ativo=False)
    inexistente = corpo_novo(ana, funcionario_id=str(uuid4()))

    resposta_inativo = como_admin.post("/apontamentos/", json=corpo_novo(inativo))

    assert resposta_inativo.status_code == 422
    assert como_admin.post("/apontamentos/", json=inexistente).status_code == 404
