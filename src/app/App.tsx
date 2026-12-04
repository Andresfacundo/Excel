import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Spinner } from '@/components/ui/Feedback'
import { UpdatePrompt } from '@/components/pwa/UpdatePrompt'
import { LoginScreen } from '@/features/auth/LoginScreen'
import { useAuth } from '@/features/auth/useAuth'
import { AppShell } from './AppShell'
import { AutomationPage } from './AutomationPage'
import { HomePage } from './HomePage'
import { PeoplePage } from './PeoplePage'
import { PersonPage } from './PersonPage'
import { ReportsPage } from './ReportsPage'

export function App() {
  const { user, initializing } = useAuth()

  if (initializing) {
    return <Spinner centered label="Abriendo tu sesion" />
  }

  if (!user) {
    return (
      <>
        <LoginScreen />
        <UpdatePrompt />
      </>
    )
  }

  return (
    // HashRouter: la app se sirve como archivos estaticos (GitHub Pages, por
    // ejemplo) y asi ninguna ruta depende de una redireccion del servidor.
    <HashRouter>
      <Routes>
        <Route element={<AppShell user={user} />}>
          <Route path="/" element={<HomePage user={user} />} />
          <Route path="/personas" element={<PeoplePage user={user} />} />
          <Route path="/persona/:personId" element={<PersonPage user={user} />} />
          <Route path="/informes" element={<ReportsPage user={user} />} />
          <Route path="/automatico" element={<AutomationPage user={user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <UpdatePrompt />
    </HashRouter>
  )
}
