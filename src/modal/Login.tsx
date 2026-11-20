import jamshot from '../assets/jamshot.png'
import { useState, type FormEvent } from 'react'
import { logIn, saveAuth, signUp } from '../lib/api'

type LoginProps = {
  onClose: () => void
  mode?: 'login' | 'signup'
}

function Login({ onClose, mode = 'signup' }: LoginProps) {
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
      window.location.href = auth.user.role === 'admin' ? '/admin' : '/account'
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to create your account.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-lg bg-[#f7f3eb] text-[#193b36] shadow-2xl md:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          className="absolute right-4 top-4 border-0 bg-transparent p-2 text-2xl leading-none cursor-pointer text-[#193b36] transition hover:text-[#e85d4a]"
          onClick={onClose}
          aria-label="Close login modal"
        >
          &times;
        </button>
        <h2 id="login-title" className="mb-6 ml-5 font-serif text-4xl">
          {isSignup ? 'Sign up' : 'Log in'}
        </h2>
        <form className="flex flex-col gap-6 md:flex-row md:gap-10" onSubmit={handleSubmit}>
          <img
            src={jamshot}
            alt="Jamshot logo"
            className="mx-auto size-[160px] rounded-lg object-cover md:mx-0 md:size-[280px]"
          />
          <div className="flex flex-1 flex-col gap-4">
            {isSignup && (
              <label className="flex flex-col gap-2 text-sm font-medium">
                Name
                <input value={name} onChange={(event) => setName(event.target.value)} className="rounded border border-[#d7d2c8] bg-white px-3 py-3 outline-none focus:border-[#e85d4a]" placeholder="Your name" required />
              </label>
            )}
            <label className="flex flex-col gap-2 text-sm font-medium">
              Email
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="rounded border border-[#d7d2c8] bg-white px-3 py-3 outline-none focus:border-[#e85d4a]"
                type="email"
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Password
              <input
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="rounded border border-[#d7d2c8] bg-white px-3 py-3 outline-none focus:border-[#e85d4a]"
                type="password"
                placeholder="Your password"
                minLength={10}
                required
              />
            </label>
            {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button
              disabled={loading}
              className="mt-2 bg-[#e85d4a] px-5 py-3 font-bold text-white transition hover:bg-[#193b36] cursor-pointer"
              type="submit"
            >
              {loading ? 'Please wait...' : isSignup ? 'Create account' : 'Log in'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default Login
