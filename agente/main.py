"""Chat no terminal com o agente do SapienTrack. Rode na pasta agente com: uv run python main.py"""

from datetime import datetime

import openai
from openai import OpenAI

from api_sapientrack import ApiSapienTrack
from config import carregar_configuracao
from consultas import FUSO
from erros import explicar_erro_openai
from loop import responder


def main() -> None:
    # 1. Lê a configuração (chave, modelo e endereço da API).
    try:
        config = carregar_configuracao()
    except RuntimeError as erro:
        print(erro)
        return

    # 2. Cria os dois clientes: um para a OpenAI e outro para a API do SapienTrack.
    cliente = OpenAI(api_key=config.openai_api_key)
    api = ApiSapienTrack(config.api_url)

    # 3. Avisa logo no início se o backend não estiver de pé.
    if not api.saude():
        print(f"Aviso: a API em {config.api_url} não respondeu. Suba o backend antes de perguntar.")

    print(f"Agente SapienTrack (modelo {config.modelo}). Só leitura.")
    print("Comandos: 'limpar' reinicia a conversa, 'sair' encerra.")

    # A memória da conversa. As instruções não entram aqui: o loop manda no parâmetro instructions.
    historico: list = []
    try:
        while True:
            # 4. Lê a pergunta; Ctrl+C ou Ctrl+Z também encerram.
            try:
                pergunta = input("\nVocê: ").strip()
            except (EOFError, KeyboardInterrupt):
                print()
                break

            if not pergunta:
                continue
            if pergunta.lower() in {"sair", "exit"}:
                break
            if pergunta.lower() == "limpar":
                historico = []
                print("Conversa reiniciada.")
                continue

            # 5. Guarda o tamanho do histórico para desfazer se a chamada falhar no meio.
            tamanho_antes = len(historico)
            historico.append({"role": "user", "content": pergunta})

            # 6. Roda o loop até o modelo dar a resposta final.
            tool_log: list[dict] = []
            try:
                resposta = responder(
                    cliente, config.modelo, api, historico,
                    hoje=datetime.now(FUSO).date(),  # o dia de Brasília
                    tool_log=tool_log,
                )
            except openai.OpenAIError as erro:
                del historico[tamanho_antes:]  # histórico volta ao estado de antes da pergunta
                print(f"\nErro: {explicar_erro_openai(erro)}")
                continue

            # 7. Mostra as tools que o modelo usou, para você ver o loop acontecendo.
            for item in tool_log:
                print(f"  [tool] {item['nome']} {item['argumentos']}")
            print(f"\nAgente: {resposta}")
    finally:
        # 8. Fecha a conexão HTTP com a API ao sair.
        api.fechar()


if __name__ == "__main__":
    main()
