import mongoose from 'mongoose';

import { env } from './env.ts';

export async function connectDatabase(): Promise<void> {
    await mongoose.connect(env.MONGODB_URI, { dbName: 'beargames' });
}

export async function disconnectDatabase(): Promise<void> {
    try {
        await mongoose.disconnect();
    } catch (error) {
        console.error('DB 연결을 끊지 못했습니다:', error);
    }
}
