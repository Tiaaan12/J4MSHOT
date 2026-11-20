import dns from 'node:dns'
import tls from 'node:tls'
import mongoose from 'mongoose'
import { env } from './config/env.js'

async function resolveAtlasSeedUri(mongoUri: string): Promise<string> {
  if (!mongoUri.startsWith('mongodb+srv://')) return mongoUri
  const parsed = new URL(mongoUri.replace('mongodb+srv://', 'https://'))
  const records = await dns.promises.resolveSrv(parsed.hostname)
  if (!records.length) throw new Error(`No MongoDB SRV records found for ${parsed.hostname}.`)
  const txtRecords = await dns.promises.resolveTxt(parsed.hostname)
  const txtOptions = new URLSearchParams(txtRecords.flat().join('&'))
  txtOptions.forEach((value, key) => {
    if (!parsed.searchParams.has(key)) parsed.searchParams.set(key, value)
  })
  const query = parsed.searchParams.toString()
  const seeds = records.map((record) => `${record.name.replace(/\.$/, '')}:${record.port}`).join(',')
  return `mongodb://${seeds}${parsed.pathname || '/'}${query ? `?${query}` : ''}`
}

export async function connectToDatabase(mongoUri: string): Promise<void> {
  if (env.mongoDnsServers.length) dns.setServers(env.mongoDnsServers)
  const isAtlasSrv = mongoUri.startsWith('mongodb+srv://')
  const resolvedUri = (await resolveAtlasSeedUri(mongoUri)).replace(/^(mongodb(?:\+srv)?:\/\/)[^@]+@/, '$1')
  const useTls = isAtlasSrv || /[?&]tls=true(?:&|$)/i.test(resolvedUri)
  const parsed = new URL(mongoUri.replace(/^mongodb(\+srv)?:\/\//, 'https://'))
  const auth = parsed.username
    ? { username: decodeURIComponent(parsed.username), password: decodeURIComponent(parsed.password) }
    : undefined
  await mongoose.connect(resolvedUri, {
    tls: useTls,
    secureContext: useTls
      ? tls.createSecureContext({ maxVersion: env.mongoTlsMaxVersion as tls.SecureVersion })
      : undefined,
    auth,
    authSource: parsed.searchParams.get('authSource') ?? undefined,
  })
}

export async function disconnectFromDatabase(): Promise<void> {
  await mongoose.disconnect()
}
