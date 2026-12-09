// Chat com o assistente, adaptado do componente AIComposer do 21st.dev.
// Mantido do original: a orb animada, as bolhas, o "pensando" com brilho, as palavras surgindo e o botão enviar/parar.
// Removido a pedido: anexos, arrastar arquivo, escolha de modelo, busca na web, microfone e sons.
// Este componente só desenha; quem guarda a conversa e chama a API é o ChatAgenteProvider.

import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion'
import { ArrowUp, Check, Copy, Square } from 'lucide-react'
import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { descreverConsultas, type MensagemChat } from '../../lib/agente'

/** Mesmo limite de caracteres que o servidor do agente aceita por pergunta. */
const MAX_CARACTERES = 2000

const SUGESTOES_PADRAO = [
  'Quem está cadastrado?',
  'Quantas horas cada um fez neste período?',
  'Quem não apontou ontem?',
]

export interface AIComposerProps {
  mensagens: MensagemChat[]
  /** true enquanto espera a resposta do agente. */
  ocupado: boolean
  onEnviar: (texto: string) => void
  onParar: () => void
  titulo?: string
  /** true = Online, false = Offline, null = ainda verificando. */
  online?: boolean | null
  /** Botões extras no cabeçalho (nova conversa, expandir, fechar). */
  acoesCabecalho?: ReactNode
  placeholder?: string
  sugestoes?: string[]
  /** Foca a caixa de texto ao aparecer (usado no widget). */
  autoFocus?: boolean
  className?: string
}

export default function AIComposer({
  mensagens,
  ocupado,
  onEnviar,
  onParar,
  titulo = 'Assistente',
  online = null,
  acoesCabecalho,
  placeholder = 'Pergunte sobre funcionários, horas ou apontamentos...',
  sugestoes = SUGESTOES_PADRAO,
  autoFocus = false,
  className = '',
}: AIComposerProps) {
  // Respeita quem pediu ao sistema operacional para reduzir animações.
  const reduce = !!useReducedMotion()
  const taRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [texto, setTexto] = useState('')

  // A caixa cresce com o texto, até seis linhas.
  useLayoutEffect(() => {
    const ta = taRef.current
    if (!ta) return
    ta.style.height = '0px'
    ta.style.height = `${Math.min(6 * 22 + 2, Math.max(24, ta.scrollHeight))}px`
  }, [texto])

  // Rola para a mensagem mais nova sempre que a conversa muda.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? 'auto' : 'smooth' })
  }, [mensagens, reduce])

  // Foca a caixa quando o widget abre.
  useEffect(() => {
    if (autoFocus) taRef.current?.focus()
  }, [autoFocus])

  // O mesmo botão envia ou, se estiver esperando resposta, para.
  const enviar = () => {
    if (ocupado) {
      onParar()
      return
    }
    const pergunta = texto.trim()
    if (!pergunta) return
    onEnviar(pergunta)
    setTexto('')
  }

  // Enter envia; Shift+Enter quebra linha; isComposing evita enviar no meio de um acento.
  const aoTeclar = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      enviar()
    }
  }

  const podeEnviar = ocupado || texto.trim().length > 0
  const vazio = mensagens.length === 0
  // Só a orb da última resposta fica animada; as antigas ficam paradas (economiza processamento).
  const idUltimaResposta = mensagens.findLast((m) => m.papel === 'assistant')?.id

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-[28px] bg-white text-slate-800 shadow-[0_0_0_1px_rgba(0,0,0,.06),0_24px_48px_-28px_rgba(0,0,0,.35)] ${className}`}
    >
      {/* Cabeçalho: orb, título e status de conexão */}
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
        <Orb busy={ocupado} reduce={reduce} size={28} />
        <p className="font-semibold tracking-tight text-slate-900">{titulo}</p>
        <div className="ml-auto flex items-center gap-1">
          <StatusConexao online={online} />
          {acoesCabecalho}
        </div>
      </div>

      {/* A conversa */}
      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-5 sm:px-5"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent, #000 18px, #000 calc(100% - 18px), transparent)',
        }}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {vazio ? (
            // Tela inicial: boas-vindas e sugestões de pergunta
            <motion.div
              key="ola"
              className="flex h-full flex-col items-center justify-center pb-6 text-center"
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, filter: 'blur(4px)', transition: { duration: 0.25 } }}
            >
              <Orb busy={false} reduce={reduce} size={44} />
              <p className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-slate-900">Como posso ajudar?</p>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                Consulto funcionários, horas e apontamentos. Só leio dados, não altero nada.
              </p>
              <div className="mt-5 flex max-w-[480px] flex-wrap justify-center gap-2">
                {sugestoes.map((s, i) => (
                  <motion.button
                    key={s}
                    type="button"
                    // Como no original: preenche a caixa para a pessoa ajustar antes de enviar.
                    onClick={() => {
                      setTexto(s)
                      taRef.current?.focus()
                    }}
                    className="rounded-full bg-slate-100 px-3.5 py-2 text-[13px] text-slate-700 outline-none transition-colors hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-primary/40"
                    initial={reduce ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduce ? 0 : 0.08 + i * 0.06, type: 'spring', stiffness: 400, damping: 30 }}
                  >
                    {s}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          ) : (
            // Lista de mensagens; aria-live faz o leitor de tela anunciar as respostas novas
            <motion.div key="conversa" className="flex flex-col gap-5 pb-4" initial={false} aria-live="polite">
              {mensagens.map((m) =>
                m.papel === 'user' ? (
                  <BalaoUsuario key={m.id} m={m} reduce={reduce} />
                ) : (
                  <Resposta key={m.id} m={m} reduce={reduce} ultima={m.id === idUltimaResposta} />
                ),
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* A caixa de mensagem e o botão de enviar */}
      <div className="px-3 pb-2 pt-1 sm:px-4">
        <div className="rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(0,0,0,.10),0_14px_30px_-20px_rgba(0,0,0,.35)] transition-shadow focus-within:shadow-[0_0_0_2px_rgba(10,57,88,.45),0_14px_30px_-20px_rgba(0,0,0,.35)]">
          <textarea
            ref={taRef}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={aoTeclar}
            rows={1}
            maxLength={MAX_CARACTERES}
            aria-label="Mensagem para o assistente"
            placeholder={placeholder}
            className="block w-full resize-none bg-transparent px-4 pt-3 text-[15px] leading-[22px] text-slate-800 outline-none placeholder:text-slate-400"
          />
          <div className="flex items-center justify-end gap-3 px-2.5 pb-2.5 pt-1.5">
            <span className="text-xs tabular-nums text-slate-400">
              {texto.length}/{MAX_CARACTERES}
            </span>
            <motion.button
              type="button"
              aria-label={ocupado ? 'Parar' : 'Enviar'}
              title={ocupado ? 'Parar' : 'Enviar'}
              disabled={!podeEnviar}
              onClick={enviar}
              className="relative grid size-9 place-items-center rounded-full text-white outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:cursor-not-allowed"
              // Cinza = nada para enviar; azul SapienEx = enviar; quase preto = parar.
              animate={{ backgroundColor: !podeEnviar ? '#cbd5e1' : ocupado ? '#0f172a' : '#0a3958' }}
              whileTap={reduce || !podeEnviar ? undefined : { scale: 0.9 }}
              transition={{ duration: 0.2 }}
            >
              {/* Anel girando em volta do botão enquanto espera a resposta */}
              {ocupado && !reduce && (
                <motion.svg
                  className="absolute -inset-[3px]"
                  viewBox="0 0 42 42"
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: 'linear' }}
                  aria-hidden="true"
                >
                  <circle
                    cx="21"
                    cy="21"
                    r="19.5"
                    fill="none"
                    stroke="#e65100"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray="30 100"
                  />
                </motion.svg>
              )}
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={ocupado ? 'parar' : 'enviar'}
                  initial={reduce ? false : { scale: 0.3, rotate: ocupado ? -90 : 90, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.3, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 28 }}
                >
                  {ocupado ? <Square className="size-3 fill-current" aria-hidden /> : <ArrowUp className="size-4" aria-hidden />}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
        <p className="mt-2 text-center text-[11.5px] text-slate-400">
          <b className="font-semibold text-slate-500">Enter</b> para enviar ·{' '}
          <b className="font-semibold text-slate-500">Shift + Enter</b> para nova linha
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- partes da conversa

/** true só se a mensagem acabou de chegar: ao reabrir o chat, as antigas aparecem sem animação. */
function useRecente(criadaEm: number) {
  const [recente] = useState(() => Date.now() - criadaEm < 1500)
  return recente
}

function StatusConexao({ online }: { online: boolean | null }) {
  const [cor, rotulo] = online === null ? ['bg-slate-300', 'Verificando'] : online ? ['bg-emerald-500', 'Online'] : ['bg-red-500', 'Offline']
  return (
    <span className="mr-1 flex items-center gap-1.5 text-xs text-slate-500">
      <span className={`size-2 rounded-full ${cor}`} aria-hidden />
      {rotulo}
    </span>
  )
}

function BalaoUsuario({ m, reduce }: { m: MensagemChat; reduce: boolean }) {
  const anima = useRecente(m.criadaEm) && !reduce
  return (
    <motion.div
      className="flex justify-end"
      // A bolha "sobe" da caixa de texto, como no original.
      initial={anima ? { opacity: 0, y: 30, scale: 0.96 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 340, damping: 30 }}
      style={{ originX: 1, originY: 1 }}
    >
      <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-[20px] rounded-br-[6px] bg-primary px-4 py-2.5 text-[14.5px] leading-[1.45] text-white">
        {m.texto}
      </div>
    </motion.div>
  )
}

function Resposta({ m, reduce, ultima }: { m: MensagemChat; reduce: boolean; ultima: boolean }) {
  const anima = useRecente(m.criadaEm) && !reduce
  const pensando = m.estado === 'pensando'
  return (
    <motion.div
      className="flex gap-3"
      initial={anima ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30, delay: anima ? 0.12 : 0 }}
    >
      <div className="pt-1">
        {/* A orb acelera enquanto o agente pensa; respostas antigas ficam com a orb parada */}
        <Orb busy={pensando} reduce={reduce || !ultima} />
      </div>
      <div className="min-w-0 flex-1">
        <AnimatePresence mode="popLayout" initial={false}>
          {pensando ? (
            <motion.p
              key="pensando"
              className="pt-1 text-[14px] font-medium"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, filter: 'blur(3px)' }}
            >
              <span
                className="bg-clip-text text-transparent"
                style={{
                  backgroundImage:
                    'linear-gradient(90deg, #94a3b8 0%, #94a3b8 40%, #0f172a 50%, #94a3b8 60%, #94a3b8 100%)',
                  backgroundSize: '250% 100%',
                  animation: reduce ? undefined : 'aic-shimmer 1.6s linear infinite',
                }}
              >
                Consultando o SapienTrack...
              </span>
            </motion.p>
          ) : (
            <motion.div key="texto" initial={false}>
              <TextoResposta m={m} reduce={reduce} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  )
}

function TextoResposta({ m, reduce }: { m: MensagemChat; reduce: boolean }) {
  // Monta quando a resposta chega; anima palavra por palavra só nessa hora.
  const anima = useRecente(m.criadaEm) && !reduce
  const palavras = useMemo(() => m.texto.split(/(\s+)/), [m.texto])
  const detalhes = [m.segundos ? `Respondeu em ${m.segundos}s` : null, descreverConsultas(m.toolsUsadas ?? [])]
    .filter(Boolean)
    .join(' · ')

  const estilo =
    m.estado === 'erro'
      ? 'bg-red-50 text-red-700'
      : m.estado === 'interrompida'
        ? 'bg-slate-50 italic text-slate-500'
        : 'bg-slate-100 text-slate-800'

  return (
    <>
      {/* Tempo de resposta e o que foi consultado (as tools do loop) */}
      {detalhes && <p className="mb-1.5 text-[12px] text-slate-400">{detalhes}</p>}
      <div
        className={`whitespace-pre-wrap break-words rounded-[20px] rounded-tl-[6px] px-4 py-2.5 text-[14.5px] leading-[1.6] ${estilo}`}
      >
        {anima
          ? palavras.map((p, i) =>
              /^\s+$/.test(p) ? (
                p
              ) : (
                <motion.span
                  key={i}
                  className="inline-block"
                  initial={{ opacity: 0, filter: 'blur(6px)', y: 3 }}
                  animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                  // Cada palavra entra um pouco depois da anterior (no máximo 1,2 s de atraso).
                  transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1], delay: Math.min(i * 0.012, 1.2) }}
                >
                  {p}
                </motion.span>
              ),
            )
          : m.texto}
      </div>
      {m.estado === 'pronta' && <BotaoCopiar texto={m.texto} />}
    </>
  )
}

function BotaoCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false)

  // Volta o ícone para "copiar" depois de 1,5 s.
  useEffect(() => {
    if (!copiado) return
    const t = setTimeout(() => setCopiado(false), 1500)
    return () => clearTimeout(t)
  }, [copiado])

  return (
    <button
      type="button"
      aria-label={copiado ? 'Copiado' : 'Copiar resposta'}
      title={copiado ? 'Copiado' : 'Copiar resposta'}
      onClick={() => void navigator.clipboard?.writeText(texto).then(() => setCopiado(true), () => {})}
      className="mt-1.5 grid size-7 place-items-center rounded-full text-slate-400 outline-none transition hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-primary/40"
    >
      {copiado ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
    </button>
  )
}

// ---------------------------------------------------------------- a orb (desenhada pixel a pixel num canvas)

// Textura de "nuvem" gerada uma vez e compartilhada por todas as orbs da página.
const NT = 128
let NOISE: Float32Array | null = null
function noiseTex() {
  if (NOISE) return NOISE
  let seed = 9
  // Gerador pseudoaleatório com semente fixa: a textura sai sempre igual.
  const rnd = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const out = new Float32Array(NT * NT)
  let amp = 1
  // Soma camadas de ruído em escalas diferentes (de manchas grandes a detalhes finos).
  for (const per of [4, 8, 16, 32, 64]) {
    const lat = new Float32Array(per * per).map(() => rnd())
    for (let y = 0; y < NT; y++)
      for (let x = 0; x < NT; x++) {
        const fx = (x / NT) * per
        const fy = (y / NT) * per
        const ix = Math.floor(fx)
        const iy = Math.floor(fy)
        let tx = fx - ix
        let ty = fy - iy
        tx = tx * tx * (3 - 2 * tx)
        ty = ty * ty * (3 - 2 * ty)
        const a = lat[iy * per + ix]
        const b = lat[iy * per + ((ix + 1) % per)]
        const c = lat[((iy + 1) % per) * per + ix]
        const d = lat[((iy + 1) % per) * per + ((ix + 1) % per)]
        out[y * NT + x] += (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty) * amp
      }
    amp *= 0.52
  }
  // Normaliza para o intervalo 0 a 1.
  let lo = Infinity
  let hi = -Infinity
  for (const v of out) {
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo)
  NOISE = out
  return out
}

// Lê a textura num ponto qualquer, interpolando entre os pixels vizinhos.
const samp = (T: Float32Array, u: number, v: number) => {
  const fu = Math.floor(u)
  const fv = Math.floor(v)
  const tu = u - fu
  const tv = v - fv
  const x0 = ((fu % NT) + NT) % NT
  const y0 = ((fv % NT) + NT) % NT
  const x1 = (x0 + 1) % NT
  const y1 = (y0 + 1) % NT
  const a = T[y0 * NT + x0]
  const b = T[y0 * NT + x1]
  const c = T[y1 * NT + x0]
  const d = T[y1 * NT + x1]
  return a + (b - a) * tu + (c - a) * tv + (a - b - c + d) * tu * tv
}

/**
 * A orb do assistente: uma esfera de vidro com luz girando dentro, desenhada pixel a pixel.
 * Enquanto ele trabalha (busy), o giro acelera e o centro "respira".
 * Com reduce = true desenha um quadro só e fica parada.
 */
export function Orb({ busy, reduce, size = 22 }: { busy: boolean; reduce: boolean; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLSpanElement>(null)
  // Só anima quando está visível na tela.
  const seen = useInView(wrap, { margin: '60px' })
  // A animação lê "busy" por ref para acelerar sem reiniciar o desenho.
  const busyRef = useRef(busy)
  useEffect(() => {
    busyRef.current = busy
  }, [busy])

  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext('2d')
    if (!ctx) return
    const T = noiseTex()
    // Resolução real do canvas acompanha a densidade de pixels da tela.
    const dpr = Math.min(2.5, window.devicePixelRatio || 1)
    const W = Math.max(16, Math.round(size * dpr))
    cv.width = W
    cv.height = W
    const img = ctx.createImageData(W, W)
    const px = img.data
    // Estado da animação entre um quadro e outro: tempo, velocidade, brilho e último quadro.
    const anim = {
      raf: 0,
      t: Math.random() * 40,
      speed: busyRef.current ? 1 : 0.35,
      glow: busyRef.current ? 1 : 0,
      last: performance.now(),
    }

    // Desenha um quadro: calcula a cor de cada pixel da esfera.
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - anim.last) / 1000)
      anim.last = now
      const b = busyRef.current
      // Velocidade e brilho mudam suavemente quando busy liga ou desliga.
      anim.speed += ((b ? 1 : 0.35) - anim.speed) * Math.min(1, dt * 3)
      anim.glow += ((b ? 1 : 0) - anim.glow) * Math.min(1, dt * 3)
      if (!reduce) anim.t += dt * anim.speed
      const { t, glow } = anim
      const breathe = 0.5 + 0.5 * Math.sin(now / 520)
      const rot = t * 0.9
      const cr = Math.cos(rot)
      const sr = Math.sin(rot)
      for (let j = 0; j < W; j++) {
        const y = ((j + 0.5) / W) * 2 - 1
        for (let i = 0; i < W; i++) {
          const x = ((i + 0.5) / W) * 2 - 1
          const r2 = x * x + y * y
          const o = (j * W + i) * 4
          const r = Math.sqrt(r2)
          // Fora do círculo: pixel transparente.
          const edge = (1 - r) * W * 0.5 + 0.5
          if (edge <= 0) {
            px[o + 3] = 0
            continue
          }
          const z = Math.sqrt(Math.max(0, 1 - r2))
          // Efeito de lente: o vidro amplia o que está perto da borda e gira o miolo.
          const k = 1 / (0.42 + 0.58 * z)
          const sw = (1 - r) * 1.6
          const cs = Math.cos(sw)
          const ss = Math.sin(sw)
          let qx = x * k
          let qy = y * k
          const ax = qx * cs - qy * ss
          const ay = qx * ss + qy * cs
          qx = ax * cr - ay * sr
          qy = ax * sr + ay * cr
          const u = qx * 34 + 64
          const v = qy * 34 + 64
          // Nuvens distorcidas que formam filamentos de luz.
          const w1 = samp(T, u * 0.55 + t * 9, v * 0.55 + 17)
          const w2 = samp(T, u * 0.55 + 41, v * 0.55 - t * 7)
          const n = samp(T, u + (w1 - 0.5) * 52 + t * 5, v + (w2 - 0.5) * 52)
          const ridge = 1 - Math.abs(2 * n - 1)
          const wisp = Math.pow(ridge, 5) * 1.7 + Math.pow(ridge, 14) * 1.4
          const haze = Math.max(0, Math.min(1, (samp(T, x * 20 + 30 - t * 4, y * 20 + 90 + t * 3) - 0.3) * 1.7))
          // Cor dos filamentos varia devagar entre magenta, violeta e ciano.
          const h = samp(T, u * 0.35 + 70 + t * 2, v * 0.35 + 10) * 2.2 + t * 0.08
          const k1 = Math.max(0, Math.cos(h * 2.4)) ** 2
          const k2 = Math.max(0, Math.cos(h * 2.4 - 2.094)) ** 2
          const k3 = Math.max(0, Math.cos(h * 2.4 + 2.094)) ** 2
          const ks = k1 + k2 + k3 + 1e-4
          const wr = (k1 * 1 + k2 * 0.52 + k3 * 0.22) / ks
          const wg = (k1 * 0.28 + k2 * 0.32 + k3 * 0.86) / ks
          const wb = (k1 * 0.78 + k2 * 1 + k3 * 1) / ks
          // Pequenas faíscas no fundo.
          const st = samp(T, x * 70 + 13 + t * 6, y * 70 + 57)
          const spark = st > 0.8 ? Math.pow((st - 0.8) * 5, 3) * (0.6 + 0.4 * Math.sin(now / 300 + st * 40)) : 0
          const body = 0.35 + 0.75 * z
          let R = (0.02 + haze * 0.14 + wisp * wr * 1.15) * body + spark * 0.9
          let G = (0.012 + haze * 0.05 + wisp * wg * 1.15) * body + spark * 0.85
          let B = (0.07 + haze * 0.32 + wisp * wb * 1.15) * body + spark
          // Luz concentrada na parte de baixo, como uma lupa (cáustica).
          const cx = x - 0.1
          const cy = y - 0.55
          const caus = Math.exp(-(cx * cx * 7 + cy * cy * 16)) * (0.3 + 0.22 * glow * breathe)
          R += caus * 0.7
          G += caus * 0.55
          B += caus * 1.0
          // O centro "respira" enquanto o assistente trabalha.
          const core = Math.exp(-r2 * 4.2) * (0.05 + glow * (0.12 + 0.16 * breathe))
          R += core * 0.85
          G += core * 0.8
          B += core * 1.0
          // Faixa escura perto da borda dá espessura ao vidro.
          const band = Math.max(0, Math.min(1, (r - 0.8) / 0.12)) * Math.max(0, Math.min(1, (0.985 - r) / 0.04))
          R *= 1 - band * 0.35
          G *= 1 - band * 0.35
          B *= 1 - band * 0.3
          // Borda brilhante do vidro (efeito Fresnel).
          const fr = Math.pow(1 - z, 3.2)
          const ang = Math.atan2(y, x)
          R += fr * (0.5 + 0.25 * Math.sin(ang * 2 + 0.5))
          G += fr * (0.58 + 0.25 * Math.sin(ang * 2 + 2.6))
          B += fr * (0.9 + 0.2 * Math.sin(ang * 2 + 4.7))
          // Reflexo de "janela" no alto à esquerda e um brilho menor embaixo à direita.
          const sx = x + 0.36
          const sy = y + 0.45
          const spec = Math.exp(-(sx * sx * 30 + sy * sy * 48))
          const sheen = Math.exp(-(sx * sx * 4 + sy * sy * 6)) * 0.07
          const gx = x - 0.42
          const gy = y - 0.5
          const glint = Math.exp(-(gx * gx * 60 + gy * gy * 60)) * 0.35
          R += spec * 1.25 + sheen + glint
          G += spec * 1.25 + sheen + glint
          B += spec * 1.25 + sheen * 1.1 + glint
          // Suaviza os pontos muito claros em vez de estourar a cor.
          px[o] = 255 * (1 - Math.exp(-R * 1.35))
          px[o + 1] = 255 * (1 - Math.exp(-G * 1.35))
          px[o + 2] = 255 * (1 - Math.exp(-B * 1.35))
          px[o + 3] = 255 * Math.min(1, edge)
        }
      }
      ctx.putImageData(img, 0, 0)
      // Pede o próximo quadro (uns 60 por segundo), a não ser que esteja parada.
      if (!reduce) anim.raf = requestAnimationFrame(frame)
    }
    if (seen || reduce) anim.raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(anim.raf)
  }, [size, reduce, seen])

  return (
    <span ref={wrap} className="relative block shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      {/* Halo de luz em volta, que pulsa quando está ocupada */}
      <motion.span
        className="absolute rounded-full"
        style={{
          inset: -size * 0.45,
          background: 'radial-gradient(circle, rgba(140,92,255,.30), rgba(255,95,183,.10) 45%, rgba(140,92,255,0) 70%)',
          filter: `blur(${Math.max(3, size * 0.12)}px)`,
        }}
        animate={busy && !reduce ? { opacity: [0.55, 1, 0.55], scale: [0.92, 1.08, 0.92] } : { opacity: 0.55, scale: 1 }}
        transition={busy && !reduce ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.6 }}
      />
      {/* Sombra embaixo, como se a esfera estivesse apoiada */}
      <span
        className="absolute left-1/2 rounded-full"
        style={{
          width: size * 0.8,
          height: size * 0.16,
          bottom: -size * 0.1,
          marginLeft: -size * 0.4,
          background: 'radial-gradient(ellipse, rgba(40,20,90,.38), rgba(40,20,90,0) 70%)',
          filter: 'blur(1.5px)',
        }}
      />
      <canvas ref={ref} className="relative block h-full w-full" />
    </span>
  )
}
