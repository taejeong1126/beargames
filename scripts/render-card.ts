import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { renderGameCard } from '../src/services/image.service.ts';

const title = 'MStrange Antiquities';
const platform = 'epic-games-store';
const originalPrice = '₩18,400';
const startsAt = '2026-12-04T00:00:00Z';
const expiresAt = '2026-12-10T16:00:00.000Z';

(async () => {
    const response = await fetch('https://cdn1.epicgames.com/spt-assets/d0e3b7c3690c485ca7a435d298262ab2/strange-antiquities-1kl5s.png', {
        signal: AbortSignal.timeout(15_000)
    });
    if (!response.ok) throw new Error(`이미지 다운로드 실패: HTTP ${response.status}`);

    const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
    if (mimeType !== 'image/jpeg' && mimeType !== 'image/png' && mimeType !== 'image/webp') {
        throw new Error(`지원하지 않는 이미지 형식입니다: ${mimeType ?? '알 수 없음'}`);
    }
    const image = Buffer.from(await response.arrayBuffer());

    await writeFile(
        resolve('game-card-preview.png'),
        await renderGameCard(image, mimeType, { title, platform, originalPrice, startsAt, expiresAt })
    );

    console.log('카드 미리보기를 game-card-preview.png에 저장했습니다.');
})().catch((error: unknown) => {
    console.error('카드 미리보기 생성 중 오류:', error);
});
