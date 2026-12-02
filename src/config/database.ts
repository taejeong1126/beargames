import mongoose from 'mongoose';
import { env } from './env.ts';

export async function connectDatabase(): Promise<void> {
    await mongoose.connect(env.MONGODB_URI, { dbName: 'beargames' });
}

export async function disconnectDatabase(): Promise<void> {
    await mongoose.disconnect();
}
