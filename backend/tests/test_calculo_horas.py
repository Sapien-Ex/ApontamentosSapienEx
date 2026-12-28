from datetime import time
from decimal import Decimal

import pytest

from app.services.calculo_horas import calcular_total_horas


@pytest.mark.parametrize(
    ("entrada", "saida_almoco", "volta_almoco", "saida", "total"),
    [
        (time(8), time(12), time(13), time(17), "8.00"),
        (time(8), None, None, time(12), "4.00"),
        (time(8), time(12), time(13), time(17, 45), "8.75"),
        # 20 minutos = 0,333... h e 10 minutos = 0,1666... h: arredonda em 2 casas.
        (time(8), None, None, time(8, 20), "0.33"),
        (time(8), None, None, time(8, 10), "0.17"),
    ],
)
def test_total_de_horas(entrada, saida_almoco, volta_almoco, saida, total):
    resultado = calcular_total_horas(entrada, saida_almoco, volta_almoco, saida)

    assert resultado == Decimal(total)
