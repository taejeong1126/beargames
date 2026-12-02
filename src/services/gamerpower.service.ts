type Giveaway = Record<string, unknown> & {
    platforms: string;
    end_date: string;
};

export async function fetchGiveaways(): Promise<Giveaway[]> {
    const response = await fetch('https://www.gamerpower.com/api/filter?platform=epic-games-store+steam+gog&type=game', {
        signal: AbortSignal.timeout(15_000)
    });

    if (response.status === 201) return [];

    if (!response.ok) {
        throw new Error(`GamerPower API 요청 실패: HTTP ${response.status}`);
    }

    const giveaways: unknown = await response.json();

    if (!Array.isArray(giveaways)) {
        throw new Error('GamerPower API 응답 형식이 올바르지 않습니다.');
    }

    return filterGiveaways(giveaways);
}

function filterGiveaways(giveaways: unknown[], now = new Date()): Giveaway[] {
    const cutoff = now.getTime() + 48 * 60 * 60 * 1000;

    return giveaways.filter((giveaway): giveaway is Giveaway => {
        if (typeof giveaway !== 'object' || giveaway === null || Array.isArray(giveaway)) return false;

        const { platforms, end_date: endDate } = giveaway as Record<string, unknown>;
        if (typeof platforms !== 'string' || typeof endDate !== 'string') return false;

        const hasAllowedPlatform = platforms
            .split(',')
            .some((platform) => ['steam', 'epic games store', 'gog'].includes(platform.trim().toLowerCase()));
        if (!hasAllowedPlatform) return false;

        if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(endDate)) return false;

        const expiresAt = Date.parse(`${endDate.replace(' ', 'T')}Z`);
        return Number.isFinite(expiresAt) && expiresAt >= cutoff;
    });
}
