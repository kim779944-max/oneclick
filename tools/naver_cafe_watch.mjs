// tools/naver_cafe_watch.mjs — 카페 공개 목록 보조 감시 (042 · 569-2). 읽기만 한다: 로그인·댓글·쪽지·문자 0.
// 핵심 흐름(거르는 순서·급상승·첫 실행 기준만 저장)은 minilogue-git/naver-cafe (MIT) 를 참고해 다시 썼다.
//   node tools/naver_cafe_watch.mjs
// 카페가 robots.txt 로 자동 접속을 막으면 목록을 열지 않고 blocked 로만 적는다.
import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'https://cafe.naver.com', HOLD = 24 * 3600e3;
export const listUrl = (id) => `${ORIGIN}/f-e/cafes/${id}/menus/0?viewType=L`;
export const articleId = (href) => (/\/articles\/(\d+)/.exec(href || '') || /articleid=(\d+)/i.exec(href || '') || [])[1] || null;
export const clubId = (html) => (/(?:clubid|cafeId|club_id)["'\s:=]*(\d{5,})/i.exec(html || '') || [])[1] || null;
export function count(s) { const m = /([\d,.]+)\s*(만|천)?/.exec(String(s || '')); return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * (m[2] === '만' ? 1e4 : m[2] === '천' ? 1e3 : 1)) : 0; }
export const hidePhone = (s) => String(s || '').replace(/(0\d{1,2})[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '$1-****-****');

/* 브라우저 안에서 도는 목록 읽기 */
export const readRows = () => [...document.querySelectorAll('a.article[href*="rticle"], a[href*="/articles/"]:not(.cmt), a[href*="articleid="]')].map((a) => {
  const tr = a.closest('tr, li') || a.parentElement, q = (s) => (tr.querySelector(s) || {}).textContent || '';
  return { href: a.getAttribute('href'), title: (a.textContent || '').replace(/\s+/g, ' ').trim(), context: (tr.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 300), views: q('.type_readCount, .td_view'), comments: q('.cmt') };
});
export function toItems(rows, cafe, club) {
  const seen = new Map();
  for (const r of rows) {
    const id = articleId(r.href); if (!id || (seen.has(id) && seen.get(id).title)) continue;
    seen.set(id, { id, cafe, title: hidePhone(r.title), context: r.context || '', views: count(r.views), comments: count(r.comments), url: `https://m.cafe.naver.com/ca-fe/web/cafes/${club}/articles/${id}` });
  }
  return [...seen.values()];
}
/* 순서 고정: empty → exclude → keyword → tag → threshold */
export function filter(it, c) {
  const t = it.title + ' ' + it.context;
  if (!it.title) return 'empty_title';
  if (c.exclude_keywords.some((k) => it.title.includes(k))) return 'excluded_keyword';
  if (c.keywords.length && !c.keywords.some((k) => t.includes(k))) return 'keyword_not_found';
  if (c.tag_mode !== 'off') {
    const mall = /쇼핑몰|스토어/.test(t), sp = /특가/.test(t), ok = { mall, special: sp, mall_or_special: mall || sp, mall_and_special: mall && sp }[c.tag_mode];
    if (!ok) return 'tag_not_matched';
  }
  const v = it.views >= c.view_limit, m = it.comments >= c.comment_limit;
  return (c.limit_mode === 'and' ? v && m : v || m) ? 'matched' : 'below_limit';
}
/* 이전 기록과 견주어 새 글·급상승만. 그 카페의 첫 실행은 기준만 저장한다 */
export function compare(items, prev, c) {
  const next = { ...(prev || {}) }, hits = [];
  for (const it of items) {
    const o = prev && prev[it.id];
    if (prev && filter(it, c) === 'matched') {
      if (!o) hits.push({ ...it, why: 'new' });
      else if (!o.t && (it.views - o.v >= c.trending.views || it.comments - o.c >= c.trending.comments)) { hits.push({ ...it, why: 'trending' }); o.t = 1; }
    }
    next[it.id] = o ? { ...o } : { v: it.views, c: it.comments };
  }
  return { hits, next: Object.fromEntries(Object.entries(next).sort((a, b) => b[0] - a[0]).slice(0, 500)) };
}
/* robots.txt 의 「User-agent: *」 묶음이 전체를 막는가 */
export function robotsBlocked(txt) {
  let on = false, head = false;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(raw); if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') { on = (head && on) || m[2] === '*'; head = true; } else { head = false; if (on && k === 'disallow' && m[2] === '/') return true; }
  }
  return false;
}

async function main() {
  const cfg = JSON.parse(readFileSync(join(root, 'tools/cafe_watch.config.json'), 'utf8'));
  const SF = process.env.CAFE_STATE || join(root, '.cache/cafe-watch/state.json'), OUT = join(root, 'ops/cafe-watch.json'), ART = process.env.CAFE_OUT || join(root, '.cache/cafe-watch/out');
  mkdirSync(dirname(SF), { recursive: true }); mkdirSync(ART, { recursive: true });
  const state = existsSync(SF) ? JSON.parse(readFileSync(SF, 'utf8')) : { cafes: {}, hold: {} }, now = Date.now(), status = {}, hits = [];
  const robots = await fetch(ORIGIN + '/robots.txt', { signal: AbortSignal.timeout(15000) }).then((r) => r.text()).catch(() => null);
  const stop = robots === null ? 'robots.txt 를 읽지 못함' : robotsBlocked(robots) ? 'robots.txt 가 자동 접속을 막음' : '';
  if (stop) for (const c of cfg.cafes) status[c] = { state: 'blocked', why: stop };
  else {
    const { chromium } = await import('playwright'), b = await chromium.launch({ headless: true });
    for (const c of cfg.cafes) {
      if ((state.hold[c] || 0) > now) { status[c] = { state: 'blocked', why: '지난 차단 뒤 쉬는 중' }; continue; }
      const p = await b.newPage({ locale: 'ko-KR' });
      try {
        const r0 = await p.goto(`${ORIGIN}/${c}`, { waitUntil: 'domcontentloaded', timeout: 30000 }), id = clubId(await p.content());
        const r = id ? await p.goto(listUrl(id), { waitUntil: 'domcontentloaded', timeout: 30000 }) : r0;
        if ([401, 403, 429].includes(r.status()) || /nid\.naver\.com|captcha/i.test(p.url())) { state.hold[c] = now + HOLD; status[c] = { state: 'blocked', why: 'HTTP ' + r.status() }; continue; }
        if (!id) throw new Error('카페 번호를 찾지 못함');
        await p.waitForSelector('a[href*="/articles/"], a[href*="articleid="]', { timeout: 15000 });
        const items = toItems(await p.evaluate(readRows), c, id), first = !state.cafes[c], d = compare(items, state.cafes[c], cfg);
        state.cafes[c] = d.next; hits.push(...d.hits); status[c] = { state: 'ok', read: items.length, matched: d.hits.length, ...(first ? { why: '첫 실행 — 기준만 저장' } : {}) };
      } catch (e) {
        status[c] = { state: 'fail', why: String(e.message || e).split('\n')[0].slice(0, 160) };
        await p.screenshot({ path: join(ART, c + '.png') }).catch(() => {}); await p.content().then((h) => writeFileSync(join(ART, c + '.html'), h)).catch(() => {});
      } finally { await p.close(); }
    }
    await b.close();
  }
  writeFileSync(SF, JSON.stringify(state));
  const rep = hits.slice(0, cfg.max_report).map(({ context, ...x }) => ({ ...x, at: new Date(now).toISOString() }));
  const old = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { items: [], status: {} }, brief = (s) => JSON.stringify(Object.entries(s || {}).map(([k, v]) => [k, v.state]));
  writeFileSync(join(ART, 'result.json'), JSON.stringify({ at: new Date(now).toISOString(), status, items: rep }, null, 1));
  if (rep.length || brief(old.status) !== brief(status)) writeFileSync(OUT, JSON.stringify({ at: new Date(now).toISOString(), status, items: [...rep, ...old.items].slice(0, cfg.keep) }, null, 1) + '\n');
  const cell = (s) => String(s).replace(/[|\n]/g, ' ');
  const md = ['## 카페 보조 감시', '', '| 카페 | 상태 | 읽음 | 새 글 | 사유 |', '|---|---|---|---|---|', ...Object.entries(status).map(([k, v]) => `| ${k} | ${v.state} | ${v.read ?? '-'} | ${v.matched ?? '-'} | ${cell(v.why || '')} |`), '', '| 카페 | 제목 | 조회/댓글 |', '|---|---|---|', ...rep.map((x) => `| ${x.cafe} | [${cell(x.title)}](${x.url}) | ${x.views}/${x.comments} |`)].join('\n');
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  console.log(md);
  if (Object.values(status).every((s) => s.state === 'fail')) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
