// EPOCH Token Launch Radar — deterministic Node 22 entrypoint (stdlib only).
// Delegates all valuation, validation, cohort odds, bootstrap, and farm math directly to dashboard/model.js.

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
const api = (globalThis as unknown as { EpochModel?: Record<string, (...args: any[]) => any> }).EpochModel;
if (!api) { process.stderr.write('epoch: failed to load dashboard/model.js\n'); process.exit(1); }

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

function assembleRadar(snapshot: Snapshot) {
  const uni = api!.classifyUniverse(snapshot);
  const valModel = api!.fitHuberSizeCurve(uni.comparables);
  const validation = api!.runHeldOutAblation(uni.comparables);
  const cohort = api!.fitPeerTokenOdds(uni.liveClean, uni.preToken);
  const boot = api!.bootstrapIntervals(uni.comparables, uni.preToken, cohort.preOdds, 100);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scored = uni.preToken.map((p: any) => {
    const cond = api!.predictConditionalValue(p, valModel);
    const odds = cohort.preOdds.get(p.slug) || { prob: 0.5, contrib: { age: 0, tvl: 0, flow7d: 0, cat: 0, chains: 0 } };
    const peerRate = Number(odds.prob.toFixed(3));
    const impliedEv = Math.max(1000, Math.round(cond.cond_value_usd * odds.prob));
    const iv = boot.get(p.slug);
    const catStat = cohort.catRateLookup[p.category] || { total: 0, live: 0, rate: 0.5 };
    const farm = api!.buildCostedFarmPlan(p, impliedEv, peerRate, 5000, 25);
    return {
      slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd,
      change_7d: p.change_7d, listed_at: p.listed_at, age_days: p.age_days, tier: p.tier,
      on_watchlist: p.on_watchlist, live_siblings: p.live_siblings,
      cond_value_usd: cond.cond_value_usd, implied_value_usd: impliedEv,
      val_p10: iv.val_p10, val_p90: iv.val_p90, rank_low: iv.rank_low, rank_high: iv.rank_high,
      mcap_tvl_ratio: Number((cond.cond_value_usd / Math.max(p.tvl_usd, 1)).toFixed(4)),
      factors: { anchor_usd: cond.anchor_usd, tvl_mult: cond.tvl_mult, chain_mult: cond.chain_mult },
      peer_rate: peerRate, odds_contrib: odds.contrib,
      cat_peer_live: catStat.live, cat_peer_total: catStat.total, cat_peer_rate: Number(catStat.rate.toFixed(3)),
      nearest_comps: api!.findNearestComparables(p, uni.comparables), farm, farm_steps: farm.farm_steps,
    };
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  scored.sort((a: any, b: any) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : 1));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  scored.forEach((row: any, idx: number) => { row.rank = idx + 1; });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const board = scored.map((r: any) => ({
    slug: r.slug, name: r.name, rank: r.rank, implied_value_usd: r.implied_value_usd,
    cond_value_usd: r.cond_value_usd, peer_rate: r.peer_rate, farm_steps: r.farm_steps,
    tier: r.tier, on_watchlist: r.on_watchlist, tvl_usd: r.tvl_usd, change_7d: r.change_7d,
    age_days: r.age_days, val_p10: r.val_p10, val_p90: r.val_p90,
    farm_verdict: r.farm.verdict, farm_net_per_hour: r.farm.net_per_hour,
  }));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const liveComps = uni.comparables.slice().sort((a: any, b: any) => b.mcap_usd - a.mcap_usd || (a.slug < b.slug ? -1 : 1))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((c: any) => ({
      slug: c.slug, name: c.name, symbol: c.symbol || 'LIVE', category: c.category, chains: c.chains,
      tvl_usd: c.tvl_usd, mcap_usd: c.mcap_usd, change_7d: c.change_7d, listed_at: c.listed_at, age_days: c.age_days,
      ratio: Number((c.mcap_usd / Math.max(c.tvl_usd, 1)).toFixed(4)),
      model_pred: api!.predictConditionalValue(c, valModel).cond_value_usd,
    }));

  const scaleTiers = [
    ['$5M-$25M', 5e6, 25e6], ['$25M-$100M', 25e6, 100e6],
    ['$100M-$500M', 100e6, 500e6], ['$500M+', 500e6, 1e15],
  ].map(([label, lo, hi]) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sub = uni.comparables.filter((c: any) => c.tvl_usd >= (lo as number) && c.tvl_usd < (hi as number));
    return {
      label, n: sub.length,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      med_mcap: Math.round(api!.median(sub.map((c: any) => c.mcap_usd))),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      med_ratio: Number(api!.median(sub.map((c: any) => c.mcap_usd / c.tvl_usd)).toFixed(3)),
    };
  });

  return {
    board,
    radar: {
      as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd,
      counts: uni.counts, excl_counts: uni.exclCounts,
      model: {
        beta: valModel.beta.map((v: number) => Number(v.toFixed(4))), validation,
        cohort: {
          n_pool: cohort.n_pool, n_live: cohort.n_live, cv_auc: cohort.cv_auc,
          cv_brier: cohort.cv_brier, weights: cohort.weights, top_categories: cohort.categoryRates.slice(0, 10),
        },
        scale_tiers: scaleTiers,
      },
      rows: scored, live_comps: liveComps,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      excluded_sample: uni.excluded.sort((a: any, b: any) => b.tvl_usd - a.tvl_usd).slice(0, 24),
    },
  };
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
const { board, radar } = assembleRadar(snapshot);
const issue = validateBoard(board, snapshot);
if (issue !== null) { process.stderr.write(`epoch: board failed self-check: ${issue}\n`); process.exit(1); }

mkdirSync(outDir, { recursive: true }); safeChmod(outDir, 0o755);
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
safeChmod(join(outDir, 'board.json'), 0o644);

const safeJson = JSON.stringify(radar).replace(/</g, '\\u003c');
writeFileSync(join(outDir, 'data.js'), `window.__EPOCH_DATA__ = ${safeJson};\n`);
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
process.stdout.write(`epoch v2: ${c.total} snapshot -> ${c.pre_total} ranked (${c.watchlist} watchlist, ${c.sub_product} sub-product, ${c.early} early), ${c.live_all} live, ${c.excluded} excluded\n`);
process.stdout.write(`epoch v2: wrote board.json, data.js, dashboard/ (${dashFiles.length} files), screenshots/ (${shotFiles.length} images)${skipDossier ? '' : ', dossier.json'}\n`);
