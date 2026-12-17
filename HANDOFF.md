# 인수인계 노트 (Claude용 — 전 프로젝트 공통 맥락)

> 새 PC의 Claude는 작업 시작 전에 이 문서를 먼저 읽는다. 이전 PC(회사 PC)에서 Claude와 진행한 작업의 맥락·결정·진행상황을 담았다. 마지막 갱신: 2026-12-17.

## 사용자
- 투자·M&A/기업분석 업무 담당. **비개발자** → 결과는 한국어로, 표·불릿 위주로 쉽게 설명.
- 회사에서 Claude 사용량을 넉넉히 받고 있으나 2027년에 정책이 바뀔 수 있음 → **그 전에 토큰이 끊겨도 남는 자산**(코드, 구조화 데이터, 스킬·프롬프트)을 만들어 두는 것이 목표.
- 로컬 LLM은 검토했으나 노트북 사양(16GB RAM, 내장 GPU)으로는 7~8B 수준만 가능해 보류.

## 프로젝트 지도
모든 저장소는 GitHub `aen6602-pixel` 계정의 **비공개** 저장소이고, 한 폴더 아래 **형제 폴더**로 둔다.

| 폴더 | 저장소 | 내용 |
|---|---|---|
| `dart-agent` | dart-agent (`deploy` 브랜치) | DART 전자공시 조회 도구(`dart.mjs`) + 웹서버. `skill/SKILL.md` = Claude `dart` 스킬 |
| `target-tracker` | target-tracker | 투자 타겟 모니터링 대시보드(뉴스·텔레그램·DART). `secrets.json`에 모든 API 키 보관 |
| `telegram-agent` | martin-maketmuse | 텔레그램 채널 수집/분석 에이전트 + 웹(`web/`) |
| `the-associate` | the-associate | "The Associate" 앱 — **사용자가 가장 중요하게 여기는 프로젝트** |
| `semicon-db` | semicon-db | 반도체 섹터 기업 DB 파이프라인 (진행 중) |

의존 관계: `dart-agent`와 `semicon-db`는 `../target-tracker/secrets.json`의 `dartApiKey`를 읽는다. `semicon-db`는 `../dart-agent/node_modules/adm-zip`을 재사용한다.

## 진행 중 작업 1 — 반도체 섹터 DB (`semicon-db`)
- **목표**: 삼성전자·SK하이닉스 같은 IDM/파운드리부터 소부장(소재·부품·장비) 전체까지 국내 상장 반도체 기업을 DB화. 토큰을 대량으로 써서 영구 자산을 만드는 첫 프로젝트.
- **파이프라인**:
  1. `01-universe.mjs` — 상장사 전체 + 기업개황(업종코드). **부분 완료 후 중단**(약 1,000/2,700개). 캐시가 GitHub에 없으므로 새 PC에서 처음부터 다시 받음.
  2. `02-candidates.mjs` — 업종 1차 필터 → 최신 사업보고서 "II. 사업의 내용" 추출 → 반도체 키워드 점수로 후보 선정. **작성만 됨, 미실행·미검증.**
  3. `03-profile.mjs` + `profile-prompt.md` — `claude -p`로 기업별 구조화 JSON 프로필(밸류체인 위치, 공정, 제품, 고객·의존도, 경쟁사, AI/HBM 노출, 리스크). **미실행·미검증.**
  4. (미작성) 5개년 재무·최대주주 수집, SQLite/엑셀 산출물, 밸류체인 맵, 신규 공시 증분 업데이트.
- **중단 사유**: 회사망의 보안 웹 게이트웨이가 DART(opendart.fss.or.kr)를 502로 차단. 사외망에서는 해결될 가능성이 높음. DART 호출 간격은 `lib.mjs`에서 700ms로 제한해 둠(`DART_GAP_MS`로 조정 가능).
- **재개 순서**: DART 접속 확인 → `01` 실행 → `02` 실행 후 후보 수·품질 점검(누락된 소부장 업체가 없는지 사용자와 확인) → `03`을 몇 개 회사로 먼저 시험 → 전체 실행.

## 진행 중 작업 2 — The Associate 배포
- Railway 결제를 중단하고 **Oracle Cloud Always Free VM**(Ubuntu 24.04, A1.Flex, Home Region = Japan Central/Osaka)으로 무료 배포하기로 결정(2026-12-09, 리전은 12-15 확정).
- 스크립트·가이드: `the-associate/deploy/oracle/`(setup.sh, update.sh, README.md). HTTPS는 Caddy + `<IP>.sslip.io`, 앱은 systemd 서비스 `the-associate`, 데이터는 `/var/lib/the-associate`.
- Oracle은 배포 환경을 자동으로 감지하지 못하므로 `.env`에 `DEPLOY_MODE=1` 필수. Claude CLI 엔진은 서버에서 쓸 수 없음.
- 목적: URL만 주면 다른 사람도 쓸 수 있게, 비용 $0.

## PC 이관 (2026-12-17)
- 회사 PC는 외부 저장장치가 막혀 있어 GitHub로 코드만 옮김(회사에 원격 저장소 규제 없음 확인).
- **올리지 않은 것**: 비밀정보(`secrets.json`, `.env`, `*.session`), 업무 자료(reports, 조사자료, 기업 overview html, 재무 덤프), target-tracker의 실제 watchlist `companies.json`(형식만 `companies.example.json`으로 제공).
- 하드코딩된 사용자 경로는 상대경로로 바꿨음. 새 PC에서 실제 실행으로는 아직 확인하지 않음 → 첫 작업으로 `node dart.mjs company 삼성전자` 실행해 볼 것.
- 설치 순서: `dart-agent/NEW_PC_SETUP.md`.

## 일하는 방식 (사용자 선호)
- "알아서 진행해"를 자주 씀 → 합리적인 기본값으로 진행하고 결과를 보고. 단, 외부로 내보내는 작업(push, 배포, 메시지 전송)이나 되돌리기 어려운 작업은 확인할 것.
- 회사 보안 통제를 우회하는 방법은 쓰지 않는다.
- 비밀정보 값은 출력하지 않는다.

## 새 PC에서 할 일
- [ ] 이 문서의 핵심을 Claude 메모리에 저장(메모리는 PC별·폴더별로 따로 저장되기 때문)
- [ ] dart-agent 동작 확인 → semicon-db 재개
- [ ] The Associate Oracle 배포 진행 상황을 사용자에게 확인
