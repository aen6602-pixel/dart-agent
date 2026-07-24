// 과거 기간 지정 + 페이지네이션 공시 검색 (지배구조 사건 추적용)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadKey() {
  const cands = [
    path.join(__dirname, "secrets.json"),
    "C:/Users/3100092/target-tracker/secrets.json",
    "C:/Users/3100092/Desktop/projects/target-tracker/secrets.json",
    path.join(__dirname, "..", "target-tracker", "secrets.json"),
  ];
  for (const p of cands) {
    try { const s = JSON.parse(fs.readFileSync(p, "utf-8")); if (s.dartApiKey) return s.dartApiKey; } catch {}
  }
  return "";
}
const KEY = loadKey();
const API = "https://opendart.fss.or.kr/api";

// 인자: corp_code bgn end [키워드,쉼표구분]
const [, , corp, bgn, end, kwArg] = process.argv;
const KW = (kwArg || "").split(",").map(s => s.trim()).filter(Boolean);

async function getJSON(url){ const r = await fetch(url); return r.json(); }

async function run(){
  let page = 1, total = 1, all = [];
  while (page <= total) {
    const url = `${API}/list.json?crtfc_key=${KEY}&corp_code=${corp}&bgn_de=${bgn}&end_de=${end}&page_no=${page}&page_count=100`;
    const j = await getJSON(url);
    if (j.status !== "000") { console.log(`상태 ${j.status}: ${j.message}`); break; }
    total = j.total_page || 1;
    for (const x of (j.list || [])) all.push(x);
    page++;
  }
  // 오래된→최신 정렬
  all.sort((a,b) => (a.rcept_dt||"").localeCompare(b.rcept_dt||""));
  let rows = all;
  if (KW.length) rows = all.filter(x => KW.some(k => (x.report_nm||"").replace(/\s+/g,"").includes(k)));
  console.log(`corp ${corp}  ${bgn}~${end}  전체 ${all.length}건 / 필터 ${rows.length}건` + (KW.length?` (키워드: ${KW.join("/")})`:""));
  for (const x of rows) {
    console.log(`  ${x.rcept_dt}  ${(x.report_nm||"").trim()}  [${x.rcept_no}] (${x.flr_nm})`);
  }
}
run().catch(e => { console.error("오류:", e.message); process.exit(1); });
