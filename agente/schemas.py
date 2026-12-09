"""O "cardápio" de tools que o modelo enxerga (formato da Responses API da OpenAI).

O modelo não lê o nosso código: ele decide QUAL tool chamar, QUANDO e com
QUAIS argumentos só lendo os textos daqui. Por isso cada descrição responde:
1. o que a tool faz;
2. quando usar (e quando NÃO usar);
3. o que precisa acontecer antes;
4. o que volta e o que fazer com isso.

As regras de uso de cada tool moram aqui, e não no prompt.py: uma regra, um
lugar só. Esses textos vão em TODA chamada à API (custam tokens): completos,
sem enrolar.

strict=True: a OpenAI garante que os argumentos sigam o schema. No modo strict
todo campo é obrigatório; campo opcional = aceitar null.

Os "name" daqui têm que ser idênticos às chaves de HANDLERS em handlers.py.
"""

from consultas import MAX_DIAS_PERIODO, MAX_DIAS_RESUMO

# Textos repetidos em mais de uma tool ficam numa constante só:
# se mudar, muda em todas.
INICIO_DESCRICAO = (
    "Data inicial, inclusiva, no formato AAAA-MM-DD. Para 'ontem', 'esta semana' ou "
    "'este período', calcule a partir da data de hoje informada nas instruções."
)

FIM_DESCRICAO = "Data final, inclusiva, no formato AAAA-MM-DD."

FUNCIONARIO_ID_DESCRICAO = (
    "id do funcionário, exatamente como veio de buscar_funcionarios. null = todos."
)

ANTES_PESSOA = (
    "Se o usuário citar uma pessoa, chame buscar_funcionarios antes para obter o funcionario_id. "
)

# Os três campos de período, iguais em listar_apontamentos, resumo_horas e dias_sem_apontamento.
PERIODO_PROPRIEDADES = {
    "inicio": {"type": "string", "description": INICIO_DESCRICAO},
    "fim": {"type": "string", "description": FIM_DESCRICAO},
    "funcionario_id": {"type": ["string", "null"], "description": FUNCIONARIO_ID_DESCRICAO},
}

TOOLS = [
    {
        "type": "function",
        "name": "buscar_funcionarios",
        "strict": True,
        "description": (
            # 1. o que faz
            "Procura funcionários pelo nome e devolve id, nome, nível e se está ativo. "
            # 2. quando usar
            "Use sempre que o usuário citar uma pessoa, para descobrir o id que as outras tools "
            "pedem, e quando ele perguntar quem está cadastrado. "
            # 4. o que volta e o que fazer com isso
            "Se vier mais de uma pessoa com o nome citado, pergunte qual é antes de continuar. "
            "Se não vier nenhuma, diga isso ao usuário. "
            "Ao listar funcionários para o usuário, marque quem está inativo, por exemplo 'Ric (inativo)'."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "nome": {
                    "type": ["string", "null"],
                    "description": "Parte do nome, sem diferenciar maiúsculas e acentos. null = todos.",
                },
                "ativo": {
                    "type": ["boolean", "null"],
                    "description": "true = só ativos, false = só inativos, null = todos.",
                },
            },
            "required": ["nome", "ativo"],
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "listar_apontamentos",
        "strict": True,
        "description": (
            # 1. o que faz
            "Lista os apontamentos dia a dia (entrada, almoço, saída e total do dia) de um período "
            f"de até {MAX_DIAS_PERIODO} dias. "
            # 2. quando usar e quando não
            "Use quando o usuário quiser ver os horários de cada dia. Para totais, médias ou rankings "
            "não use esta: use resumo_horas. "
            # 3. o que precisa acontecer antes
            + ANTES_PESSOA +
            # 4. o que volta e o que fazer com isso
            "Devolve uma linha por dia e por funcionário, já com o nome, o dia da semana e os horários em HH:MM. "
            "Para o total do dia, mostre total_hhmm; não converta o decimal por conta própria."
        ),
        "parameters": {
            "type": "object",
            "properties": PERIODO_PROPRIEDADES,
            "required": ["inicio", "fim", "funcionario_id"],
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "resumo_horas",
        "strict": True,
        "description": (
            # 1. o que faz
            f"Soma as horas trabalhadas por funcionário num período de até {MAX_DIAS_RESUMO} dias: "
            "dias apontados, total, média por dia e posição no ranking, mais o total geral da equipe. "
            # 2. quando usar
            "Use sempre esta tool para totais, médias e rankings ('quem mais', 'quem menos'). "
            "Nunca some, ordene ou calcule horas por conta própria. Para período longo, faça UMA "
            "chamada com o período inteiro, sem pedir permissão ao usuário, e nunca some resultados "
            "de chamadas diferentes. "
            # 3. o que precisa acontecer antes
            + ANTES_PESSOA +
            # 4. o que volta e o que fazer com isso
            "Devolve a lista já em ordem do maior para o menor total. Ao mostrar um total, use "
            "total_hhmm e coloque o decimal entre parênteses, por exemplo '95h30 (95,49 h)'."
        ),
        "parameters": {
            "type": "object",
            "properties": PERIODO_PROPRIEDADES,
            "required": ["inicio", "fim", "funcionario_id"],
            "additionalProperties": False,
        },
    },
    {
        "type": "function",
        "name": "dias_sem_apontamento",
        "strict": True,
        "description": (
            # 1. o que faz
            "Lista, por funcionário, os dias de segunda a sexta sem apontamento num período de até "
            f"{MAX_DIAS_RESUMO} dias. Dias futuros e dias antes do cadastro do funcionário são ignorados. "
            # 2. quando usar
            "Use para perguntas como 'quem não apontou ontem?' ou 'quais dias a Ana deixou de apontar?'. "
            "Sem funcionario_id, olha só os funcionários ativos. "
            # 3. o que precisa acontecer antes
            + ANTES_PESSOA +
            # 4. o que volta e o que fazer com isso
            "Não conhece feriados: ao responder, sempre avise o usuário que feriados não foram considerados."
        ),
        "parameters": {
            "type": "object",
            "properties": PERIODO_PROPRIEDADES,
            "required": ["inicio", "fim", "funcionario_id"],
            "additionalProperties": False,
        },
    },
]
