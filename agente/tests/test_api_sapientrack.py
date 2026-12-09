"""Testes do cliente HTTP com um transporte falso do httpx (sem rede e sem backend)."""

from datetime import date

import httpx
import pytest

from api_sapientrack import ApiSapienTrack, ErroApi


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
