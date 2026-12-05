import { setTimeout } from 'node:timers/promises';

import { env } from '../config/env.ts';
import { InstagramTokenModel } from '../models/instagram-token.model.ts';
import { createInstagramCaption, type InstagramGame } from '../templates/InstagramCaption.ts';

const REFRESH_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export async function checkInstagramToken(): Promise<void> {
    const token = await InstagramTokenModel.findById('instagram').select('+accessToken').lean();
    if (!token?.accessToken) throw new Error('MongoDB에 Instagram 장기 토큰이 없습니다. 먼저 set 명령으로 등록하세요.');

    const now = new Date();
    if (token.expiresAt && token.expiresAt <= now) {
        throw new Error('Instagram 토큰이 만료되었습니다. 새 장기 토큰을 발급받아 등록하세요.');
    }
    if (token.expiresAt && token.expiresAt.getTime() - now.getTime() > REFRESH_WINDOW_MS) return;

    try {
        const expiresAt = await refreshInstagramToken();
        console.log(`Instagram 토큰을 갱신했습니다. 다음 만료: ${expiresAt.toISOString()}`);
    } catch (error) {
        console.error('Instagram 토큰 갱신 중 오류:', error);
        if (!token.expiresAt) {
            console.warn('토큰 만료일을 알 수 없어 다음 실행 때 다시 확인합니다.');
        }
    }
}

export async function refreshInstagramToken(): Promise<Date> {
    const token = await InstagramTokenModel.findById('instagram').select('+accessToken').lean();

    if (!token?.accessToken) throw new Error('MongoDB에 Instagram 장기 토큰이 없습니다. 먼저 set 명령으로 등록하세요.');
    if (token.expiresAt && token.expiresAt <= new Date()) {
        throw new Error('Instagram 토큰이 만료되었습니다. 새 장기 토큰을 발급받아 등록하세요.');
    }

    const response = await fetch(
        `https://graph.instagram.com/refresh_access_token?${new URLSearchParams({
            grant_type: 'ig_refresh_token',
            access_token: token.accessToken
        })}`,
        { signal: AbortSignal.timeout(30_000) }
    );
    if (!response.ok) throw new Error(`Instagram 토큰 갱신 실패: HTTP ${response.status}`);

    const refreshed = (await response.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
    const expiresIn = refreshed?.expires_in;
    if (!refreshed?.access_token || typeof expiresIn !== 'number' || !Number.isFinite(expiresIn) || expiresIn <= 0) {
        throw new Error('Instagram 토큰 갱신 응답에 토큰 또는 만료 기간이 없습니다.');
    }

    const expiresAt = new Date(Date.now() + expiresIn * 1000);
    const saved = await InstagramTokenModel.updateOne(
        { _id: 'instagram' },
        { $set: { accessToken: refreshed.access_token, expiresAt } },
        { runValidators: true }
    );
    if (saved.matchedCount !== 1) throw new Error('Instagram 토큰 갱신 결과를 MongoDB에 저장하지 못했습니다.');
    return expiresAt;
}

export async function publishGame(
    game: InstagramGame,
    imageUrl: string,
    saveContainerId: (containerId: string) => Promise<void>,
    beforePublish: () => Promise<void>
): Promise<string> {
    const userId = env.INSTAGRAM_USER_ID;
    const token = await InstagramTokenModel.findById('instagram').select('+accessToken').lean();
    if (!token?.accessToken) throw new Error('MongoDB에 Instagram 장기 토큰이 없습니다.');
    if (token.expiresAt && token.expiresAt <= new Date()) throw new Error('Instagram 토큰이 만료되었습니다.');

    const headers = { Authorization: `Bearer ${token.accessToken}`, 'Content-Type': 'application/json' };
    const createResponse = await fetch(`https://graph.instagram.com/v27.0/${encodeURIComponent(userId)}/media`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ image_url: imageUrl, caption: createInstagramCaption(game) }),
        signal: AbortSignal.timeout(30_000)
    });
    if (!createResponse.ok) throw new Error(`Instagram 미디어 컨테이너 생성 실패: HTTP ${createResponse.status}`);

    const created = (await createResponse.json().catch(() => null)) as { id?: string } | null;
    if (!created?.id) throw new Error('Instagram 미디어 컨테이너 ID가 반환되지 않았습니다.');
    const containerId = created.id;
    await saveContainerId(containerId);

    let status = 'IN_PROGRESS';
    for (let attempt = 0; status === 'IN_PROGRESS' && attempt < 5; attempt++) {
        const statusResponse = await fetch(`https://graph.instagram.com/v27.0/${encodeURIComponent(containerId)}?fields=status_code`, {
            headers,
            signal: AbortSignal.timeout(15_000)
        });
        if (!statusResponse.ok) throw new Error(`Instagram 미디어 컨테이너 상태 조회 실패: HTTP ${statusResponse.status}`);

        const result = (await statusResponse.json().catch(() => null)) as { status_code?: string } | null;
        if (!result?.status_code) throw new Error('Instagram 미디어 컨테이너 상태가 반환되지 않았습니다.');
        status = result.status_code;
        if (status === 'IN_PROGRESS' && attempt < 4) await setTimeout(60_000);
    }
    if (status !== 'FINISHED') throw new Error(`Instagram 미디어 컨테이너 ${containerId} 상태 확인 필요: ${status}`);

    await beforePublish();
    const publishResponse = await fetch(`https://graph.instagram.com/v27.0/${encodeURIComponent(userId)}/media_publish`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ creation_id: containerId }),
        signal: AbortSignal.timeout(30_000)
    });
    if (!publishResponse.ok)
        throw new Error(`Instagram 미디어 게시 결과 확인 필요 (컨테이너 ${containerId}): HTTP ${publishResponse.status}`);

    const published = (await publishResponse.json().catch(() => null)) as { id?: string } | null;
    if (!published?.id) throw new Error(`Instagram 미디어 게시 결과 확인 필요 (컨테이너 ${containerId}): 게시물 ID 없음`);
    return published.id;
}
