"""Dados e dublês usados pelos testes: nada aqui acessa rede, banco ou OpenAI."""

import json
from types import SimpleNamespace

import pytest

# Ids fixos para os testes ficarem legíveis.
ANA = "00000000-0000-0000-0000-00000000000a"
JULIA = "00000000-0000-0000-0000-00000000000b"
ANA_PAULA = "00000000-0000-0000-0000-00000000000c"
CARLOS = "00000000-0000-0000-0000-00000000000d"

FUNCIONARIOS = [
    {"id": ANA, "nome": "Ana Souza", "nivel": "PLENO", "ativo": True, "created_at": "2026-10-01T12:00:00Z"},
    {"id": JULIA, "nome": "Júlia Lima", "nivel": "JUNIOR", "ativo": True, "created_at": "2026-10-01T12:00:00Z"},
    {"id": ANA_PAULA, "nome": "Ana Paula Reis", "nivel": "SENIOR", "ativo": False, "created_at": "2026-09-01T12:00:00Z"},
    # Carlos entrou na quarta 04/11/2026: dias antes disso não são falta.
    {"id": CARLOS, "nome": "Carlos Melo", "nivel": "ESTAGIARIO", "ativo": True, "created_at": "2026-11-04T12:00:00Z"},
]

# Semana de segunda 02/11/2026 a domingo 08/11/2026.
APONTAMENTOS = [
    {"id": "ap1", "funcionario_id": ANA, "data": "2026-11-02", "hora_entrada": "08:00:00",
     "saida_almoco": "12:00:00", "volta_almoco": "13:00:00", "hora_saida": "17:15:00", "total_horas": "8.25"},
    {"id": "ap2", "funcionario_id": ANA, "data": "2026-11-03", "hora_entrada": "08:00:00",
     "saida_almoco": None, "volta_almoco": None, "hora_saida": "17:07:00", "total_horas": "9.12"},
    {"id": "ap3", "funcionario_id": JULIA, "data": "2026-11-02", "hora_entrada": "09:00:00",
     "saida_almoco": "12:00:00", "volta_almoco": "13:00:00", "hora_saida": "18:00:00", "total_horas": "8.00"},
]


# O que o GET /auth/eu devolve.
USUARIO_ADMIN = {"email": "admin@sapienex.com", "papel": "ADMIN", "funcionario_nome": None}
USUARIO_ANA = {"email": "ana@sapienex.com", "papel": "FUNCIONARIO", "funcionario_nome": "Ana Souza"}


class ApiFalsa:
    """Imita a ApiSapienTrack filtrando listas em memória, com as mesmas regras da API real."""

    def __init__(self, funcionarios=FUNCIONARIOS, apontamentos=APONTAMENTOS):
        self.funcionarios = funcionarios
        self.apontamentos = apontamentos
        self.buscas = []  # cada (inicio, fim) pedido à API, para conferir as fatias
        self.tokens = []  # cada token recebido em com_token

    def com_token(self, token):
        self.tokens.append(token)
        return self

    def usuario_logado(self):
        return USUARIO_ADMIN

    def listar_funcionarios(self, ativo=None):
        return [f for f in self.funcionarios if ativo is None or f["ativo"] == ativo]

    def listar_apontamentos(self, inicio, fim, funcionario_id=None):
        self.buscas.append((inicio, fim))
        return [
            ap for ap in self.apontamentos
            if inicio.isoformat() <= ap["data"] <= fim.isoformat()
            and (funcionario_id is None or ap["funcionario_id"] == funcionario_id)
        ]


@pytest.fixture
def api():
    return ApiFalsa()


# ---------------------------------------------------------------------------
# Dublê da OpenAI (Responses API)
#
# As respostas falsas imitam o formato real só no que o loop usa:
# resposta.output (lista de itens com .type) e resposta.output_text.
# ---------------------------------------------------------------------------

def mensagem(texto: str) -> SimpleNamespace:
    """Uma resposta da OpenAI só com texto (um item "message")."""
    return SimpleNamespace(output=[SimpleNamespace(type="message")], output_text=texto)


def pedido_tool(nome: str, argumentos: dict, call_id: str) -> SimpleNamespace:
    """Um item de pedido de tool, como vem em resposta.output."""
    return SimpleNamespace(
        type="function_call",
        name=nome,
        arguments=json.dumps(argumentos),  # na API real os argumentos vêm como string JSON
        call_id=call_id,
    )


def pedidos(*itens: SimpleNamespace) -> SimpleNamespace:
    """Uma resposta da OpenAI só com pedidos de tool (um ou mais), sem texto."""
    return SimpleNamespace(output=list(itens), output_text="")


class ClienteOpenAIFalso:
    """Finge ser o cliente OpenAI.

    O loop chama cliente.responses.create(...), então este objeto tem um
    atributo .responses com um create dentro. Cada chamada devolve a próxima
    resposta da fila e anota o que recebeu em .recebido.

    Se o loop chamar mais vezes do que o teste preparou, o teste quebra: é assim
    que pegamos um loop que não para quando deveria.

    Um item da fila pode ser uma exceção em vez de uma resposta: aí esta chamada
    "cai", como a OpenAI caindo no meio de um turno.
    """

    def __init__(self, *respostas: SimpleNamespace | Exception):
        self.fila = list(respostas)
        self.recebido = []  # um dict por chamada, com os argumentos recebidos
        self.responses = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        # O loop modifica o historico depois desta chamada (extend/append).
        # Guardamos uma CÓPIA de como ele estava neste momento, senão o teste
        # veria a lista já modificada. E guardamos também o objeto original,
        # para conferir que o loop mandou a mesma lista do chamador.
        self.recebido.append({**kwargs, "input_copia": list(kwargs["input"]), "input_objeto": kwargs["input"]})
        if not self.fila:
            raise AssertionError("o loop chamou a OpenAI mais vezes do que o teste preparou")
        resposta = self.fila.pop(0)
        if isinstance(resposta, Exception):
            raise resposta
        return resposta
