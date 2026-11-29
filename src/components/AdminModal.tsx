import { useEffect, useId, useRef, type ReactNode } from 'react'

type AdminModalProps = {
  title: string
  eyebrow?: string
  width?: 'sm' | 'md' | 'lg' | 'wide'
  onClose: () => void
  children: ReactNode
}

const modalWidths = {
  sm: 'max-w-lg',
  md: 'max-w-3xl',
  lg: 'max-w-4xl',
  wide: 'max-w-[1080px]',
} as const

function AdminModal({ title, eyebrow, width = 'md', onClose, children }: AdminModalProps) {
  const titleId = useId()
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const body = document.body
    const previousStyles = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    }
    const scrollY = window.scrollY
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    body.style.overflow = 'hidden'
    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.width = '100%'
    closeButtonRef.current?.focus()
    return () => {
      body.style.overflow = previousStyles.overflow
      body.style.position = previousStyles.position
      body.style.top = previousStyles.top
      body.style.width = previousStyles.width
      window.scrollTo(0, scrollY)
      previouslyFocused?.focus()
    }
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#193b36]/65 p-3 backdrop-blur-sm sm:p-6">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[88dvh] w-full ${modalWidths[width]} flex-col overflow-hidden rounded-[28px] bg-[#fbfaf6] shadow-2xl`}
      >
        <header className="flex shrink-0 items-start justify-between gap-5 border-b border-[#e4ded2] bg-[#fbfaf6] px-5 py-5 sm:px-8 sm:py-6">
          <div className="min-w-0">
            {eyebrow && <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#e85d4a]">{eyebrow}</p>}
            <h2 id={titleId} className="mt-1 break-words font-serif text-2xl leading-tight text-[#193b36] sm:text-3xl">{title}</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid size-11 shrink-0 place-items-center rounded-full text-2xl leading-none text-[#64736c] transition hover:bg-[#eee9df] hover:text-[#193b36] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e85d4a]"
          >
            ×
          </button>
        </header>
        <div className="admin-modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-8 sm:py-7">
          {children}
        </div>
      </section>
    </div>
  )
}

export default AdminModal
