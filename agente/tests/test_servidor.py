"""Testes do servidor HTTP do agente, com OpenAI e API do SapienTrack falsas."""

import httpx2
import openai
import pytest
from fastapi.testclient import TestClient

from api_sapientrack import ErroApi, ErroSessao
from servidor import Agente, app, obter_agente
from tests.conftest import ApiFalsa, ClienteOpenAIFalso, mensagem, pedido_tool, pedidos

LOGADO = {"Authorization": "Bearer token-da-ana"}


@pytest.fixture
def cliente_http():
    # Troca a dependência real (que exige chave) por uma montada no próprio teste.
    def usar(cliente_openai, api=None, headers=LOGADO):
        agente = Agente(cliente_openai, "modelo-teste", api or ApiFalsa())
        app.dependency_overrides[obter_agente] = lambda: agente
        return TestClient(app, headers=headers)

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


# ---------------------------------------------------------------------------
# Login
# ---------------------------------------------------------------------------

def test_sem_token_da_401_sem_chamar_a_openai(cliente_http):
    openai_falso = ClienteOpenAIFalso()

    resposta = cliente_http(openai_falso, headers=None).post("/perguntar", json={"pergunta": "Oi"})

    assert resposta.status_code == 401
    assert resposta.json()["detail"] == "Faça login para continuar."
    assert openai_falso.recebido == []


def test_token_invalido_da_401_sem_chamar_a_openai(cliente_http):
    class ApiTokenInvalido(ApiFalsa):
        def usuario_logado(self):
            raise ErroSessao("Sessão inválida ou expirada. Faça login de novo.")

    openai_falso = ClienteOpenAIFalso()

    resposta = cliente_http(openai_falso, ApiTokenInvalido()).post("/perguntar", json={"pergunta": "Oi"})

    assert resposta.status_code == 401
    assert resposta.json()["detail"] == "Sessão inválida ou expirada. Faça login de novo."
    assert openai_falso.recebido == []


def test_api_fora_do_ar_da_502_sem_chamar_a_openai(cliente_http):
    class ApiForaDoAr(ApiFalsa):
        def usuario_logado(self):
            raise ErroApi("Não foi possível acessar a API do SapienTrack (ConnectError).")

    openai_falso = ClienteOpenAIFalso()

    resposta = cliente_http(openai_falso, ApiForaDoAr()).post("/perguntar", json={"pergunta": "Oi"})

    assert resposta.status_code == 502
    assert openai_falso.recebido == []


def test_sessao_que_vence_no_meio_da_pergunta_da_401(cliente_http):
    class ApiSessaoVence(ApiFalsa):
        def listar_funcionarios(self, ativo=None):
            raise ErroSessao("Sessão inválida ou expirada. Faça login de novo.")

    openai_falso = ClienteOpenAIFalso(
        pedidos(pedido_tool("buscar_funcionarios", {"nome": None, "ativo": True}, "call_1")),
    )

    resposta = cliente_http(openai_falso, ApiSessaoVence()).post("/perguntar", json={"pergunta": "Quem está ativo?"})

    # O erro não virou dica para o modelo: a OpenAI só foi chamada uma vez.
    assert resposta.status_code == 401
    assert len(openai_falso.recebido) == 1


def test_usa_o_token_e_o_nome_de_quem_perguntou(cliente_http):
    api = ApiFalsa()
    openai_falso = ClienteOpenAIFalso(mensagem("Olá!"))

    cliente_http(openai_falso, api).post("/perguntar", json={"pergunta": "Oi"})

    assert api.tokens == ["token-da-ana"]
    assert "acesso de administrador" in openai_falso.recebido[0]["instructions"]
