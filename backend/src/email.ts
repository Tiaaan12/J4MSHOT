import nodemailer from 'nodemailer'
import { env } from './config/env.js'

export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPassword || !env.smtpFrom) {
    throw new Error('SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM must be configured.')
  }

  const transporter = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    requireTLS: !env.smtpSecure,
    auth: { user: env.smtpUser, pass: env.smtpPassword },
  })

  const resetUrl = new URL('/reset-password', env.clientOrigin)
  resetUrl.hash = new URLSearchParams({ token }).toString()

  try {
    await transporter.sendMail({
      from: env.smtpFrom,
      to: email,
      subject: 'Reset your Jamshot password',
      text: [
        'We received a request to reset your Jamshot password.',
        `Use this link within 20 minutes: ${resetUrl.toString()}`,
        'If you did not request this, you can ignore this email.',
      ].join('\n\n'),
    })
  } finally {
    transporter.close()
  }
}
