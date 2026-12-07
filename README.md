<div align="center">

<img
    src="./.github/images/beargames.png"
    alt="BearGames 로고"
    width="150"
  />

  <h1>BearGames</h1>

  <p align="center">
    <a href="https://instagram.com/bear._.games">Instagram에서 보기</a>
    ·
    <a href="https://github.com/taejeong1126/beargames/issues">버그 제보</a>
  </p>

  <h3>에픽게임즈와 스팀의 무료 게임 정보를 인스타그램 게시물로 자동으로 업로드하는 애플리케이션</h3>

</div>

<table align="center">
  <tr>
    <td><img src="./.github/images/screenshot-01.jpg" alt="Mafia Hotel 무료 게임 카드" width="220" /></td>
    <td><img src="./.github/images/screenshot-02.jpg" alt="Strange Antiquities 무료 게임 카드" width="220" /></td>
  </tr>
</table>

---

## BearGames 소개

BearGames는 **Epic Games**와 **Steam**의 무료 게임 배포 정보를 찾아 인스타그램에 자동으로 게시하는 애플리케이션입니다.

## 사용하기

게시된 무료 게임은 [BearGames 인스타그램](https://instagram.com/bear._.games)에서 확인할 수 있습니다.

## 개발 환경에서 실행

**요구사항**: Node.js ≥ 26, Yarn ≥ 4, MongoDB

```sh
git clone https://github.com/taejeong1126/beargames.git
cd beargames
yarn install
cp .env.example .env
```

`.env`에 MongoDB 연결 주소, ImgBB API 키, Instagram 사용자 ID를 입력한 뒤 장기 액세스 토큰을 등록합니다.

```sh
yarn token set YOUR_LONG_LIVED_TOKEN
yarn dev
```

실행하면 새 무료 게임을 확인하고, 이후 30분마다 다시 확인합니다.

## 기여하기

BearGames는 GPL-3.0 라이선스를 따르는 오픈소스 프로젝트이며, 모든 기여를 환영합니다.

버그 제보, 개선 아이디어, 기능 제안, 문서 수정, 코드 개선 등 모든 형태의 기여를 환영합니다.
GitHub Issues 또는 Pull Request를 통해 자유롭게 참여해 주세요.

개인적인 문의는 `beargames@taejeong.xyz`로 연락해 주세요.

- Issues: [GitHub Issues](https://github.com/taejeong1126/beargames/issues)
- Pull Requests: [GitHub Pull Requests](https://github.com/taejeong1126/beargames/pulls)

## 라이선스

BearGames는 **GNU General Public License v3.0**에 따라 배포됩니다.

라이선스 전문은 [LICENSE](./LICENSE) 파일에서 확인할 수 있습니다.
