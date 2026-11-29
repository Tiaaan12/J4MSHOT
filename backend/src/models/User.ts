import mongoose, { type InferSchemaType } from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    accountStatus: { type: String, enum: ['active', 'disabled'], default: 'active' },
    sessionVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String, index: true, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
)

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId }
export const User = mongoose.model('User', userSchema)
