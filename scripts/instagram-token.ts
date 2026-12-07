import { connectDatabase, disconnectDatabase } from '../src/config/database.ts';
import { InstagramTokenModel } from '../src/models/instagram-token.model.ts';
import { refreshInstagramToken } from '../src/services/instagram.service.ts';

const command = process.argv[2];
const accessToken = process.argv[3]?.trim() ?? '';

if (command !== 'set' && command !== 'refresh' && command !== 'status') {
    console.error('사용법: yarn token set <장기 토큰> | yarn token refresh | yarn token status');
    process.exit(1);
}

if (command === 'set' && (!accessToken || /\s/.test(accessToken))) {
    console.error('set 뒤에 장기 토큰을 입력해주세요.');
    process.exit(1);
}

try {
    await connectDatabase();

    switch (command) {
        case 'set': {
            await InstagramTokenModel.updateOne(
                { _id: 'instagram' },
                { $set: { accessToken, expiresAt: null } },
                { upsert: true, runValidators: true }
            );
            console.log('Instagram 토큰을 저장했습니다.');
            break;
        }
        case 'refresh': {
            const expiresAt = await refreshInstagramToken();
            console.log(`Instagram 토큰을 갱신했습니다. 다음 만료: ${expiresAt.toISOString()}`);
            break;
        }
        case 'status': {
            const token = await InstagramTokenModel.findById('instagram').lean();
            console.log(
                token
                    ? `Instagram 토큰 등록됨 (만료: ${token.expiresAt?.toISOString() ?? '확인되지 않음'})`
                    : '등록된 Instagram 토큰이 없습니다.'
            );
            break;
        }
    }
} catch (error) {
    process.exitCode = 1;
    console.error('Instagram 토큰 작업 중 오류:', error instanceof Error ? error.message : error);
} finally {
    await disconnectDatabase();
}
