import { connectDatabase, disconnectDatabase } from '../src/config/database.ts';
import { PublishedGiveawayModel } from '../src/models/published-giveaway.model.ts';
import { fetchGiveaways } from '../src/services/gamerpower.service.ts';
import { checkInstagramToken } from '../src/services/instagram.service.ts';
import { processGiveaway } from '../src/services/publication.service.ts';

const command = process.argv[2];
const id = Number(process.argv[3]);

if (command !== 'failed' && command !== 'retry') {
    console.error('사용법: yarn publish failed | yarn publish retry <게임 ID>');
    process.exit(1);
}

if (command === 'retry' && (!Number.isSafeInteger(id) || id <= 0)) {
    console.error('게임 ID는 양의 정수로 입력해주세요.');
    process.exit(1);
}

try {
    await connectDatabase();

    if (command === 'failed') {
        const items = await PublishedGiveawayModel.find({ status: { $in: ['failed', 'needs_review', 'publishing'] } })
            .select('giveawayId title status lastError')
            .sort({ updatedAt: -1 })
            .lean();

        if (items.length === 0) console.log('재시도하거나 확인할 게임이 없습니다.');
        for (const item of items) {
            const label = item.status === 'failed' ? '재시도 가능' : '게시 확인 필요';
            console.log(`${item.giveawayId} | ${item.title} | ${label}${item.lastError ? ` | ${item.lastError}` : ''}`);
        }
    } else {
        await checkInstagramToken();
        const publication = await PublishedGiveawayModel.findOne({ giveawayId: id }).select('status').lean();
        if (!publication) throw new Error(`게임 ${id}의 실패 기록이 없습니다.`);
        if (publication.status !== 'failed') throw new Error(`게임 ${id}은 재시도할 수 없습니다. 현재 상태: ${publication.status}`);

        const giveaways = await fetchGiveaways(0);
        const giveaway = giveaways.find((item) => item.id === id);
        if (!giveaway) throw new Error(`게임 ${id}을 현재 GamerPower 목록에서 찾지 못했습니다.`);

        const mediaId = await processGiveaway(giveaway, true);
        console.log(`게임 ${id} 게시했습니다. (Instagram ID: ${mediaId})`);
    }
} catch (error) {
    process.exitCode = 1;
    console.error('게시 명령 실행 중 오류:', error instanceof Error ? error.message : error);
} finally {
    await disconnectDatabase();
}
