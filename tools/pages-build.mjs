#!/usr/bin/env node
/**
 * Cloudflare Pages 빌드 명령 — 2026-12-27 (지니 · 🔒 원클릭 클라우드플레어 이전)
 *
 *   Build command  : node tools/pages-build.mjs
 *   Build output   : dist
 *
 * 저장소 루트를 통째로 올리면 CLAUDE.md·지시서큐·보고서·백업까지 사이트로 공개되므로,
 * 내부 자료를 뺀 dist/ 만 만들어 그 폴더만 배포한다.
 *
 * 빼는 것
 *   - 루트의 *.md (CLAUDE.md, CLAUDE_RESULT_*.md) — 루트 내부 지시서·결과만
 *   - 지시서큐/ (루트)
 *   - ops/reports/
 *   - 이름에 .bak 이 들어간 파일 (*.bak, *.bak471 …)
 *   - 이름이 backup 인 폴더 (어느 깊이든)
 *   - 프로젝트 내부: .git, .github, .claude, functions, node_modules, dist
 *   - kakao-mcp/ (카카오 Be My Agent 플랫폼 호스팅용 MCP 서버 소스 — 사이트로 공개하지 않는다)
 *
 * functions/ 는 저장소 루트에 그대로 둔다 — Cloudflare Pages 는 저장소 루트의 functions/ 를
 * 읽어 Functions 로 올린다 (dist 안에 넣으면 정적 파일로만 올라간다).
 */
import { readdirSync, statSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'dist');

/* 루트 바로 아래에서 통째로 빼는 폴더 */
const SKIP_ROOT_DIRS = new Set(['.git', '.github', '.claude', 'functions', 'node_modules', 'dist', '지시서큐', 'kakao-mcp', 'db']);
/* 어느 깊이든 빼는 폴더 이름 */
const SKIP_DIR_NAMES = new Set(['backup']);
/* 어느 깊이든 빼는 파일 이름 규칙 */
const SKIP_FILE_RE = /\.bak/i;

function skipDir(rel, name) {
  if (!rel && SKIP_ROOT_DIRS.has(name)) return true;
  if (SKIP_DIR_NAMES.has(name)) return true;
  if (rel === 'ops' && name === 'reports') return true;
  return false;
}
function skipFile(rel, name) {
  if (SKIP_FILE_RE.test(name)) return true;
  if (!rel && /\.md$/i.test(name)) return true;   /* 루트 *.md = CLAUDE.md · CLAUDE_RESULT_*.md */
  return false;
}

let copied = 0, bytes = 0, skippedFiles = 0, skippedDirs = 0;

function walk(rel) {
  const dir = rel ? join(ROOT, rel) : ROOT;
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); }
  catch (e) { console.error('[pages-build] read 실패', rel, e.message); return; }
  for (const ent of entries) {
    const name = ent.name;
    const childRel = rel ? rel + '/' + name : name;
    const src = join(dir, name);
    if (ent.isSymbolicLink()) { console.warn('[pages-build] 심볼릭 링크 건너뜀', childRel); continue; }
    if (ent.isDirectory()) {
      if (skipDir(rel, name)) { skippedDirs++; continue; }
      walk(childRel);
    } else if (ent.isFile()) {
      if (skipFile(rel, name)) { skippedFiles++; continue; }
      const dst = join(OUT, childRel);
      mkdirSync(dirname(dst), { recursive: true });
      copyFileSync(src, dst);
      copied++;
      bytes += statSync(src).size;
    }
  }
}

if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
walk('');

console.log(`[pages-build] dist 완성 — 파일 ${copied}개 · ${(bytes / 1048576).toFixed(1)}MB · 뺀 폴더 ${skippedDirs} · 뺀 파일 ${skippedFiles}`);

if (!existsSync(join(OUT, 'index.html'))) { console.error('[pages-build] dist/index.html 이 없습니다'); process.exit(1); }
if (!existsSync(join(ROOT, 'functions'))) console.warn('[pages-build] 주의: functions/ 가 저장소 루트에 없습니다');
