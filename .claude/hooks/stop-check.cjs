#!/usr/bin/env node
/**
 * 원클릭 사규 Stop 훅 — 작업이 "끝났다"고 선언되기 직전에 딱 두 가지만 확인합니다.
 *   1) ops/status.json 이 오늘 날짜로 갱신되었는가
 *   2) 이번 세션에서 Playwright MCP 실물 검수 흔적이 있는가
 *
 * 원칙
 *  · Windows(네이티브) · Git Bash · macOS/Linux 에서 똑같이 동작해야 한다 → 순수 Node, 외부 의존성 0
 *  · 한 번만 막는다(같은 세션에서 두 번째 Stop 은 통과). 무한 루프 방지.
 *  · 막을 때는 exit 2 + stderr 로 "무엇을 하면 통과하는지"를 알려 준다.
 *
 * 검수 흔적 판정
 *  · .claude/last-verify.json 이 있고 오늘 날짜면 통과 (inspector 에이전트가 남기는 파일)
 *  · 또는 세션 트랜스크립트에 playwright 도구 호출 문자열이 있으면 통과
 */
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const STATE_FILE = path.join(ROOT, '.claude', 'stop-state.json');
const VERIFY_FILE = path.join(ROOT, '.claude', 'last-verify.json');

function readStdin() {
  try {
    if (process.stdin.isTTY) return '';
    // 동기 stdin 읽기 (파이프가 아니면 즉시 빈 문자열)
    const chunks = [];
    const fsRead = fs.readFileSync(0);
    if (fsRead && fsRead.length) chunks.push(fsRead);
    return Buffer.concat(chunks).toString('utf8');
  } catch (_) {
    return '';
  }
}
function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function safeRead(file) {
  try { return fs.readFileSync(file, 'utf8'); } catch (_) { return ''; }
}
function safeJson(file) {
  try { return JSON.parse(safeRead(file)); } catch (_) { return null; }
}
function writeJson(file, obj) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(obj, null, 2) + '\n', 'utf8');
  } catch (_) {}
}

// ── 1) 훅 입력
const raw = readStdin();
let input = {};
try { input = raw ? JSON.parse(raw) : {}; } catch (_) { input = {}; }
const sessionId = input.session_id || 'nosession';

// ── 2) 상태판 오늘 갱신 여부
let statusOk = false;
let statusNote = '';
const statusRaw = safeRead(path.join(ROOT, 'ops', 'status.json'));
if (statusRaw) {
  const t = today().replace(/-/g, '.');
  const compact = today().replace(/-/g, '');
  statusOk = statusRaw.includes(today()) || statusRaw.includes(t) || statusRaw.includes(compact);
  statusNote = statusOk ? 'ops/status.json 오늘 갱신 확인' : 'ops/status.json 이 오늘 날짜로 갱신되지 않았습니다';
} else {
  statusNote = 'ops/status.json 파일을 찾지 못했습니다';
}

// ── 3) Playwright 실물 검수 흔적
let verifyOk = false;
let verifyNote = '';
const v = safeJson(VERIFY_FILE);
if (v && (v.date === today() || v.at && String(v.at).startsWith(today()))) {
  verifyOk = true;
  verifyNote = 'Playwright 검수 기록 확인 (' + (v.note || v.at || today()) + ')';
} else {
  // 트랜스크립트에 playwright 흔적이 있는지 (마지막 600KB만)
  const tp = input.transcript_path;
  if (tp && fs.existsSync(tp)) {
    try {
      const size = fs.statSync(tp).size;
      const start = Math.max(0, size - 600 * 1024);
      const fd = fs.openSync(tp, 'r');
      const buf = Buffer.alloc(size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      fs.closeSync(fd);
      const txt = buf.toString('utf8').toLowerCase();
      if (txt.includes('playwright') || txt.includes('browser_navigate') || txt.includes('실물 검수')) {
        verifyOk = true;
        verifyNote = '세션 기록에서 Playwright 실물 검수 흔적 확인';
      } else {
        verifyNote = '이번 세션에 Playwright MCP 로 라이브 화면을 직접 열어 본 기록이 없습니다';
      }
    } catch (_) {
      verifyNote = '세션 기록을 읽지 못해 검수 여부를 확인할 수 없습니다';
    }
  } else {
    verifyNote = '.claude/last-verify.json 이 없고 세션 기록도 없습니다';
  }
}

const allOk = statusOk && verifyOk;

// ── 4) 같은 세션에서 두 번째 Stop 은 통과 (루프 방지)
const st = safeJson(STATE_FILE) || {};
const key = sessionId + '|' + today();
const alreadyBlocked = st[key] === true;

if (allOk) {
  console.log('✔ 원클릭 사규 통과 — ' + statusNote + ' / ' + verifyNote);
  process.exit(0);
}

if (alreadyBlocked) {
  // 이미 한 번 알려 줬다 → 통과시키되 경고만 남긴다
  console.error('⚠ 원클릭 사규 미완료 상태로 종료합니다: ' + [statusNote, verifyNote].filter(Boolean).join(' / '));
  process.exit(0);
}

st[key] = true;
writeJson(STATE_FILE, st);

console.error(
  '⛔ 원클릭 사규(CLAUDE.md 4장) 미완료 — 종료 전에 아래를 채우세요.\n' +
  '  · 상황판: ' + statusNote + '\n' +
  '    → ops/status.json 에 오늘(' + today() + ') 날짜와 트랙별 완료/대기, 라이브 URL을 적고\n' +
  '      ops/brief/' + today() + '.md 를 갱신한 뒤 커밋·푸시하세요.\n' +
  '  · 실물 검수: ' + verifyNote + '\n' +
  '    → Playwright MCP 로 라이브 URL을 열어 실제 입력·버튼 클릭·콘솔 에러 0건을 확인하고,\n' +
  '      .claude/last-verify.json 에 {"date":"' + today() + '","url":"...","note":"..."} 를 남기세요.\n' +
  '  (이 안내는 같은 세션에서 한 번만 뜹니다. 지금 할 수 없으면 ops/status.json 에 state:"검수 대기" 로 남기세요.)'
);
process.exit(2);
