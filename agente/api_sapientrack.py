"""Cliente HTTP da API do SapienTrack. Só faz GET: o agente nunca altera dados."""

from datetime import date

import httpx


class ErroApi(Exception):
    """Erro ao falar com a API, já com uma mensagem em português."""


class ApiSapienTrack:
    def __init__(self, base_url: str, timeout: float = 10.0, transport: httpx.BaseTransport | None = None):
        # Um único cliente HTTP reaproveita a conexão entre as chamadas.
        # transport só é passado nos testes, para simular a API sem rede.
        self._http = httpx.Client(base_url=base_url, timeout=timeout, transport=transport)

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

    def _get(self, rota: str, params: dict) -> list[dict]:
        try:
            resposta = self._http.get(rota, params=params)
        except httpx.HTTPError as erro:
            # API desligada, timeout ou rede: vira uma mensagem legível para o modelo.
            raise ErroApi(f"Não foi possível acessar a API do SapienTrack ({erro.__class__.__name__}).")

        if resposta.status_code >= 400:
            raise ErroApi(f"A API respondeu {resposta.status_code}: {_detalhe(resposta)}")
        return resposta.json()

    def fechar(self) -> None:
        self._http.close()


def _detalhe(resposta: httpx.Response) -> str:
    # O "detail" da API vem como texto (service) ou como lista (validação do Pydantic).
    try:
        detalhe = resposta.json().get("detail")
    except ValueError:
        return resposta.text[:200]
    if isinstance(detalhe, list):
        return "; ".join(str(item.get("msg", item)) for item in detalhe)
    return str(detalhe)
