function requiredEnv(name: string, value: string | undefined): string {
    if (!value?.trim()) throw new Error(`${name} 환경변수가 설정되지 않았습니다.`);
    return value;
}

export const env = {
    MONGODB_URI: requiredEnv('MONGODB_URI', process.env.MONGODB_URI)
};
