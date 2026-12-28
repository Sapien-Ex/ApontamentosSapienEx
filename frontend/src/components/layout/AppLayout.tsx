import { Clock3, ClipboardList, KeyRound, Sparkles, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { ChatAgenteProvider } from '../agente/ChatAgenteProvider'
import { WidgetAgente } from '../agente/WidgetAgente'
import { MenuUsuario } from '../sessao/MenuUsuario'
import { useUsuario } from '../sessao/usuarioContexto'

function ItemMenu({ to, icone, children }: { to: string; icone: ReactNode; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ' +
        (isActive
          ? 'bg-primary-soft text-primary before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-full before:bg-accent'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')
      }
    >
      {icone}
      {children}
    </NavLink>
  )
}

export function AppLayout() {
  const ehAdmin = useUsuario().papel === 'ADMIN'
  return (
    // O provider fica em volta de tudo: widget e página "Assistente" compartilham a mesma conversa.
    <ChatAgenteProvider>
      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 bg-primary px-4 text-white shadow-md md:px-6">
          <Clock3 className="size-6 text-accent" aria-hidden />
          <span className="text-xl font-bold tracking-tight">
            Sapien<span className="text-accent">Track</span>
          </span>
          <span className="hidden border-l border-white/20 pl-3 text-sm text-white/70 lg:inline">
            Apontamento de horas · SapienEx
          </span>
          <div className="ml-auto flex items-center gap-3">
            <WidgetAgente />
            <MenuUsuario />
          </div>
        </header>

        <div className="flex flex-1 flex-col md:flex-row">
          <nav aria-label="Menu principal" className="border-b border-slate-200 bg-white md:w-56 md:shrink-0 md:border-r md:border-b-0">
            <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:p-3">
              {ehAdmin && (
                <li>
                  <ItemMenu to="/funcionarios" icone={<Users className="size-4" aria-hidden />}>
                    Funcionários
                  </ItemMenu>
                </li>
              )}
              {ehAdmin && (
                <li>
                  <ItemMenu to="/usuarios" icone={<KeyRound className="size-4" aria-hidden />}>
                    Usuários
                  </ItemMenu>
                </li>
              )}
              <li>
                <ItemMenu to="/apontamentos" icone={<ClipboardList className="size-4" aria-hidden />}>
                  Apontamentos
                </ItemMenu>
              </li>
              <li>
                <ItemMenu to="/assistente" icone={<Sparkles className="size-4" aria-hidden />}>
                  Assistente
                </ItemMenu>
              </li>
            </ul>
          </nav>

          <main className="min-w-0 flex-1 p-4 md:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </ChatAgenteProvider>
  )
}
