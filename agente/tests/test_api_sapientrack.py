"""Testes do cliente HTTP com um transporte falso do httpx (sem rede e sem backend)."""

from datetime import date

import httpx
import pytest

from api_sapientrack import ApiSapienTrack, ErroApi, ErroSessao


def criar_api(responder):
    # MockTransport chama a função 'responder' no lugar de ir à rede.
    return ApiSapienTrack("http://api.teste", transport=httpx.MockTransport(responder))


def test_rotas_com_barra_e_parametros_certos():
    pedidos = []

    def responder(request: httpx.Request):
        pedidos.append(request)
        return httpx.Response(200, json=[])

    api = criar_api(responder)
    api.listar_funcionarios(ativo=True)
    api.listar_apontamentos(date(2026, 11, 2), date(2026, 11, 8), "abc")

    # Barra no fim evita o 307 do FastAPI.
    assert pedidos[0].url.path == "/funcionarios/"
    assert pedidos[0].url.params["ativo"] == "true"
    assert pedidos[1].url.path == "/apontamentos/"
    assert dict(pedidos[1].url.params) == {"inicio": "2026-11-02", "fim": "2026-11-08", "funcionario_id": "abc"}
    # Só GET: o agente nunca altera dados.
    assert {p.method for p in pedidos} == {"GET"}


def test_erro_com_detail_em_texto():
    api = criar_api(lambda request: httpx.Response(404, json={"detail": "Funcionário não encontrado!"}))
    with pytest.raises(ErroApi, match="404: Funcionário não encontrado!"):
        api.listar_funcionarios()


def test_erro_com_detail_em_lista_do_pydantic():
    detalhe = [{"type": "date_parsing", "loc": ["query", "inicio"], "msg": "Input should be a valid date"}]
    api = criar_api(lambda request: httpx.Response(422, json={"detail": detalhe}))
    with pytest.raises(ErroApi, match="422: Input should be a valid date"):
        api.listar_apontamentos(date(2026, 11, 2), date(2026, 11, 8))


def test_api_fora_do_ar():
    def responder(request):
        raise httpx.ConnectError("recusado")

    api = criar_api(responder)
    assert api.saude() is False
    with pytest.raises(ErroApi, match="Não foi possível acessar"):
        api.listar_funcionarios()


def test_cada_copia_usa_o_proprio_token():
    enviados = []

    def responder(request: httpx.Request):
        enviados.append(request.headers.get("Authorization"))
        return httpx.Response(200, json=[])

    api = criar_api(responder)
    da_ana = api.com_token("token-da-ana")
    do_bruno = api.com_token("token-do-bruno")

    # Intercaladas, como duas pessoas perguntando ao mesmo tempo.
    da_ana.listar_funcionarios()
    do_bruno.listar_funcionarios()
    da_ana.listar_funcionarios()
    api.listar_funcionarios()

    assert enviados == ["Bearer token-da-ana", "Bearer token-do-bruno", "Bearer token-da-ana", None]


def test_401_vira_erro_de_sessao():
    api = criar_api(lambda request: httpx.Response(401, json={"detail": "Faça login de novo."}))

    with pytest.raises(ErroSessao, match="Faça login de novo."):
        api.usuario_logado()
    # Se fosse um ErroApi, o handlers.py o esconderia do servidor.
    assert not issubclass(ErroSessao, ErroApi)


def test_login_manda_formulario_e_devolve_o_token():
    pedidos = []

    def responder(request: httpx.Request):
        pedidos.append(request)
        return httpx.Response(200, json={"access_token": "abc", "token_type": "bearer"})

    assert criar_api(responder).login("ana@sapienex.com", "senha") == "abc"
    assert pedidos[0].url.path == "/auth/login"
    assert pedidos[0].content == b"username=ana%40sapienex.com&password=senha"


@pytest.mark.parametrize("status", [401, 403])
def test_login_recusado_mostra_a_mensagem_da_api(status):
    api = criar_api(lambda request: httpx.Response(status, json={"detail": "Motivo da API."}))
    with pytest.raises(ErroSessao, match="Motivo da API."):
        api.login("ana@sapienex.com", "errada")
