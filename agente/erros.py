"""Tradução dos erros da OpenAI para mensagens em português. Usado pelo chat do terminal e pelo servidor."""

import openai


def explicar_erro_openai(erro: openai.OpenAIError) -> str:
    # Traduz os erros mais comuns da OpenAI para uma mensagem útil.
    if isinstance(erro, openai.AuthenticationError):
        return "chave da OpenAI inválida. Confira OPENAI_API_KEY no agente/.env."
    if isinstance(erro, openai.RateLimitError):
        if getattr(erro, "code", None) == "insufficient_quota":
            return "a conta da OpenAI está sem créditos."
        return "limite de requisições atingido. Espere alguns segundos e tente de novo."
    if isinstance(erro, openai.NotFoundError):
        return "modelo não encontrado. Confira OPENAI_MODEL no agente/.env."
    if isinstance(erro, openai.APIConnectionError):
        return "sem conexão com a OpenAI. Verifique a internet."
    if isinstance(erro, openai.APIStatusError):
        return f"a OpenAI respondeu {erro.status_code}: {erro.message}"
    return str(erro)
