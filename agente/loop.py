"""O loop do agente: um turno da conversa com a OpenAI.

A cada pergunta do usuário ele:
1. manda para a OpenAI as instruções (prompt.py), o cardápio de tools
   (schemas.py) e o histórico inteiro da conversa;
2. se o modelo pedir tools (itens "function_call"), executa cada pedido com
   executar_tool (handlers.py) e devolve o resultado como "function_call_output",
   com o mesmo call_id do pedido;
3. repete até o modelo responder em texto, ou até MAX_VOLTAS voltas (o
   "disjuntor": sem ele, um modelo preso pedindo tools gastaria para sempre).

A OpenAI não lembra de nada entre chamadas: a memória é a lista `historico`,
que este loop modifica no lugar (extend/append) e que o chamador reaproveita
pergunta após pergunta.

O loop não conhece handlers, consultas nem a API: só o executar_tool. E recebe
cliente, modelo, api e "hoje" prontos de fora, para poder ser testado com um
cliente falso, sem gastar com a OpenAI.

O registro das tools: o chamador pode entregar uma lista `tool_log`, e o loop
anota nela cada tool executada (nome, argumentos e resultado). O servidor usa
para mostrar na tela o que foi consultado; o terminal, para imprimir. É uma
lista entregue ANTES do turno, e não um valor de retorno, porque se a OpenAI
cair no meio do turno o responder estoura sem chegar ao return, e o que já foi
executado precisa continuar anotado.

LGPD: as chamadas vão com store=False, então a OpenAI não guarda as respostas.
Não faz falta: o historico inteiro vai em toda chamada. Como nada fica guardado
lá, os itens de raciocínio ("reasoning") do modelo só podem voltar no histórico
se vierem criptografados dentro do próprio item: é para isso o include.
"""

from datetime import date

from openai import OpenAI

from api_sapientrack import ApiSapienTrack
from handlers import executar_tool
from prompt import montar_instrucoes
from schemas import TOOLS

MAX_VOLTAS = 8
RESPOSTA_PADRAO = "Desculpe, não consegui concluir a consulta. Tente uma pergunta mais específica."


def responder(
    cliente: OpenAI,
    modelo: str,
    api: ApiSapienTrack,
    historico: list,
    hoje: date,
    tool_log: list | None = None,
    usuario: dict | None = None,
) -> str:
    """Um turno: recebe o historico já com a pergunta nova do usuário e devolve o
    texto da resposta. O historico sai daqui maior (pedidos e resultados de tool,
    e a resposta do modelo).

    tool_log é opcional. Se vier uma lista (o chamador cria uma nova a cada
    pergunta), o loop acrescenta nela, no lugar, como faz com o historico, um
    dict por tool executada:
        {"nome": "resumo_horas",
         "argumentos": '{"inicio": "2026-11-20", ...}',  # a string que veio da OpenAI
         "resultado": '{"periodo": ...}'}                # a string que o executar_tool devolveu

    usuario é quem está perguntando (GET /auth/eu); vai para as instruções do modelo.
    """

    instrucoes = montar_instrucoes(hoje, usuario)

    for _ in range(MAX_VOLTAS):
        resposta = cliente.responses.create(
            model=modelo,
            instructions=instrucoes,
            input=historico,
            tools=TOOLS,
            store=False,  # LGPD: a OpenAI não guarda esta resposta (ver o docstring do módulo)
            include=["reasoning.encrypted_content"],
        )
        # Tudo o que o modelo produziu entra na memória, inclusive os pedidos:
        # a OpenAI recusa um function_call_output sem o function_call do mesmo call_id.
        historico.extend(resposta.output)

        pedidos = []  # os pedidos DESTA volta (começa vazia a cada volta)

        for item in resposta.output:
            if item.type == "function_call":
                pedidos.append(item)

                resultado = executar_tool(api, item.name, item.arguments, hoje)

                # Anota logo depois de executar, e não no fim do turno: se a volta
                # seguinte cair, o que já rodou continua na lista do chamador.
                if tool_log is not None:
                    tool_log.append({"nome": item.name, "argumentos": item.arguments, "resultado": resultado})

                historico.append(
                    {
                        "type": "function_call_output",
                        "call_id": item.call_id,
                        "output": resultado,
                    }
                )

        if not pedidos:
            # O texto vem "" quando a resposta não tem texto (ex.: o modelo recusou
            # ou foi cortado). Em vez de devolver nada, usa a resposta padrão.
            return texto_final(resposta) or RESPOSTA_PADRAO

    # Chegou aqui = nenhuma volta deu return: estourou o limite de voltas.
    return RESPOSTA_PADRAO


def texto_final(resposta) -> str:
    """O texto da resposta final, sem os comentários intermediários do modelo.

    O gpt-5.4-mini às vezes manda a mesma fala duas vezes, em duas mensagens:
    uma com phase "commentary" (comentário enquanto trabalha) e outra com phase
    "final_answer". O output_text do SDK junta TODAS as mensagens, e a resposta
    sairia duplicada (achado do teste real). Por isso pegamos só as mensagens
    "final_answer"; se nenhuma vier marcada (modelo sem phase), vale o output_text.
    """
    partes = [
        parte.text
        for item in resposta.output
        if item.type == "message" and getattr(item, "phase", None) == "final_answer"
        for parte in item.content
        if parte.type == "output_text"
    ]
    return "".join(partes) or resposta.output_text
