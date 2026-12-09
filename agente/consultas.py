"""As consultas do agente: a regra de negócio por trás de cada tool.

Papel deste arquivo (os "use cases" do voice-agent): recebe valores já
convertidos (date, id em texto), busca os dados na API do SapienTrack e faz as
contas. Não sabe nada de OpenAI nem de JSON: quem converte os argumentos que o
modelo mandou e transforma o resultado em texto é o handlers.py.

Toda conta de horas acontece aqui, em Decimal, para o modelo nunca precisar
somar, ordenar ou calcular de cabeça.
"""

import unicodedata
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

from api_sapientrack import ApiSapienTrack

# listar_apontamentos devolve linha por linha: até 62 dias para a resposta não ficar enorme.
MAX_DIAS_PERIODO = 62
# Resumo e faltas devolvem só totais: aceitam até 1 ano, buscando na API em fatias de 62 dias.
MAX_DIAS_RESUMO = 366

# Fuso da empresa: o banco grava created_at em UTC, mas o dia de trabalho é o de Brasília.
FUSO = ZoneInfo("America/Sao_Paulo")

# Na ordem do date.weekday(): 0 = segunda ... 6 = domingo.
DIAS_DA_SEMANA = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"]


# ---------------------------------------------------------------------------
# Erros das consultas. O handlers.py transforma cada um numa "dica" para o modelo.
# ---------------------------------------------------------------------------

class FuncionarioNaoEncontrado(Exception):
    """O funcionario_id não existe. Acontece quando o modelo copia o UUID errado."""


class PeriodoInvalido(Exception):
    """Período com a data inicial depois da final, ou maior do que a consulta aceita."""


# ---------------------------------------------------------------------------
# As 4 consultas (uma por tool)
# ---------------------------------------------------------------------------

def buscar_funcionarios(api: ApiSapienTrack, nome: str | None, ativo: bool | None) -> dict:
    funcionarios = api.listar_funcionarios(ativo)

    # A API não busca por nome, então o filtro é feito aqui.
    if nome:
        alvo = _normalizar(nome)
        funcionarios = [f for f in funcionarios if alvo in _normalizar(f["nome"])]

    return {
        "quantidade": len(funcionarios),
        "funcionarios": [
            {"id": f["id"], "nome": f["nome"], "nivel": f["nivel"], "ativo": f["ativo"]}
            for f in funcionarios
        ],
    }


def listar_apontamentos(api: ApiSapienTrack, inicio: date, fim: date, funcionario_id: str | None) -> dict:
    _validar_periodo(inicio, fim, MAX_DIAS_PERIODO)
    nomes = _nomes_por_id(api)
    _conferir_funcionario(nomes, funcionario_id)
    apontamentos = api.listar_apontamentos(inicio, fim, funcionario_id)

    return {
        "periodo": {"inicio": inicio.isoformat(), "fim": fim.isoformat()},
        "quantidade": len(apontamentos),
        # Troca o id pelo nome, encurta as horas para HH:MM e já manda o total do dia em
        # horas e minutos (achado do teste real: sem ele, o modelo convertia o decimal sozinho).
        "apontamentos": [
            {
                "data": ap["data"],
                "dia_semana": DIAS_DA_SEMANA[date.fromisoformat(ap["data"]).weekday()],
                "funcionario": nomes.get(ap["funcionario_id"], ap["funcionario_id"]),
                "entrada": _hora_curta(ap["hora_entrada"]),
                "saida_almoco": _hora_curta(ap["saida_almoco"]),
                "volta_almoco": _hora_curta(ap["volta_almoco"]),
                "saida": _hora_curta(ap["hora_saida"]),
                "total_horas": ap["total_horas"],
                "total_hhmm": _hhmm(_minutos_trabalhados(ap)),
            }
            for ap in apontamentos
        ],
    }


def resumo_horas(api: ApiSapienTrack, inicio: date, fim: date, funcionario_id: str | None) -> dict:
    _validar_periodo(inicio, fim, MAX_DIAS_RESUMO)
    nomes = _nomes_por_id(api)
    _conferir_funcionario(nomes, funcionario_id)
    apontamentos = _buscar_apontamentos(api, inicio, fim, funcionario_id)

    # Agrupa os apontamentos por funcionário.
    por_funcionario: dict[str, list[dict]] = defaultdict(list)
    for ap in apontamentos:
        por_funcionario[ap["funcionario_id"]].append(ap)

    resumos = []
    for fid, lista in por_funcionario.items():
        # Soma em Decimal (exata), nunca em float.
        total = sum((Decimal(ap["total_horas"]) for ap in lista), Decimal("0"))
        # Minutos exatos a partir dos horários, para mostrar em horas e minutos.
        minutos = sum(_minutos_trabalhados(ap) for ap in lista)
        media = (total / len(lista)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        resumos.append(
            {
                "funcionario_id": fid,
                "funcionario": nomes.get(fid, fid),
                "dias_apontados": len(lista),
                "total_horas": str(total),
                "total_hhmm": _hhmm(minutos),
                "media_horas_por_dia": str(media),
            }
        )

    # Ranking: maior total primeiro (empate desempata pelo nome), para o modelo não ordenar de cabeça.
    resumos.sort(key=lambda r: (-Decimal(r["total_horas"]), r["funcionario"]))
    ranking = [{"posicao": n, **r} for n, r in enumerate(resumos, start=1)]

    resultado = {
        "periodo": {"inicio": inicio.isoformat(), "fim": fim.isoformat()},
        "funcionarios": ranking,
        "observacao": "Lista em ordem do maior para o menor total. total_horas soma os decimais de cada dia "
        "(igual à tela); total_hhmm usa os minutos exatos e pode diferir por arredondamento.",
    }
    # Total da equipe somado aqui (Decimal), para o modelo não precisar somar.
    if len(ranking) > 1:
        resultado["total_geral_horas"] = str(sum((Decimal(r["total_horas"]) for r in ranking), Decimal("0")))
        resultado["total_geral_hhmm"] = _hhmm(sum(_minutos_trabalhados(ap) for ap in apontamentos))
    return resultado


def dias_sem_apontamento(
    api: ApiSapienTrack, inicio: date, fim: date, funcionario_id: str | None, hoje: date
) -> dict:
    _validar_periodo(inicio, fim, MAX_DIAS_RESUMO)

    # Não cobra dias que ainda não chegaram.
    limite = min(fim, hoje)
    if limite < inicio:
        return {"periodo": {"inicio": inicio.isoformat(), "fim": fim.isoformat()}, "funcionarios": [],
                "observacao": "O período está todo no futuro."}

    # Um funcionário específico (mesmo inativo) ou todos os ativos.
    if funcionario_id:
        funcionarios = [f for f in api.listar_funcionarios() if f["id"] == funcionario_id]
        if not funcionarios:
            raise FuncionarioNaoEncontrado(f"Nenhum funcionário com o id {funcionario_id}.")
    else:
        funcionarios = api.listar_funcionarios(ativo=True)

    # Conjunto (funcionário, data) de quem apontou, para consulta rápida.
    apontados = {(ap["funcionario_id"], ap["data"]) for ap in _buscar_apontamentos(api, inicio, limite, funcionario_id)}

    # Só segunda a sexta (weekday 0 a 4).
    dias_uteis = [d for d in _dias_entre(inicio, limite) if d.weekday() < 5]

    resultado = []
    for f in funcionarios:
        # Dias antes do cadastro não contam como falta. created_at vem em UTC: converte para Brasília.
        cadastro = datetime.fromisoformat(f["created_at"]).astimezone(FUSO).date()
        faltando = [
            d.isoformat() for d in dias_uteis
            if d >= cadastro and (f["id"], d.isoformat()) not in apontados
        ]
        if faltando:
            resultado.append({"funcionario": f["nome"], "quantidade": len(faltando), "dias": faltando})

    resultado.sort(key=lambda r: r["funcionario"])
    return {
        "periodo": {"inicio": inicio.isoformat(), "fim": limite.isoformat()},
        "funcionarios": resultado,
        "observacao": "Feriados não são considerados.",
    }


# ---------------------------------------------------------------------------
# Validações e funções auxiliares
# ---------------------------------------------------------------------------

def _validar_periodo(inicio: date, fim: date, max_dias: int) -> None:
    # Barra períodos invertidos ou longos demais para a consulta.
    if inicio > fim:
        raise PeriodoInvalido("A data inicial é depois da final.")
    if (fim - inicio).days + 1 > max_dias:
        raise PeriodoInvalido(f"Período maior que {max_dias} dias.")


def _conferir_funcionario(nomes: dict[str, str], funcionario_id: str | None) -> None:
    # Sem esta conferência, um id que não existe devolveria uma lista vazia, e o modelo
    # responderia "não há registros" em vez de perceber que errou o id.
    if funcionario_id and funcionario_id not in nomes:
        raise FuncionarioNaoEncontrado(f"Nenhum funcionário com o id {funcionario_id}.")


def _buscar_apontamentos(api: ApiSapienTrack, inicio: date, fim: date, funcionario_id: str | None) -> list[dict]:
    # A API não pagina: para períodos longos busca em fatias de até 62 dias e junta tudo.
    apontamentos: list[dict] = []
    fatia_inicio = inicio
    while fatia_inicio <= fim:
        fatia_fim = min(fim, fatia_inicio + timedelta(days=MAX_DIAS_PERIODO - 1))
        apontamentos += api.listar_apontamentos(fatia_inicio, fatia_fim, funcionario_id)
        fatia_inicio = fatia_fim + timedelta(days=1)
    return apontamentos


def _nomes_por_id(api: ApiSapienTrack) -> dict[str, str]:
    # Inclui inativos, para apontamentos antigos ainda mostrarem o nome.
    return {f["id"]: f["nome"] for f in api.listar_funcionarios()}


def _normalizar(texto: str) -> str:
    # "Júlia" e "julia" viram o mesmo texto: sem acento e em minúsculas.
    sem_acento = unicodedata.normalize("NFKD", texto)
    return "".join(c for c in sem_acento if not unicodedata.combining(c)).casefold().strip()


def _em_minutos(hora: str) -> int:
    # "08:30:00" -> 510. Segundos são ignorados, como no backend.
    return int(hora[:2]) * 60 + int(hora[3:5])


def _minutos_trabalhados(ap: dict) -> int:
    # Saída menos entrada, menos o almoço quando existe.
    minutos = _em_minutos(ap["hora_saida"]) - _em_minutos(ap["hora_entrada"])
    if ap["saida_almoco"] and ap["volta_almoco"]:
        minutos -= _em_minutos(ap["volta_almoco"]) - _em_minutos(ap["saida_almoco"])
    return minutos


def _hhmm(minutos: int) -> str:
    # 9165 -> "152h45"
    return f"{minutos // 60}h{minutos % 60:02d}"


def _hora_curta(hora: str | None) -> str | None:
    # "08:00:00" -> "08:00"; None continua None.
    return hora[:5] if hora else None


def _dias_entre(inicio: date, fim: date) -> list[date]:
    # Todos os dias de inicio até fim, inclusive.
    return [inicio + timedelta(days=n) for n in range((fim - inicio).days + 1)]
