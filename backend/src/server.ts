import { createApp } from './app.js'
import { env } from './config/env.js'
import { connectToDatabase, disconnectFromDatabase } from './db.js'

const app = createApp(env.clientOrigin)

async function startServer(): Promise<void> {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET is required.')
  }
  await connectToDatabase(env.mongoUri)

  const server = app.listen(env.port, () => {
    console.log(`Backend listening on http://localhost:${env.port}`)
  })

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}; shutting down`)
    server.close(async (error) => {
      if (error) {
        console.error('Failed to close the HTTP server', error)
        process.exitCode = 1
      }

      await disconnectFromDatabase()
    })
  }

  process.once('SIGINT', () => void shutdown('SIGINT'))
  process.once('SIGTERM', () => void shutdown('SIGTERM'))
}

startServer().catch((error: unknown) => {
  console.error('Failed to start backend', error)
  process.exitCode = 1
})
