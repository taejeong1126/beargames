import { schedule } from 'node-cron';
import { fetchGiveaways } from './services/gamerpower.service.ts';

let isRunning = false;

async function runJob(): Promise<void> {
    if (isRunning) return;

    isRunning = true;

    try {
        const giveaways = await fetchGiveaways();
        console.log(`조건에 맞는 무료 게임 ${giveaways.length}건 조회`);
    } catch (error) {
        console.error('무료 게임 처리 실패:', error);
    } finally {
        isRunning = false;
    }
}

schedule('*/10 * * * *', runJob, { timezone: 'Asia/Seoul', noOverlap: true });
void runJob();
