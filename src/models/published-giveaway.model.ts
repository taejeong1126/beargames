import { model, Schema } from 'mongoose';

const publishedGiveawaySchema = new Schema(
    {
        giveawayId: { type: Number, required: true, unique: true },
        platform: { type: String, enum: ['steam', 'epic-games-store'], required: true },
        storeId: { type: String, required: true },
        title: { type: String, required: true },
        storeUrl: { type: String, required: true },
        status: { type: String, enum: ['publishing', 'failed', 'needs_review', 'published', 'excluded'], default: 'published', required: true },
        containerId: { type: String },
        lastError: { type: String },
        publishedAt: { type: Date }
    },
    { timestamps: true, collection: 'publishedGiveaways' }
);

export const PublishedGiveawayModel = model('PublishedGiveaway', publishedGiveawaySchema);
