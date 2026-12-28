"""Cliente HTTP da API do SapienTrack.

Só faz GET: o agente nunca altera dados. A exceção é o POST do login, usado pelo
chat do terminal, que também não altera nada.
"""

import copy
from datetime import date
from typing import Any

import httpx


class ErroApi(Exception):
    """Erro ao falar com a API, já com uma mensagem em português."""


class ErroSessao(Exception):
    """O login venceu ou é inválido: a pessoa precisa entrar de novo.

    Não herda de ErroApi de propósito: o handlers.py transforma ErroApi em dica para
    o modelo, e este erro precisa passar direto até o servidor (401) ou o terminal.
    """


class ApiSapienTrack:
    def __init__(self, base_url: str, timeout: float = 10.0, transport: httpx.BaseTransport | None = None):
        # Um único cliente HTTP reaproveita a conexão entre as chamadas.
        # transport só é passado nos testes, para simular a API sem rede.
        self._http = httpx.Client(base_url=base_url, timeout=timeout, transport=transport)
        self._token: str | None = None

    def com_token(self, token: str) -> ApiSapienTrack:
        """Devolve uma cópia que faz as chamadas em nome do dono do token.

        O servidor usa um objeto só para todo mundo. Se o token fosse gravado nele, duas
        perguntas ao mesmo tempo poderiam trocar de dono. A cópia tem o próprio token e
        continua usando a mesma conexão HTTP.
        """
        api = copy.copy(self)
        api._token = token
        return api

    def login(self, email: str, senha: str) -> str:
        """Troca e-mail e senha por um token. Só o terminal usa: no frontend, o login é na tela."""
        try:
            # data=, e não json=: a rota de login recebe um formulário (padrão OAuth2).
            resposta = self._http.post("/auth/login", data={"username": email, "password": senha})
        except httpx.HTTPError as erro:
            raise _erro_de_conexao(erro)

        if resposta.status_code in (401, 403):  # senha errada ou acesso desativado
            raise ErroSessao(_detalhe(resposta))
        if resposta.status_code >= 400:
            raise ErroApi(f"A API respondeu {resposta.status_code}: {_detalhe(resposta)}")
        return resposta.json()["access_token"]

    def usuario_logado(self) -> dict:
        # Quem é o dono do token. Serve também para conferir se o token ainda vale.
        return self._get("/auth/eu", {})

    def saude(self) -> bool:
        # Usado no início do chat para avisar se a API está fora do ar.
        try:
            return self._http.get("/health").status_code == 200
        except httpx.HTTPError:
            return False

    def listar_funcionarios(self, ativo: bool | None = None) -> list[dict]:
        # Barra no fim da rota: sem ela o FastAPI responde 307.
        params = {} if ativo is None else {"ativo": ativo}
        return self._get("/funcionarios/", params)

    def listar_apontamentos(
        self, inicio: date, fim: date, funcionario_id: str | None = None
    ) -> list[dict]:
        # Datas vão no formato AAAA-MM-DD, como a API espera.
        params = {"inicio": inicio.isoformat(), "fim": fim.isoformat()}
        if funcionario_id:
            params["funcionario_id"] = funcionario_id
        return self._get("/apontamentos/", params)

    def _get(self, rota: str, params: dict) -> Any:
        cabecalhos = {"Authorization": f"Bearer {self._token}"} if self._token else {}
        try:
            resposta = self._http.get(rota, params=params, headers=cabecalhos)
        except httpx.HTTPError as erro:
            raise _erro_de_conexao(erro)

        # Antes do >= 400, que também pegaria o 401.
        if resposta.status_code == 401:
            raise ErroSessao(_detalhe(resposta))
        if resposta.status_code >= 400:
            raise ErroApi(f"A API respondeu {resposta.status_code}: {_detalhe(resposta)}")
        return resposta.json()

    def fechar(self) -> None:
        self._http.close()


def _erro_de_conexao(erro: httpx.HTTPError) -> ErroApi:
    # API desligada, timeout ou rede: vira uma mensagem legível para o modelo.
    return ErroApi(f"Não foi possível acessar a API do SapienTrack ({erro.__class__.__name__}).")


def _detalhe(resposta: httpx.Response) -> str:
    # O "detail" da API vem como texto (service) ou como lista (validação do Pydantic).
    try:
        detalhe = resposta.json().get("detail")
    except ValueError:
        return resposta.text[:200]
    if isinstance(detalhe, list):
        return "; ".join(str(item.get("msg", item)) for item in detalhe)
    return str(detalhe)
