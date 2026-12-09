"""Testes do loop do agente (loop.py): um turno da conversa.

Nenhum teste aqui usa a OpenAI de verdade nem a API do SapienTrack:
- No lugar do cliente da OpenAI entra o ClienteOpenAIFalso (conftest.py), com
  as respostas já escritas pelo teste, na ordem.
- Na maioria dos testes, no lugar do executar_tool entra uma função falsa
  (monkeypatch), que anota cada pedido e devolve um JSON pronto. O executar_tool
  de verdade tem os testes dele em test_handlers.py; aqui o assunto é só o loop.
- O último teste junta tudo (loop + handlers + consultas) com a ApiFalsa.
"""

import json
from datetime import date
from types import SimpleNamespace

import pytest

import loop
from loop import MAX_VOLTAS, RESPOSTA_PADRAO, responder
from prompt import montar_instrucoes
from schemas import TOOLS
from tests.conftest import ANA, ClienteOpenAIFalso, mensagem, pedido_tool, pedidos

# "Hoje" fixo: as instruções (que têm a data) saem iguais em toda execução.
HOJE = date(2026, 11, 9)
MODELO = "modelo-teste"
# Uma api falsa qualquer: o loop não usa a api, só repassa para o executar_tool.
# Com um objeto qualquer, dá para conferir que chegou o MESMO objeto lá.
API = object()


@pytest.fixture
def tools_executadas(monkeypatch):
    """Troca o executar_tool do loop por um falso e devolve a lista dos pedidos feitos.

    O loop fez "from handlers import executar_tool", então o nome executar_tool
    que ele usa mora no módulo loop: é lá que trocamos.
    """
    feitas = []

    def executar_tool_falso(api, nome_tool, argumentos, hoje):
        feitas.append({"api": api, "nome_tool": nome_tool, "argumentos": argumentos, "hoje": hoje})
        return json.dumps({"tool": nome_tool, "ok": True})

    monkeypatch.setattr(loop, "executar_tool", executar_tool_falso)
    return feitas


def turno(cliente, historico: list, tool_log: list | None = None) -> str:
    """Atalho: roda um turno com os valores fixos dos testes."""
    return responder(cliente, MODELO, API, historico, HOJE, tool_log=tool_log)


# ---------------------------------------------------------------------------
# 1. Resposta direta em texto
# ---------------------------------------------------------------------------

def test_resposta_em_texto_encerra_o_turno_em_uma_volta(tools_executadas):
    cliente = ClienteOpenAIFalso(mensagem("Olá! Como posso ajudar?"))
    historico = [{"role": "user", "content": "oi"}]

    texto = turno(cliente, historico)

    assert texto == "Olá! Como posso ajudar?"
    assert len(cliente.recebido) == 1  # uma volta só
    assert tools_executadas == []  # nenhuma tool executada
    # A resposta da OpenAI também entra na memória.
    assert len(historico) == 2
    assert historico[1].type == "message"


def test_manda_instrucoes_historico_e_tools_para_a_openai(tools_executadas):
    cliente = ClienteOpenAIFalso(mensagem("Olá!"))
    historico = [{"role": "user", "content": "oi"}]

    turno(cliente, historico)

    chamada = cliente.recebido[0]
    assert chamada["model"] == MODELO
    assert chamada["instructions"] == montar_instrucoes(HOJE)
    assert chamada["tools"] is TOOLS
    assert chamada["input_objeto"] is historico  # a MESMA lista do chamador, não uma cópia
    assert chamada["store"] is False  # LGPD
    assert chamada["include"] == ["reasoning.encrypted_content"]


# ---------------------------------------------------------------------------
# 2. Tools
# ---------------------------------------------------------------------------

def test_executa_a_tool_e_devolve_o_resultado_com_o_mesmo_call_id(tools_executadas):
    cliente = ClienteOpenAIFalso(
        pedidos(pedido_tool("buscar_funcionarios", {"nome": "ana", "ativo": None}, "call_1")),
        mensagem("A Ana Souza está ativa."),
    )
    historico = [{"role": "user", "content": "A Ana está ativa?"}]

    texto = turno(cliente, historico)

    assert texto == "A Ana Souza está ativa."
    assert len(cliente.recebido) == 2
    # O executar_tool recebeu a api, o nome, os argumentos como string JSON e o "hoje".
    assert tools_executadas == [{
        "api": API,
        "nome_tool": "buscar_funcionarios",
        "argumentos": json.dumps({"nome": "ana", "ativo": None}),
        "hoje": HOJE,
    }]
    # Ordem da memória: pergunta, pedido, resultado, resposta.
    assert historico[1].type == "function_call"
    assert historico[2] == {
        "type": "function_call_output",
        "call_id": "call_1",  # o call_id liga o resultado ao pedido certo
        "output": json.dumps({"tool": "buscar_funcionarios", "ok": True}),
    }
    assert historico[3].type == "message"
    # Na segunda volta a OpenAI já recebeu o pedido E o resultado.
    assert len(cliente.recebido[1]["input_copia"]) == 3


def test_varias_tools_na_mesma_volta(tools_executadas):
    cliente = ClienteOpenAIFalso(
        pedidos(
            pedido_tool("resumo_horas", {"inicio": "2026-11-02", "fim": "2026-11-08", "funcionario_id": None}, "call_1"),
            pedido_tool("dias_sem_apontamento", {"inicio": "2026-11-02", "fim": "2026-11-08", "funcionario_id": None}, "call_2"),
        ),
        mensagem("Pronto."),
    )
    historico = [{"role": "user", "content": "Resumo e faltas da semana"}]

    turno(cliente, historico)

    assert [t["nome_tool"] for t in tools_executadas] == ["resumo_horas", "dias_sem_apontamento"]
    resultados = [item for item in historico if isinstance(item, dict) and item.get("type") == "function_call_output"]
    assert [r["call_id"] for r in resultados] == ["call_1", "call_2"]


# ---------------------------------------------------------------------------
# 3. Disjuntor e resposta vazia
# ---------------------------------------------------------------------------

def test_para_no_limite_de_voltas(tools_executadas):
    # Modelo "teimoso" que pede tool para sempre.
    cliente = ClienteOpenAIFalso(*[
        pedidos(pedido_tool("buscar_funcionarios", {"nome": None, "ativo": None}, f"call_{n}"))
        for n in range(MAX_VOLTAS)
    ])

    texto = turno(cliente, [{"role": "user", "content": "?"}])

    assert texto == RESPOSTA_PADRAO
    assert len(cliente.recebido) == MAX_VOLTAS  # o fake quebraria se o loop chamasse uma vez a mais


def test_resposta_sem_texto_usa_a_resposta_padrao(tools_executadas):
    cliente = ClienteOpenAIFalso(mensagem(""))
    assert turno(cliente, [{"role": "user", "content": "?"}]) == RESPOSTA_PADRAO


def test_comentario_repetido_nao_duplica_a_resposta(tools_executadas):
    # Achado do teste real: o modelo mandou a mesma fala como "commentary" e como
    # "final_answer", e o output_text (que junta tudo) saiu com o texto duas vezes.
    def fala(fase):
        parte = SimpleNamespace(type="output_text", text="Não posso apagar apontamentos.")
        return SimpleNamespace(type="message", phase=fase, content=[parte])

    resposta = SimpleNamespace(
        output=[fala("commentary"), fala("final_answer")],
        output_text="Não posso apagar apontamentos.Não posso apagar apontamentos.",
    )
    historico = [{"role": "user", "content": "Apague o apontamento do Yan."}]

    assert turno(ClienteOpenAIFalso(resposta), historico) == "Não posso apagar apontamentos."
    # As duas mensagens continuam na memória: a OpenAI espera receber de volta o que produziu.
    assert [item.phase for item in historico[1:]] == ["commentary", "final_answer"]


# ---------------------------------------------------------------------------
# 4. tool_log
# ---------------------------------------------------------------------------

def test_tool_log_anota_cada_tool_executada(tools_executadas):
    cliente = ClienteOpenAIFalso(
        pedidos(pedido_tool("buscar_funcionarios", {"nome": "ana", "ativo": None}, "call_1")),
        mensagem("Achei."),
    )
    tool_log = []

    turno(cliente, [{"role": "user", "content": "Ana?"}], tool_log=tool_log)

    assert tool_log == [{
        "nome": "buscar_funcionarios",
        "argumentos": json.dumps({"nome": "ana", "ativo": None}),
        "resultado": json.dumps({"tool": "buscar_funcionarios", "ok": True}),
    }]


def test_tool_log_mantem_o_que_rodou_se_a_openai_cair_no_meio(tools_executadas):
    cliente = ClienteOpenAIFalso(
        pedidos(pedido_tool("buscar_funcionarios", {"nome": "ana", "ativo": None}, "call_1")),
        RuntimeError("a OpenAI caiu"),  # a segunda volta cai
    )
    tool_log = []

    with pytest.raises(RuntimeError):
        turno(cliente, [{"role": "user", "content": "Ana?"}], tool_log=tool_log)

    # O responder estourou sem chegar ao return, mas a tool que já rodou continua anotada.
    assert [item["nome"] for item in tool_log] == ["buscar_funcionarios"]


# ---------------------------------------------------------------------------
# 5. Ponta a ponta: loop + handlers + consultas, com a ApiFalsa
# ---------------------------------------------------------------------------

def test_ponta_a_ponta_com_handlers_de_verdade(api):
    cliente = ClienteOpenAIFalso(
        pedidos(pedido_tool("buscar_funcionarios", {"nome": "ana souza", "ativo": None}, "call_1")),
        pedidos(pedido_tool("resumo_horas", {"inicio": "2026-11-02", "fim": "2026-11-08", "funcionario_id": ANA}, "call_2")),
        mensagem("A Ana Souza fez 17h22 (17,37 h) na semana."),
    )
    historico = [{"role": "user", "content": "Quanto a Ana fez?"}]

    texto = responder(cliente, MODELO, api, historico, HOJE)

    assert texto == "A Ana Souza fez 17h22 (17,37 h) na semana."
    # Na terceira volta o modelo já recebeu o resultado do resumo, com a soma feita no código.
    resultado_resumo = json.loads(cliente.recebido[2]["input_copia"][-1]["output"])
    assert resultado_resumo["funcionarios"][0]["total_horas"] == "17.37"
