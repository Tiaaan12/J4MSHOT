import { type FormEvent } from 'react'
import Icon from './Icon'

type NewsletterProps = {
  subscribed: boolean
  onSubscribe: () => void
}

function Newsletter({ subscribed, onSubscribe }: NewsletterProps) {

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubscribe()
  }

  return (
    <>
      <section
        className="block px-[9%] py-[65px] md:flex md:items-center md:justify-between md:px-[12%] md:py-[76px]"
        id="gifting"
      >
        <div>
          <p className="mb-5 font-mono text-[10px] uppercase tracking-[0.15em]">
            A sweet note, now and then
          </p>
          <h2 className="font-serif text-[clamp(40px,4vw,58px)] leading-[0.98] tracking-[-0.05em]">
            Stay in the loop.
          </h2>
        </div>
        {subscribed ? (
          <p className="font-serif text-[#e85d4a]">
            You&apos;re on the list! See you in your inbox.
          </p>
        ) : (
          <form
            className="mt-[30px] flex border-b border-[#193b36] md:mt-0"
            onSubmit={handleSubmit}
          >
            <input
              type="email"
              placeholder="Your email address"
              required
              aria-label="Email address"
              className="w-[230px] border-0 bg-transparent py-[14px] text-xs outline-0"
            />
            <button
              className="ml-5 inline-flex items-center gap-[30px] border-0 bg-[#e85d4a] px-5 py-[15px] text-xs font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#193b36]"
              onClick={() => { window.location.href = '/signup' }}
              type="button"
            >
              Sign me up <Icon name="arrow" className="size-[17px]" />
            </button>
          </form>
        )}
      </section>
    </>
  )
}

export default Newsletter
