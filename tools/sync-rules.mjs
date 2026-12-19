// tools/sync-rules.mjs — 매물 규칙 단일 원천(shared/realty-rules.js)을 서버·폰 앱에 그대로 복사한다 (462·463)
//   node tools/sync-rules.mjs
//   ① functions/api/_realty-rules.js  (Cloudflare Functions 는 /shared/*.js 를 import 못 한다)
//   ② apk/collector/realty_rules_inject.js (APK assets/realty_parser.html 의 <script> 에 그대로 넣을 본)
// 손으로 복사하지 않는다 — 두 판이 갈라지는 원인이다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const addr = readFileSync(join(root, 'shared/addr.js'), 'utf8');
const rules = readFileSync(join(root, 'shared/realty-rules.js'), 'utf8');
const head = '// 자동 생성 — tools/sync-rules.mjs 가 shared/addr.js + shared/realty-rules.js 를 복사했다. 손으로 고치지 마세요.\n';
/* 042 — 은어 사전(listing/data/jargon-ko.json)도 여기서 짧게 옮긴다 — AI 안내문이 같은 정의를 쓴다 */
const J = JSON.parse(readFileSync(join(root, 'listing/data/jargon-ko.json'), 'utf8'));
const jargon = J.terms.map((t) => `${t.keys.join('/')} → ${t.field}${t.formula ? ' (' + t.formula + ')' : ''} · ${t.ambiguous}`);
const body = addr + '\n' + rules + '\n';
writeFileSync(join(root, 'functions/api/_realty-rules.js'), head + body + 'export const KTS_REALTY = globalThis.KTS_REALTY;\nexport const KTS_JARGON = ' + JSON.stringify(jargon, null, 1) + ';\n');
mkdirSync(join(root, 'apk/collector'), { recursive: true });
writeFileSync(join(root, 'apk/collector/realty_rules_inject.js'), head + body);
console.log('synced', rules.length, 'bytes');
