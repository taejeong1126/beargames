function requiredEnv(name: string, value: string | undefined): string {
    if (!value?.trim()) throw new Error(`${name} 환경변수가 설정되지 않았습니다.`);
    return value;
}

export const env = {
    get MONGODB_URI() {
        return requiredEnv('MONGODB_URI', process.env.MONGODB_URI);
    },
    get IMGBB_API_KEY() {
        return requiredEnv('IMGBB_API_KEY', process.env.IMGBB_API_KEY);
    },
    get INSTAGRAM_USER_ID() {
        return requiredEnv('INSTAGRAM_USER_ID', process.env.INSTAGRAM_USER_ID);
    }
};
