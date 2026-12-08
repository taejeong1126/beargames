import { PublishedGiveawayModel } from '../models/published-giveaway.model.ts';
import type { Giveaway } from './gamerpower.service.ts';
import { renderGameCard } from './image.service.ts';
import { uploadImage } from './imgbb.service.ts';
import { publishGame } from './instagram.service.ts';
import { enrichGiveaway, UnavailableInKoreaError } from './store.service.ts';

export async function processGiveaway(giveaway: Giveaway, retry = false): Promise<string | null> {
    let publication = retry
        ? await PublishedGiveawayModel.findOneAndUpdate(
              { giveawayId: giveaway.id, status: 'failed' },
              { $set: { status: 'publishing' }, $unset: { lastError: '', containerId: '' } },
              { new: true }
          )
        : null;

    if (retry && !publication) throw new Error(`게임 ${giveaway.id}은 재시도 가능한 실패 상태가 아닙니다.`);

    let publishAttempted = false;

    try {
        const game = await enrichGiveaway(giveaway);

        if (!publication) {
            try {
                publication = await PublishedGiveawayModel.create({
                    giveawayId: game.giveawayId,
                    platform: game.platform,
                    storeId: game.storeId,
                    title: game.title,
                    storeUrl: game.storeUrl,
                    status: 'publishing'
                });
            } catch (error) {
                if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) return null;
                throw error;
            }
        }
        const publicationId = publication._id;

        const imageUrl = game.images.primary ?? game.images.secondary;
        if (!imageUrl) throw new Error('게임 카드에 사용할 이미지가 없습니다.');

        const response = await fetch(imageUrl, { signal: AbortSignal.timeout(15_000) });
        if (!response.ok) throw new Error(`게임 이미지 다운로드 실패: HTTP ${response.status}`);

        const mimeType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
        if (mimeType !== 'image/jpeg' && mimeType !== 'image/png' && mimeType !== 'image/webp') {
            throw new Error(`지원하지 않는 게임 이미지 형식입니다: ${mimeType ?? '알 수 없음'}`);
        }

        const image = Buffer.from(await response.arrayBuffer());
        const card = await renderGameCard(image, mimeType, game, 'jpeg');
        const hostedImageUrl = await uploadImage(card);

        const mediaId = await publishGame(
            game,
            hostedImageUrl,
            async (containerId) => {
                const saved = await PublishedGiveawayModel.updateOne({ _id: publicationId }, { $set: { containerId } });
                if (saved.matchedCount !== 1) throw new Error('Instagram 컨테이너 ID를 저장하지 못했습니다.');
            },
            async () => {
                const saved = await PublishedGiveawayModel.updateOne({ _id: publicationId }, { $set: { status: 'needs_review' } });
                if (saved.matchedCount !== 1) throw new Error('Instagram 게시 시도 상태를 저장하지 못했습니다.');
                publishAttempted = true;
            }
        );

        const saved = await PublishedGiveawayModel.updateOne(
            { _id: publicationId },
            { $set: { status: 'published', publishedAt: new Date() }, $unset: { lastError: '' } }
        );
        if (saved.matchedCount !== 1) throw new Error('Instagram 게시 결과를 DB에 저장하지 못했습니다.');

        return mediaId;
    } catch (error) {
        if (error instanceof UnavailableInKoreaError) {
            const excluded = {
                status: 'excluded' as const,
                lastError: error.message
            };
            try {
                if (publication) {
                    await PublishedGiveawayModel.updateOne({ _id: publication._id }, { $set: excluded });
                } else {
                    await PublishedGiveawayModel.create({
                        giveawayId: giveaway.id,
                        platform: error.platform,
                        storeId: error.storeId,
                        title: giveaway.title,
                        storeUrl: error.storeUrl,
                        ...excluded
                    });
                }
            } catch (saveError) {
                if (!(typeof saveError === 'object' && saveError !== null && 'code' in saveError && saveError.code === 11000)) {
                    throw saveError;
                }
            }
            throw error;
        }

        if (publication) {
            try {
                await PublishedGiveawayModel.updateOne(
                    { _id: publication._id },
                    {
                        $set: {
                            status: publishAttempted ? 'needs_review' : 'failed',
                            lastError: error instanceof Error ? error.message : String(error)
                        }
                    }
                );
            } catch (saveError) {
                console.error(`게임 ${giveaway.id}의 실패 기록을 저장하지 못했습니다:`, saveError);
            }
        }
        throw error;
    }
}
