/* 023 — 대표님 CSV(서울경기 매수희망글 커뮤니티 100) → buyer-match/data/communities.json
   실행: node tools/communities.mjs [CSV 경로]   (JSON 을 손으로 고치지 않는다) */
import fs from 'node:fs';
const src = process.argv[2] || '서울경기_매수희망글_커뮤니티100.csv';
const rows = fs.readFileSync(src, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).slice(1)
  .map(l => [...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"').trim()));
const items = rows.map(c => {
  const url = /^https:\/\//.test(c[7]) ? c[7] : '', st = c[9] || '';
  return { no: +c[0], prio: c[1] ? +c[1] : null, kind: c[2], name: c[3], region: c[4], topics: c[5], platform: c[6], url, members: c[8] || '',
    state: /^앱 안/.test(st) ? 'app' : /^이름만/.test(st) ? 'name-only' : /^주소 확인(?! 필요)/.test(st) ? 'ok' : 'need', join: 'none' };
});
if (items.length !== 100 || new Set(items.map(x => x.no)).size !== 100) throw new Error('100곳이 아닙니다: ' + items.length);
fs.writeFileSync('buyer-match/data/communities.json', JSON.stringify({ v: '20261213a', src: '서울경기 매수희망글 커뮤니티 100 (2026-12-13)', count: items.length, items }, null, 0).replace(/\{"no"/g, '\n{"no"') + '\n');
const n = k => items.filter(x => x.state === k).length;
console.log('100곳 · ok', n('ok'), '· name-only', n('name-only'), '· app', n('app'), '· need', n('need'));
