// EPOCH v6 — Huber Size-Curve, 7d Market Alpha, 6-Term Survival Hazard & Costed Farm Engine
(function (root) {
'use strict';
const { max, min, abs, log, exp, round, floor, tanh } = Math;
const EXCL = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCH = ['binance', 'coinbase', 'bybit', 'kraken', 'bitget', 'okx', 'bitfinex', 'gemini'];
const VER = /\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i, WRAP = /\b(?:wrapped|staked|staking)\b/i;
const STOP = new Set('defi meta open prime super hyper multi omni chain crypto token vault yield stake swap lend cash coin ether bitcoin liquid global digital capital finance protocol network market usdc usdt the dao'.split(' '));
const FAST = new Set('Solana Sui Sonic Stellar Algorand Monad Flare Noble Ronin Arc Ink Pharos Plasma Mezo CORE'.split(' ').concat(['Hyperliquid L1']));
const GAS = { Ethereum: [6.5, 10], Bitcoin: [3.2, 6], Tron: [0.45, 1.8], Bittensor: [0.35, 2.5], Polygon: [0.08, 1.2], Arbitrum: [0.25, 1.8], Base: [0.14, 1.5], Optimism: [0.18, 1.8], Avalanche: [0.22, 1.8], Binance: [0.2, 1.4], Ripple: [0.05, 1.2] };
const PLANS = {
  'Risk Curators': [1, 4.6, 35, 8, 'Deposit USDC in curated vault', 'Audit caps; rotate <3%', 'Exit on pause'],
  Lending: [1, 4.3, 35, 8, 'Supply stablecoin <40% LTV', 'Keep HF >1.85', 'Hold 45% buffer'],
  Dexs: [5, 4.8, 40, 12, 'Wide LP + 2 swaps/wk', 'Rebalance <=1x/mo', 'Check fee > IL'],
  Derivatives: [6, 2.8, 45, 15, 'USDC margin & hedged perps', 'Delta ~0 <1.5x OI', 'Stop if funding >0.25%/wk'],
  RWA: [1, 4.5, 40, 6, 'Mint RWA receipt via vault', 'Hold receipt, no churn', 'Check T+1/T+3 & APR >4%'],
  'Onchain Capital Allocator': [1, 4.4, 35, 8, 'Deposit in allocator vault', 'Audit venue weights', 'Verify exit depth'],
  CDP: [2, 3.6, 40, 10, 'Mint stablecoin <45% LTV', 'Keep >190% & $1 peg', 'Exit >1.5% off peg'],
  'Basis Trading': [2, 5.2, 35, 8, 'Stake neutral basis vault', 'Check 14d funding wkly', 'Budget 7d cooldown'],
  Restaking: [2, 3.7, 35, 8, 'Delegate ETH/LST to operator', 'Check slashing bi-wkly', 'Budget 7-14d unbond'],
  'Collateral Markets': [2, 3.8, 35, 8, 'Deposit LST in curated vault', 'Check slashing bi-wkly', 'Budget exit queue'],
  'Prediction Market': [8, 1.2, 45, 15, 'Quote 2-sided USDC 50/50', 'Refresh 2-3x/wk flat', 'Skip >2% spreads'],
  Chain: [4, 3.2, 40, 10, 'Bridge gas & use 3 dApps', 'Weekly txs on 3 dApps', 'Check bridge depth'],
  Payments: [2, 1.4, 40, 8, 'Open balanced channel', 'Rebalance bi-weekly', 'Track APR vs 4%'],
  'Yield Aggregator': [2, 4.5, 35, 8, 'Deposit in auto vault', 'Audit strategy weights', 'Verify exit depth'],
  Yield: [2, 4.4, 35, 8, 'Supply flagship points vault', 'Track APY vs 4%', 'Exit on term shift'],
  CeDeFi: [2, 4.6, 40, 8, 'Deposit in CeDeFi vault', 'Check attestations wkly', 'Check withdrawal SLA'],
  'Staking Pool': [2, 4.8, 35, 6, 'Delegate native asset', 'Check validator uptime', 'Plan epoch unbond'],
  Insurance: [3, 4.2, 40, 8, 'Supply cover pool liquidity', 'Review claims & usage', 'Note lockup notice'],
  'Governance Incentives': [3, 4.0, 40, 10, 'Supply LP & vote epochs', 'Claim bribes, no churn', 'Watch emission decay'],
  'Stablecoin Wrapper': [1, 4.3, 35, 6, 'Mint wrapped stablecoin', 'Hold across epochs', 'Verify 1:1 reserve'],
};
const cl = (v, a, b) => (v < a ? a : v > b ? b : v), sig = (z) => 1 / (1 + exp(-cl(z, -25, 25)));
const lt = (p) => log(max(p.tvl_usd, 1) / 50e6), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const hasT = (p) => p.gecko_id !== null || p.symbol !== null, ageD = (p) => (p.age_days === null ? 1850 : p.age_days);
const bump = (m, k, d = 1) => m.set(k, (m.get(k) || 0) + d), byS = (a, b) => (a.slug < b.slug ? -1 : 1);
const r2 = (v) => +v.toFixed(2), r3 = (v) => +v.toFixed(3), f2 = (v) => v.toFixed(2), sum = (a) => a.reduce((s, v) => s + v, 0);
const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]); };
const qnt = (s, q) => { if (!s.length) return 0; const p = cl(q, 0, 1) * (s.length - 1), l = floor(p); return s[l] + (p - l) * (s[min(s.length - 1, l + 1)] - s[l]); };
const rng = (s) => { s >>>= 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h; };
const byD = (a) => a.map((p, i) => ({ i, k: p.listed_at || '2020-01-01', s: p.slug })).sort((x, y) => (x.k < y.k ? -1 : x.k > y.k ? 1 : x.s < y.s ? -1 : 1)).map((o) => o.i);
const exR = (p) => { const c = p.category || '', n = p.name || ''; return EXCL.has(c) ? c : WRAP.test(n) ? 'Wrapped/Staked' : VER.test(n) ? 'Versioned' : EXCH.some((x) => n.toLowerCase().startsWith(x)) ? 'Exchange' : null; };
const bKey = (p) => { const t = String(p.slug || '').toLowerCase().split(/[-_\s]+/).filter(Boolean); return !t.length ? '' : t[0].length >= 3 && !STOP.has(t[0]) ? t[0] : t[1] ? `${t[0]}-${t[1]}` : t[0]; };
const diag = (n, fn) => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? fn(i) : 0)));

function solveLinear(A, b) {
  const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let pv = c; for (let r = c + 1; r < n; r++) if (abs(M[r][c]) > abs(M[pv][c])) pv = r;
    if (pv !== c) [M[c], M[pv]] = [M[pv], M[c]];
    const d = abs(M[c][c]) < 1e-12 ? 1e-12 : M[c][c];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / d; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / (abs(M[r][r]) < 1e-12 ? 1e-12 : M[r][r]); }
  return x;
}

function classifyUniverse(snap) {
  const asMs = Date.parse(`${snap.as_of || '2026-11-14'}T00:00:00Z`), wl = new Set(snap.watchlist), bT = new Map(), bL = new Map();
  for (const r of snap.protocols) { const k = bKey(r); if (k) { bump(bT, k); if (hasT(r)) bump(bL, k); } }
  const m7 = (a) => r2(med(a.filter((p) => p.change_7d !== null).map((p) => p.change_7d)));
  const liveAll = [], liveClean = [], comparables = [], excluded = [], preToken = [], exclCounts = {};
  for (const raw of snap.protocols) {
    const k = bKey(raw), ms = raw.listed_at ? Date.parse(`${raw.listed_at}T00:00:00Z`) : NaN, live = hasT(raw), sib = k ? (bL.get(k) || 0) - (live ? 1 : 0) : 0;
    const sole = raw.chains.length === 1 ? raw.chains[0].toLowerCase().split(/\s+/)[0] : '';
    const p = { ...raw, category: raw.category || 'Other', age_days: Number.isFinite(ms) ? max(0, round((asMs - ms) / 864e5)) : null, brandCount: k ? bT.get(k) || 1 : 1, has_live_sibling: sib > 0, own_chain: sole.length >= 4 && (raw.slug.toLowerCase().includes(sole) || (raw.name || '').toLowerCase().includes(sole)), placebo: (fnv(raw.slug) / 4294967295) * 2 - 1 };
    const onW = wl.has(p.slug), bx = exR(p), rsn = bx || (!live && !onW && sib > 0 ? 'Live Sibling' : null);
    if (live) { liveAll.push(p); if (!bx) { liveClean.push(p); if (p.mcap_usd > 0) comparables.push(p); } }
    else if (rsn && !onW) { excluded.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: rsn }); exclCounts[rsn] = (exclCounts[rsn] || 0) + 1; }
    else preToken.push({ ...p, tier: onW ? 'watchlist' : p.tvl_usd >= snap.floor_usd ? 'off_list' : 'early', on_watchlist: onW });
  }
  excluded.sort((a, b) => b.tvl_usd - a.tvl_usd || byS(a, b));
  const nT = (t) => preToken.filter((p) => p.tier === t).length;
  return { liveAll, liveClean, comparables, excluded, exclCounts, preToken, marketMedian7d: m7(snap.protocols), liveMedian7d: m7(liveClean), preMedian7d: m7(preToken), counts: { total: snap.protocols.length, live_all: liveAll.length, live_other: liveAll.length - comparables.length, comparables: comparables.length, excluded: excluded.length, pre_total: preToken.length, watchlist: nT('watchlist'), off_list: nT('off_list'), early: nT('early'), own_chains: preToken.filter((p) => p.own_chain).length } };
}

function fitHuberSizeCurve(comps, catLam = 20, exFn = null, exLam = 5) {
  const fn = exFn ? (p) => [1, lt(p), exFn(p)] : (p) => [1, lt(p)], lam = exFn ? [0, 0.01, exLam] : [0, 0.01];
  const n = comps.length, d = lam.length, X = comps.map(fn), y = comps.map((p) => log(p.mcap_usd)), w = new Array(n).fill(1);
  let beta = new Array(d).fill(0);
  for (let it = 0; it < 30; it++) {
    const A = diag(d, (i) => lam[i]), rhs = new Array(d).fill(0);
    for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) { rhs[a] += w[i] * X[i][a] * y[i]; for (let b = 0; b < d; b++) A[a][b] += w[i] * X[i][a] * X[i][b]; }
    beta = solveLinear(A, rhs);
    const res = X.map((xi, i) => y[i] - dot(xi, beta)), sc = 1.25 * (med(res.map(abs)) * 1.4826 + 1e-6);
    for (let i = 0; i < n; i++) { const u = abs(res[i]) / sc; w[i] = u <= 1 ? 1 : 1 / u; }
  }
  const cS = new Map(), cC = new Map(), catEff = new Map();
  comps.forEach((p, i) => { bump(cS, p.category, y[i] - dot(X[i], beta)); bump(cC, p.category); });
  for (const [k, v] of cS) catEff.set(k, catLam > 0 ? v / (cC.get(k) + catLam) : 0);
  const rs = comps.map((p, i) => y[i] - (dot(X[i], beta) + (catEff.get(p.category) || 0))).sort((a, b) => a - b);
  return { beta, catEff, fn, n, q10: qnt(rs, 0.1), q25: qnt(rs, 0.25), q75: qnt(rs, 0.75), q90: qnt(rs, 0.9) };
}

function predictBaseLaunchValue(p, m, noSec = false) {
  const cL = noSec ? 0 : m.catEff.get(p.category) || 0, logVal = dot(m.fn(p), m.beta) + cL;
  return { base_value_usd: max(1000, round(exp(logVal))), logVal, anchor: round(exp(m.beta[0])), tvlMult: exp(m.beta[1] * lt(p)), catMult: exp(cL) };
}
function computeRelativeMomentum(g7, mkt) {
  if (g7 === null || !Number.isFinite(g7)) return { rel7d: 0, momMult: 1 };
  const rel7d = g7 - mkt;
  return { rel7d: r2(rel7d), momMult: r3(exp(0.2 * tanh(rel7d / 18))) };
}

function evaluateValueCourt(comps) {
  const n = comps.length, pl = comps.map((p, i) => ({ ...p, sh7: tanh(cl(comps[(i + 17) % n].change_7d || 0, -60, 120) / 25) }));
  const ord = byD(pl), cut = floor(n * 0.6), wt = ord.slice(0, cut).map((i) => pl[i]), we = ord.slice(cut).map((i) => pl[i]);
  const st = (e) => ({ rmse: r3(Math.sqrt(sum(e.map((v) => v * v)) / e.length)), med: r2(exp(med(e.map(abs)))) });
  const fE = pl.map((p) => log(p.mcap_usd) - log(max(1, 0.25 * p.tvl_usd))), lp = new Map();
  let l5 = 0, l8 = 0, w5 = 0, w8 = 0;
  const sp = (label, status, cL, ex, eL, kp) => {
    const loo = pl.map((p, i) => {
      const ft = fitHuberSizeCurve(pl.filter((_, j) => j !== i), cL, ex, eL), pr = predictBaseLaunchValue(p, ft), er = log(p.mcap_usd) - pr.logVal;
      if (kp) { lp.set(p.slug, { usd: pr.base_value_usd, miss: r2(exp(abs(er))), dir: er >= 0 ? 'under' : 'over' }); if (er >= ft.q25 && er <= ft.q75) l5++; if (er >= ft.q10 && er <= ft.q90) l8++; }
      return er;
    });
    const mf = fitHuberSizeCurve(wt, cL, ex, eL);
    const wf = we.map((p) => { const er = log(p.mcap_usd) - predictBaseLaunchValue(p, mf).logVal; if (kp) { if (er >= mf.q25 && er <= mf.q75) w5++; if (er >= mf.q10 && er <= mf.q90) w8++; } return er; });
    return { label, status, loo: st(loo), wf: st(wf) };
  };
  const rows = [
    { label: 'Flat 0.25x TVL', status: 'baseline', loo: st(fE), wf: st(ord.slice(cut).map((i) => fE[i])) },
    sp('+ Size curve: ln(TVL)', 'kept', 0, null, 0, false),
    sp('+ Sector (L2 shrunk)', 'kept', 20, null, 0, true),
    sp('+ Chain count', 'not_kept', 20, (p) => log(max(1, p.chains.length)), 5, false),
    sp('+ Linear 7d TVL', 'not_kept', 20, (p) => tanh(cl(p.change_7d || 0, -60, 120) / 40), 5, false),
    sp('+ Linear age', 'not_kept', 20, (p) => log((ageD(p) + 90) / 455), 5, false),
    sp('+ Placebo: shifted 7d', 'rejected', 20, (p) => p.sh7, 1, false),
  ];
  return { nComps: n, wfTr: wt.length, wfTe: we.length, kept: rows[2], baseline: rows[0], rows, looPreds: lp, honesty: { loo50: round((100 * l5) / n), loo80: round((100 * l8) / n), wf50: round((100 * w5) / we.length), wf80: round((100 * w8) / we.length) } };
}

const SURV = ['s_age', 'ln_tvl', 'cat', 'ch_min', 'ch_max', 'brand_n'];
function buildSurvivalMatrix(rows, trR, trY, cols, isLoo, sh = 0) {
  const bs = sum(trY) / trY.length, bL = log(bs / (1 - bs)), cN = new Map(), cP = new Map(), hN = new Map(), hP = new Map();
  trR.forEach((r, i) => { bump(cN, r.category); bump(cP, r.category, trY[i]); for (const ch of r.chains.length ? r.chains : ['Other']) { bump(hN, ch); bump(hP, ch, trY[i]); } });
  const sr = (nM, pM, k, s, dn) => { const r = ((pM.get(k) || 0) - s + 8 * bs) / ((nM.get(k) || 0) - dn + 8); return log(r / (1 - r)) - bL; };
  return rows.map((p, i) => {
    const s = isLoo ? trY[i] : 0, dn = isLoo ? 1 : 0, chL = (p.chains.length ? p.chains : ['Other']).map((c) => sr(hN, hP, c, s, dn));
    const f = { s_age: sig((ageD(p) + sh - 850) / 200), ln_tvl: lt(p), cat: sr(cN, cP, p.category, s, dn), ch_min: min(...chL), ch_max: max(...chL), brand_n: log(max(1, p.brandCount || 1)), raw_g7: tanh(cl(p.change_7d || 0, -60, 120) / 25), placebo: p.placebo || 0 };
    return [1].concat(cols.map((k) => f[k]));
  });
}
function fitLogisticRidge(X, y, lam = 2.5) {
  const d = X[0].length, w = new Array(d).fill(0);
  for (let it = 0; it < 30; it++) {
    const g = new Array(d).fill(0), H = diag(d, (i) => (i ? lam : 0));
    for (let i = 0; i < X.length; i++) { const pr = sig(dot(X[i], w)), df = pr - y[i], wt = pr * (1 - pr) + 1e-6; for (let a = 0; a < d; a++) { g[a] += X[i][a] * df; for (let b = 0; b < d; b++) H[a][b] += wt * X[i][a] * X[i][b]; } }
    for (let a = 1; a < d; a++) g[a] += lam * w[a];
    const st = solveLinear(H, g);
    for (let a = 0; a < d; a++) w[a] -= st[a];
    if (max(...st.map(abs)) < 1e-6) break;
  }
  return w;
}
function scoreBinary(y, ps) {
  let br = 0, wn = 0; const po = [], ne = [];
  for (let i = 0; i < y.length; i++) { br += (y[i] - ps[i]) ** 2; (y[i] ? po : ne).push(ps[i]); }
  for (const a of po) for (const b of ne) wn += a > b ? 1 : a === b ? 0.5 : 0;
  return { brier: r3(br / y.length), auc: r3(po.length && ne.length ? wn / (po.length * ne.length) : 0.5) };
}

function evaluateOddsCourt(lc, pt) {
  const pl = lc.concat(pt).sort(byS), n = pl.length, y = pl.map((p) => (hasT(p) ? 1 : 0));
  const ord = byD(pl), cut = floor(n * 0.6), wt = ord.slice(0, cut).map((i) => pl[i]), wy = ord.slice(0, cut).map((i) => y[i]), we = ord.slice(cut).map((i) => pl[i]), ey = ord.slice(cut).map((i) => y[i]);
  const fp = (tr, ty, er, cs) => { const w = fitLogisticRidge(buildSurvivalMatrix(tr, tr, ty, cs, true), ty, 2.5); return buildSurvivalMatrix(er, tr, ty, cs, false).map((xi) => sig(dot(xi, w))); };
  const ev = (label, status, cs) => {
    const cp = new Array(n).fill(0);
    for (let f = 0; f < 10; f++) { const ti = [], ei = []; for (let i = 0; i < n; i++) (i % 10 === f ? ei : ti).push(i); fp(ti.map((i) => pl[i]), ti.map((i) => y[i]), ei.map((i) => pl[i]), cs).forEach((pr, k) => { cp[ei[k]] = pr; }); }
    return { label, status, cv10: scoreBinary(y, cp), wf: scoreBinary(ey, fp(wt, wy, we, cs)) };
  };
  const bs = sum(y) / n, wb = sum(wy) / wy.length;
  const ct = [
    { label: 'Base rate', status: 'baseline', cv10: { brier: r3(bs * (1 - bs)), auc: 0.5 }, wf: scoreBinary(ey, ey.map(() => wb)) },
    ...[['+ Age S-curve', 1], ['+ Size: ln(TVL)', 2], ['+ Sector share', 3], ['+ Chain share', 5], ['+ Brand suite count', 6]].map(([l, k]) => ev(l, 'kept', SURV.slice(0, k))),
    ev('+ Raw 7d (unadjusted β)', 'confounded', SURV.concat(['raw_g7'])),
    ev('+ Placebo: slug hash', 'rejected', SURV.concat(['placebo'])),
  ];
  const wf = fitLogisticRidge(buildSurvivalMatrix(pl, pl, y, SURV, true), y, 2.5), wr = fitLogisticRidge(buildSurvivalMatrix(pl, pl, y, SURV.concat(['raw_g7']), true), y, 2.5);
  const bch = (a) => {
    const X0 = buildSurvivalMatrix(a, pl, y, SURV, false, 0), X1 = buildSurvivalMatrix(a, pl, y, SURV, false, 365);
    return a.map((_, i) => { const f0 = sig(dot(X0[i], wf)), f1 = sig(dot(X1[i], wf)); return { f0: r3(f0), f1: r3(f1), prob: +cl((f1 - f0) / max(0.05, 1 - f0), 0.03, 0.85).toFixed(4) }; });
  };
  const po = new Map();
  bch(pt).forEach((od, i) => po.set(pt[i].slug, od));
  const ac = [[0, 180, '0-0.5y'], [180, 365, '0.5-1y'], [365, 730, '1-2y'], [730, 1095, '2-3y'], [1095, 1460, '3-4y'], [1460, 9999, '4y+'], [null, null, 'Pre-2021']].map(([lo, hi, label]) => {
    const s = pl.filter((p) => (lo === null ? p.age_days === null : p.age_days !== null && p.age_days >= lo && p.age_days < hi));
    return { label, n: s.length, rate: s.length ? r3(s.filter(hasT).length / s.length) : 0 };
  });
  return { nPool: n, baseBrier: ct[0].cv10.brier, kept: ct[5], raw7dBeta: r2(wr[wr.length - 1]), court: ct, preOdds: po, ageCohorts: ac, predictHazard: (p) => bch([p])[0].prob };
}

function runBootstrapUncertainty(cp, pre, po, mkt, vf, dr = 200) {
  const rnd = rng(0x517cc1b7), nC = cp.length, nP = pre.length, rD = Array.from({ length: nP }, () => new Array(dr));
  const ms = pre.map((p) => computeRelativeMomentum(p.change_7d, mkt).momMult);
  for (let b = 0; b < dr; b++) {
    const bf = fitHuberSizeCurve(Array.from({ length: nC }, () => cp[floor(rnd() * nC)]), 20);
    pre.map((p, i) => ({ i, slug: p.slug, ev: max(1000, round(predictBaseLaunchValue(p, bf).base_value_usd * ms[i] * ((po.get(p.slug) || {}).prob || 0.25))) }))
      .sort((a, c) => c.ev - a.ev || byS(a, c)).forEach((x, r) => { rD[x.i][b] = r + 1; });
  }
  const out = new Map();
  pre.forEach((p, i) => {
    const h = (po.get(p.slug) || {}).prob || 0.25, b = predictBaseLaunchValue(p, vf), m = ms[i], rk = rD[i].sort((a, c) => a - c);
    const qV = (q) => max(1000, round(exp(b.logVal + q) * m * h));
    out.set(p.slug, { val_p10: qV(vf.q10), val_p25: qV(vf.q25), val_p75: qV(vf.q75), val_p90: qV(vf.q90), rank_low: max(1, round(qnt(rk, 0.1))), rank_high: min(nP, round(qnt(rk, 0.9))) });
  });
  return out;
}

function findNearestPeers(p, comps, loo) {
  const lT = log(max(p.tvl_usd, 1));
  return comps.map((c) => ({ c, d: (c.category === p.category ? 0 : 1.65) + abs(log(max(c.tvl_usd, 1)) - lT) }))
    .sort((a, b) => a.d - b.d || byS(a.c, b.c)).slice(0, 5)
    .map(({ c }) => { const l = loo ? loo.get(c.slug) : null; return { slug: c.slug, name: c.name, symbol: c.symbol || 'LIVE', category: c.category, tvl_usd: c.tvl_usd, mcap_usd: c.mcap_usd, looUsd: l ? l.usd : null, looMiss: l ? l.miss : null, looDir: l ? l.dir : null }; });
}
function pickCheapestChain(chains) {
  const ls = chains && chains.length ? chains : ['Ethereum'], cf = (ch) => GAS[ch] || (FAST.has(ch) ? [0.04, 1.1] : [0.18, 1.6]);
  let best = ls[0], info = cf(best), alt = ls[1] || null;
  for (const ch of ls) { const c = cf(ch); if (c[0] < info[0]) { alt = best; best = ch; info = c; } }
  return { chain: best, alt: alt !== best ? alt : null, tx: info[0], bridge: info[1] };
}
function detectRiskGuard(r) {
  if (r.has_live_sibling) return 'Sibling token live';
  if (r.change_7d !== null && r.change_7d <= -20) return `7d outflow (${r.change_7d.toFixed(0)}%)`;
  if (r.tier === 'off_list') return 'Parent protocol';
  return r.own_chain ? 'Own-chain name' : /\bfund\b/i.test(r.name || '') ? 'Institutional fund' : null;
}

function buildFarmPlan(r, cfg = {}) {
  const dep = cfg.deposit || 10000, drop = cfg.dropShare || 0.075, tf = cfg.tgeFloat || 0.25, wks = cfg.weeks || 12, ch = pickCheapestChain(r.chains);
  const [sb, apr, sM, wM, dA, wA, rA] = PLANS[r.category] || [3, 3.6, 35, 8, `Supply flagship ${r.category} vault`, 'Weekly checks', 'Verify audits; exit on shrink'];
  const fG = r2(ch.bridge + 2 * ch.tx), eG = r2(2 * ch.tx), sl = r2((dep * sb) / 1e4), wG = r2(wks * ch.tx), xG = r2(2 * ch.tx + ch.bridge * 0.5);
  const fees = r2(fG + eG + sl + wG + xG), cR = max(0, 4 - apr) / 100, carry = r2((dep * cR * wks) / 52), cost = r2(fees + carry);
  const hrs = r2((sM + 45 + wks * wM) / 60), fdv = round(r.implied_value_usd / tf), pool = round(fdv * drop);
  const sh = dep / max(r.tvl_usd + dep, 1), gross = r2(pool * sh), net = r2(gross - cost), netHr = r2(net / max(hrs, 0.5));
  const mg = pool / max(r.tvl_usd, 1) - (sb / 1e4 + (cR * wks) / 52), be = mg > 0 ? max(250, round((fG + eG + wG + xG + 20 * hrs) / mg)) : null;
  const guard = detectRiskGuard(r), verdict = net <= 0 ? 'Skip' : guard ? 'Caution' : netHr >= 20 && net >= 50 ? 'Farm' : 'Thin';
  const dL = dep >= 1e3 ? `$${(dep / 1e3).toFixed(dep % 1e3 ? 1 : 0)}K` : `$${dep}`, bps = r3(sh * 1e4), g7 = r.change_7d;
  const fl = g7 !== null && g7 <= -10 ? `7d ${g7.toFixed(1)}%: scale 50/50.` : g7 !== null && g7 >= 5 ? `Inflow +${g7.toFixed(1)}%: early (${bps} bps).` : `${bps} bps of $${(r.tvl_usd / 1e6).toFixed(1)}M TVL.`;
  const steps = [
    ['Day 0', 0, 10, 'Verify', `Open ${r.name} ("${r.slug}"); verify tokenless & docs.`],
    ['Day 0', 0, 10, 'Wallet', `Fresh ${ch.chain} wallet for ${r.name}; isolate approvals.`],
    ['Day 1', fG, 15, `Fund (${ch.chain})`, `Bridge ${dL} + $${(fees + 6).toFixed(0)} gas to ${ch.chain}${ch.alt ? ` (alt ${ch.alt})` : ''} ($${f2(ch.tx)}/tx).`],
    ['Day 1', r2(eG + sl), sM, `Deploy ${r.category}`, `${dA} with ${dL}. ${fl}`],
    [`Wks 1-${wks}`, wG, wks * wM, 'Cadence', `${wA} (${wM}m/wk) from 1 address.`],
    ['Bi-wkly', 0, 0, 'Risk', `${rA}; carry vs 4% T-bill $${f2(carry)} (~${apr.toFixed(1)}% APR).`],
    ['Any wk', 0, 0, 'Stop-Loss', `Exit if TVL <$${((r.tvl_usd * 0.75) / 1e6).toFixed(1)}M (-25%), terms shift, or TGE.`],
    [`Wk ${wks}`, xG, 20, 'Unwind', `Exit & revoke; ${(drop * 100).toFixed(1)}% FDV (${(tf * 100).toFixed(0)}% float) $${f2(gross)} vs $${f2(cost)} = ${net >= 0 ? '+' : '-'}$${f2(abs(net))} (${netHr >= 0 ? '+' : '-'}$${f2(abs(netHr))}/hr).`],
  ].map(([when, cost, mins, title, desc]) => ({ when, cost, mins, title, desc }));
  return { chain: ch.chain, tx: ch.tx, dep, drop, tgeFloat: tf, wks, apr, impliedFdv: fdv, dropPoolUsd: pool, shareBps: bps, fees, carry, hrs, gross, net, netHr, breakEven: be, guard, verdict, steps, farm_steps: steps.map((s) => `${s.when} (${s.mins ? `${s.mins}m` : 'incl.'}, ${s.cost ? `~$${f2(s.cost)}` : '$0'}): ${s.title} — ${s.desc}`) };
}

const computeBoardChecksum = (rows) => fnv(rows.map((r) => `${r.rank}:${r.slug}:${r.implied_value_usd};`).join('')).toString(16).padStart(8, '0');

function buildFullRadar(snap, farmCfg) {
  const uni = classifyUniverse(snap), vf = fitHuberSizeCurve(uni.comparables, 20), vc = evaluateValueCourt(uni.comparables);
  const om = evaluateOddsCourt(uni.liveClean, uni.preToken), bt = runBootstrapUncertainty(uni.comparables, uni.preToken, om.preOdds, uni.marketMedian7d, vf, 200);
  const cfg = farmCfg || { deposit: 10000, dropShare: 0.075, tgeFloat: 0.25, weeks: 12 }, c = uni.counts;
  const rows = uni.preToken.map((p) => {
    const b = predictBaseLaunchValue(p, vf), mm = computeRelativeMomentum(p.change_7d, uni.marketMedian7d);
    const cond = max(1000, round(b.base_value_usd * mm.momMult)), od = om.preOdds.get(p.slug) || { f0: 0.4, f1: 0.6, prob: 0.25 };
    const row = { ...p, base_value_usd: b.base_value_usd, cond_value_usd: cond, anchor: b.anchor, tvlMult: r3(b.tvlMult), catMult: r3(b.catMult), rel7d: mm.rel7d, momMult: mm.momMult, f0: od.f0, f1: od.f1, hazard_12m: od.prob, implied_value_usd: max(1000, round(cond * od.prob)), ...bt.get(p.slug), peers: findNearestPeers(p, uni.comparables, vc.looPreds) };
    row.farm = buildFarmPlan(row, cfg); row.farm_steps = row.farm.farm_steps;
    return row;
  }).sort((a, b) => b.implied_value_usd - a.implied_value_usd || byS(a, b));
  rows.forEach((r, i) => { r.rank = i + 1; });
  const evaluateWhatIf = (row) => {
    const sim = (p, ns, note) => { const alt = { ...row, ...p }, val = max(1000, round(predictBaseLaunchValue(alt, vf, ns).base_value_usd * computeRelativeMomentum(alt.change_7d, uni.marketMedian7d).momMult * om.predictHazard(alt))); return { val, mult: r2(val / row.implied_value_usd), note }; };
    return [['TVL halves (-50%)', { tvl_usd: round(row.tvl_usd * 0.5) }, false, `TVL^${f2(vf.beta[1])}`], ['TVL doubles (+100%)', { tvl_usd: round(row.tvl_usd * 2) }, false, 'Size+hazard'], ['7d flow +20%', { change_7d: (row.change_7d ?? uni.marketMedian7d) + 20 }, false, 'Inflow alpha'], ['7d flow -20%', { change_7d: (row.change_7d ?? uni.marketMedian7d) - 20 }, false, 'Outflow cut'], ['+1y tokenless', { age_days: ageD(row) + 365 }, false, 'Hazard decay'], ['Sector neutral', {}, true, 'No tilt']].map(([label, p, ns, nt]) => ({ label, ...sim(p, ns, nt) }));
  };
  return {
    as_of: snap.as_of, marketMedian7d: uni.marketMedian7d, liveMedian7d: uni.liveMedian7d, preMedian7d: uni.preMedian7d,
    counts: c, exclCounts: uni.exclCounts, excluded: uni.excluded, liveAll: uni.liveAll,
    comparables: uni.comparables.map((x) => { const l = vc.looPreds.get(x.slug) || {}; return { ...x, looUsd: l.usd, looMiss: l.miss, looDir: l.dir }; }).sort((a, b) => b.mcap_usd - a.mcap_usd),
    valModel: { beta: vf.beta.map((v) => +v.toFixed(4)), mult100m: r3(exp(vf.beta[0] + vf.beta[1] * log(2)) / 100e6), q25: vf.q25, q75: vf.q75 },
    valCourt: vc, oddsModel: om, rows,
    integrity: { checksum: computeBoardChecksum(rows), rows: rows.length, totalImplied: sum(rows.map((r) => r.implied_value_usd)), wlCovered: rows.filter((r) => r.on_watchlist).length, wlTotal: snap.watchlist.length, ledgerTotal: c.pre_total + c.live_all + c.excluded, snapshotTotal: snap.protocols.length },
    evaluateWhatIf,
  };
}

root.EPOCHModel = { classifyUniverse, fitHuberSizeCurve, predictBaseLaunchValue, computeRelativeMomentum, evaluateValueCourt, evaluateOddsCourt, runBootstrapUncertainty, findNearestPeers, pickCheapestChain, detectRiskGuard, buildFarmPlan, computeBoardChecksum, buildFullRadar };
if (typeof module !== 'undefined' && module.exports) module.exports = root.EPOCHModel;
})(typeof globalThis !== 'undefined' ? globalThis : this);
