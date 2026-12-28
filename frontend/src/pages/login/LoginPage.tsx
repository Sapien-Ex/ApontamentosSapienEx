import { zodResolver } from '@hookform/resolvers/zod'
import { Clock3 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { AlertaErro, Campo } from '../../components/ui/Campo'
import { classeCampo } from '../../components/ui/estilos'
import { mensagemDeErro } from '../../lib/erros'
import { sessaoExpirou } from '../../lib/sessao'
import { useEntrar } from '../../services/auth'

const esquema = z.object({
  email: z.string().trim().min(1, 'Informe o e-mail.'),
  senha: z.string().min(1, 'Informe a senha.'),
})

type Valores = z.infer<typeof esquema>

export function LoginPage() {
  const entrar = useEntrar()
  const [erroApi, setErroApi] = useState<string | null>(null)
  // Lido uma vez, ao abrir a tela: explica por que a pessoa voltou para cá.
  const [expirou] = useState(sessaoExpirou)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: { email: '', senha: '' } })

  const enviar = handleSubmit(async (valores) => {
    setErroApi(null)
    try {
      // Deu certo: o token muda e o <ExigeLogin> troca esta tela pelo sistema.
      await entrar.mutateAsync(valores)
    } catch (erro) {
      setErroApi(mensagemDeErro(erro))
    }
  })

  return (
    <main className="grid min-h-screen place-items-center bg-primary p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-6 flex items-center gap-2">
          <Clock3 className="size-7 text-accent" aria-hidden />
          <h1 className="text-2xl font-bold tracking-tight text-primary">
            Sapien<span className="text-accent">Track</span>
          </h1>
        </div>

        <form onSubmit={enviar} noValidate className="space-y-4">
          {expirou && !erroApi && (
            <p role="status" className="rounded-lg bg-accent-soft px-3 py-2 text-sm text-accent-hover">
              Sua sessão terminou. Entre de novo para continuar.
            </p>
          )}
          <AlertaErro mensagem={erroApi} />

          <Campo rotulo="E-mail" htmlFor="login-email" erro={errors.email?.message}>
            <input
              id="login-email"
              type="email"
              autoFocus
              autoComplete="username"
              aria-invalid={!!errors.email}
              className={classeCampo}
              {...register('email')}
            />
          </Campo>
          <Campo rotulo="Senha" htmlFor="login-senha" erro={errors.senha?.message}>
            <input
              id="login-senha"
              type="password"
              autoComplete="current-password"
              aria-invalid={!!errors.senha}
              className={classeCampo}
              {...register('senha')}
            />
          </Campo>

          <Button type="submit" carregando={isSubmitting} className="w-full">
            Entrar
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">Esqueceu a senha? Fale com o administrador.</p>
      </div>
    </main>
  )
}
