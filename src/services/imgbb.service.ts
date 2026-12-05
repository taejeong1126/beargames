import { env } from '../config/env.ts';

export async function uploadImage(image: Buffer): Promise<string> {
    if (image.length > 32 * 1024 * 1024) throw new Error('이미지 크기가 ImgBB 제한인 32MB를 초과했습니다.');

    const form = new FormData();
    form.set('image', image.toString('base64'));

    const response = await fetch(`https://api.imgbb.com/1/upload?expiration=86400&key=${encodeURIComponent(env.IMGBB_API_KEY)}`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(60_000)
    });

    if (!response.ok) throw new Error(`ImgBB 이미지 업로드 실패: HTTP ${response.status}`);

    const result = (await response.json()) as {
        success?: boolean;
        data?: {
            url?: string;
        };
    };

    if (result?.success !== true || typeof result.data?.url !== 'string' || !result.data.url) {
        throw new Error('ImgBB 이미지 업로드 응답이 올바르지 않습니다.');
    }

    return result.data.url;
}
