import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import mongoose from 'mongoose'
import { adminRouter } from './routes/adminRouter.js'
import { authRouter } from './routes/authRouter.js'
import { cartRouter } from './routes/cartRouter.js'
import { categoryRouter } from './routes/categoryRouter.js'
import { healthRouter } from './routes/healthRouter.js'
import { orderRouter } from './routes/orderRouter.js'
import { productRouter } from './routes/productRouter.js'
import { reviewRouter } from './routes/reviewRouter.js'

export function createApp(clientOrigin: string) {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: clientOrigin, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'] }))
  app.use(express.json({ limit: '32kb' }))

  app.use('/api', healthRouter)
  app.use('/api', authRouter)
  app.use('/api', productRouter)
  app.use('/api', reviewRouter)
  app.use('/api', categoryRouter)
  app.use('/api', cartRouter)
  app.use('/api', orderRouter)
  app.use('/api', adminRouter)

  app.use((_request, response) => {
    response.status(404).json({ message: 'API route not found.' })
  })

  app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
    void next
    if (error instanceof mongoose.Error.CastError) {
      response.status(400).json({ message: 'Invalid resource ID.' })
      return
    }
    console.error(error)
    response.status(500).json({ message: 'An unexpected server error occurred.' })
  })

  return app
}
