import SteamAPI from 'steamapi';

import type { Giveaway } from './gamerpower.service.ts';

interface EpicOffer {
    id?: string;
    title?: string;
    description?: string;
    offerType?: string;
    productSlug?: string;
    urlSlug?: string;
    offerMappings?: { pageSlug?: string }[];
    catalogNs?: { mappings?: { pageSlug?: string }[] };
    keyImages?: { type: string; url: string }[];
    tags?: { id: string; name?: string }[];
    countriesBlacklist?: string[];
    countriesWhitelist?: string[];
    price?: {
        totalPrice?: { currencyCode?: string; fmtPrice?: { originalPrice?: string } };
        price?: { currencyCode?: string; originalPrice?: number };
    };
    promotions?: {
        promotionalOffers?: {
            promotionalOffers?: { startDate: string; endDate: string; discountSetting?: { discountPercentage?: number } }[];
        }[];
    };
}

interface GiveawayInfo {
    giveawayId: Giveaway['id'];
    storeId: string;
    images: {
        primary: string | null;
        secondary: string | null;
    };
    title: string;
    originalPrice: string | null;
    platform: 'steam' | 'epic-games-store';
    storeUrl: string;
    description: string | null;
    genres: string[];
    startsAt: string | null;
    expiresAt: string;
}

const steam = new SteamAPI(false, { language: 'koreana', currency: 'kr' });

export class UnavailableInKoreaError extends Error {
    readonly platform: GiveawayInfo['platform'];
    readonly storeId: string;
    readonly storeUrl: string;

    constructor(title: string, platform: GiveawayInfo['platform'], storeId: string, storeUrl: string) {
        super(`한국에서 이용할 수 없는 게임입니다: ${title}`);
        this.name = 'UnavailableInKoreaError';
        this.platform = platform;
        this.storeId = storeId;
        this.storeUrl = storeUrl;
    }
}

function isAllowedInKorea(offer: EpicOffer): boolean {
    const blacklist = offer.countriesBlacklist?.map((country) => country.toUpperCase()) ?? [];
    const whitelist = offer.countriesWhitelist?.map((country) => country.toUpperCase()) ?? [];
    return !blacklist.includes('KR') && (whitelist.length === 0 || whitelist.includes('KR'));
}

export async function enrichGiveaway(giveaway: Giveaway): Promise<GiveawayInfo> {
    const giveawayUrl = new URL(giveaway.open_giveaway_url);
    let storeLink = giveawayUrl;

    if (giveawayUrl.protocol === 'https:' && ['www.gamerpower.com', 'gamerpower.com'].includes(giveawayUrl.hostname)) {
        const response = await fetch(giveawayUrl, { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
        const location = response.headers.get('location');

        if (location) storeLink = new URL(location, giveawayUrl);
    }

    const platforms = giveaway.platforms
        .toLowerCase()
        .split(',')
        .map((name) => name.trim());

    const isEpic = platforms.includes('epic games store') && (storeLink.hostname === 'store.epicgames.com' || !platforms.includes('steam'));
    const giveawayEnd = new Date(`${giveaway.end_date.replace(' ', 'T')}Z`).toISOString();

    if (!isEpic) {
        let appId =
            storeLink.protocol === 'https:' && storeLink.hostname === 'store.steampowered.com'
                ? /^\/app\/(\d+)(?:\/|$)/.exec(storeLink.pathname)?.[1]
                : undefined;

        if (!appId) {
            const searchTitle = giveaway.title
                .replace(/\s*\((?:Steam|PC)\)\s*(?:Key\s*)?Giveaway\s*$/i, '')
                .replace(/\s*(?:Steam\s*)?(?:Key\s*)?Giveaway\s*$/i, '')
                .replace(/\s*\(Steam\)\s*$/i, '')
                .trim();

            if (!searchTitle) throw new Error('Steam 검색할 게임 제목이 없습니다.');

            const result = (await steam.get('/storesearch/', { term: searchTitle, l: 'english', cc: 'KR' }, steam.baseStore)) as {
                items?: { id: number; name: string }[];
            };

            if (!Array.isArray(result?.items)) throw new Error('Steam 검색 응답 형식이 올바르지 않습니다.');

            const expectedTitle = searchTitle
                .normalize('NFKC')
                .toLowerCase()
                .replace(/[^\p{L}\p{N}]+/gu, ' ')
                .trim();

            const matches = result.items.filter(
                (item) =>
                    item !== null &&
                    typeof item.id === 'number' &&
                    typeof item.name === 'string' &&
                    item.name
                        .normalize('NFKC')
                        .toLowerCase()
                        .replace(/[^\p{L}\p{N}]+/gu, ' ')
                        .trim() === expectedTitle
            );

            if (matches.length !== 1) throw new Error('Steam 상품 ID를 정확히 확인하지 못했습니다.');

            appId = String(matches[0]?.id);
        }

        const regionalResponse = (await steam.get('/appdetails', { appids: appId, cc: 'KR', l: 'koreana' }, steam.baseStore)) as
            | Record<string, { success?: boolean }>
            | null;
        const regionalEntry = regionalResponse?.[appId];
        if (regionalEntry?.success === false) {
            throw new UnavailableInKoreaError(giveaway.title, 'steam', appId, `https://store.steampowered.com/app/${appId}/`);
        }
        if (regionalEntry?.success !== true) throw new Error('Steam 한국 상점의 상품 정보를 확인하지 못했습니다.');

        const details = await steam.getGameDetails(Number(appId));

        if (details.type !== 'game' || !details.name) throw new Error('Steam 게임 정보가 불완전합니다.');

        return {
            giveawayId: giveaway.id,
            storeId: appId,
            images: {
                primary: details.headerImage || null,
                secondary: details.screenshots?.[0]?.path_full ?? details.capsuleImage ?? null
            },
            title: details.name,
            originalPrice: details.priceOverview?.currency === 'KRW' ? details.priceOverview.initialFormatted?.trim() || null : null,
            platform: 'steam',
            storeUrl: `https://store.steampowered.com/app/${appId}/`,
            description: details.shortDescription || null,
            genres: details.genres?.map((genre) => genre.description).filter(Boolean) ?? [],
            startsAt: null,
            expiresAt: giveawayEnd
        };
    }

    if (storeLink.protocol !== 'https:' || storeLink.hostname !== 'store.epicgames.com') {
        throw new Error('Epic 상품 주소를 확인하지 못했습니다.');
    }

    const slug = /^\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?p\/([^/]+)\/?$/.exec(storeLink.pathname)?.[1]?.toLowerCase();

    if (!slug) throw new Error('Epic 상품 경로가 올바르지 않습니다.');

    const matchesSlug = (item: EpicOffer): boolean => {
        return [
            item.productSlug,
            item.urlSlug,
            ...(item.offerMappings?.map((mapping) => mapping.pageSlug) ?? []),
            ...(item.catalogNs?.mappings?.map((mapping) => mapping.pageSlug) ?? [])
        ].some((name) => name?.toLowerCase() === slug);
    };

    let offer: EpicOffer | undefined;

    const response = await fetch(
        'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=ko&country=KR&allowCountries=KR',
        { signal: AbortSignal.timeout(15_000) }
    );
    if (!response.ok) throw new Error(`Epic 한국 무료 게임 목록 요청 실패: HTTP ${response.status}`);

    const body = (await response.json()) as { data?: { Catalog?: { searchStore?: { elements?: EpicOffer[] } } } };
    const offers = body.data?.Catalog?.searchStore?.elements;
    if (!Array.isArray(offers)) throw new Error('Epic 한국 무료 게임 목록 형식이 올바르지 않습니다.');
    offer = offers.find(
        (item) =>
            item &&
            matchesSlug(item) &&
            isAllowedInKorea(item) &&
            item.promotions?.promotionalOffers?.some((group) =>
                group.promotionalOffers?.some(
                    (promotion) =>
                        promotion.discountSetting?.discountPercentage === 0 &&
                        Date.parse(promotion.startDate) <= Date.now() &&
                        Date.parse(promotion.endDate) > Date.now()
                )
            )
    );

    if (!offer) {
        const searchTitle = giveaway.title.replace(/\s*\(Epic Games(?: Store)?\)\s*Giveaway\s*$/i, '').trim();

        if (!searchTitle) throw new Error('Epic 검색할 게임 제목이 없습니다.');

        const response = await fetch(
            `https://api.egdata.app/search/v2/search?${new URLSearchParams({ country: 'KR', locale: 'ko', title: searchTitle, limit: '10' })}`,
            { signal: AbortSignal.timeout(15_000) }
        );

        if (!response.ok) throw new Error(`Epic 상품 검색 실패: HTTP ${response.status}`);

        const body = (await response.json()) as { offers?: EpicOffer[] };

        if (!Array.isArray(body.offers)) throw new Error('Epic 상품 검색 응답 형식이 올바르지 않습니다.');

        offer = body.offers.find((item) => item && item.offerType === 'BASE_GAME' && matchesSlug(item));

        if (!offer) throw new Error(`Epic 상품을 찾지 못했습니다: ${slug}`);
        if (!isAllowedInKorea(offer)) {
            throw new UnavailableInKoreaError(giveaway.title, 'epic-games-store', offer.id ?? slug, `https://store.epicgames.com/p/${slug}`);
        }
        const regionalCurrency = offer.price?.totalPrice?.currencyCode ?? offer.price?.price?.currencyCode;
        if (regionalCurrency !== 'KRW') throw new Error('Epic 한국 상점의 상품 가격을 확인하지 못했습니다.');
    }

    if (!offer.id || !offer.title) throw new Error(`Epic 게임 정보가 불완전합니다: ${slug}`);

    let tags = offer.tags;

    if (!tags?.length || tags.some((tag) => !tag.name)) {
        const response = await fetch(`https://api.egdata.app/offers/${encodeURIComponent(offer.id)}?locale=ko`, {
            signal: AbortSignal.timeout(15_000)
        }).catch(() => null);

        if (response?.ok) {
            const localized = (await response.json().catch(() => null)) as EpicOffer | null;
            tags = localized?.tags ?? tags;
        }
    }

    let genres: string[] = [];
    const genresResponse = await fetch(`https://api.egdata.app/offers/${encodeURIComponent(offer.id)}/genres`, {
        signal: AbortSignal.timeout(15_000)
    }).catch(() => null);

    if (genresResponse?.ok) {
        const result = (await genresResponse.json().catch(() => null)) as { id?: string; name?: string }[] | null;

        if (Array.isArray(result)) {
            genres = result
                .map((genre) => tags?.find((tag) => tag.id === genre.id)?.name ?? genre.name)
                .filter((name): name is string => typeof name === 'string' && name.length > 0);
        }
    }

    const primary = offer.keyImages?.find((image) => image.type === 'OfferImageWide')?.url ?? offer.keyImages?.[0]?.url ?? null;
    const price = offer.price?.totalPrice;
    const catalogPrice = offer.price?.price;
    let originalPrice: string | null = null;

    if (price?.currencyCode === 'KRW') {
        originalPrice = price.fmtPrice?.originalPrice?.trim() || null;
    } else if (catalogPrice?.currencyCode === 'KRW' && typeof catalogPrice.originalPrice === 'number') {
        originalPrice = new Intl.NumberFormat('ko-KR', { style: 'currency', currency: 'KRW', maximumFractionDigits: 0 }).format(
            catalogPrice.originalPrice
        );
    }

    const promotion = offer.promotions?.promotionalOffers
        ?.flatMap((group) => group.promotionalOffers ?? [])
        .find(
            (promotion) =>
                promotion.discountSetting?.discountPercentage === 0 &&
                Date.parse(promotion.startDate) <= Date.now() &&
                Date.parse(promotion.endDate) > Date.now()
        );

    return {
        giveawayId: giveaway.id,
        storeId: offer.id,
        images: {
            primary,
            secondary:
                offer.keyImages?.find((image) => image.type === 'OfferImageTall')?.url ??
                offer.keyImages?.find((image) => image.url !== primary)?.url ??
                null
        },
        title: offer.title,
        originalPrice,
        platform: 'epic-games-store',
        storeUrl: `https://store.epicgames.com/p/${slug}`,
        description: offer.description || null,
        genres,
        startsAt: promotion ? new Date(promotion.startDate).toISOString() : null,
        expiresAt: promotion ? new Date(promotion.endDate).toISOString() : giveawayEnd
    };
}
