import { model, Schema } from 'mongoose';

const instagramTokenSchema = new Schema(
    {
        _id: { type: String, default: 'instagram' },
        accessToken: { type: String, required: true, select: false },
        expiresAt: { type: Date, default: null }
    },
    { timestamps: true, collection: 'instagramTokens' }
);

export const InstagramTokenModel = model('InstagramToken', instagramTokenSchema);
