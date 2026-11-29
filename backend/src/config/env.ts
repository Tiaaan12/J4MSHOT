import 'dotenv/config'

const port = Number(process.env.PORT ?? 5000)
const mongoUri = process.env.MONGODB_URI?.trim() || process.env.MONGO_URI?.trim() || 'mongodb://127.0.0.1:27017/jamshot'
const smtpPort = Number(process.env.SMTP_PORT ?? 587)
const authCookieSameSiteValue = (process.env.AUTH_COOKIE_SAME_SITE ?? 'lax').toLowerCase()

if (/<(?:atlas-)?(?:username|password|db_password)>|<url-encoded-atlas-password>/i.test(mongoUri)) {
  throw new Error('MONGODB_URI contains placeholder credentials. Replace it with a real Atlas connection string.')
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535')
}

if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
  throw new Error('SMTP_PORT must be an integer between 1 and 65535')
}

if (!['strict', 'lax', 'none'].includes(authCookieSameSiteValue)) {
  throw new Error('AUTH_COOKIE_SAME_SITE must be strict, lax, or none')
}

const authCookieSameSite = authCookieSameSiteValue as 'strict' | 'lax' | 'none'

export const env = {
  port,
  mongoUri,
  mongoDnsServers: (process.env.MONGODB_DNS_SERVERS ?? '').split(',').map((server) => server.trim()).filter(Boolean),
  mongoTlsMaxVersion: process.env.MONGODB_TLS_MAX_VERSION?.trim() || 'TLSv1.2',
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  adminEmail: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  jwtSecret: process.env.JWT_SECRET ?? '',
  demoAdminEmail: process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase(),
  demoAdminPassword: process.env.DEMO_ADMIN_PASSWORD ?? '',
  demoCustomerEmail: process.env.DEMO_CUSTOMER_EMAIL?.trim().toLowerCase(),
  demoCustomerPassword: process.env.DEMO_CUSTOMER_PASSWORD ?? '',
  smtpHost: process.env.SMTP_HOST?.trim() ?? '',
  smtpPort,
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER?.trim() ?? '',
  smtpPassword: process.env.SMTP_PASSWORD ?? '',
  smtpFrom: process.env.SMTP_FROM?.trim() ?? '',
  authCookieSameSite,
  authCookieSecure: process.env.NODE_ENV === 'production' || authCookieSameSite === 'none',
}