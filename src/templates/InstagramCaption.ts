export type InstagramGame = {
    title: string;
    platform: 'steam' | 'epic-games-store';
    originalPrice: string | null;
    description: string | null;
    storeUrl: string;
    startsAt: string | null;
    expiresAt: string;
};

export function createInstagramCaption(game: InstagramGame): string {
    const expiresAt = new Date(game.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) throw new Error('무료 배포 종료일이 올바르지 않습니다.');

    const startsAt = game.startsAt ? new Date(game.startsAt) : null;
    if (startsAt && Number.isNaN(startsAt.getTime())) throw new Error('무료 배포 시작일이 올바르지 않습니다.');

    const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    const period = startsAt
        ? `${dateFormatter.format(startsAt)} ~ ${dateFormatter.format(expiresAt)}`
        : `${dateFormatter.format(expiresAt)}까지`;

    const price = game.originalPrice ? `${game.originalPrice} → 무료` : '무료 (정가 정보 없음)';
    const description =
        game.description
            ?.replace(/<[^>]*>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 600) || '없음';

    const platform = game.platform === 'steam' ? 'Steam' : 'Epic Games';
    const platformTag = game.platform === 'steam' ? '#스팀' : '#에픽게임즈';

    const caption = [
        `${game.title} 무료 배포`,
        ``,
        `게임설명:`,
        `${description}`,
        ``,
        `🎮 게임: ${game.title}`,
        `🛒 플랫폼: ${platform}`,
        `💰 가격: ${price}`,
        `📅 기간: ${period}`,
        ``,
        `기간 내 라이브러리에 등록하면 영구 소장할 수 있어요.`,
        `🔗 ${game.storeUrl}`,
        ``,
        `🎮 BEARGAMES의 지속적인 무료 게임 콘텐츠 제작에 여러분의 후원이 큰 힘이 됩니다.`,
        `☕ https://fairy.hada.io/@taejeong`,
        ``,
        `👨‍💻 Developed by Taejeong Kim`,
        `GitHub: https://github.com/taejeong1126`,
        `Email: beargames@taejeong.xyz`,
        ``,
        `#BEARGAMES #무료게임 ${platformTag}`
    ].join('\n');

    return caption;
}
