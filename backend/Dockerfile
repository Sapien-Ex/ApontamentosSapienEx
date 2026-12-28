FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1

# Dependências antes do código: o Docker só reinstala quando o uv.lock muda.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

COPY alembic.ini ./
COPY migrations ./migrations
COPY app ./app

# Se alguém invadir a API, não cai no container como root.
RUN useradd --no-create-home sapientrack
USER sapientrack
ENV PATH="/app/.venv/bin:$PATH"

EXPOSE 8000
# Aplica as migrations e sobe a API. Um processo só (sem --workers): o bloqueio de
# login fica na memória e não é compartilhado entre processos.
CMD ["sh", "-c", "python -m alembic upgrade head && exec python -m uvicorn app.main:app --host 0.0.0.0 --port 8000"]
