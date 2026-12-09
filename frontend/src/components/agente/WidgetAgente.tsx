import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Maximize2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Orb } from '../ui/ai-composer'
import { BotaoCabecalho, ChatAgente } from './ChatAgente'
import { useChatAgente } from './chatAgenteContexto'

/**
 * Botão do assistente no canto superior direito (dentro do cabeçalho azul).
 * Ao clicar, abre a janelinha de chat por cima da página atual.
 */
export function WidgetAgente() {
  const [aberto, setAberto] = useState(false)
  const { ocupado } = useChatAgente()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const reduce = !!useReducedMotion()

  // Na página do assistente o chat já ocupa a tela, então o widget some.
  const naPaginaAssistente = pathname.startsWith('/assistente')

  // Esc fecha a janela.
  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto])

  if (naPaginaAssistente) return null

  return (
    <div className="ml-auto">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-controls="widget-assistente"
        className="flex items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1 pl-1.5 pr-3 text-sm font-medium text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {/* A orb gira mais rápido enquanto o assistente responde, mesmo com a janela fechada */}
        <Orb busy={ocupado} reduce={reduce} size={24} />
        <span className="hidden sm:inline">Assistente</span>
      </button>

      <AnimatePresence>
        {aberto && (
          <motion.div
            id="widget-assistente"
            role="dialog"
            aria-label="Assistente do SapienTrack"
            // fixed: fica por cima da página, logo abaixo do cabeçalho, alinhado à direita.
            className="fixed right-3 top-16 z-50 h-[min(600px,calc(100dvh-5rem))] w-[calc(100vw-1.5rem)] text-left sm:w-[410px]"
            style={{ transformOrigin: 'top right' }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
          >
            <ChatAgente
              autoFocus
              acoes={
                <>
                  <BotaoCabecalho
                    rotulo="Abrir em tela cheia"
                    onClick={() => {
                      setAberto(false)
                      navigate('/assistente')
                    }}
                  >
                    <Maximize2 className="size-4" aria-hidden />
                  </BotaoCabecalho>
                  <BotaoCabecalho rotulo="Fechar" onClick={() => setAberto(false)}>
                    <X className="size-4" aria-hidden />
                  </BotaoCabecalho>
                </>
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
