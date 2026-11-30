import { useState, type FormEvent } from 'react'
import { Link } from '../components/Link'
import { logIn, saveAuth, signUp } from '../lib/api'
import JAMSHOT from '../assets/JAMSHOT.png'

type AuthPageProps = { mode: 'login' | 'signup' }

function AuthPage({ mode }: AuthPageProps) {
  const isSignup = mode === 'signup'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const auth = isSignup ? await signUp(name, email, password) : await logIn(email, password)
      saveAuth(auth)
      const returnPath = new URLSearchParams(window.location.search).get('return')
      window.location.href = auth.user.role === 'admin'
        ? (returnPath === '/admin' ? '/admin' : '/admin')
        : (returnPath === '/admin' ? '/account' : (returnPath || '/account'))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to continue.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f3eb] px-4 py-10 text-[#193b36]">
      <section className="w-full max-w-md rounded-3xl border border-[#e4ded2] bg-white p-8 shadow-xl">
        <Link href="/" className="text-sm font-bold text-[#e85d4a]">← Back to shop</Link>
        <div className="mt-8 flex items-center gap-4">
          <img src={JAMSHOT} alt="Jamshot" className="size-16 rounded-2xl object-cover" />
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#e85d4a]">Jamshot</p>
        </div>
        <h1 className="mt-2 font-serif text-4xl">{isSignup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mt-2 text-sm text-[#52645e]">{isSignup ? 'Save your favorites and shop faster.' : 'Log in to continue shopping.'}</p>
        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          {isSignup && <label className="block text-sm font-medium">Name<input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-lg border border-[#d7d2c8] px-3 py-3 outline-none focus:border-[#e85d4a]" /></label>}
          <label className="block text-sm font-medium">Email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-lg border border-[#d7d2c8] px-3 py-3 outline-none focus:border-[#e85d4a]" /></label>
          <label className="block text-sm font-medium">Password<input required minLength={isSignup ? 12 : undefined} type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border border-[#d7d2c8] px-3 py-3 outline-none focus:border-[#e85d4a]" /></label>
          {isSignup && (
            <p className="text-xs text-[#52645e]">
              At least 12 characters, including uppercase, lowercase, a number, and a special character.
            </p>
          )}
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-[#e85d4a] px-4 py-3 font-bold text-white transition hover:bg-[#193b36] disabled:opacity-60">{loading ? 'Please wait...' : isSignup ? 'Create account' : 'Log in'}</button>
        </form>
        {!isSignup && <p className="mt-4 text-center text-sm"><Link href="/forgot-password" className="font-bold text-[#e85d4a]">Forgot your password?</Link></p>}
        <p className="mt-6 text-center text-sm text-[#52645e]">{isSignup ? 'Already have an account? ' : 'New to Jamshot? '}<Link href={isSignup ? '/login' : '/signup'} className="font-bold text-[#e85d4a]">{isSignup ? 'Log in' : 'Sign up'}</Link></p>
      </section>
    </main>
  )
}

export default AuthPage
