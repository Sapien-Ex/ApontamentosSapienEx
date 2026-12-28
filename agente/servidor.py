"""Servidor HTTP do agente: o frontend manda a pergunta e recebe a resposta.

A chave da OpenAI fica só aqui, nunca no navegador.
Só responde a quem está logado: o frontend manda o token do SapienTrack, e o agente o
repassa à API. Quem decide o que cada pessoa pode ver é a API, não o agente.
Rode na pasta agente com: uv run uvicorn servidor:app --host 127.0.0.1 --port 8001 --reload
"""

from dataclasses import dataclass
from datetime import datetime
from functools import lru_cache
from typing import Annotated, Literal

import openai
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from openai import OpenAI
from pydantic import BaseModel, Field

from api_sapientrack import ApiSapienTrack, ErroApi, ErroSessao
from config import carregar_configuracao, origens_cors
from consultas import FUSO
from erros import explicar_erro_openai
from loop import responder

app = FastAPI(title="Agente SapienTrack")

# Só o frontend autorizado pode chamar pelo navegador.
app.add_middleware(
    CORSMiddleware,
    allow_origins=origens_cors(),
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Contrato HTTP (o que entra e o que sai)
# ---------------------------------------------------------------------------

class MensagemHistorico(BaseModel):
    # Só texto: resultados de tools de perguntas anteriores não voltam do navegador.
    papel: Literal["user", "assistant"]
    conteudo: str = Field(min_length=1, max_length=8000)


class PedidoPergunta(BaseModel):
    pergunta: str = Field(min_length=1, max_length=2000)
    # Limite de 20 mensagens anteriores para controlar o custo de cada chamada.
    historico: list[MensagemHistorico] = Field(default_factory=list, max_length=20)


class RespostaPergunta(BaseModel):
    resposta: str
    tools_usadas: list[str]


# ---------------------------------------------------------------------------
# Dependências (criadas uma vez e reaproveitadas)
# ---------------------------------------------------------------------------

@dataclass
class Agente:
    cliente: OpenAI
    modelo: str
    api: ApiSapienTrack


@lru_cache
def _criar_agente() -> Agente:
    # lru_cache: os clientes são criados na primeira pergunta e reaproveitados depois.
    config = carregar_configuracao()
    return Agente(OpenAI(api_key=config.openai_api_key), config.modelo, ApiSapienTrack(config.api_url))


def obter_agente() -> Agente:
    # Sem chave configurada, responde 503 em vez de quebrar o servidor.
    try:
        return _criar_agente()
    except RuntimeError as erro:
        raise HTTPException(status_code=503, detail=str(erro))


AgenteDep = Annotated[Agente, Depends(obter_agente)]

# Lê o cabeçalho "Authorization: Bearer <token>".
# auto_error=False: sem token devolve None, para a mensagem de 401 sair em português.
esquema_bearer = HTTPBearer(auto_error=False)


def _erro_401(mensagem: str) -> HTTPException:
    # O frontend trata 401 como "volte para o login".
    return HTTPException(status_code=401, detail=mensagem, headers={"WWW-Authenticate": "Bearer"})


def obter_token(credenciais: Annotated[HTTPAuthorizationCredentials | None, Depends(esquema_bearer)]) -> str:
    if credenciais is None:
        raise _erro_401("Faça login para continuar.")
    return credenciais.credentials


TokenDep = Annotated[str, Depends(obter_token)]


# ---------------------------------------------------------------------------
# Rotas
# ---------------------------------------------------------------------------

@app.get("/health")
def health():
    # O frontend usa para mostrar "Online" ou "Offline".
    return {"status": "ok"}


@app.post("/perguntar", response_model=RespostaPergunta)
def perguntar(pedido: PedidoPergunta, token: TokenDep, agente: AgenteDep) -> RespostaPergunta:
    # Uma cópia por pergunta, com o token de quem perguntou.
    api = agente.api.com_token(token)

    # Confere o login ANTES de chamar a OpenAI: sem login válido, não há gasto.
    try:
        usuario = api.usuario_logado()
    except ErroSessao as erro:
        raise _erro_401(str(erro))
    except ErroApi as erro:
        raise HTTPException(status_code=502, detail=str(erro))

    # Remonta a conversa: histórico enviado pelo navegador + pergunta nova.
    # As instruções não entram aqui: o loop manda no parâmetro instructions.
    historico: list = [{"role": m.papel, "content": m.conteudo} for m in pedido.historico]
    historico.append({"role": "user", "content": pedido.pergunta})

    # O loop anota aqui cada tool executada; a tela mostra o nome do que foi consultado.
    tool_log: list[dict] = []

    try:
        texto = responder(
            agente.cliente, agente.modelo, api, historico,
            hoje=datetime.now(FUSO).date(),  # o dia de Brasília, mesmo com o servidor em UTC
            tool_log=tool_log,
            usuario=usuario,
        )
    except ErroSessao as erro:
        # O token venceu, ou o acesso foi desativado, no meio da pergunta.
        raise _erro_401(str(erro))
    except openai.OpenAIError as erro:
        # 502: o problema foi no serviço de fora (OpenAI), não no pedido do usuário.
        raise HTTPException(status_code=502, detail=f"Erro no modelo: {explicar_erro_openai(erro)}")

    return RespostaPergunta(resposta=texto, tools_usadas=[item["nome"] for item in tool_log])
