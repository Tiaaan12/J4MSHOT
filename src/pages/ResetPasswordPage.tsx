import { useState, type FormEvent } from 'react'
import { Link } from '../components/Link'
import { logOut, resetPassword } from '../lib/api'
import JAMSHOT from '../assets/JAMSHOT.png'

function ResetPasswordPage() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(token ? '' : 'This password reset link is invalid or expired.')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const result = await resetPassword({ token, password, confirmPassword })
      void logOut().catch(() => undefined)
      setMessage(result.message)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to reset your password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f3eb] px-4 py-10 text-[#193b36]">
      <section className="w-full max-w-md rounded-3xl border border-[#e4ded2] bg-white p-8 shadow-xl">
        <Link href="/login" className="text-sm font-bold text-[#e85d4a]">← Back to log in</Link>
        <div className="mt-8 flex items-center gap-4">
          <img src={JAMSHOT} alt="Jamshot" className="size-16 rounded-2xl object-cover" />
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#e85d4a]">Jamshot</p>
        </div>
        <h1 className="mt-2 font-serif text-4xl">Set a new password</h1>
        <p className="mt-2 text-sm text-[#52645e]">
          Use at least 12 characters, including uppercase, lowercase, a number, and a special character.
        </p>
        {token && !message && (
          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            <label className="block text-sm font-medium">
              New password
              <input
                required
                minLength={12}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-lg border border-[#d7d2c8] px-3 py-3 outline-none focus:border-[#e85d4a]"
              />
            </label>
            <label className="block text-sm font-medium">
              Confirm new password
              <input
                required
                minLength={12}
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-2 w-full rounded-lg border border-[#d7d2c8] px-3 py-3 outline-none focus:border-[#e85d4a]"
              />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={loading} className="w-full rounded-lg bg-[#e85d4a] px-4 py-3 font-bold text-white transition hover:bg-[#193b36] disabled:opacity-60">
              {loading ? 'Please wait...' : 'Reset password'}
            </button>
          </form>
        )}
        {message && <p role="status" className="mt-6 rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
        {!token && <p role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {message && <p className="mt-6 text-center text-sm"><Link href="/login" className="font-bold text-[#e85d4a]">Go to log in</Link></p>}
        {token && error && <p className="mt-4 text-center text-sm"><Link href="/forgot-password" className="font-bold text-[#e85d4a]">Request another reset link</Link></p>}
        {!token && <p className="mt-6 text-center text-sm"><Link href="/forgot-password" className="font-bold text-[#e85d4a]">Request another reset link</Link></p>}
      </section>
    </main>
  )
}

export default ResetPasswordPage
