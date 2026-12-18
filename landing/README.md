# Paxo 랜딩페이지

`paxo.co.kr`에 올리는 출시 예정 안내 페이지다. 빌드 과정이 없는 정적 페이지와 출시 알림 신청 API 하나로 이루어져 있다.

```text
index.html      메인 페이지
privacy.html    출시 알림 신청에 대한 개인정보 처리방침
styles.css      공통 스타일 (라이트·다크)
script.js       알림 신청 폼 전송
api/notify.js   POST /api/notify — 이메일을 Upstash Redis 해시 `landing:launch-notify`에 저장
test/           API 단위 테스트
```

## 로컬 확인

```sh
cd landing
npm install
npm test
npx vercel dev   # 폼 전송까지 확인할 때
```

## 배포

Vercel에서 이 저장소로 새 프로젝트를 만들고 Root Directory를 `landing`으로 지정한다. 프록시(`proxy-vercel/`) 프로젝트와는 별개다.

필요한 환경 변수:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

신청 목록은 `HGETALL landing:launch-notify`로 확인한다. 값은 처음 신청한 시각이다.
