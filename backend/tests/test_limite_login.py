import pytest

from app.core.limite_login import BLOQUEIO_SEGUNDOS, MAX_TENTATIVAS, LimiteLogin
from app.services import usuario_service
from tests.conftest import SENHA
from tests.test_auth import entrar


class Relogio:
    agora = 1000.0

    def __call__(self) -> float:
        return self.agora


def errar_ate_bloquear(cliente, email):
    for _ in range(MAX_TENTATIVAS):
        assert entrar(cliente, email, "errada").status_code == 401


def test_bloqueio_termina_sozinho_e_nao_aumenta_com_novas_tentativas():
    relogio = Relogio()
    limite = LimiteLogin(relogio)

    assert [limite.registrar_tentativa("a") for _ in range(MAX_TENTATIVAS)] == [0] * 5
    assert limite.registrar_tentativa("a") == BLOQUEIO_SEGUNDOS
    relogio.agora += 60
    assert limite.registrar_tentativa("a") == BLOQUEIO_SEGUNDOS - 60
    assert limite.registrar_tentativa("b") == 0

    relogio.agora += BLOQUEIO_SEGUNDOS - 60
    assert limite.registrar_tentativa("a") == 0


def test_contagem_vencida_sai_da_memoria():
    relogio = Relogio()
    limite = LimiteLogin(relogio)
    limite.registrar_tentativa("a")

    relogio.agora += BLOQUEIO_SEGUNDOS
    limite.registrar_tentativa("b")

    assert list(limite._tentativas) == ["b"]


def test_cinco_senhas_erradas_bloqueiam_ate_a_senha_certa(
    cliente, usuario_ana, usuario_admin
):
    errar_ate_bloquear(cliente, usuario_ana.email)

    # Maiúsculas e espaços não escapam do bloqueio.
    resposta = entrar(cliente, f" {usuario_ana.email.upper()}", SENHA)
    assert resposta.status_code == 429
    assert 0 < int(resposta.headers["Retry-After"]) <= BLOQUEIO_SEGUNDOS
    assert "15 minutos" in resposta.json()["detail"]
    # Só o e-mail atacado é bloqueado.
    assert entrar(cliente, usuario_admin.email).status_code == 200


def test_email_inexistente_tambem_bloqueia(cliente):
    # Se só e-mails reais bloqueassem, o 429 entregaria quem tem acesso.
    errar_ate_bloquear(cliente, "ninguem@sapienex.com")

    assert entrar(cliente, "ninguem@sapienex.com").status_code == 429


def test_acertar_a_senha_zera_a_contagem(cliente, usuario_ana):
    for _ in range(3):
        for _ in range(MAX_TENTATIVAS - 1):
            assert entrar(cliente, usuario_ana.email, "errada").status_code == 401
        assert entrar(cliente, usuario_ana.email).status_code == 200


def test_bloqueio_nao_derruba_quem_ja_entrou(cliente, como_ana, usuario_ana):
    errar_ate_bloquear(cliente, usuario_ana.email)

    assert como_ana.get("/auth/eu").status_code == 200


def test_admin_redefinir_a_senha_tira_o_bloqueio(cliente, como_admin, usuario_ana):
    errar_ate_bloquear(cliente, usuario_ana.email)
    rota = f"/usuarios/{usuario_ana.id}"

    # Mexer em outra coisa não desbloqueia.
    assert como_admin.patch(rota, json={"papel": "ADMIN"}).status_code == 200
    assert entrar(cliente, usuario_ana.email).status_code == 429

    como_admin.patch(rota, json={"senha": "redefinida-pelo-admin"})
    login = entrar(cliente, usuario_ana.email, "redefinida-pelo-admin")
    assert login.status_code == 200


@pytest.mark.parametrize("email", ["ana@sapienex.com", "ninguem@sapienex.com"])
def test_toda_tentativa_confere_uma_senha(cliente, usuario_ana, monkeypatch, email):
    # Conferir a senha é a parte lenta. Pular essa etapa quando o e-mail não existe
    # deixaria a resposta mais rápida, e o tempo entregaria quem tem acesso.
    conferidas = []
    original = usuario_service.senha_confere
    monkeypatch.setattr(
        usuario_service,
        "senha_confere",
        lambda *args: conferidas.append(args) or original(*args),
    )

    assert entrar(cliente, email, "errada").status_code == 401
    assert len(conferidas) == 1
