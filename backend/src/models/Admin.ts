import mongoose, { type InferSchemaType } from 'mongoose'

const adminSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  },
  { timestamps: true },
)

export type AdminDocument = InferSchemaType<typeof adminSchema> & { _id: mongoose.Types.ObjectId }
export const Admin = mongoose.model('Admin', adminSchema)
