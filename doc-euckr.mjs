// EUC-KR 공시 원문 디코딩 + 키워드 문맥 추출
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let AdmZip;
try { AdmZip = require("adm-zip"); }
catch { AdmZip = require("C:/Users/3100092/target-tracker/node_modules/adm-zip"); }

function loadKey() {
  const cands = [
    path.join(__dirname, "secrets.json"),
    "C:/Users/3100092/target-tracker/secrets.json",
    "C:/Users/3100092/Desktop/projects/target-tracker/secrets.json",
  ];
  for (const p of cands) { try { const s = JSON.parse(fs.readFileSync(p,"utf-8")); if (s.dartApiKey) return s.dartApiKey; } catch {} }
  return "";
}
const KEY = loadKey();
const API = "https://opendart.fss.or.kr/api";

// 인자: rcept_no [키워드1 키워드2 ...]
const [, , rcept, ...keywords] = process.argv;

function hangul(s){ let n=0; for (const ch of s){ const c=ch.codePointAt(0); if (c>=0xAC00&&c<=0xD7A3) n++; } return n; }
function decodeMaybe(buf){
  // euc-kr 과 utf-8 둘 다 디코딩해 한글 음절이 더 많은 쪽 선택
  let euc="", utf="";
  try { euc = new TextDecoder("euc-kr").decode(buf); } catch {}
  try { utf = new TextDecoder("utf-8").decode(buf); } catch { utf = buf.toString("utf-8"); }
  return hangul(euc) >= hangul(utf) ? euc : utf;
}

async function run(){
  const res = await fetch(`${API}/document.xml?crtfc_key=${KEY}&rcept_no=${rcept}`);
  const buf = Buffer.from(await res.arrayBuffer());
  let raw = "";
  try {
    const zip = new AdmZip(buf);
    for (const e of zip.getEntries()) raw += decodeMaybe(e.getData()) + "\n";
  } catch { raw = decodeMaybe(buf); }
  const plain = raw
    .replace(/<style[\s\S]*?<\/style>/gi," ")
    .replace(/<script[\s\S]*?<\/script>/gi," ")
    .replace(/<head[\s\S]*?<\/head>/gi," ")
    .replace(/<!--[\s\S]*?-->/g," ")
    .replace(/<[^>]+>/g," ")
    .replace(/&nbsp;/gi," ").replace(/&[a-z]+;/gi," ")
    .replace(/[ \t]+/g," ").replace(/\n\s*\n+/g,"\n").trim();
  const outDir = path.join(__dirname, "조사자료", "원문-euckr");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, `doc-${rcept}.txt`);
  fs.writeFileSync(outPath, plain, "utf-8");
  console.log(`■ ${rcept} — ${plain.length.toLocaleString()}자  저장:${outPath}`);
  if (keywords.length){
    for (const kw of keywords){
      let idx = 0, n = 0;
      console.log(`\n=== 키워드 '${kw}' 문맥 ===`);
      while ((idx = plain.indexOf(kw, idx)) !== -1 && n < 6){
        const s = Math.max(0, idx-120), e = Math.min(plain.length, idx+220);
        console.log("…" + plain.slice(s,e).replace(/\n/g," ") + "…\n");
        idx += kw.length; n++;
      }
      if (n===0) console.log("(없음)");
    }
  } else {
    console.log("--- 앞부분 ---\n" + plain.slice(0, 1500));
  }
}
run().catch(e => { console.error("오류:", e.message); process.exit(1); });
