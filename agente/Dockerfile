FROM ghcr.io/astral-sh/uv:python3.14-bookworm-slim

WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never PYTHONUNBUFFERED=1

# Dependências antes do código: o Docker só reinstala quando o uv.lock muda.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project

COPY *.py ./

RUN useradd --no-create-home sapientrack
USER sapientrack
ENV PATH="/app/.venv/bin:$PATH"

EXPOSE 8001
CMD ["python", "-m", "uvicorn", "servidor:app", "--host", "0.0.0.0", "--port", "8001"]
