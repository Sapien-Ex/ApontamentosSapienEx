import { KeyRound, LogOut } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { encerrarSessao } from '../../lib/sessao'
import { ROTULO_PAPEL } from '../../types/api'
import { TrocarSenhaModal } from './TrocarSenhaModal'
import { useUsuario } from './usuarioContexto'

/** Quem está logado, trocar senha e sair. Fica no cabeçalho azul. */
export function MenuUsuario() {
  const usuario = useUsuario()
  const [trocandoSenha, setTrocandoSenha] = useState(false)

  return (
    <div className="flex items-center gap-1">
      <div className="mr-1 hidden text-right leading-tight md:block">
        <div className="max-w-48 truncate text-sm font-medium" title={usuario.email}>
          {usuario.funcionario_nome ?? usuario.email}
        </div>
        <div className="text-xs text-white/70">{ROTULO_PAPEL[usuario.papel]}</div>
      </div>
      {/* Com o nome escrito: quem entra com senha provisória precisa achar isto fácil. */}
      <BotaoCabecalhoAzul rotulo="Trocar senha" comTexto onClick={() => setTrocandoSenha(true)}>
        <KeyRound className="size-4" aria-hidden />
      </BotaoCabecalhoAzul>
      <BotaoCabecalhoAzul rotulo="Sair" onClick={() => encerrarSessao()}>
        <LogOut className="size-4" aria-hidden />
      </BotaoCabecalhoAzul>

      <TrocarSenhaModal aberto={trocandoSenha} onFechar={() => setTrocandoSenha(false)} />
    </div>
  )
}

interface BotaoCabecalhoAzulProps {
  rotulo: string
  /** Mostra o rótulo ao lado do ícone. No celular fica só o ícone, por falta de espaço. */
  comTexto?: boolean
  onClick: () => void
  children: ReactNode
}

function BotaoCabecalhoAzul({ rotulo, comTexto = false, onClick, children }: BotaoCabecalhoAzulProps) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
      className="inline-flex h-8 min-w-8 items-center justify-center gap-2 rounded-full px-2 text-sm font-medium text-white/80 transition hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      {children}
      {comTexto && <span className="hidden sm:inline">{rotulo}</span>}
    </button>
  )
}
