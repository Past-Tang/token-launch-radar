// EPOCH v6 Token Launch Radar — deterministic Node 22 entrypoint (stdlib only).
// Runs dashboard/model.js directly to produce board.json and passes the raw sealed snapshot + checksum to data.js
// so the static page refits both stages, every evidence court, and all 200 bootstrap draws live in the browser.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './dashboard/model.js';
import { buildDossier } from './vendor/makefun-board.ts';

interface SnapProto {
  slug: string; name: string; category: string | null; chains: string[];
  tvl_usd: number; change_7d: number | null; mcap_usd: number | null;
  listed_at: string | null; gecko_id: string | null; symbol: string | null;
}
interface Snapshot { as_of: string; source: string; floor_usd: number; watchlist: string[]; protocols: SnapProto[]; }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const model = (globalThis as unknown as { EPOCHModel?: Record<string, (...args: any[]) => any> }).EPOCHModel;
if (!model) { process.stderr.write('epoch: failed to load dashboard/model.js\n'); process.exit(1); }

const here = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const PLAIN_IMAGE = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function readArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}
function safeChmod(target: string, mode: number): void {
  try { chmodSync(target, mode); } catch { /* non-POSIX */ }
}
function copyFlatDir(src: string, dst: string): string[] {
  if (!existsSync(src)) return [];
  mkdirSync(dst, { recursive: true }); safeChmod(dst, 0o755);
  const copied: string[] = [];
  for (const name of readdirSync(src).filter((n) => !n.startsWith('.')).sort()) {
    const p = join(src, name);
    if (!statSync(p).isFile()) continue;
    const target = join(dst, name);
    copyFileSync(p, target); safeChmod(target, 0o644); copied.push(name);
  }
  return copied;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateBoard(board: any[], snapshot: Snapshot): string | null {
  if (!Array.isArray(board) || board.length < 100 || board.length > 4000) return `row count ${board?.length ?? 0}`;
  const validSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>(), vals = new Set<number>();
  const byRank = board.slice().sort((a, b) => a.rank - b.rank);
  let prev = Infinity;
  for (let i = 0; i < byRank.length; i++) {
    const r = byRank[i];
    if (!validSlugs.has(r.slug)) return `unknown slug ${r.slug}`;
    if (seen.has(r.slug)) return `duplicate slug ${r.slug}`;
    seen.add(r.slug);
    if (r.rank !== i + 1) return `rank gap at ${r.rank}`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 1e14) return `bad value ${r.slug}`;
    if (r.implied_value_usd > prev) return `non-monotonic at ${r.rank}`;
    prev = r.implied_value_usd; vals.add(r.implied_value_usd);
    if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) return `bad steps ${r.slug}`;
    for (const s of r.farm_steps) {
      const len = String(s || '').trim().length;
      if (len < 20 || len > 600) return `step len ${len} on ${r.slug}`;
    }
  }
  if (vals.size < 2) return 'all implied values identical';
  for (const w of snapshot.watchlist) if (!seen.has(w)) return `missing watchlist ${w}`;
  return null;
}

const inputArg = readArg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) { process.stderr.write(`epoch: missing snapshot at ${inputFile}\n`); process.exit(2); }
const outDir = readArg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const skipDossier = process.argv.includes('--skip-dossier');

const snapshot = JSON.parse(readFileSync(inputFile, 'utf8')) as Snapshot;
const radar = model.buildFullRadar(snapshot, { deposit: 10000, dropShare: 0.075, tgeFloat: 0.25, weeks: 12 });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const board = radar.rows.map((r: any) => ({
  slug: r.slug, name: r.name, rank: r.rank,
  implied_value_usd: r.implied_value_usd,
  cond_value_usd: r.cond_value_usd,
  mom_mult: r.momMult,
  hazard_12m: r.hazard_12m,
  farm_steps: r.farm_steps,
  tier: r.tier, on_watchlist: r.on_watchlist,
  tvl_usd: r.tvl_usd, change_7d: r.change_7d, age_days: r.age_days,
  val_p25: r.val_p25, val_p75: r.val_p75, val_p10: r.val_p10, val_p90: r.val_p90,
  rank_low: r.rank_low, rank_high: r.rank_high,
  has_live_sibling: r.has_live_sibling, own_chain: r.own_chain,
  farm_verdict: r.farm.verdict, farm_net_per_hr: r.farm.netHr,
  risk_guard: r.farm.guard,
}));

const issue = validateBoard(board, snapshot);
if (issue !== null) { process.stderr.write(`epoch: board failed self-check: ${issue}\n`); process.exit(1); }

mkdirSync(outDir, { recursive: true }); safeChmod(outDir, 0o755);
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
safeChmod(join(outDir, 'board.json'), 0o644);

// Ship raw sealed snapshot + board.json verification manifest so the browser genuinely refits live.
const safeSnap = JSON.stringify(snapshot).replace(/</g, '\\u003c');
const safeManifest = JSON.stringify({
  checksum: radar.integrity.checksum,
  rows: radar.integrity.rows,
  totalImplied: radar.integrity.totalImplied,
});
writeFileSync(join(outDir, 'data.js'), `window.__EPOCH_SNAPSHOT__ = ${safeSnap};\nwindow.__EPOCH_BOARD_MANIFEST__ = ${safeManifest};\n`);
safeChmod(join(outDir, 'data.js'), 0o644);

const dashFiles = copyFlatDir(join(here, 'dashboard'), join(outDir, 'dashboard'));
const shotFiles = copyFlatDir(join(here, 'screenshots'), join(outDir, 'screenshots'));

if (!skipDossier) {
  if (shotFiles.length < 3 || shotFiles.length > 4) { process.stderr.write(`epoch: expected 3-4 screenshots, got ${shotFiles.length}\n`); process.exit(1); }
  for (const name of shotFiles) if (!PLAIN_IMAGE.test(name)) { process.stderr.write(`epoch: bad screenshot name ${name}\n`); process.exit(1); }
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: DASHBOARD_CAPS }));
  safeChmod(join(outDir, 'dossier.json'), 0o644);
}

const c = radar.counts as Record<string, number>;
const ig = radar.integrity as Record<string, unknown>;
process.stdout.write(`epoch v6: ${c.total} snapshot -> ${c.pre_total} ranked (${c.watchlist} watchlist, ${c.off_list} off-list, ${c.early} early), ${c.live_all} live, ${c.excluded} set-aside | checksum=${ig.checksum}\n`);
process.stdout.write(`epoch v6: wrote board.json, data.js, dashboard/ (${dashFiles.length} files), screenshots/ (${shotFiles.length} images)${skipDossier ? '' : ', dossier.json'}\n`);
