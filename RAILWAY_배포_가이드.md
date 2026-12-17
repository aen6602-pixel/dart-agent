# DART Agent — Railway 배포 가이드

로컬(개인 PC + 개인 Claude 구독)에서 돌던 것을 **Railway 클라우드 + 회사 Anthropic API**로 올리는 방법입니다.
로컬 실행 방식은 그대로 유지되며(윈도우에서 `실행/` 런처 사용), 이 문서는 **클라우드 배포**만 다룹니다.

## 무엇이 바뀌었나 (로컬 → 클라우드)

| 항목 | 로컬 | 클라우드(Railway) |
|------|------|------------------|
| 조사 엔진 | 개인 Claude **구독**(`claude.exe`) | 회사 **Anthropic API 키**로 `claude` headless 실행 |
| DART 키 | `secrets.json` | 환경변수 `DART_API_KEY` |
| 접근 | 사내망 + 방화벽 | 공개 URL + **공용 비밀번호(Basic 인증)** |
| 보고서 저장 | 로컬 `reports/` | **Railway Volume** (`/data/reports`) |
| SSL | `--use-system-ca`(사내 CA) | 자동으로 끔(공개망) |

## 사전 준비물

1. **Anthropic API 키** — https://console.anthropic.com → API Keys (유료, 사용량 과금)
2. **DART OpenAPI 키** — https://opendart.fss.or.kr → 인증키 신청
3. **공용 비밀번호** — 팀원에게 공유할 강력한 문자열 하나
4. GitHub 저장소(`aen6602-pixel/dart-agent`)의 **deploy 브랜치** (지금 이 브랜치)

## 배포 절차

### 1) 코드 푸시
이 변경사항을 `deploy` 브랜치에 커밋·푸시합니다.
```
git add -A
git commit -m "Railway 배포 대응: API 엔진 전환, 인증, 볼륨"
git push origin deploy
```

### 2) Railway 프로젝트 생성
1. https://railway.app → **New Project** → **Deploy from GitHub repo** → `dart-agent` 선택
2. 배포할 브랜치를 **deploy** 로 지정 (Settings → Source → Branch)
3. `railway.json` 이 있으므로 빌드는 Nixpacks 로 자동 진행됩니다.

### 3) 환경변수 등록 (Variables 탭)
`.env.example` 참고. 최소 아래 3개는 필수입니다.

| 변수 | 필수 | 설명 |
|------|:---:|------|
| `ANTHROPIC_API_KEY` | ✅ | 조사 엔진(Claude API) 키 |
| `DART_API_KEY` | ✅ | DART OpenAPI 키 |
| `ACCESS_PASSWORD` | ✅(권장) | 팀 공용 접속 비밀번호 |
| `REPORTS_DIR` | 선택 | 볼륨 경로. 4)에서 볼륨 쓰면 `/data/reports` |
| `MAX_CONCURRENT` | 선택 | 동시 조사 건수(기본 3) |
| `PORT` | ❌ | Railway 가 자동 주입 — 건드리지 말 것 |

### 4) 영속 볼륨 마운트 (보고서 보존)
재배포·재시작해도 보고서를 유지하려면 볼륨이 필요합니다.
1. 서비스 → **Volumes** → New Volume
2. Mount path 를 **`/data`** 로 지정
3. Variables 에 `REPORTS_DIR=/data/reports` 추가
   - 서버가 시작 시 이 폴더를 자동 생성합니다.

> 볼륨을 안 붙이면 조사는 정상 동작하지만, **재배포 시 과거 보고서가 사라집니다.**

### 5) 배포 확인
1. Deploy 로그에 `✅ Martin's Bullseye 실행 중` 이 뜨면 성공.
2. Railway 가 준 공개 URL 접속 → 브라우저가 아이디/비밀번호를 물어봄
   - 아이디: 아무거나 / 비밀번호: `ACCESS_PASSWORD` 값
3. 회사명 입력해 조사가 도는지 확인.

## 비용/보안 주의

- **API 과금**: 조사 1건마다 Claude API 토큰 비용이 발생합니다(개인 구독 아님). Anthropic 콘솔에서 사용량·예산 알림을 설정하세요.
- **접근 통제**: `ACCESS_PASSWORD` 는 반드시 설정하세요. 없으면 누구나 조사를 돌려 비용을 태우고, 입력창을 통한 프롬프트 인젝션 위험이 있습니다.
- 에이전트는 `bypassPermissions`(셸 실행 포함)로 동작합니다. 반드시 비밀번호로 보호된 상태에서만 공개하세요.

## 문제 해결

- **빌드 실패 / `claude` 를 못 찾음**: `@anthropic-ai/claude-code` 가 dependency 로 설치돼 `node_modules/.bin/claude` 가 생깁니다. 로그에서 `npm install` 이 성공했는지 확인하세요.
- **조사가 바로 오류로 끝남**: `ANTHROPIC_API_KEY` 오타/잔액 부족, 또는 `DART_API_KEY` 미설정을 먼저 확인.
- **엔진이 root 권한 관련 메시지로 안 뜸**: (드묾) Railway 컨테이너는 root 로 도는데 일부 버전에서 권한 가드가 걸릴 수 있습니다. 이 경우 비-root 사용자로 도는 Dockerfile 로 전환하면 됩니다 — 필요 시 알려주세요.
- **보고서가 재배포 후 사라짐**: 4) 볼륨 마운트 + `REPORTS_DIR` 설정을 확인.
