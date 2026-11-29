import { useEffect, useRef, type ReactNode } from 'react'
import { clearLocalAuth, getMyProfile, getSavedUser, logOut, saveAuth } from '../lib/api'

const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000
const ACTIVITY_STORAGE_KEY = 'jamshot-last-activity'
const publicAuthPaths = ['/login', '/signup', '/forgot-password', '/reset-password']

type SessionManagerProps = { children: ReactNode }

function SessionManager({ children }: SessionManagerProps) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const storedActivity = Number(localStorage.getItem(ACTIVITY_STORAGE_KEY))
    let lastActivityAt = Number.isFinite(storedActivity) && storedActivity > 0 && storedActivity <= Date.now()
      ? storedActivity
      : Date.now()
    let lastStoredAt = lastActivityAt
    let redirecting = false
    let active = false

    const redirectToLogin = (reason?: string) => {
      if (redirecting) return
      redirecting = true
      const suffix = reason ? `?reason=${encodeURIComponent(reason)}` : ''
      window.location.replace(`/login${suffix}`)
    }

    const startMonitoring = () => {
      if (active) return
      active = true
      scheduleTimeout()
    }

    const expireSession = () => {
      if (timer.current) clearTimeout(timer.current)
      void logOut().catch(() => undefined).finally(() => redirectToLogin('inactivity'))
    }

    const scheduleTimeout = () => {
      if (timer.current) clearTimeout(timer.current)
      if (!active) return
      const elapsed = Date.now() - lastActivityAt
      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        expireSession()
        return
      }
      timer.current = setTimeout(scheduleTimeout, INACTIVITY_TIMEOUT_MS - elapsed)
    }

    const recordActivity = () => {
      lastActivityAt = Date.now()
      if (lastActivityAt - lastStoredAt >= 1000) {
        localStorage.setItem(ACTIVITY_STORAGE_KEY, String(lastActivityAt))
        lastStoredAt = lastActivityAt
      }
      scheduleTimeout()
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACTIVITY_STORAGE_KEY && event.newValue) {
        const sharedActivity = Number(event.newValue)
        if (Number.isFinite(sharedActivity)) {
          lastActivityAt = sharedActivity
          lastStoredAt = sharedActivity
          scheduleTimeout()
        }
      }
      if (event.key === 'jamshot-user' && !event.newValue) {
        active = false
        if (timer.current) clearTimeout(timer.current)
        if (!publicAuthPaths.includes(window.location.pathname)) redirectToLogin()
      }
      if (event.key === 'jamshot-user' && event.newValue && !active) startMonitoring()
    }

    const validateSession = async () => {
      try {
        const result = await getMyProfile()
        if (!result.user) {
          const hadSavedUser = Boolean(getSavedUser())
          clearLocalAuth()
          if (hadSavedUser || ['/account', '/admin'].includes(window.location.pathname)) {
            if (!publicAuthPaths.includes(window.location.pathname)) redirectToLogin()
          }
          return
        }
        if (!getSavedUser() && result.user.id && result.user.role) {
          saveAuth({ user: result.user })
          window.location.reload()
          return
        }
        startMonitoring()
      } catch {
        // Keep the local session during temporary network failures.
      }
    }

    const activityEvents: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart', 'scroll']
    activityEvents.forEach((eventName) => window.addEventListener(eventName, recordActivity, { passive: true }))
    window.addEventListener('storage', handleStorage)
    document.addEventListener('visibilitychange', scheduleTimeout)
    if (getSavedUser()) startMonitoring()
    void validateSession()

    return () => {
      if (timer.current) clearTimeout(timer.current)
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, recordActivity))
      window.removeEventListener('storage', handleStorage)
      document.removeEventListener('visibilitychange', scheduleTimeout)
    }
  }, [])

  return children
}

export default SessionManager
