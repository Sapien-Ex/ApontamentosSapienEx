"""Testes da tradução dos erros da OpenAI: o mesmo 429 pode ter duas causas."""

import httpx2
import openai
import pytest

from erros import explicar_erro_openai


@pytest.mark.parametrize(
    ("code", "type_", "esperado"),
    [
        ("credit_balance_exhausted", "insufficient_quota", "sem créditos"),
        ("insufficient_quota", "insufficient_quota", "sem créditos"),
        ("rate_limit_exceeded", "requests", "limite de requisições"),
    ],
)
def test_429_distingue_falta_de_credito_de_limite(code, type_, esperado):
    resposta = httpx2.Response(429, request=httpx2.Request("POST", "https://api.openai.com/v1/responses"))
    erro = openai.RateLimitError("erro", response=resposta, body={"code": code, "type": type_})

    assert esperado in explicar_erro_openai(erro)
