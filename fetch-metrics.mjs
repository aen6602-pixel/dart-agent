// fetch-metrics.mjs — EV/EBITDA 계산용 재무 구성요소 추출
// 사용법: node --use-system-ca fetch-metrics.mjs <회사명|corp_code> <year> <reprt:연간|반기|1분기|3분기> [CFS|OFS]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function loadKey() {
  const candidates = [
    path.join(__dirname, "secrets.json"),
    "C:/Users/3100092/target-tracker/secrets.json",
    "C:/Users/3100092/Desktop/projects/target-tracker/secrets.json",
  ];
  for (const p of candidates) {
    try { const s = JSON.parse(fs.readFileSync(p, "utf-8")); if (s.dartApiKey) return s.dartApiKey; } catch {}
  }
  return "";
}
const KEY = loadKey();
const API = "https://opendart.fss.or.kr/api";
const REPRT = { 연간: "11011", 반기: "11012", "1분기": "11013", "3분기": "11014" };
const norm = (s) => String(s || "").replace(/\s+/g, "").toLowerCase();

const corpList = JSON.parse(fs.readFileSync(path.join(__dirname, "corpcodes-full.json"), "utf-8")).list;
function resolve(q) {
  q = String(q).trim();
  if (/^\d{8}$/.test(q)) return corpList.find((c) => c.corp_code === q);
  if (/^\d{6}$/.test(q)) return corpList.find((c) => c.stock_code === q);
  const n = norm(q);
  const hits = corpList.filter((c) => norm(c.corp_name) === n && c.stock_code) ||
    corpList.filter((c) => norm(c.corp_name).includes(n));
  const exact = corpList.filter((c) => norm(c.corp_name) === n);
  return (exact.find((c) => c.stock_code) || exact[0] || hits[0]);
}
const num = (v) => Number(String(v || "").replace(/,/g, "")) || 0;
const fmt = (n) => (n / 1e8).toLocaleString("ko-KR", { maximumFractionDigits: 1 }) + "억";

async function getJSON(url) { const r = await fetch(url); return r.json(); }

const [, , qArg, yearArg, reprtArg = "연간", fsArg] = process.argv;
const c = resolve(qArg);
if (!c) { console.log("회사 못찾음:", qArg); process.exit(1); }
const reprt = REPRT[reprtArg] || reprtArg;
const outDir = path.join(__dirname, "조사자료", "_raw");
fs.mkdirSync(outDir, { recursive: true });

console.log(`== ${c.corp_name} (${c.stock_code}) ${yearArg} ${reprtArg} ==`);

// 1) 재무 전체계정
let list = null, usedFs = null;
for (const fs_div of (fsArg ? [fsArg] : ["CFS", "OFS"])) {
  const j = await getJSON(`${API}/fnlttSinglAcntAll.json?crtfc_key=${KEY}&corp_code=${c.corp_code}&bsns_year=${yearArg}&reprt_code=${reprt}&fs_div=${fs_div}`);
  if (j.status === "000" && j.list && j.list.length) { list = j.list; usedFs = fs_div; break; }
}
if (!list) { console.log("  재무제표 없음"); }
else {
  console.log(`  [재무구분 ${usedFs === "CFS" ? "연결" : "별도"}]`);
  fs.writeFileSync(path.join(outDir, `${c.stock_code}-${yearArg}-${reprtArg}.json`), JSON.stringify(list, null, 1), "utf-8");
  // 관심 계정 키워드
  const wantBS = ["현금및현금성자산", "단기차입금", "유동성장기", "장기차입금", "사채", "차입금", "리스부채", "전환사채", "신주인수권"];
  const wantIS = ["영업이익", "매출액", "수익(매출액)", "영업수익"];
  const wantCF = ["감가상각", "상각비", "상각"];
  const show = (title, arr, keys, divs) => {
    console.log(`  --- ${title} ---`);
    for (const r of arr) {
      const nm = (r.account_nm || "").trim();
      if (!divs.includes(r.sj_div)) continue;
      if (!keys.some((k) => nm.includes(k))) continue;
      console.log(`    [${r.sj_div}] ${nm} : 당기 ${fmt(num(r.thstrm_amount))}  전기 ${fmt(num(r.frmtrm_amount))}  (raw ${r.thstrm_amount})`);
    }
  };
  show("재무상태표(차입/현금)", list, wantBS, ["BS"]);
  show("손익", list, wantIS, ["IS", "CIS"]);
  show("현금흐름표(상각)", list, wantCF, ["CF"]);
  // 손익계산서 3개월/누적 값도 (분기보고서용)
  const oi = list.find((r) => ["IS", "CIS"].includes(r.sj_div) && (r.account_nm || "").includes("영업이익"));
  if (oi) console.log(`  영업이익 상세: thstrm(당기)=${oi.thstrm_amount} / thstrm_add(누적)=${oi.thstrm_add_amount || "-"}`);
}

// 2) 주식총수
const s = await getJSON(`${API}/stockTotqySttus.json?crtfc_key=${KEY}&corp_code=${c.corp_code}&bsns_year=${yearArg}&reprt_code=${reprt}`);
if (s.status === "000" && s.list) {
  console.log("  --- 주식총수 ---");
  for (const r of s.list) {
    console.log(`    ${r.se}: 발행총수 ${r.istc_totqy}  유통주식 ${r.distb_stock_co || "-"}  자기주식 ${r.tesstk_co || "-"}`);
  }
} else console.log(`  주식총수 조회 실패(${s.status})`);
