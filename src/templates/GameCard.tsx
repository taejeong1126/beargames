type GameCardProps = {
    image: string;
    logo: string;
    title: string;
    titleFontSize: number;
    originalPrice: string | null;
    period: string;
};

export function GameCard({ image, logo, title, titleFontSize, originalPrice, period }: GameCardProps) {
    return (
        <div style={{ display: 'flex', position: 'relative', width: 1080, height: 1350, fontFamily: 'Pretendard' }}>
            <img src={image} width={1080} height={1350} alt="" style={{ position: 'absolute', top: 0, left: 0, objectFit: 'cover' }} />

            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: 1080,
                    height: 1350,
                    background:
                        'linear-gradient(180deg, rgba(0, 0, 0, 0.24) 0%, rgba(0, 0, 0, 0) 25%, rgba(0, 0, 0, 0) 42%, rgba(0, 0, 0, 0.65) 72%, rgba(0, 0, 0, 0.94) 100%)'
                }}
            />
            <div
                style={{
                    display: 'block',
                    position: 'absolute',
                    top: 44,
                    left: 48,
                    color: '#FFFFFF',
                    fontSize: 30,
                    fontWeight: 800,
                    lineHeight: 1,
                    letterSpacing: 0.5,
                    textShadow: '0 2px 8px rgba(0, 0, 0, 0.5)'
                }}
            >
                BEARGAMES
            </div>
            <img src={logo} width={110} height={130} alt="" style={{ position: 'absolute', top: 36, right: 40, objectFit: 'contain' }} />

            <div
                style={{
                    display: 'flex',
                    position: 'absolute',
                    left: 64,
                    bottom: 112,
                    width: 952,
                    flexDirection: 'column',
                    alignItems: 'flex-start'
                }}
            >
                <div
                    style={{
                        display: 'block',
                        width: 952,
                        color: '#fff',
                        fontSize: titleFontSize,
                        fontWeight: 800,
                        lineHeight: 1.1,
                        letterSpacing: -1.5,
                        wordBreak: 'break-word',
                        lineClamp: 2,
                        textShadow: '0 4px 18px rgba(0, 0, 0, 0.6)'
                    }}
                >
                    {title}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 24 }}>
                    {originalPrice && (
                        <>
                            <span
                                style={{
                                    color: '#B5B8BD',
                                    fontSize: 62,
                                    fontWeight: 500,
                                    lineHeight: 1.1,
                                    textDecoration: 'line-through'
                                }}
                            >
                                {originalPrice}
                            </span>
                            <span style={{ color: '#fff', fontSize: 60, fontWeight: 400, lineHeight: 1 }}>→</span>
                        </>
                    )}
                    <span style={{ color: '#38BDF8', fontSize: 88, fontWeight: 800, lineHeight: 1.1 }}>무료</span>
                </div>

                <div style={{ display: 'block', marginTop: 24, color: '#fff', fontSize: 50, fontWeight: 600, lineHeight: 1.2 }}>
                    {period}
                </div>
                <div style={{ display: 'block', marginTop: 10, color: '#B5B8BD', fontSize: 38, fontWeight: 500, lineHeight: 1.2 }}>
                    기간 내 등록 시 영구 소장
                </div>
            </div>
        </div>
    );
}
