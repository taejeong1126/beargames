export interface Giveaway {
    id: number;
    title: string;
    platforms: string;
    end_date: string;
    open_giveaway_url: string;
}

export async function fetchGiveaways(minRemainingMs = 12 * 60 * 60 * 1000): Promise<Giveaway[]> {
    const response = await fetch('https://www.gamerpower.com/api/filter?platform=epic-games-store+steam&type=game', {
        signal: AbortSignal.timeout(15_000)
    });

    if (response.status === 201) return [];
    if (!response.ok) throw new Error(`GamerPower API 요청 실패: HTTP ${response.status}`);

    const body: unknown = await response.json();

    if (!Array.isArray(body)) throw new Error('GamerPower API 응답 형식이 올바르지 않습니다.');

    const cutoff = Date.now() + minRemainingMs;
    const giveaways: Giveaway[] = [];

    for (const item of body) {
        if (typeof item !== 'object' || item === null) continue;

        const { id, title, platforms, end_date: endDate, open_giveaway_url: url } = item as Record<string, unknown>;

        if (
            typeof id !== 'number' ||
            !Number.isInteger(id) ||
            typeof title !== 'string' ||
            !title.trim() ||
            typeof platforms !== 'string' ||
            typeof endDate !== 'string' ||
            typeof url !== 'string'
        ) {
            continue;
        }

        const allowed = platforms
            .toLowerCase()
            .split(',')
            .some((name) => ['steam', 'epic games store'].includes(name.trim()));

        if (!allowed || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(endDate)) continue;

        const expiresAt = new Date(`${endDate.replace(' ', 'T')}Z`);

        if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() < cutoff) continue;
        if (expiresAt.toISOString().slice(0, 19).replace('T', ' ') !== endDate) continue;

        try {
            if (new URL(url).protocol !== 'https:') continue;
        } catch {
            continue;
        }

        giveaways.push({
            id,
            title,
            platforms,
            end_date: endDate,
            open_giveaway_url: url
        });
    }

    return giveaways;
}
