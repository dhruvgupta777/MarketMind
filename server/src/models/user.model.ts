import mongoose, { Schema, type Model } from 'mongoose';

export interface UserDocument extends mongoose.Document {
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

userSchema.set('toJSON', {
  transform: (_document, value) => {
    Reflect.deleteProperty(value, 'passwordHash');
    Reflect.deleteProperty(value, '__v');
    return value;
  },
});

export const User =
  (mongoose.models.User as Model<UserDocument> | undefined) ??
  mongoose.model<UserDocument>('User', userSchema);
