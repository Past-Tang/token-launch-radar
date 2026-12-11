// MERIDIAN v8 Token Launch Radar — Deterministic Node 22 Entrypoint (stdlib only)
// Loads dashboard/01-model.js directly to produce /output/board.json and writes the sealed raw snapshot
// plus FNV-1a verification manifest to /output/data.js so the static dashboard refits live in the browser.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './dashboard/01-model.js';
import { buildDossier } from './vendor/makefun-board.ts';

interface SnapProto {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  watchlist: string[];
  protocols: SnapProto[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const radarModel = (globalThis as unknown as { RadarModel?: Record<string, (...args: any[]) => any> }).RadarModel;
if (!radarModel) {
  process.stderr.write('meridian: failed to load dashboard/01-model.js\n');
  process.exit(1);
}

const here = fileURLToPath(new URL('.', import.meta.url));
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const DASHBOARD_CAPS = { max_files: 400, max_bytes: 4_194_304 };
const PLAIN_IMAGE = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function readCliArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx >= 0 && idx + 1 < process.argv.length) return process.argv[idx + 1]!;
  const prefix = `--${name}=`;
  const eq = process.argv.find((arg) => arg.startsWith(prefix));
  return eq === undefined ? fallback : eq.slice(prefix.length);
}

function safeChmod(target: string, mode: number): void {
  try {
    chmodSync(target, mode);
  } catch {
    // Non-POSIX filesystem
  }
}

function copyFlatDirectory(src: string, dst: string): string[] {
  if (!existsSync(src)) return [];
  mkdirSync(dst, { recursive: true });
  safeChmod(dst, 0o755);
  const copied: string[] = [];
  for (const name of readdirSync(src).filter((n) => !n.startsWith('.')).sort()) {
    const srcPath = join(src, name);
    if (!statSync(srcPath).isFile()) continue;
    const dstPath = join(dst, name);
    copyFileSync(srcPath, dstPath);
    safeChmod(dstPath, 0o644);
    copied.push(name);
  }
  return copied;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function validateBoardRows(rows: any[], snapshot: Snapshot): string | null {
  if (!Array.isArray(rows) || rows.length < 100 || rows.length > 4000) return `row count ${rows?.length ?? 0}`;
  const validSlugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  const distinctValues = new Set<number>();
  const ordered = rows.slice().sort((a, b) => a.rank - b.rank);
  let prevValue = Infinity;
  for (let i = 0; i < ordered.length; i++) {
    const row = ordered[i];
    if (!validSlugs.has(row.slug)) return `unknown slug ${row.slug}`;
    if (seen.has(row.slug)) return `duplicate slug ${row.slug}`;
    seen.add(row.slug);
    if (row.rank !== i + 1) return `rank mismatch at ${row.rank}`;
    if (!Number.isSafeInteger(row.implied_value_usd) || row.implied_value_usd <= 0 || row.implied_value_usd > 1e14) {
      return `invalid implied_value_usd on ${row.slug}`;
    }
    if (row.implied_value_usd > prevValue) return `non-monotonic implied_value_usd at rank ${row.rank}`;
    prevValue = row.implied_value_usd;
    distinctValues.add(row.implied_value_usd);
    if (!Array.isArray(row.farm_steps) || row.farm_steps.length < 3 || row.farm_steps.length > 12) {
      return `invalid farm_steps count on ${row.slug}`;
    }
    for (const step of row.farm_steps) {
      const len = String(step || '').trim().length;
      if (len < 20 || len > 600) return `step length ${len} out of bounds on ${row.slug}`;
    }
  }
  if (distinctValues.size < 2) return 'all implied_value_usd values identical';
  for (const wlSlug of snapshot.watchlist) {
    if (!seen.has(wlSlug)) return `missing watchlist slug ${wlSlug}`;
  }
  return null;
}

const inputArg = readCliArg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`meridian: missing snapshot at ${inputFile}\n`);
  process.exit(2);
}

const outDir = readCliArg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const skipDossier = process.argv.includes('--skip-dossier');

const snapshot = JSON.parse(readFileSync(inputFile, 'utf8')) as Snapshot;
const radar = radarModel.buildRadarModel(snapshot, { deposit: 10000, airdropShare: 0.10, weeks: 12 });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const boardRows = radar.rows.map((r: any) => ({
  slug: r.slug,
  name: r.name,
  rank: r.rank,
  implied_value_usd: r.implied_value_usd,
  base_value_usd: r.base_value_usd,
  flow_mult: r.flow_mult,
  readiness_24m: r.readiness_24m,
  independence_factor: r.independence_factor,
  farm_steps: r.farm_steps,
  tier: r.tier,
  on_watchlist: r.on_watchlist,
  category: r.category,
  tvl_usd: r.tvl_usd,
  change_7d: r.change_7d,
  age_days: r.age_days,
  val_p25: r.val_p25,
  val_p75: r.val_p75,
  val_p10: r.val_p10,
  val_p90: r.val_p90,
  rank_low: r.rank_low,
  rank_high: r.rank_high,
  farm_verdict: r.farm.verdict,
  farm_net_per_hr: r.farm.netHr,
  farm_carry_usd: r.farm.carry,
  farm_downside_usd: r.farm.downside,
  breakeven_pool_pct: r.farm.bePoolPct,
  hurdle_27hr_pool_pct: r.farm.h27PoolPct,
  farm_min_viable_usd: r.farm.minDep,
  farm_summary: r.farm.summary,
  risk_guard: r.farm.guard,
}));

const validationError = validateBoardRows(boardRows, snapshot);
if (validationError !== null) {
  process.stderr.write(`meridian: board self-check failed: ${validationError}\n`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
safeChmod(outDir, 0o755);
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: boardRows })}\n`);
safeChmod(join(outDir, 'board.json'), 0o644);

const safeSnapshotJson = JSON.stringify(snapshot).replace(/</g, '\\u003c');
const safeManifestJson = JSON.stringify({
  checksum: radar.integrity.checksum,
  rows: radar.integrity.rows,
  totalImplied: radar.integrity.totalImplied,
});
writeFileSync(
  join(outDir, 'data.js'),
  `window.__RADAR_SNAPSHOT__ = ${safeSnapshotJson};\nwindow.__RADAR_BOARD_MANIFEST__ = ${safeManifestJson};\n`
);
safeChmod(join(outDir, 'data.js'), 0o644);

const dashFiles = copyFlatDirectory(join(here, 'dashboard'), join(outDir, 'dashboard'));
const shotFiles = copyFlatDirectory(join(here, 'screenshots'), join(outDir, 'screenshots'));

if (!skipDossier) {
  if (shotFiles.length < 3 || shotFiles.length > 4) {
    process.stderr.write(`meridian: expected 3-4 screenshots, got ${shotFiles.length}\n`);
    process.exit(1);
  }
  for (const name of shotFiles) {
    if (!PLAIN_IMAGE.test(name)) {
      process.stderr.write(`meridian: invalid screenshot name ${name}\n`);
      process.exit(1);
    }
  }
  const dossierBytes = buildDossier(outDir, {
    text_max_bytes: TEXT_MAX_BYTES,
    screenshots: SCREENSHOT_CAPS,
    dashboard: DASHBOARD_CAPS,
  });
  const dossierDoc = JSON.parse(Buffer.from(dossierBytes).toString('utf8')) as { text?: string };
  if (dossierDoc.text && dossierDoc.text.includes('[Cut at ')) {
    process.stderr.write('meridian: dossier text truncated — dashboard source exceeds text_max_bytes\n');
    process.exit(1);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossierBytes);
  safeChmod(join(outDir, 'dossier.json'), 0o644);
}

const counts = radar.counts as Record<string, number>;
const integ = radar.integrity as Record<string, unknown>;
process.stdout.write(
  `meridian v8: ${counts.total} snapshot -> ${counts.pre_total} ranked (${counts.watchlist} watchlist, ${counts.off_list} off-list, ${counts.early} early), ${counts.live_all} live, ${counts.excluded} excluded | checksum=${integ.checksum}\n`
);
process.stdout.write(
  `meridian v8: wrote board.json, data.js, dashboard/ (${dashFiles.length} files), screenshots/ (${shotFiles.length} images)${skipDossier ? '' : ', dossier.json'}\n`
);
