import { useState, type FormEvent } from 'react'
import { Link } from '../components/Link'
import { requestPasswordReset } from '../lib/api'
import JAMSHOT from '../assets/jamshot.png'

function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      const result = await requestPasswordReset(email)
      setMessage(result.message)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to submit your request.')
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
        <h1 className="mt-2 font-serif text-4xl">Forgot password?</h1>
        <p className="mt-2 text-sm text-[#52645e]">Enter your account email and we’ll send a reset link if an account matches.</p>
        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium">
            Email
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-lg border border-[#d7d2c8] px-3 py-3 outline-none focus:border-[#e85d4a]"
            />
          </label>
          {message && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-[#e85d4a] px-4 py-3 font-bold text-white transition hover:bg-[#193b36] disabled:opacity-60">
            {loading ? 'Please wait...' : 'Send reset link'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default ForgotPasswordPage
