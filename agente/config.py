"""Configuração do agente, lida do arquivo agente/.env e das variáveis de ambiente."""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

# Caminho do .env desta pasta (agente/.env), independente de onde o comando foi rodado.
_ARQUIVO_ENV = Path(__file__).resolve().parent / ".env"

# Modelo barato da OpenAI usado quando OPENAI_MODEL não for informado.
MODELO_PADRAO = "gpt-5.4-mini"


@dataclass(frozen=True)
class Configuracao:
    openai_api_key: str
    modelo: str
    api_url: str


def origens_cors() -> list[str]:
    # Endereços do frontend que podem chamar o servidor do agente pelo navegador.
    load_dotenv(_ARQUIVO_ENV, override=False)
    # Variável ausente ou vazia: libera só o Vite em desenvolvimento.
    texto = os.getenv("AGENTE_CORS_ORIGINS") or "http://localhost:5173"
    return [origem.strip().rstrip("/") for origem in texto.split(",") if origem.strip()]


def carregar_configuracao() -> Configuracao:
    # Variável já definida no sistema tem prioridade sobre o .env.
    load_dotenv(_ARQUIVO_ENV, override=False)

    chave = os.getenv("OPENAI_API_KEY", "").strip()
    if not chave:
        raise RuntimeError(
            "OPENAI_API_KEY não definida. Copie agente/.env.example para agente/.env e preencha a chave."
        )

    return Configuracao(
        openai_api_key=chave,
        modelo=os.getenv("OPENAI_MODEL", MODELO_PADRAO).strip() or MODELO_PADRAO,
        # Sem barra no fim, porque as rotas já começam com barra.
        api_url=os.getenv("SAPIENTRACK_API_URL", "http://127.0.0.1:8000").strip().rstrip("/"),
    )
