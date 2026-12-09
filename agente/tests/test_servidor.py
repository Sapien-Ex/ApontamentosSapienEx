"""Testes do servidor HTTP do agente, com OpenAI e API do SapienTrack falsas."""

import httpx2
import openai
import pytest
from fastapi.testclient import TestClient

from servidor import Agente, app, obter_agente
from tests.conftest import ApiFalsa, ClienteOpenAIFalso, mensagem, pedido_tool, pedidos


@pytest.fixture
def cliente_http():
    # Troca a dependência real (que exige chave) por uma montada no próprio teste.
    def usar(cliente_openai):
        app.dependency_overrides[obter_agente] = lambda: Agente(cliente_openai, "modelo-teste", ApiFalsa())
        return TestClient(app)

    yield usar
    app.dependency_overrides.clear()


def test_perguntar_devolve_resposta_e_tools_usadas(cliente_http):
    openai_falso = ClienteOpenAIFalso(
        pedidos(pedido_tool("buscar_funcionarios", {"nome": None, "ativo": True}, "call_1")),
        mensagem("Há 3 funcionários ativos."),
    )

    resposta = cliente_http(openai_falso).post("/perguntar", json={
        "pergunta": "Quem está ativo?",
        "historico": [
            {"papel": "user", "conteudo": "Oi"},
            {"papel": "assistant", "conteudo": "Olá! Como posso ajudar?"},
        ],
    })

    assert resposta.status_code == 200
    assert resposta.json() == {"resposta": "Há 3 funcionários ativos.", "tools_usadas": ["buscar_funcionarios"]}
    # O modelo recebeu o histórico na ordem e a pergunta nova no fim.
    # As instruções vão à parte, no parâmetro instructions, e não como mensagem "system".
    primeira = openai_falso.recebido[0]
    assert [m["role"] for m in primeira["input_copia"]] == ["user", "assistant", "user"]
    assert primeira["input_copia"][-1]["content"] == "Quem está ativo?"
    assert primeira["instructions"].startswith("Você é o assistente de consultas do SapienTrack")


def test_pergunta_vazia_da_422(cliente_http):
    resposta = cliente_http(ClienteOpenAIFalso()).post("/perguntar", json={"pergunta": "", "historico": []})
    assert resposta.status_code == 422


def test_erro_da_openai_vira_502_com_mensagem(cliente_http):
    fora_do_ar = openai.APIConnectionError(request=httpx2.Request("POST", "https://api.openai.com/v1/responses"))

    resposta = cliente_http(ClienteOpenAIFalso(fora_do_ar)).post("/perguntar", json={"pergunta": "Oi"})
    assert resposta.status_code == 502
    assert resposta.json()["detail"] == "Erro no modelo: sem conexão com a OpenAI. Verifique a internet."


def test_health(cliente_http):
    assert cliente_http(ClienteOpenAIFalso()).get("/health").json() == {"status": "ok"}


def test_cors_libera_so_o_frontend(cliente_http):
    cliente = cliente_http(ClienteOpenAIFalso())
    permitido = cliente.options("/perguntar", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"})
    bloqueado = cliente.options("/perguntar", headers={
        "Origin": "http://site-qualquer.com", "Access-Control-Request-Method": "POST"})
    assert permitido.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in bloqueado.headers
