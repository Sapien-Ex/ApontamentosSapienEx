"""Bloqueio temporário de um e-mail depois de várias senhas erradas.

Fica na memória do processo: reiniciar a API zera a contagem, e ela não é
compartilhada entre processos. Por isso a API roda com um processo só.
"""

import math
import time
from collections.abc import Callable
from threading import Lock

MAX_TENTATIVAS = 5
BLOQUEIO_SEGUNDOS = 15 * 60


class LimiteLogin:
    def __init__(self, relogio: Callable[[], float] = time.monotonic):
        # relogio só é trocado nos testes, para não esperar 15 minutos de verdade.
        self._relogio = relogio
        # As rotas rodam em threads: sem o Lock, duas poderiam contar ao mesmo tempo.
        self._lock = Lock()
        # e-mail -> (tentativas, quando a contagem perde a validade)
        self._tentativas: dict[str, tuple[int, float]] = {}

    def registrar_tentativa(self, email: str) -> int:
        """Conta uma tentativa e devolve 0, ou quantos segundos faltam se estiver bloqueado.

        É chamado ANTES de conferir a senha. Se contasse só depois do erro, muitas
        tentativas ao mesmo tempo passariam antes de a primeira ser contada.
        """
        agora = self._relogio()
        with self._lock:
            # Joga fora o que venceu, para a memória não crescer para sempre.
            self._tentativas = {
                chave: valor
                for chave, valor in self._tentativas.items()
                if valor[1] > agora
            }
            quantidade, validade = self._tentativas.get(email, (0, 0.0))
            if quantidade >= MAX_TENTATIVAS:
                # Tentar durante o bloqueio não aumenta a espera.
                return math.ceil(validade - agora)

            self._tentativas[email] = (quantidade + 1, agora + BLOQUEIO_SEGUNDOS)
            return 0

    def liberar(self, email: str) -> None:
        """Zera a contagem: a senha estava certa ou o admin a redefiniu."""
        with self._lock:
            self._tentativas.pop(email, None)

    def limpar(self) -> None:
        with self._lock:
            self._tentativas.clear()


limite_login = LimiteLogin()
