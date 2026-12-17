# 새 PC 이관 가이드 (에이전트 모음)

회사 PC → 새 PC(사외망)로 코드를 옮길 때의 설치 순서. **코드만 GitHub에 올라가 있고, 비밀정보(API 키·세션·업무 데이터)는 올라가 있지 않으므로 새 PC에서 다시 설정해야 한다.**

## 0. 사전 설치 (새 PC)
- **Node.js** (LTS, v20+ 권장 — 원 개발환경은 v24)
- **Git**
- **Claude Code**: `npm i -g @anthropic-ai/claude-code`
- (telegram-agent, The Associate 가 Python 기반이면) **Python 3.11+**

## 1. 저장소 clone
모두 `aen6602-pixel` 계정의 **비공개** 저장소다. 한 폴더(예: `~/projects` 또는 `Desktop/projects`) 아래에 **형제 폴더**로 두어야 한다 (dart-agent 가 `../target-tracker/secrets.json` 을 참조하므로).

```
git clone https://github.com/aen6602-pixel/dart-agent.git
git clone https://github.com/aen6602-pixel/target-tracker.git
git clone https://github.com/aen6602-pixel/martin-maketmuse.git   telegram-agent
git clone https://github.com/aen6602-pixel/the-associate.git      the-associate
git clone https://github.com/aen6602-pixel/semicon-db.git
```

## 2. 의존성 설치
각 폴더에서:
```
npm install          # Node 프로젝트 (dart-agent, target-tracker, telegram-agent/web, semicon-db)
pip install -r requirements.txt   # Python 프로젝트가 있으면
```

## 3. 비밀정보 다시 설정 (GitHub 에 없음 — 수동)
`.example` 파일을 복사해 실제 값을 채운다. **키는 가능하면 새로 발급**하는 것이 안전하다.

| 프로젝트 | 파일 | 필요한 값 |
|---|---|---|
| target-tracker | `secrets.json` (← `dart-agent/secrets.example.json` 참고) | `dartApiKey`, `finnhubApiKey`, `telegramApiId`, `telegramApiHash` |
| telegram-agent | `.env`, `web/.env` | `.env.example` 참고 |
| the-associate | `.env` | `.env.example` 참고. 사외망이면 `DEPLOY_MODE` 등 확인 |

- **DART API 키**: https://opendart.fss.or.kr 에서 재발급 가능.
- `dart-agent` 와 `semicon-db` 는 별도 키 설정 없이 `../target-tracker/secrets.json` 의 `dartApiKey` 를 자동으로 읽는다.

## 4. 텔레그램 재로그인 (telegram-agent)
`.session` 파일은 보안상 옮기지 않았다. 새 PC에서 로그인 스크립트를 다시 실행해 세션을 생성한다 (`텔레그램_로그인.bat` 또는 `login-telegram.mjs`).

## 5. dart 스킬 설치 (선택)
`dart-agent/skill/SKILL.md` 를 새 PC의 `~/.claude/skills/dart/SKILL.md` 로 복사하고, 파일 안의 `<DART_AGENT_경로>` 를 실제 dart-agent 경로로 바꾼다.

## 6. 사외망 참고
- `--use-system-ca` 는 **사내망 SSL 검사용**이다. 사외망/개인PC에서는 빼도 되고, 그대로 둬도 대개 동작한다.
- 회사 PC에서 막혔던 DART 접속(사내 게이트웨이 502)은 사외망에서 해결될 가능성이 크다.

## 7. Claude에게 맥락 넘기기
각 저장소의 `CLAUDE.md`가 Claude Code 실행 시 자동으로 읽혀 `dart-agent/HANDOFF.md`(이전 PC 작업 맥락)로 안내한다. 처음 한 번은 Claude에게 "HANDOFF.md 읽고 메모리에 저장해줘"라고 하면 이후 대화에서도 기억한다.

## 다시 생성되는 것 (clone 후 자동)
- `node_modules/` — `npm install`
- `corpcodes-full.json`, `semicon-db/cache/` — 첫 실행 시 DART에서 자동 다운로드/생성
