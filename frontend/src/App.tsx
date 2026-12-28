import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AppLayout } from './components/layout/AppLayout'
import { ExigeLogin } from './components/sessao/ExigeLogin'
import { useUsuario } from './components/sessao/usuarioContexto'
import { ApontamentosPage } from './pages/apontamentos/ApontamentosPage'
import { AssistentePage } from './pages/assistente/AssistentePage'
import { FuncionariosPage } from './pages/funcionarios/FuncionariosPage'
import { UsuariosPage } from './pages/usuarios/UsuariosPage'

function Rotas() {
  const ehAdmin = useUsuario().papel === 'ADMIN'
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/apontamentos" replace />} />
        {/* Sem a rota, o endereço cai no "*" e vai para os apontamentos. */}
        {ehAdmin && <Route path="funcionarios" element={<FuncionariosPage />} />}
        {ehAdmin && <Route path="usuarios" element={<UsuariosPage />} />}
        <Route path="apontamentos" element={<ApontamentosPage />} />
        <Route path="assistente" element={<AssistentePage />} />
        <Route path="*" element={<Navigate to="/apontamentos" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ExigeLogin>
        <Rotas />
      </ExigeLogin>
      <Toaster richColors position="top-right" closeButton />
    </BrowserRouter>
  )
}
