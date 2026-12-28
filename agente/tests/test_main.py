"""Testes do chat no terminal: login e sessão vencida, sem ninguém digitar nada."""

from types import SimpleNamespace

import pytest

import main
from api_sapientrack import ErroApi, ErroSessao
from tests.conftest import USUARIO_ANA


class ApiDoTerminal:
    def __init__(self, *logins):
        self.logins = list(logins)  # um token, ou o erro que o login deve dar
        self.fechada = False

    def saude(self):
        return True

    def login(self, email, senha):
        resultado = self.logins.pop(0)
        if isinstance(resultado, Exception):
            raise resultado
        return resultado

    def com_token(self, token):
        return self

    def usuario_logado(self):
        return USUARIO_ANA

    def fechar(self):
        self.fechada = True


@pytest.fixture
def digitar(monkeypatch):
    def _digitar(*textos):
        fila = iter(textos)
        monkeypatch.setattr("builtins.input", lambda _: next(fila))
        monkeypatch.setattr(main.getpass, "getpass", lambda _: "senha")

    return _digitar


def test_senha_errada_pede_de_novo(digitar, capsys):
    digitar("ana@sapienex.com", "ana@sapienex.com")
    api = ApiDoTerminal(ErroSessao("E-mail ou senha inválidos."), "token")

    assert main.entrar(api) == (api, USUARIO_ANA)
    assert "E-mail ou senha inválidos." in capsys.readouterr().out


def test_api_fora_do_ar_desiste(digitar):
    digitar("ana@sapienex.com")

    assert main.entrar(ApiDoTerminal(ErroApi("fora do ar"))) is None


def test_sessao_vencida_pede_login_e_reinicia_a_conversa(digitar, monkeypatch):
    digitar("ana@sapienex.com", "oi", "quantas horas?", "ana@sapienex.com", "de novo", "sair")
    api = ApiDoTerminal("token-1", "token-2")
    conversas = []

    def responder_falso(cliente, modelo, api, historico, **_):
        conversas.append([m["content"] for m in historico])
        if len(conversas) == 2:
            raise ErroSessao("Sessão expirada.")
        return "ok"

    configuracao = SimpleNamespace(openai_api_key="x", modelo="modelo-teste", api_url="http://api.teste")
    monkeypatch.setattr(main, "carregar_configuracao", lambda: configuracao)
    monkeypatch.setattr(main, "ApiSapienTrack", lambda url: api)
    monkeypatch.setattr(main, "responder", responder_falso)

    main.main()

    assert conversas == [["oi"], ["oi", "quantas horas?"], ["de novo"]]
    assert api.fechada
