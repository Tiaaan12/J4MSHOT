import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { CookieOptions, NextFunction, Request, Response } from 'express'
import { env } from './config/env.js'

const SESSION_TTL_MS = 8 * 60 * 60 * 1000
export const sessionCookieName = env.authCookieSecure ? '__Host-jamshot-session' : 'jamshot-session'
const csrfCookieName = env.authCookieSecure ? '__Host-jamshot-csrf' : 'jamshot-csrf'

function cookieOptions(httpOnly: boolean): CookieOptions {
  return {
    httpOnly,
    secure: env.authCookieSecure,
    sameSite: env.authCookieSameSite,
    path: '/',
  }
}

export function setSessionCookie(response: Response, token: string): void {
  response.cookie(sessionCookieName, token, { ...cookieOptions(true), maxAge: SESSION_TTL_MS })
}

export function clearSessionCookie(response: Response): void {
  response.clearCookie(sessionCookieName, cookieOptions(true))
}

export function setCsrfCookie(response: Response, token: string): void {
  response.cookie(csrfCookieName, token, { ...cookieOptions(true), maxAge: SESSION_TTL_MS })
}

export function readSessionCookie(request: Request): string | null {
  const prefix = `${sessionCookieName}=`
  const pair = request.headers.cookie?.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix))
  return pair ? pair.slice(prefix.length) : null
}

export function issueCsrfToken(request: Request, response: Response): string {
  const existingToken = readCsrfCookie(request)
  const token = existingToken && /^[a-f\d]{64}$/i.test(existingToken) ? existingToken : randomBytes(32).toString('hex')
  if (token !== existingToken) setCsrfCookie(response, token)
  response.setHeader('Cache-Control', 'no-store')
  return token
}

function readCsrfCookie(request: Request): string | null {
  const prefix = `${csrfCookieName}=`
  const pair = request.headers.cookie?.split(';').map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix))
  return pair ? pair.slice(prefix.length) : null
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false
  try {
    return new URL(origin).origin === new URL(env.clientOrigin).origin
  } catch {
    return false
  }
}

export function requireCsrf(request: Request, response: Response, next: NextFunction): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    next()
    return
  }

  const origin = request.get('origin')
  const csrfCookie = readCsrfCookie(request)
  const csrfHeader = request.get('x-csrf-token')
  const validOrigin = isAllowedOrigin(origin)

  const cookieBuffer = csrfCookie ? Buffer.from(csrfCookie) : Buffer.alloc(0)
  const headerBuffer = csrfHeader ? Buffer.from(csrfHeader) : Buffer.alloc(0)
  const validToken = /^[a-f\d]{64}$/i.test(csrfCookie ?? '')
    && cookieBuffer.length === 64
    && headerBuffer.length === cookieBuffer.length
    && timingSafeEqual(cookieBuffer, headerBuffer)

  if (!validOrigin || !validToken) {
    response.status(403).json({ message: 'Request verification failed. Refresh the page and try again.' })
    return
  }
  next()
}
