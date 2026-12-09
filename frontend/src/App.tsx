import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from 'sonner'
import { AppLayout } from './components/layout/AppLayout'
import { ApontamentosPage } from './pages/apontamentos/ApontamentosPage'
import { AssistentePage } from './pages/assistente/AssistentePage'
import { FuncionariosPage } from './pages/funcionarios/FuncionariosPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/apontamentos" replace />} />
          <Route path="funcionarios" element={<FuncionariosPage />} />
          <Route path="apontamentos" element={<ApontamentosPage />} />
          <Route path="assistente" element={<AssistentePage />} />
          <Route path="*" element={<Navigate to="/apontamentos" replace />} />
        </Route>
      </Routes>
      <Toaster richColors position="top-right" closeButton />
    </BrowserRouter>
  )
}
