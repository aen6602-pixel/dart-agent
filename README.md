# 🎯 DART Agent - Claude 기반 기업정보 조회 도구

회사명을 입력하면 Claude가 DART(한국 전자공시)에서 기업정보를 자동 조사해 보고서를 생성해줍니다.

## 설치

### 사전 요구사항
- **Node.js** (LTS 버전 이상) - [다운로드](https://nodejs.org)
- **DART API 키** - [발급받기](https://opendart.fss.or.kr)
- **Windows** (VBS 스크립트 사용)

### 1단계: 프로젝트 클론
```bash
git clone https://github.com/YOUR_ORG/dart-agent.git
cd dart-agent
```

### 2단계: 의존성 설치
```bash
npm install
```

### 3단계: DART API 키 설정
`secrets.example.json`을 복사하여 `secrets.json`을 생성합니다:

```bash
copy secrets.example.json secrets.json
```

그리고 `secrets.json`을 열어 DART API 키를 입력합니다:
```json
{
  "dartApiKey": "YOUR_ACTUAL_KEY_HERE"
}
```

## 사용 방법

### 방법 1: VBS 스크립트 (권장)

프로젝트의 `실행\` 폴더에 있는 스크립트를 더블클릭하면 됩니다:

**초기 설정 (한 번만):**
```
실행\new_firewall.vbs  →  방화벽 포트 개방 (관리자 권한 필요)
```

**매번 사용할 때:**
```
실행\new_start.vbs     →  서버 시작 (브라우저 자동 열기)
```

또는 백그라운드에서 실행:
```
실행\_server_hidden.vbs →  서버 백그라운드 시작
```

**동료와 공유할 때:**
```
실행\new_myip.vbs      →  당신의 인트라넷 주소 표시
```

다른 동료는 이 주소를 브라우저에 입력하면 접속 가능합니다:
```
http://당신의IP:7799
```

### 방법 2: 커맨드라인
```bash
node --use-system-ca server.mjs
```

그 후 브라우저에서 `http://localhost:7799` 열기

## 디렉토리 구조

```
dart-agent/
├── server.mjs              # 메인 서버 (Express 대신 순수 HTTP)
├── dart.mjs                # DART API 조회 도구
├── package.json            # Node.js 의존성
├── secrets.json            # DART API 키 (Git에 커밋 금지!)
├── config.json             (선택) 포트/설정 커스터마이징
├── 온보딩_가이드.html       # 웹 UI
├── 실행/                   # VBS 헬퍼 스크립트
│   ├── new_firewall.vbs    # 방화벽 설정
│   ├── new_start.vbs       # 서버 시작 (눈에 보임)
│   ├── _server_hidden.vbs  # 서버 백그라운드 시작
│   ├── new_stop.vbs        # 서버 중지
│   └── new_myip.vbs        # IP 주소 표시
└── reports/                # 조사 결과 보고서 (자동 생성)
```

## 팁

### 포트 변경
`config.json`을 생성하여 포트를 변경할 수 있습니다:
```json
{
  "port": 8000
}
```

### 자동 시작
Windows 작업 스케줄러에서 `_server_hidden.vbs`를 부팅 시 자동 실행하도록 설정하면:
- PC 켜면 자동으로 서버 시작
- 언제든 `http://당신의IP:7799`에서 접속 가능

### 트러블슈팅

**포트가 이미 사용 중입니다:**
```bash
실행\new_stop.vbs
```

또는 직접 종료:
```bash
taskkill /f /im node.exe
```

**DART API 키 오류:**
- `secrets.json`이 프로젝트 루트에 있는지 확인
- DART 공식사이트에서 키 재발급 확인

**Node.js를 찾을 수 없습니다:**
- Node.js가 제대로 설치되었는지 확인
- 터미널 재시작 후 다시 시도

## 라이선스

내부 사용 전용

## 문의

문제가 발생하면 이슈를 등록하세요.
