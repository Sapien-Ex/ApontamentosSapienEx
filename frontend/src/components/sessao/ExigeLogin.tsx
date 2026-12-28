import { useSyncExternalStore, type ReactNode } from 'react'
import { mensagemDeErro } from '../../lib/erros'
import { assinarSessao, encerrarSessao, lerToken } from '../../lib/sessao'
import { LoginPage } from '../../pages/login/LoginPage'
import { useEu } from '../../services/auth'
import { Button } from '../ui/Button'
import { EstadoCarregando, EstadoErro } from '../ui/Estados'
import { UsuarioContexto } from './usuarioContexto'

/**
 * Mostra o sistema só para quem está logado; sem login, mostra a tela de entrada no lugar.
 * O endereço não muda: depois de entrar, a pessoa continua na página que tinha aberto.
 *
 * Isto organiza a tela, não protege os dados: quem protege é a API, em cada chamada.
 */
export function ExigeLogin({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore(assinarSessao, lerToken)
  // key: outro login começa do zero, sem nada da sessão anterior (nem a conversa do assistente).
  return token ? <CarregaUsuario key={token}>{children}</CarregaUsuario> : <LoginPage />
}

function CarregaUsuario({ children }: { children: ReactNode }) {
  const eu = useEu()

  if (eu.data) return <UsuarioContexto.Provider value={eu.data}>{children}</UsuarioContexto.Provider>
  if (eu.isError) {
    // Ex.: API fora do ar. O 401 não chega aqui: ele encerra a sessão e volta para o login.
    return (
      <main className="mx-auto mt-16 max-w-lg text-center">
        <EstadoErro mensagem={mensagemDeErro(eu.error)} onTentarNovamente={() => void eu.refetch()} />
        <Button variante="fantasma" onClick={() => encerrarSessao()}>
          Sair
        </Button>
      </main>
    )
  }
  return <EstadoCarregando texto="Entrando..." />
}
