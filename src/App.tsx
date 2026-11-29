import HomePage from './pages/HomePage'
import AdminPage from './pages/AdminPage'
import AuthPage from './pages/AuthPage'
import AccountPage from './pages/AccountPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import SessionManager from './components/SessionManager'

function App() {
  const path = window.location.pathname
  if (path === '/login') return <SessionManager><AuthPage mode="login" /></SessionManager>
  if (path === '/signup') return <SessionManager><AuthPage mode="signup" /></SessionManager>
  if (path === '/forgot-password') return <SessionManager><ForgotPasswordPage /></SessionManager>
  if (path === '/reset-password') return <SessionManager><ResetPasswordPage /></SessionManager>
  if (path === '/admin') return <SessionManager><AdminPage /></SessionManager>
  if (path === '/account') return <SessionManager><AccountPage /></SessionManager>
  return <SessionManager><HomePage /></SessionManager>
}

export default App
