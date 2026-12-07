import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { Resvg } from '@resvg/resvg-js';
import { encode } from 'jpeg-js';
import { createElement } from 'react';
import satori from 'satori';

import { GameCard } from '../templates/GameCard.tsx';

export interface CardGame {
    title: string;
    platform: 'steam' | 'epic-games-store';
    originalPrice: string | null;
    startsAt: string | null;
    expiresAt: string;
}

export async function renderGameCard(
    image: Buffer,
    mimeType: 'image/jpeg' | 'image/png' | 'image/webp',
    game: CardGame,
    format: 'png' | 'jpeg' = 'png'
): Promise<Buffer> {
    if (image.length === 0) throw new Error('게임 이미지가 비어 있습니다.');
    const startsAt = game.startsAt ? new Date(game.startsAt) : null;
    const expiresAt = new Date(game.expiresAt);

    if (Number.isNaN(expiresAt.getTime()) || (startsAt && Number.isNaN(startsAt.getTime()))) {
        throw new Error('게임 배포 기간이 올바르지 않습니다.');
    }

    const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: 'long',
        day: 'numeric'
    });

    const yearFormatter = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        year: 'numeric'
    });

    let period = `${dateFormatter.format(expiresAt)}까지`;

    if (startsAt) {
        if (yearFormatter.format(startsAt) === yearFormatter.format(expiresAt)) {
            period = `${dateFormatter.format(startsAt)} ~ ${dateFormatter.format(expiresAt)}`;
        } else {
            period = `${yearFormatter.format(startsAt)} ${dateFormatter.format(startsAt)} ~ ${yearFormatter.format(expiresAt)} ${dateFormatter.format(expiresAt)}`;
        }
    }

    const fontFiles = [
        ['Pretendard-Regular.otf', 400],
        ['Pretendard-Medium.otf', 500],
        ['Pretendard-SemiBold.otf', 600],
        ['Pretendard-ExtraBold.otf', 800]
    ] as const;

    const [fonts, logo] = await Promise.all([
        Promise.all(
            fontFiles.map(async ([file, weight]) => ({
                name: 'Pretendard',
                data: Uint8Array.from(await readFile(resolve('assets', 'fonts', file))).buffer,
                weight,
                style: 'normal' as const
            }))
        ),
        readFile(resolve('assets', 'logos', `${game.platform === 'steam' ? 'steam' : 'epic'}.svg`))
    ]);

    const renderOptions = {
        width: 1080,
        height: 1350,
        fonts
    };

    const resvgOptions = {
        font: {
            loadSystemFonts: false
        }
    };

    const titleStyle = {
        display: 'block' as const,
        width: 952,
        fontFamily: 'Pretendard',
        fontWeight: 800,
        lineHeight: 1.1,
        letterSpacing: -1.5,
        wordBreak: 'break-word' as const
    };

    let titleFontSize = 52;

    for (let size = 98; size >= 52; size -= 2) {
        const titleSvg = await satori(
            createElement(
                'div',
                {
                    style: {
                        ...titleStyle,
                        fontSize: size
                    }
                },
                game.title
            ),
            {
                ...renderOptions,
                width: 952
            }
        );

        const titleBounds = new Resvg(titleSvg, resvgOptions).innerBBox();

        if (!titleBounds || titleBounds.height <= size * 1.1 * 2) {
            titleFontSize = size;
            break;
        }
    }

    const imageDataUrl = `data:${mimeType};base64,${image.toString('base64')}`;
    const backgroundSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
            <defs>
                <image id="artwork" href="${imageDataUrl}" width="1080" height="1350" preserveAspectRatio="xMidYMid slice" />
                <filter id="blur" x="-10%" y="-10%" width="120%" height="120%">
                    <feGaussianBlur stdDeviation="60" />
                </filter>
                <linearGradient id="blurFade" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="38%" stop-color="black" />
                    <stop offset="68%" stop-color="white" />
                </linearGradient>
                <mask id="bottomBlur">
                    <rect width="1080" height="1350" fill="url(#blurFade)" />
                </mask>
            </defs>
            <use href="#artwork" />
            <use href="#artwork" filter="url(#blur)" mask="url(#bottomBlur)" />
        </svg>
    `;

    const background = new Resvg(backgroundSvg, resvgOptions).render().asPng();

    const cardSvg = await satori(
        GameCard({
            image: `data:image/png;base64,${background.toString('base64')}`,
            logo: `data:image/svg+xml;base64,${logo.toString('base64')}`,
            title: game.title,
            titleFontSize,
            originalPrice: game.originalPrice,
            period
        }),
        renderOptions
    );

    const card = new Resvg(cardSvg, resvgOptions).render();

    return format === 'jpeg' ? encode({ data: card.pixels, width: card.width, height: card.height }, 90).data : card.asPng();
}
