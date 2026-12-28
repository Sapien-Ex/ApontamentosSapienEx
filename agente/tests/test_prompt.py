"""Testes do trecho das instruções que diz quem está perguntando."""

from datetime import date

from prompt import INSTRUCOES_BASE, montar_instrucoes
from tests.conftest import USUARIO_ADMIN, USUARIO_ANA

HOJE = date(2026, 12, 9)


def test_funcionario_so_consulta_os_proprios_dados():
    texto = montar_instrucoes(HOJE, USUARIO_ANA)

    # O texto fixo continua no começo, para o cache de prompt da OpenAI.
    assert texto.startswith(INSTRUCOES_BASE)
    assert "Quem está perguntando é Ana Souza, com acesso de funcionário" in texto


def test_admin_sem_cadastro_de_funcionario():
    texto = montar_instrucoes(HOJE, USUARIO_ADMIN)

    assert "não tem cadastro de funcionário, com acesso de administrador" in texto
