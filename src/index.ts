import { schedule } from 'node-cron';

import { connectDatabase, disconnectDatabase } from './config/database.ts';
import { PublishedGiveawayModel } from './models/published-giveaway.model.ts';
import { fetchGiveaways } from './services/gamerpower.service.ts';
import { checkInstagramToken } from './services/instagram.service.ts';
import { processGiveaway } from './services/publication.service.ts';
import { UnavailableInKoreaError } from './services/store.service.ts';

let isRunning = false;

async function runJob(): Promise<void> {
    if (isRunning) return;

    isRunning = true;

    try {
        await connectDatabase();
        await checkInstagramToken();

        const giveaways = await fetchGiveaways();

        console.log(`무료 게임 ${giveaways.length}개 찾았습니다.`);

        if (giveaways.length === 0) return;

        await PublishedGiveawayModel.init();

        const existing = await PublishedGiveawayModel.find({
            giveawayId: { $in: giveaways.map((giveaway) => giveaway.id) }
        })
            .select('giveawayId status containerId')
            .lean();

        const pending = existing.filter((game) => game.status === 'publishing' || game.status === 'needs_review');
        if (pending.length > 0) {
            console.warn(`게시 여부를 확인해야 하는 게임: ${pending.map((game) => game.giveawayId).join(', ')}`);
        }

        const seenIds = new Set(existing.map((game) => game.giveawayId));
        const unpublished = giveaways.filter((giveaway) => {
            if (seenIds.has(giveaway.id)) return false;

            seenIds.add(giveaway.id);

            return true;
        });

        console.log(`새로 올릴 게임 ${unpublished.length}개`);

        for (const giveaway of unpublished) {
            try {
                const mediaId = await processGiveaway(giveaway);
                if (mediaId) console.log(`게임 ${giveaway.id} 게시했습니다. (Instagram ID: ${mediaId})`);
                else console.log(`게임 ${giveaway.id}: 이미 게시됐거나 다른 작업에서 처리 중입니다.`);
            } catch (error) {
                if (error instanceof UnavailableInKoreaError) {
                    console.log(`게임 ${giveaway.id} 건너뜀: ${error.message}`);
                } else {
                    console.error(`게임 ${giveaway.id} 게시 중 오류:`, error);
                }
            }
        }
    } catch (error) {
        console.error('게시 작업 중 오류:', error);
    } finally {
        await disconnectDatabase();
        isRunning = false;
    }
}

schedule('*/30 * * * *', runJob, { timezone: 'Asia/Seoul', noOverlap: true });
void runJob();
