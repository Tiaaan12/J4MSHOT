import 'dotenv/config'
import fs from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import { connectToDatabase, disconnectFromDatabase } from './db.js'
import { env } from './config/env.js'

const applyChanges = process.argv.includes('--apply')

async function writeBackup(collectionName: string, documents: unknown[]): Promise<string | null> {
  if (!documents.length) return null
  const directory = path.resolve(process.cwd(), 'backups')
  await fs.mkdir(directory, { recursive: true })
  const file = path.join(directory, `jamshot-cleanup-${collectionName}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  await fs.writeFile(file, JSON.stringify(documents, null, 2), 'utf8')
  return file
}

async function cleanup(): Promise<void> {
  await connectToDatabase(env.mongoUri)
  const database = mongoose.connection.db
  if (!database) throw new Error('Database is not connected.')

  const simulationCollections = ['carts', 'orders', 'payments', 'reviews']
  const before: Record<string, number> = {}
  for (const name of simulationCollections) before[name] = await database.collection(name).countDocuments({})

  const report: Record<string, unknown> = {
    mode: applyChanges ? 'apply' : 'dry-run',
    database: database.databaseName,
    before,
  }

  if (applyChanges) {
    const backups: Record<string, string | null> = {}
    for (const name of simulationCollections) {
      const documents = await database.collection(name).find({}).toArray()
      backups[name] = await writeBackup(name, documents)
      await database.collection(name).deleteMany({})
    }
    await database.collection('products').updateMany(
      {},
      { $set: { inventory: 30, isActive: true } },
    )
    report.backups = backups
    report.restoredProductInventory = await database.collection('products').countDocuments({})
  }

  console.log(JSON.stringify(report, null, 2))
}

cleanup().catch((error: unknown) => {
  console.error('Cleanup failed:', error instanceof Error ? error.message : error)
  process.exitCode = 1
}).finally(async () => {
  await disconnectFromDatabase()
})
