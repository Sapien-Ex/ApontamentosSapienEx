"""Testes das 4 tools pelo executar_tool (handlers + consultas), com a API falsa do conftest."""

import json
from datetime import date, timedelta

from api_sapientrack import ErroApi
from handlers import HANDLERS, executar_tool
from schemas import TOOLS
from tests.conftest import ANA, ApiFalsa

# Um UUID válido que não é de ninguém: como um id que o modelo copiou errado.
ID_INEXISTENTE = "00000000-0000-0000-0000-0000000000ff"


def chamar(api, tool, hoje=date(2026, 11, 5), **argumentos):
    # Simula o modelo: argumentos em JSON (texto) e resultado em JSON (texto).
    return json.loads(executar_tool(api, tool, json.dumps(argumentos), hoje))


# ---------------------------------------------------------------------------
# Cardápio (schemas.py) e HANDLERS
# ---------------------------------------------------------------------------

def test_schemas_estao_em_modo_strict():
    # Todo campo obrigatório e nada além dele: requisito do strict da OpenAI.
    for tool in TOOLS:
        params = tool["parameters"]
        assert tool["type"] == "function"
        assert tool["strict"] is True
        assert params["additionalProperties"] is False
        assert set(params["required"]) == set(params["properties"])


def test_cada_tool_do_cardapio_tem_um_handler():
    # Os "name" de schemas.py têm que ser idênticos às chaves de HANDLERS.
    assert [tool["name"] for tool in TOOLS] == list(HANDLERS)


# ---------------------------------------------------------------------------
# As 4 tools
# ---------------------------------------------------------------------------

def test_buscar_ignora_acento_e_maiuscula(api):
    resultado = chamar(api, "buscar_funcionarios", nome="julia", ativo=None)
    assert [f["nome"] for f in resultado["funcionarios"]] == ["Júlia Lima"]


def test_buscar_filtra_ativos(api):
    todas = chamar(api, "buscar_funcionarios", nome="ana", ativo=None)
    ativas = chamar(api, "buscar_funcionarios", nome="ana", ativo=True)
    assert todas["quantidade"] == 2  # Ana Souza e Ana Paula Reis (inativa)
    assert [f["nome"] for f in ativas["funcionarios"]] == ["Ana Souza"]


def test_listar_troca_id_por_nome_e_encurta_horas(api):
    resultado = chamar(api, "listar_apontamentos", inicio="2026-11-02", fim="2026-11-02", funcionario_id=None)
    primeiro = resultado["apontamentos"][0]
    assert resultado["quantidade"] == 2
    assert primeiro["funcionario"] == "Ana Souza"
    assert primeiro["dia_semana"] == "segunda"
    assert primeiro["entrada"] == "08:00"
    # Total do dia já em horas e minutos: 08:00-17:15 menos 1h de almoço = 8h15 (8.25).
    assert primeiro["total_hhmm"] == "8h15"


def test_resumo_soma_em_decimal(api):
    resultado = chamar(api, "resumo_horas", inicio="2026-11-02", fim="2026-11-08", funcionario_id=ANA)
    ana = resultado["funcionarios"][0]
    assert ana["dias_apontados"] == 2
    assert ana["total_horas"] == "17.37"  # 8.25 + 9.12, sem erro de float
    assert ana["total_hhmm"] == "17h22"  # minutos exatos: 495 + 547 = 1042
    assert ana["media_horas_por_dia"] == "8.69"  # 8.685 arredondado para cima


def test_resumo_vem_em_ranking_com_total_geral(api):
    resultado = chamar(api, "resumo_horas", inicio="2026-11-02", fim="2026-11-08", funcionario_id=None)
    ranking = [(f["posicao"], f["funcionario"], f["total_horas"]) for f in resultado["funcionarios"]]
    assert ranking == [(1, "Ana Souza", "17.37"), (2, "Júlia Lima", "8.00")]  # maior total primeiro
    assert resultado["total_geral_horas"] == "25.37"
    assert resultado["total_geral_hhmm"] == "25h22"  # 1042 + 480 minutos


def test_resumo_de_um_ano_busca_em_fatias_de_62_dias(api):
    resultado = chamar(api, "resumo_horas", inicio="2026-01-01", fim="2026-12-31", funcionario_id=ANA)
    # Uma chamada só para o modelo; por dentro, 6 buscas de no máximo 62 dias, sem buracos.
    assert resultado["funcionarios"][0]["total_horas"] == "17.37"
    assert len(api.buscas) == 6
    assert all((fim - inicio).days + 1 <= 62 for inicio, fim in api.buscas)
    assert api.buscas[0][0] == date(2026, 1, 1) and api.buscas[-1][1] == date(2026, 12, 31)
    assert all(api.buscas[i][1] + timedelta(days=1) == api.buscas[i + 1][0] for i in range(5))


def test_dias_sem_apontamento_aceita_periodo_longo(api):
    resultado = chamar(api, "dias_sem_apontamento", hoje=date(2026, 11, 5),
                       inicio="2026-08-01", fim="2026-11-08", funcionario_id=ANA)
    dias = resultado["funcionarios"][0]["dias"]
    # Ana foi cadastrada em 01/10: agosto e setembro não contam; outubro inteiro (22 dias úteis) e 04 e 05/11 sim.
    assert dias[0] == "2026-10-01"
    assert dias[-2:] == ["2026-11-04", "2026-11-05"]
    assert len(dias) == 24


def test_dias_sem_apontamento_ignora_fim_de_semana_futuro_inativo_e_antes_do_cadastro(api):
    # Hoje = quinta 05/11: sexta 06/11 ainda não chegou; sábado e domingo não contam.
    resultado = chamar(api, "dias_sem_apontamento", hoje=date(2026, 11, 5),
                       inicio="2026-11-02", fim="2026-11-08", funcionario_id=None)
    faltas = {f["funcionario"]: f["dias"] for f in resultado["funcionarios"]}
    assert faltas == {
        "Ana Souza": ["2026-11-04", "2026-11-05"],
        "Carlos Melo": ["2026-11-04", "2026-11-05"],  # cadastrado em 04/11
        "Júlia Lima": ["2026-11-03", "2026-11-04", "2026-11-05"],
    }  # Ana Paula está inativa e não aparece
    assert resultado["periodo"]["fim"] == "2026-11-05"


def test_cadastro_a_noite_conta_no_dia_de_brasilia():
    # 02:15 UTC de 09/12 = 23:15 de 08/12 em Brasília: o dia 08/12 já deve ser cobrado.
    noturno = {"id": "x", "nome": "Yan", "nivel": "ESTAGIARIO", "ativo": True, "created_at": "2026-12-09T02:15:43Z"}
    api_noturna = ApiFalsa(funcionarios=[noturno], apontamentos=[])
    resultado = chamar(api_noturna, "dias_sem_apontamento", hoje=date(2026, 12, 8),
                       inicio="2026-12-08", fim="2026-12-08", funcionario_id=None)
    assert resultado["funcionarios"] == [{"funcionario": "Yan", "quantidade": 1, "dias": ["2026-12-08"]}]


# ---------------------------------------------------------------------------
# Erros: sempre {"status": "erro", "tipo", "mensagem", "dica"}
# ---------------------------------------------------------------------------

def test_erro_vem_sempre_no_mesmo_formato(api):
    resultado = chamar(api, "resumo_horas", inicio="2026-11-10", fim="2026-11-01", funcionario_id=None)
    assert set(resultado) == {"status", "tipo", "mensagem", "dica"}
    assert resultado["status"] == "erro"
    assert resultado["dica"]  # nunca vazia: é ela que diz ao modelo o próximo passo


def test_periodo_invertido(api):
    resultado = chamar(api, "resumo_horas", inicio="2026-11-10", fim="2026-11-01", funcionario_id=None)
    assert resultado["tipo"] == "PeriodoInvalido"
    assert resultado["mensagem"] == "A data inicial é depois da final."


def test_periodo_longo_demais(api):
    resultado = chamar(api, "listar_apontamentos", inicio="2026-01-01", fim="2026-12-31", funcionario_id=None)
    assert resultado["tipo"] == "PeriodoInvalido"
    assert "62 dias" in resultado["mensagem"]


def test_resumo_e_faltas_recusam_mais_de_um_ano(api):
    for tool in ("resumo_horas", "dias_sem_apontamento"):
        resultado = chamar(api, tool, inicio="2025-01-01", fim="2026-12-31", funcionario_id=None)
        assert resultado["tipo"] == "PeriodoInvalido"
        assert "366 dias" in resultado["mensagem"]
        # A dica proíbe somar chamadas: achado do teste real.
        assert "não divida nem some" in resultado["dica"]


def test_funcionario_inexistente_vira_erro_e_nao_lista_vazia(api):
    # Sem a conferência, um id copiado errado voltaria como "nenhum apontamento".
    for tool in ("listar_apontamentos", "resumo_horas", "dias_sem_apontamento"):
        resultado = chamar(api, tool, inicio="2026-11-02", fim="2026-11-05", funcionario_id=ID_INEXISTENTE)
        assert resultado["tipo"] == "FuncionarioNaoEncontrado", tool
        assert "buscar_funcionarios" in resultado["dica"]


def test_uuid_invalido(api):
    resultado = chamar(api, "resumo_horas", inicio="2026-11-02", fim="2026-11-08", funcionario_id="ana")
    assert resultado["tipo"] == "ArgumentoInvalido"
    assert "funcionario_id inválido" in resultado["mensagem"]


def test_data_fora_do_formato(api):
    resultado = chamar(api, "resumo_horas", inicio="02/11/2026", fim="2026-11-08", funcionario_id=None)
    assert resultado["tipo"] == "ArgumentoInvalido"
    assert "AAAA-MM-DD" in resultado["mensagem"]


def test_json_invalido(api):
    resultado = json.loads(executar_tool(api, "resumo_horas", "{quebrado", date(2026, 11, 5)))
    assert resultado["tipo"] == "ArgumentoInvalido"


def test_tool_que_nao_existe(api):
    resultado = chamar(api, "apagar_tudo")
    assert resultado["tipo"] == "ToolNaoExiste"
    assert resultado["tools_disponiveis"] == list(HANDLERS)


def test_erro_da_api():
    class ApiForaDoAr(ApiFalsa):
        def listar_funcionarios(self, ativo=None):
            raise ErroApi("Não foi possível acessar a API do SapienTrack (ConnectError).")

    resultado = chamar(ApiForaDoAr(), "buscar_funcionarios", nome=None, ativo=None)
    assert resultado["tipo"] == "ErroApi"
    assert "Não foi possível acessar" in resultado["mensagem"]
