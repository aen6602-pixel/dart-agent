// extract-da.mjs — 사업보고서 원문(EUC-KR)에서 감가상각비·무형자산상각비 추출
// 사용법: node --use-system-ca extract-da.mjs <rcept_no> <회사명>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let AdmZip; try { AdmZip = require("adm-zip"); } catch { AdmZip = require("C:/Users/3100092/target-tracker/node_modules/adm-zip"); }
function loadKey(){for(const p of ["C:/Users/3100092/Desktop/projects/target-tracker/secrets.json","C:/Users/3100092/target-tracker/secrets.json",path.join(__dirname,"secrets.json")]){try{const s=JSON.parse(fs.readFileSync(p,"utf8"));if(s.dartApiKey)return s.dartApiKey;}catch{}}return"";}
const KEY=loadKey();
const [,,rcept,company]=process.argv;
const decEuc=new TextDecoder("euc-kr");
const decUtf=new TextDecoder("utf-8");
// 인코딩 자동감지: 한글 음절이 더 많이 나오는 쪽 채택
function smartDecode(bytes){
  const a=decUtf.decode(bytes), b=decEuc.decode(bytes);
  const cnt=(s)=>(s.match(/[가-힣]/g)||[]).length;
  return cnt(a)>=cnt(b)? a : b;
}
const res=await fetch(`https://opendart.fss.or.kr/api/document.xml?crtfc_key=${KEY}&rcept_no=${rcept}`);
const buf=Buffer.from(await res.arrayBuffer());
let raw="";
try{ const zip=new AdmZip(buf); for(const e of zip.getEntries()) raw+=smartDecode(e.getData())+"\n"; }
catch{ raw=smartDecode(buf); }
// 태그 제거
const text=raw.replace(/<[^>]+>/g," ").replace(/&nbsp;|&[a-z]+;/gi," ").replace(/[ \t]+/g," ").replace(/\n\s*\n+/g,"\n").trim();
const dir=path.join(__dirname,"조사자료",String(company||"_기타").replace(/[\\/:*?"<>|]+/g,"_"));
fs.mkdirSync(dir,{recursive:true});
const outPath=path.join(dir,`decoded-${rcept}.txt`);
fs.writeFileSync(outPath,text,"utf8");
console.log(`저장: ${outPath} (${text.length.toLocaleString()}자)`);

// 숫자 토큰이 뒤따르는 라벨 근처 문맥 출력
function ctx(label){
  const out=[];
  let idx=0, cnt=0;
  while((idx=text.indexOf(label,idx))!==-1 && cnt<6){
    const seg=text.slice(idx, idx+80).replace(/\s+/g," ");
    out.push(seg);
    idx+=label.length; cnt++;
  }
  return out;
}
for(const lab of ["감가상각비","무형자산상각비","무형자산 상각","상각비","사용권자산상각"]){
  const c=ctx(lab);
  if(c.length){ console.log(`\n[[ ${lab} ]] (${c.length}건)`); for(const s of c) console.log("  · "+s); }
}
