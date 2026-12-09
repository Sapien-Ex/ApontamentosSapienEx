"""A ponte entre o pedido do modelo e as consultas.

O modelo pede uma tool pelo nome, com os argumentos numa STRING JSON.
executar_tool acha o handler certo no dicionário HANDLERS; o handler converte
os argumentos (texto -> date, id) e chama a consulta em consultas.py.

A resposta volta SEMPRE como string JSON, de sucesso ou de erro conhecido.
Erro não derruba o chat: vira um JSON com uma "dica" do que o modelo deve fazer
agora, e é assim que ele se corrige sozinho em vez de travar ou inventar.

As chaves de HANDLERS têm que ser idênticas aos "name" de schemas.py.
"""

import json
import uuid
from datetime import date
from typing import Any

from api_sapientrack import ApiSapienTrack, ErroApi
from consultas import (
    FuncionarioNaoEncontrado,
    PeriodoInvalido,
    buscar_funcionarios,
    dias_sem_apontamento,
    listar_apontamentos,
    resumo_horas,
)


# ---------------------------------------------------------------------------
# Conversão dos argumentos (o modelo manda tudo como texto)
# ---------------------------------------------------------------------------

def ler_data(texto: str) -> date:
    try:
        return date.fromisoformat(texto)
    except (TypeError, ValueError):
        raise ValueError(f"Data inválida: {texto!r}. Use o formato AAAA-MM-DD.") from None


def ler_funcionario_id(valor: str | None) -> str | None:
    # null ou vazio significa "todos"; texto precisa ser um UUID válido.
    if not valor:
        return None
    try:
        return str(uuid.UUID(valor))
    except ValueError:
        raise ValueError(f"funcionario_id inválido: {valor!r}.") from None


# ---------------------------------------------------------------------------
# Um handler por tool: converte os argumentos e chama a consulta
# ---------------------------------------------------------------------------

def handle_buscar_funcionarios(api: ApiSapienTrack, args: dict[str, Any], hoje: date) -> dict[str, Any]:
    return buscar_funcionarios(api, nome=args["nome"], ativo=args["ativo"])


def handle_listar_apontamentos(api: ApiSapienTrack, args: dict[str, Any], hoje: date) -> dict[str, Any]:
    return listar_apontamentos(
        api,
        inicio=ler_data(args["inicio"]),
        fim=ler_data(args["fim"]),
        funcionario_id=ler_funcionario_id(args["funcionario_id"]),
    )


def handle_resumo_horas(api: ApiSapienTrack, args: dict[str, Any], hoje: date) -> dict[str, Any]:
    return resumo_horas(
        api,
        inicio=ler_data(args["inicio"]),
        fim=ler_data(args["fim"]),
        funcionario_id=ler_funcionario_id(args["funcionario_id"]),
    )


def handle_dias_sem_apontamento(api: ApiSapienTrack, args: dict[str, Any], hoje: date) -> dict[str, Any]:
    return dias_sem_apontamento(
        api,
        inicio=ler_data(args["inicio"]),
        fim=ler_data(args["fim"]),
        funcionario_id=ler_funcionario_id(args["funcionario_id"]),
        hoje=hoje,
    )


HANDLERS = {
    "buscar_funcionarios": handle_buscar_funcionarios,
    "listar_apontamentos": handle_listar_apontamentos,
    "resumo_horas": handle_resumo_horas,
    "dias_sem_apontamento": handle_dias_sem_apontamento,
}


# ---------------------------------------------------------------------------
# Execução
# ---------------------------------------------------------------------------

def _erro(tipo: str, mensagem: str, dica: str, **extra: Any) -> str:
    """Monta a resposta de erro, sempre no mesmo formato, já como string JSON.

    - mensagem: o que deu errado.
    - dica: o que o modelo deve fazer agora. É isso que transforma um erro
      num próximo passo, em vez de o modelo travar ou inventar.
    """
    payload = {"status": "erro", "tipo": tipo, "mensagem": mensagem, "dica": dica, **extra}
    return json.dumps(payload, ensure_ascii=False)


def executar_tool(api: ApiSapienTrack, nome_tool: str, argumentos: str, hoje: date) -> str:
    """Executa a tool que o modelo pediu e devolve o resultado como string JSON.

    - nome_tool: o "name" que veio no function_call da OpenAI.
    - argumentos: os argumentos como a OpenAI manda, uma STRING JSON.
    - hoje: a data de hoje em Brasília (dias_sem_apontamento não cobra dias futuros).
    - Devolve SEMPRE uma string JSON. É ela que volta para o modelo no function_call_output.
    """
    handler = HANDLERS.get(nome_tool)

    if handler is None:
        return _erro(
            "ToolNaoExiste",
            f"A tool '{nome_tool}' não existe.",
            "Use apenas as tools da lista tools_disponiveis.",
            tools_disponiveis=list(HANDLERS),
        )

    try:
        args = json.loads(argumentos)
        resultado = handler(api, args, hoje)

    except FuncionarioNaoEncontrado as erro:
        return _erro(
            "FuncionarioNaoEncontrado",
            str(erro),
            "Chame buscar_funcionarios de novo e use o id exatamente como veio de lá.",
        )

    except PeriodoInvalido as erro:
        # Achado do teste real: com uma dica vaga, para um pedido de mais de 1 ano o modelo
        # ofereceu "fazer em partes e consolidar", o que o obrigaria a somar horas de cabeça.
        return _erro(
            "PeriodoInvalido",
            str(erro),
            "Corrija o período: a data inicial vem antes da final. listar_apontamentos aceita até "
            "62 dias: para mais, faça uma chamada por trecho de até 62 dias, ou use resumo_horas se "
            "o usuário quer só totais. resumo_horas e dias_sem_apontamento aceitam até 366 dias: se "
            "o usuário pediu mais que isso, não divida nem some chamadas; explique o limite e "
            "ofereça consultar o último ano ou um período menor.",
        )

    except ErroApi as erro:
        return _erro(
            "ErroApi",
            str(erro),
            "Não tente de novo agora. Explique ao usuário, em linguagem simples, que o SapienTrack "
            "não respondeu como esperado e peça para tentar mais tarde.",
        )

    except ValueError as erro:
        # Cai aqui: data fora do formato, id que não é UUID e JSON quebrado
        # (JSONDecodeError é filho de ValueError).
        return _erro(
            "ArgumentoInvalido",
            str(erro),
            "Corrija o argumento e tente de novo. Datas: AAAA-MM-DD. "
            "funcionario_id: o id que veio de buscar_funcionarios, ou null para todos.",
        )

    # ensure_ascii=False mantém acentos legíveis no JSON.
    return json.dumps(resultado, ensure_ascii=False)
