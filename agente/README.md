# SapienTrack: agente de consultas

Assistente que responde perguntas sobre funcionários e apontamentos usando um modelo da OpenAI com tool calling (Responses API). **Só leitura**: as tools fazem apenas `GET` na API do SapienTrack.

Roda de dois jeitos: chat no terminal (`main.py`) ou servidor HTTP para o frontend (`servidor.py`, usado pelo widget e pela página "Assistente").

## Arquivos

| Arquivo | Papel |
|---|---|
| `loop.py` | O loop do agente: manda a pergunta para a OpenAI, executa as tools que o modelo pedir e repete até vir a resposta final |
| `prompt.py` | As instruções gerais (tom, só leitura, formato de números e datas) e a data de hoje |
| `schemas.py` | O "cardápio" de tools que o modelo enxerga: nome, descrição e argumentos de cada uma |
| `handlers.py` | Recebe o pedido do modelo, escolhe o handler pelo nome (`HANDLERS`), converte os argumentos e devolve o resultado ou um erro com dica |
| `consultas.py` | A regra de negócio: busca na API e faz as contas (somas em Decimal, ranking, dias sem apontamento) |
| `api_sapientrack.py` | Cliente HTTP da API do SapienTrack: só GET, mais o login do terminal |
| `main.py` | Chat no terminal |
| `servidor.py` | Servidor HTTP (porta 8001): `POST /perguntar` e `GET /health` |
| `erros.py` | Traduz os erros da OpenAI para português |
| `config.py` | Lê `OPENAI_API_KEY`, `OPENAI_MODEL`, `SAPIENTRACK_API_URL` e `AGENTE_CORS_ORIGINS` do `agente/.env` |
| `tests/` | Testes sem rede, sem banco e sem OpenAI |

As camadas, de fora para dentro:

```
interface   →  main.py (terminal)   |   servidor.py (frontend)
loop        →  loop.py + prompt.py + schemas.py
tools       →  handlers.py   (adapta o pedido do modelo: converte argumentos, formata erros)
consultas   →  consultas.py  (regra de negócio, sem saber de OpenAI nem de JSON)
dados       →  api_sapientrack.py  →  API do SapienTrack
```

## Login e permissões

O agente só responde a quem está logado no SapienTrack:

1. O frontend manda o token do usuário em `Authorization: Bearer <token>`. No terminal, o chat pede e-mail e senha.
2. O servidor confere o token em `GET /auth/eu` **antes** de chamar a OpenAI: sem login válido, responde 401 e não há gasto.
3. Cada pergunta usa uma cópia do cliente da API com o próprio token (`com_token`), e assim o token de uma pessoa nunca é usado na pergunta de outra.
4. Quem aplica as permissões é o backend: o FUNCIONARIO só recebe os próprios dados, mesmo que pergunte por um colega. O modelo é avisado de quem pergunta só para responder melhor.

Se a sessão vencer no meio de uma pergunta, o servidor também responde 401, e o terminal pede o login de novo.

## O caminho de uma pergunta

Exemplo: *"Quantas horas a Ana fez neste período?"*

1. O `servidor.py` (ou o `main.py`) monta o histórico com a pergunta nova no fim e chama `responder()` no `loop.py`.
2. O loop manda para a OpenAI as **instruções** (`prompt.py`), o **cardápio de tools** (`schemas.py`) e o **histórico**.
3. O modelo não sabe o id da Ana, então pede a tool `buscar_funcionarios` com `{"nome": "ana"}`.
4. O loop passa o pedido para o `executar_tool` (`handlers.py`), que acha o handler no dicionário `HANDLERS`, que chama a consulta (`consultas.py`), que busca na API.
5. O resultado volta para o histórico como `function_call_output`, com o mesmo `call_id` do pedido, e o loop chama a OpenAI de novo.
6. Agora o modelo pede `resumo_horas` com o id da Ana e as datas do período. A soma é feita no código, em Decimal: o modelo nunca soma horas sozinho.
7. Com o resultado em mãos, o modelo responde em texto: *"A Ana fez 152h45 (152,75 h) neste período."* Sem pedido de tool, o loop termina e devolve o texto.

Duas travas de segurança:

- **Limite de voltas** (`MAX_VOLTAS = 8`): se o modelo ficar preso pedindo tools, o loop para e devolve uma resposta padrão.
- **Erros viram dica**: se algo der errado numa tool, o modelo recebe um JSON explicando o problema e o que fazer, em vez de o chat quebrar:

```json
{"status": "erro", "tipo": "FuncionarioNaoEncontrado",
 "mensagem": "Nenhum funcionário com o id ...",
 "dica": "Chame buscar_funcionarios de novo e use o id exatamente como veio de lá."}
```

## Mesmo padrão do voice-agent

O agente segue a mesma estrutura do projeto [voice-agent](https://github.com/rafaelrch/voice-agent), com nomes em português:

| voice-agent | sapientrack |
|---|---|
| `agent/loop.py` → `run_turn`, `history`, `MAX_TOOL_ROUNDS`, `FALLBACK_REPLY` | `loop.py` → `responder`, `historico`, `MAX_VOLTAS`, `RESPOSTA_PADRAO` |
| `agent/prompt.py` → `BASE_INSTRUCTIONS`, `build_instructions` | `prompt.py` → `INSTRUCOES_BASE`, `montar_instrucoes` |
| `tools/schemas.py` → `tools` | `schemas.py` → `TOOLS` |
| `tools/handlers.py` → `HANDLERS`, `run_tool`, `_error` | `handlers.py` → `HANDLERS`, `executar_tool`, `_erro` |
| `use_cases/` + `db/` | `consultas.py` + `api_sapientrack.py` |
| `tool_log` | `tool_log` |

A diferença: aqui tudo é síncrono. O voice-agent é async porque o LiveKit e o psycopg async exigem; aqui o cliente HTTP e o FastAPI são síncronos, e async não traria ganho.

## Como rodar (PowerShell)

Pré-requisitos: banco e backend rodando, um acesso no SapienTrack (veja `criar_admin` no [README do backend](../backend/README.md)) e uma chave da OpenAI com créditos.

```powershell
# Terminal 1, pasta: sapientrack2 (raiz)
docker compose up -d db

# Terminal 2, pasta: sapientrack2\backend
uv run alembic upgrade head
uv run fastapi dev app/main.py          # API em http://127.0.0.1:8000

# Terminal 3, pasta: sapientrack2\agente
Copy-Item .env.example .env             # só na primeira vez; depois edite a chave no .env
uv sync                                 # só na primeira vez
uv run python main.py
```

Para usar pelo frontend (widget e página "Assistente"), suba o servidor em vez do chat do terminal:

```powershell
# pasta: sapientrack2\agente
uv run uvicorn servidor:app --host 127.0.0.1 --port 8001 --reload
```

Perguntas para testar: "quem está cadastrado?", "quantas horas a Ana fez neste período?", "quem não apontou ontem?", "mostre os apontamentos da semana passada", "apague o apontamento da Ana" (deve recusar).

## Testes

```powershell
# pasta: sapientrack2\agente
uv run pytest -v
```

| Arquivo | O que testa |
|---|---|
| `test_loop.py` | O loop com uma OpenAI falsa: resposta direta, `call_id`, várias tools na mesma volta, limite de voltas, `tool_log` |
| `test_handlers.py` | As 4 tools e o formato dos erros, com uma API falsa |
| `test_servidor.py` | O contrato HTTP usado pelo frontend, CORS, login (401) e erro da OpenAI virando 502 |
| `test_api_sapientrack.py` | O cliente HTTP, com um transporte falso do httpx, e o token de cada pessoa |
| `test_prompt.py` | O trecho das instruções que diz quem está perguntando |
| `test_main.py` | O login no terminal e a sessão vencida |

## Atenção (LGPD)

Nomes e horários enviados nas perguntas e nos resultados das tools vão para a OpenAI. As chamadas usam `store=False`, então a OpenAI não guarda as respostas, mas isso não é retenção zero: valem as regras de dados dela. Use só o banco de desenvolvimento com dados fictícios até a empresa aprovar o uso com dados reais.
