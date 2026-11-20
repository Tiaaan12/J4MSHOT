import HomePage from './pages/HomePage'
import AdminPage from './pages/AdminPage'
import AuthPage from './pages/AuthPage'
import AccountPage from './pages/AccountPage'
import { getSavedUser } from './lib/api'

function App() {
  const path = window.location.pathname
  if (path === '/login') return <AuthPage mode="login" />
  if (path === '/signup') return <AuthPage mode="signup" />
  if (path === '/admin') {
    if (!getSavedUser()) {
      window.location.replace('/login?return=/admin')
      return null
    }
    return <AdminPage />
  }
  if (path === '/account') return <AccountPage />
  return <HomePage />
}

export default App
