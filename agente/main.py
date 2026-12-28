"""Chat no terminal com o agente do SapienTrack. Rode na pasta agente com: uv run python main.py"""

import getpass
from datetime import datetime

import openai
from openai import OpenAI

from api_sapientrack import ApiSapienTrack, ErroApi, ErroSessao
from config import carregar_configuracao
from consultas import FUSO
from erros import explicar_erro_openai
from loop import responder


def entrar(api: ApiSapienTrack) -> tuple[ApiSapienTrack, dict] | None:
    """Pede e-mail e senha até o login dar certo. Devolve a API já com o token e quem
    entrou, ou None se a pessoa desistiu ou a API não respondeu."""
    while True:
        try:
            email = input("E-mail: ").strip()
            # getpass: a senha não aparece na tela.
            senha = getpass.getpass("Senha: ")
        except (EOFError, KeyboardInterrupt):
            print()
            return None

        try:
            api_logada = api.com_token(api.login(email, senha))
            return api_logada, api_logada.usuario_logado()
        except ErroSessao as erro:
            print(erro)  # senha errada ou acesso desativado: pede de novo
        except ErroApi as erro:
            print(erro)
            return None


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

    # 3. Sem o backend não há login, então nem começa.
    if not api.saude():
        print(f"A API em {config.api_url} não respondeu. Suba o backend e tente de novo.")
        api.fechar()
        return

    print(f"Agente SapienTrack (modelo {config.modelo}). Só leitura. Entre com o seu acesso do SapienTrack.")
    sessao = entrar(api)
    if sessao is None:
        api.fechar()
        return
    api, usuario = sessao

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
                    usuario=usuario,
                )
            except ErroSessao as erro:
                # A conversa recomeça: quem entrar agora pode ser outra pessoa.
                print(f"\n{erro}")
                sessao = entrar(api)
                if sessao is None:
                    break
                api, usuario = sessao
                historico = []
                print("Conversa reiniciada. Pergunte de novo.")
                continue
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
