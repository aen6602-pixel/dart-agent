// dart.mjs — DART 전자공시 조회 도구 (Claude가 호출해서 사용)
// 사용법: node --use-system-ca dart.mjs <command> [args...]
// 회사망 SSL 검사 때문에 반드시 --use-system-ca 로 실행할 것.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// adm-zip 은 dart-agent 자체 node_modules 우선, 없으면 target-tracker 것 재사용
let AdmZip;
try {
  AdmZip = require("adm-zip");
} catch {
  AdmZip = require(path.join(__dirname, "..", "target-tracker", "node_modules", "adm-zip"));
}

// ---------- DART 키 읽기 (환경변수 → 자체 secrets → target-tracker secrets 순) ----------
// 클라우드(Railway 등)에서는 DART_API_KEY 환경변수를 최우선으로 사용한다.
function loadKey() {
  const envKey = process.env.DART_API_KEY;
  if (envKey && envKey.trim()) return envKey.trim();
  const candidates = [
    path.join(__dirname, "secrets.json"),
    path.join(__dirname, "..", "target-tracker", "secrets.json"),
  ];
  for (const p of candidates) {
    try {
      const s = JSON.parse(fs.readFileSync(p, "utf-8"));
      if (s.dartApiKey) return s.dartApiKey;
    } catch {}
  }
  return "";
}
const DART_KEY = loadKey();
if (!DART_KEY) {
  console.error(
    "❌ DART API 키를 찾지 못했습니다. 환경변수 DART_API_KEY 를 설정하거나, dart-agent/secrets.json 에 dartApiKey 가 있어야 합니다."
  );
  process.exit(1);
}

const API = "https://opendart.fss.or.kr/api";
const corpCachePath = path.join(__dirname, "corpcodes-full.json");

// 보고서 코드
const REPRT = {
  연간: "11011",
  사업보고서: "11011",
  반기: "11012",
  "1분기": "11013",
  "3분기": "11014",
};

const STATUS_MSG = {
  "010": "등록되지 않은 키",
  "011": "사용할 수 없는 키",
  "013": "조회된 데이터 없음",
  "020": "요청 제한 초과",
  "100": "필드의 부적절한 값",
  "800": "시스템 점검중",
  "900": "정의되지 않은 오류",
  "901": "사용자 계정 오류",
};

async function getJSON(url) {
  const r = await fetch(url);
  return r.json();
}

// ---------- 회사코드 변환표 (전체: 상장+비상장, 7일 캐시) ----------
let corpList = null;
async function getCorpList() {
  if (corpList) return corpList;
  try {
    const cache = JSON.parse(fs.readFileSync(corpCachePath, "utf-8"));
    const ageDays = (Date.now() - new Date(cache.savedAt).getTime()) / 86400000;
    if (Array.isArray(cache.list) && ageDays < 7) {
      corpList = cache.list;
      return corpList;
    }
  } catch {}
  process.stderr.write("  (DART 회사코드 다운로드 중...)\n");
  const res = await fetch(`${API}/corpCode.xml?crtfc_key=${DART_KEY}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const xml = new AdmZip(buf).getEntries()[0].getData().toString("utf-8");
  const list = [];
  for (const b of xml.split("<list>").slice(1)) {
    const name = (b.match(/<corp_name>([^<]*)<\/corp_name>/) || [])[1] || "";
    const cc = (b.match(/<corp_code>([^<]*)<\/corp_code>/) || [])[1] || "";
    const sc = (b.match(/<stock_code>([^<]*)<\/stock_code>/) || [])[1] || "";
    if (cc.trim() && name.trim())
      list.push({
        corp_code: cc.trim(),
        corp_name: name.trim(),
        stock_code: sc.trim(),
      });
  }
  corpList = list;
  fs.writeFileSync(
    corpCachePath,
    JSON.stringify({ savedAt: new Date().toISOString(), list }),
    "utf-8"
  );
  process.stderr.write(`  (회사코드 ${list.length}건 갱신 완료)\n`);
  return corpList;
}

const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();

// 검색어로 회사 찾기 — 결과 배열 반환(상장사·정확일치 우선 정렬)
async function searchCompanies(query) {
  const list = await getCorpList();
  const q = norm(query);
  const hits = list.filter((c) => norm(c.corp_name).includes(q));
  hits.sort((a, b) => {
    const ax = norm(a.corp_name) === q ? 0 : 1;
    const bx = norm(b.corp_name) === q ? 0 : 1;
    if (ax !== bx) return ax - bx;
    const al = a.stock_code ? 0 : 1; // 상장사 우선
    const bl = b.stock_code ? 0 : 1;
    if (al !== bl) return al - bl;
    return a.corp_name.length - b.corp_name.length; // 짧은 이름(본체) 우선
  });
  return hits;
}

// 입력(query)을 corp_code 로 해석. 8자리=corp_code, 6자리=종목코드, 그 외=이름검색
async function resolveCorp(query) {
  const q = String(query || "").trim();
  const list = await getCorpList();
  if (/^\d{8}$/.test(q)) {
    return list.find((c) => c.corp_code === q) || { corp_code: q, corp_name: q, stock_code: "" };
  }
  if (/^\d{6}$/.test(q)) {
    const hit = list.find((c) => c.stock_code === q);
    if (hit) return hit;
  }
  const hits = await searchCompanies(q);
  if (hits.length === 0) throw new Error(`'${q}' 와 일치하는 회사를 DART에서 찾지 못했습니다.`);
  if (hits.length > 1 && norm(hits[0].corp_name) !== norm(q)) {
    // 후보가 여러 개이고 정확일치가 아니면 후보를 보여주고 중단
    const lines = hits
      .slice(0, 15)
      .map(
        (c) =>
          `  - ${c.corp_name}${c.stock_code ? ` (상장 ${c.stock_code})` : " (비상장)"}  [corp_code ${c.corp_code}]`
      );
    throw new Error(
      `'${q}' 후보가 여러 개입니다. 아래 중 정확한 이름이나 corp_code 로 다시 요청하세요:\n` +
        lines.join("\n")
    );
  }
  return hits[0];
}

// ---------- 명령별 처리 ----------

async function cmdFind(query) {
  const hits = await searchCompanies(query);
  if (!hits.length) return console.log(`'${query}' 검색 결과 없음`);
  console.log(`'${query}' 검색 결과 ${hits.length}건 (상위 20):`);
  for (const c of hits.slice(0, 20)) {
    console.log(
      `  ${c.corp_name}${c.stock_code ? ` · 상장 ${c.stock_code}` : " · 비상장"}  [corp_code ${c.corp_code}]`
    );
  }
}

async function cmdCompany(query) {
  const c = await resolveCorp(query);
  const j = await getJSON(`${API}/company.json?crtfc_key=${DART_KEY}&corp_code=${c.corp_code}`);
  if (j.status !== "000")
    return console.log(`기업개황 조회 실패 (${j.status}: ${STATUS_MSG[j.status] || j.message})`);
  console.log(`■ 기업개황 — ${j.corp_name} (${j.corp_name_eng || ""})`);
  console.log(`  대표자        : ${j.ceo_nm}`);
  console.log(`  법인구분/상장 : ${j.corp_cls} (Y유가증권 K코스닥 N코넥스 E기타)  종목코드 ${j.stock_code || "-"}`);
  console.log(`  업종          : ${j.induty_code}`);
  console.log(`  설립일        : ${j.est_dt}`);
  console.log(`  결산월        : ${j.acc_mt}월`);
  console.log(`  주소          : ${j.adres}`);
  console.log(`  홈페이지      : ${j.hm_url || "-"}`);
  console.log(`  [corp_code ${j.corp_code}]`);
}

async function cmdFilings(query, months = "3", keyword = "") {
  const c = await resolveCorp(query);
  const now = new Date();
  const end = now.toISOString().slice(0, 10).replace(/-/g, "");
  const past = new Date(now.getTime() - Number(months) * 30 * 86400000)
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");
  const j = await getJSON(
    `${API}/list.json?crtfc_key=${DART_KEY}&corp_code=${c.corp_code}&bgn_de=${past}&end_de=${end}&page_count=100`
  );
  if (j.status !== "000")
    return console.log(`공시목록 조회 실패 (${j.status}: ${STATUS_MSG[j.status] || j.message})`);
  let rows = j.list || [];
  if (keyword) rows = rows.filter((x) => (x.report_nm || "").includes(keyword));
  console.log(`■ ${c.corp_name} 공시목록 (최근 ${months}개월${keyword ? `, '${keyword}' 포함` : ""}) — ${rows.length}건`);
  for (const x of rows.slice(0, 40)) {
    console.log(`  ${x.rcept_dt}  ${(x.report_nm || "").trim()}  [rcept_no ${x.rcept_no}] (${x.flr_nm})`);
  }
  console.log(`  ※ 원문 보기: node --use-system-ca dart.mjs doc <rcept_no> "${c.corp_name}"`);
}

// M&A 관련 공시 모으기 (합병/영업양수도/분할/주식교환/타법인주식취득 등)
async function cmdMna(query, months = "36") {
  const c = await resolveCorp(query);
  const now = new Date();
  const end = now.toISOString().slice(0, 10).replace(/-/g, "");
  const past = new Date(now.getTime() - Number(months) * 30 * 86400000)
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");
  const KW = ["합병", "영업양수", "영업양도", "분할", "주식교환", "주식의포괄적", "타법인주식", "지분취득", "지분양수", "인수", "공개매수"];
  const j = await getJSON(
    `${API}/list.json?crtfc_key=${DART_KEY}&corp_code=${c.corp_code}&bgn_de=${past}&end_de=${end}&page_count=100`
  );
  if (j.status !== "000")
    return console.log(`M&A 공시 조회 실패 (${j.status}: ${STATUS_MSG[j.status] || j.message})`);
  const rows = (j.list || []).filter((x) =>
    KW.some((k) => (x.report_nm || "").replace(/\s+/g, "").includes(k))
  );
  console.log(`■ ${c.corp_name} M&A 관련 공시 (최근 ${months}개월) — ${rows.length}건`);
  if (!rows.length) console.log("  (해당 기간 M&A 관련 공시 없음)");
  for (const x of rows) {
    console.log(`  ${x.rcept_dt}  ${(x.report_nm || "").trim()}  [rcept_no ${x.rcept_no}] (${x.flr_nm})`);
  }
}

async function cmdMajor(query) {
  const c = await resolveCorp(query);
  const j = await getJSON(`${API}/majorstock.json?crtfc_key=${DART_KEY}&corp_code=${c.corp_code}`);
  if (j.status !== "000")
    return console.log(`대량보유 조회 실패 (${j.status}: ${STATUS_MSG[j.status] || j.message})`);
  const rows = (j.list || []).sort((a, b) => (b.rcept_dt || "").localeCompare(a.rcept_dt || ""));
  console.log(`■ ${c.corp_name} 대량보유(5%) 상황보고 — 최근 ${Math.min(rows.length, 15)}건`);
  for (const x of rows.slice(0, 15)) {
    console.log(`  ${x.rcept_dt}  ${x.repror}  보유율 ${x.stkrt}% (변동 ${x.stkrt_irds}%)  사유:${(x.report_resn || "").replace(/\s+/g, " ")}`);
  }
}

async function cmdExec(query) {
  const c = await resolveCorp(query);
  const j = await getJSON(`${API}/elestock.json?crtfc_key=${DART_KEY}&corp_code=${c.corp_code}`);
  if (j.status !== "000")
    return console.log(`임원·주요주주 소유 조회 실패 (${j.status}: ${STATUS_MSG[j.status] || j.message})`);
  const rows = (j.list || []).sort((a, b) => (b.rcept_dt || "").localeCompare(a.rcept_dt || ""));
  console.log(`■ ${c.corp_name} 임원·주요주주 소유보고 — 최근 ${Math.min(rows.length, 15)}건`);
  for (const x of rows.slice(0, 15)) {
    console.log(`  ${x.rcept_dt}  ${x.repror} (${x.isu_exctv_ofcps || ""})  보유 ${x.sp_stock_lmp_cnt}주 / 비율 ${x.sp_stock_lmp_irds_rate || "-"}`);
  }
}

const FIN_KEYS = [
  ["매출액", ["매출액", "수익(매출액)", "영업수익"]],
  ["영업이익", ["영업이익", "영업이익(손실)"]],
  ["당기순이익", ["당기순이익", "당기순이익(손실)", "분기순이익"]],
  ["자산총계", ["자산총계"]],
  ["부채총계", ["부채총계"]],
  ["자본총계", ["자본총계"]],
];
const fmt = (v) => {
  const n = Number(String(v || "").replace(/,/g, ""));
  if (!isFinite(n) || !n) return v || "-";
  return (n / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 0 }) + " 억원";
};

async function cmdFinancials(query, year, reprtArg = "연간", fsArg) {
  const c = await resolveCorp(query);
  const bsns_year = year || String(new Date().getFullYear() - 1);
  const reprt = REPRT[reprtArg] || reprtArg || "11011";
  const tryFs = fsArg ? [fsArg] : ["CFS", "OFS"]; // 연결 우선, 없으면 별도
  let used = null,
    list = null;
  for (const fs_div of tryFs) {
    const j = await getJSON(
      `${API}/fnlttSinglAcntAll.json?crtfc_key=${DART_KEY}&corp_code=${c.corp_code}&bsns_year=${bsns_year}&reprt_code=${reprt}&fs_div=${fs_div}`
    );
    if (j.status === "000" && Array.isArray(j.list) && j.list.length) {
      used = fs_div;
      list = j.list;
      break;
    }
    if (j.status !== "000" && j.status !== "013" && !fsArg) continue;
  }
  if (!list)
    return console.log(
      `재무제표 없음 — ${c.corp_name} ${bsns_year}년(${reprtArg}). 연도/보고서종류를 바꿔보세요. [corp_code ${c.corp_code}]`
    );
  console.log(`■ ${c.corp_name} 재무제표 — ${bsns_year}년 ${reprtArg} (${used === "CFS" ? "연결" : "별도"})`);
  const pick = (names) =>
    list.find((r) => names.includes((r.account_nm || "").trim()));
  for (const [label, names] of FIN_KEYS) {
    const r = pick(names);
    if (r)
      console.log(`  ${label.padEnd(8)} : 당기 ${fmt(r.thstrm_amount)}   전기 ${fmt(r.frmtrm_amount)}`);
  }
  console.log(`  ※ 단위 환산(억원)은 참고용. 원본 단위는 보고서별로 다를 수 있음. [corp_code ${c.corp_code}]`);
}

// 회사명을 파일시스템에 안전한 폴더명으로 (한글 유지, 금지문자만 치환)
function safeCompanyDir(company) {
  const s = String(company || "")
    .replace(/[\\/:*?"<>|]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
  return s || "_기타";
}

// 공시 원문 받아서 텍스트로 저장 + 미리보기 (회사명 주면 조사자료/<회사명>/ 아래에 정리)
async function cmdDoc(rceptNo, company) {
  if (!/^\d+$/.test(String(rceptNo || "")))
    return console.log("rcept_no(접수번호, 숫자)를 넣어주세요. 예: dart.mjs doc 20240514000123");
  const res = await fetch(`${API}/document.xml?crtfc_key=${DART_KEY}&rcept_no=${rceptNo}`);
  const buf = Buffer.from(await res.arrayBuffer());
  // 실패 시 XML 에러가 그대로 옴
  const head = buf.slice(0, 200).toString("utf-8");
  if (head.includes("<status>") && !head.includes("000")) {
    const st = (head.match(/<status>([^<]*)<\/status>/) || [])[1];
    return console.log(`원문 조회 실패 (${st}: ${STATUS_MSG[st] || "오류"})`);
  }
  let text = "";
  try {
    const zip = new AdmZip(buf);
    for (const e of zip.getEntries()) {
      text += e.getData().toString("utf-8") + "\n";
    }
  } catch {
    text = buf.toString("utf-8");
  }
  // 스타일/스크립트/주석 제거 후 태그 제거 → 본문 텍스트
  const plain = text
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  const outDir = path.join(__dirname, "조사자료", safeCompanyDir(company));
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `doc-${rceptNo}.txt`);
  fs.writeFileSync(outPath, plain, "utf-8");
  console.log(`■ 공시원문 rcept_no ${rceptNo} — ${plain.length.toLocaleString()}자`);
  console.log(`  전체 저장: ${outPath}`);
  console.log("  --- 앞부분 미리보기 ---");
  console.log(plain.slice(0, 2500));
}

// ---------- 라우팅 ----------
const [, , cmd, ...args] = process.argv;
const run = async () => {
  switch ((cmd || "").toLowerCase()) {
    case "find":
      return cmdFind(args[0]);
    case "company":
      return cmdCompany(args[0]);
    case "filings":
      return cmdFilings(args[0], args[1], args[2]);
    case "mna":
      return cmdMna(args[0], args[1]);
    case "major":
      return cmdMajor(args[0]);
    case "exec":
      return cmdExec(args[0]);
    case "financials":
      return cmdFinancials(args[0], args[1], args[2], args[3]);
    case "doc":
      return cmdDoc(args[0], args[1]);
    default:
      console.log(
        `DART 조회 도구 사용법:
  find <회사명>                          회사 검색 (corp_code 확인)
  company <회사명|코드>                   기업개황
  filings <회사명|코드> [개월=3] [키워드]   공시목록
  mna <회사명|코드> [개월=36]             M&A 관련 공시만
  major <회사명|코드>                     대량보유(5%) 보고
  exec <회사명|코드>                      임원·주요주주 소유보고
  financials <회사명|코드> [연도] [연간|반기|1분기|3분기] [CFS|OFS]   재무제표
  doc <rcept_no> [회사명]                 공시 원문 텍스트 (조사자료/<회사명>/ 아래 저장)`
      );
  }
};
run().catch((e) => {
  console.error("오류:", e.message);
  process.exit(1);
});
