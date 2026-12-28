# SapienTrack: backend

API de funcionários e apontamentos de horas, com login e permissões por papel. FastAPI, SQLAlchemy, Alembic e PostgreSQL 17.

## Pré-requisitos

- [uv](https://docs.astral.sh/uv/) (instala sozinho o Python 3.14)
- Docker, para o banco

## Como subir

Os comandos são para o PowerShell.

**1. Configuração e banco**, na raiz do repositório:

```powershell
Copy-Item .env.example .env
```

Edite o `.env`: troque usuário, senha e nomes dos bancos, e gere o `JWT_SECRET` com o comando que está no próprio arquivo. Depois:

```powershell
docker compose up -d --wait db
```

**2. Dependências, tabelas e API**, dentro de `backend/`:

```powershell
uv sync
uv run python -m alembic upgrade head
uv run python -m app.criar_admin
uv run python -m fastapi dev app/main.py
```

O `criar_admin` pede e-mail e senha e cria o primeiro administrador. Só é necessário uma vez: os outros acessos são criados por ele na tela **Usuários**.

A API sobe em http://127.0.0.1:8000 e a documentação interativa (Swagger) em http://127.0.0.1:8000/docs. Para testar as rotas, clique em **Authorize** e use o e-mail no campo `username`.

> Os comandos usam `python -m` porque, em algumas máquinas, o Windows bloqueia os executáveis da `.venv` (erro 4551).

## Variáveis de ambiente

Ficam no `.env` da raiz do repositório.

| Variável | Para que serve |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Criam o usuário e o banco na primeira subida do container |
| `DATABASE_URL` | Conexão da API com o banco |
| `TEST_DATABASE_URL` | Banco dos testes; o nome precisa terminar em `_test` |
| `JWT_SECRET` | Chave que assina os tokens (mínimo de 32 caracteres) |
| `JWT_EXPIRACAO_MINUTOS` | Validade do token (padrão: 480, ou seja, 8 horas) |
| `CORS_ORIGINS` | Endereços do frontend que podem chamar a API |
| `SQL_ECHO` | `True` mostra no terminal todo SQL executado (padrão: `False`) |

## Login e permissões

`POST /auth/login` recebe e-mail e senha e devolve um token, que vai no cabeçalho `Authorization: Bearer <token>` das outras chamadas. Só `/health` e `/auth/login` funcionam sem ele.

| Rota | ADMIN | FUNCIONARIO |
|---|---|---|
| `GET /auth/eu`, `POST /auth/trocar-senha` | sim | sim |
| `/usuarios` | tudo | não |
| `GET /funcionarios` | todos | só ele mesmo |
| `POST`, `PATCH` e `DELETE /funcionarios`, `POST /funcionarios/{id}/reativar` | sim | não |
| `/apontamentos` | todos | ver, lançar, editar e excluir só os próprios |

- **401:** sem token, token vencido ou acesso desativado. É preciso fazer login de novo.
- **403:** o login é válido, mas a pessoa não tem permissão. O próprio login também responde 403 se o acesso estiver desativado.
- **429 no login:** depois de 5 senhas erradas, o e-mail fica bloqueado por 15 minutos (o cabeçalho `Retry-After` diz quantos segundos faltam). Redefinir a senha em `PATCH /usuarios/{id}` libera na hora. A contagem fica na memória da API: reiniciar zera, e é por isso que ela deve rodar com **um processo só** (sem `--workers`).
- O login responde igual, e no mesmo tempo, para senha errada e para e-mail que não existe.
- `DELETE /funcionarios/{id}` não apaga: desativa o funcionário e o acesso dele, e o token para de valer na hora.
- `POST /funcionarios/{id}/reativar` reativa só o funcionário. O acesso dele é reativado à parte, em `PATCH /usuarios/{id}`.
- Trocar a senha não derruba os tokens já emitidos: eles valem até vencer.

## Testes

Usam um banco separado, no mesmo container. Crie-o uma vez, na raiz do repositório, com o mesmo nome que está em `TEST_DATABASE_URL`:

```powershell
docker compose exec db sh -c 'createdb -U $POSTGRES_USER nome_do_banco_test'
```

Depois, dentro de `backend/`:

```powershell
uv run python -m pytest
```

**O banco de teste é apagado e recriado a cada execução**, com as migrations reais. Por segurança, os testes não rodam se `TEST_DATABASE_URL` estiver vazia, apontar para o banco de desenvolvimento ou não terminar em `_test`. Cada teste roda numa transação desfeita no fim, então um não interfere no outro. Não rode duas execuções ao mesmo tempo.

Lint e formatação:

```powershell
uv run python -m ruff check .
uv run python -m ruff format .
```

## Organização

| Pasta | Papel |
|---|---|
| `app/api/routes/` | Rotas: recebem o pedido e conferem a permissão |
| `app/api/autenticacao.py` | Descobre quem está logado e o que pode acessar |
| `app/services/` | Regras de negócio e acesso ao banco |
| `app/schemas/` | Formato e validação do que entra e sai (Pydantic) |
| `app/models/` | Tabelas (SQLAlchemy) |
| `app/core/` | Configuração, conexão com o banco, senha e token |
| `migrations/` | Histórico das mudanças nas tabelas (Alembic) |
| `tests/` | Testes automáticos |
