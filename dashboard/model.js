// EPOCH v5 — Huber Size-Curve Valuation, Stepwise Courts, 12m Survival Hazard & Costed Farm Engine
(function (root) {
  'use strict';

  const EXCL_CATS = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
  const EXCH_PRE = ['binance', 'coinbase', 'bybit', 'kraken', 'bitget', 'okx', 'bitfinex', 'gemini'];
  const VER_RE = /\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i, WRAP_RE = /\b(?:wrapped|staked|staking)\b/i;
  const STOP = new Set('defi meta open prime super hyper multi omni chain crypto token vault yield stake swap lend cash coin ether bitcoin liquid global digital capital finance protocol network market usdc usdt the dao'.split(' '));
  const FAST = new Set(['Solana', 'Sui', 'Sonic', 'Stellar', 'Algorand', 'Hyperliquid L1', 'Monad', 'Flare', 'Noble', 'Ronin', 'Arc']);
  const GAS = { Ethereum: [6.5, 10], Bitcoin: [3.2, 6], Tron: [0.45, 1.8], Bittensor: [0.35, 2.5], Polygon: [0.08, 1.2], Arbitrum: [0.25, 1.8], Base: [0.14, 1.5], Optimism: [0.18, 1.8], Avalanche: [0.22, 1.8], Binance: [0.2, 1.4] };

  // [slipBps, baseAprPct, setupMins, weeklyMins, deployAct, weeklyAct, riskAct]
  const PLAN = {
    'Risk Curators': [1, 4.6, 35, 8, 'Deposit USDC in vault', 'Audit caps; rotate <3% APR', 'Exit on pause'],
    Lending: [1, 4.2, 35, 8, 'Supply & borrow 40% LTV', 'Keep HF >1.85', 'Hold 45% buffer'],
    Dexs: [5, 4.5, 40, 12, 'Wide LP + 2 swaps/wk', 'Rebalance <=1x/mo', 'Check fee APR > IL'],
    Derivatives: [6, 2.5, 45, 15, 'USDC margin & hedged perps', 'Keep delta <1.5x OI', 'Abort if funding >0.25%/wk'],
    RWA: [1, 4.5, 45, 6, 'Allowlist & mint RWA receipt', 'Hold receipt, zero churn', 'Check T+1/T+3 & APR >4%'],
    'Onchain Capital Allocator': [1, 4.4, 35, 8, 'Deposit in allocator vault', 'Audit venue weights wkly', 'Check venue liquidity'],
    CDP: [2, 3.5, 40, 10, 'Open <45% LTV CDP & stake', 'Keep ratio >190% & peg', 'Exit if >1.5% off peg'],
    'Basis Trading': [2, 5.0, 35, 8, 'Stake neutral basis vault', 'Audit 14d funding wkly', 'Budget 7d unstake queue'],
    Restaking: [2, 3.6, 35, 8, 'Deposit ETH/LST to operator', 'Check slashing bi-wkly', 'Budget 7-14d unbonding'],
    'Prediction Market': [8, 1.0, 45, 15, 'Quote 2-sided USDC 50/50', 'Refresh 2-3x/wk flat', 'Skip spreads >2%'],
    Chain: [4, 3.0, 40, 10, 'Bridge gas & supply dApps', 'Weekly txs on 3 dApps', 'Check bridge depth'],
    Payments: [2, 1.2, 40, 8, 'Open balanced channel', 'Rebalance bi-weekly', 'Need APR >4% T-bill'],
    'Yield Aggregator': [2, 4.5, 35, 8, 'Deposit in auto vault', 'Audit yield & caps', 'Check exit liquidity'],
    Yield: [2, 4.4, 35, 8, 'Supply flagship vault', 'Track APY vs 4% T-bill', 'Exit if terms shift'],
  };

  const { max: mx, min: mn, abs: ab, log: ln, exp: ex, round: rd, floor: fl, tanh: th } = Math;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const sig = (z) => 1 / (1 + ex(-clamp(z, -25, 25)));
  const lnTvl = (p) => ln(mx(p.tvl_usd, 1) / 50e6);
  const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const hasTok = (p) => p.gecko_id !== null || p.symbol !== null;
  const ageD = (p) => (p.age_days === null ? 1850 : p.age_days);
  const inc = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v);
  const bySlug = (a, b) => (a.slug < b.slug ? -1 : 1);
  const r2 = (v) => +v.toFixed(2), r3 = (v) => +v.toFixed(3), f2 = (v) => v.toFixed(2), sum = (a) => a.reduce((s, v) => s + v, 0);
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]); };
  const quant = (s, q) => { if (!s.length) return 0; const p = clamp(q, 0, 1) * (s.length - 1), lo = fl(p), hi = mn(s.length - 1, lo + 1); return s[lo] + (p - lo) * (s[hi] - s[lo]); };
  const rngSeed = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
  const byDate = (list) => list.map((p, i) => ({ i, k: p.listed_at || '2020-01-01', s: p.slug })).sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.s < b.s ? -1 : 1)).map((o) => o.i);

  function exclusionReason(p) {
    const c = p.category || '', n = p.name || '';
    if (EXCL_CATS.has(c)) return c;
    if (WRAP_RE.test(n)) return 'Wrapped/Staked';
    if (VER_RE.test(n)) return 'Versioned';
    return EXCH_PRE.some((pre) => n.toLowerCase().startsWith(pre)) ? 'Exchange' : null;
  }

  function brandKey(p) {
    const t = String(p.slug || '').toLowerCase().split(/[-_\s]+/).filter(Boolean);
    return !t.length ? '' : (t[0].length >= 3 && !STOP.has(t[0]) ? t[0] : (t.length > 1 ? `${t[0]}-${t[1]}` : t[0]));
  }

  function solveLinear(A, b) {
    const n = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < n; c++) {
      let piv = c;
      for (let r = c + 1; r < n; r++) if (ab(M[r][c]) > ab(M[piv][c])) piv = r;
      if (piv !== c) [M[c], M[piv]] = [M[piv], M[c]];
      const d = ab(M[c][c]) < 1e-12 ? 1e-12 : M[c][c];
      for (let r = c + 1; r < n; r++) { const f = M[r][c] / d; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / (ab(M[r][r]) < 1e-12 ? 1e-12 : M[r][r]); }
    return x;
  }

  function classifyUniverse(snapshot) {
    const asOfMs = Date.parse(`${snapshot.as_of || '2026-11-14'}T00:00:00Z`), wSet = new Set(snapshot.watchlist), bTot = new Map(), bLive = new Map();
    for (const raw of snapshot.protocols) { const bk = brandKey(raw); if (bk) { inc(bTot, bk); if (hasTok(raw)) inc(bLive, bk); } }
    const liveAll = [], liveClean = [], comparables = [], excluded = [], preToken = [], exclCounts = {};
    for (const raw of snapshot.protocols) {
      const bk = brandKey(raw), dm = raw.listed_at ? Date.parse(`${raw.listed_at}T00:00:00Z`) : NaN, live = hasTok(raw);
      const otherLive = bk ? (bLive.get(bk) || 0) - (live ? 1 : 0) : 0;
      const sole = raw.chains.length === 1 ? raw.chains[0].toLowerCase().split(/\s+/)[0] : '';
      const ownChain = sole.length >= 4 && (raw.slug.toLowerCase().includes(sole) || (raw.name || '').toLowerCase().includes(sole));
      const p = { ...raw, category: raw.category || 'Other', age_days: Number.isFinite(dm) ? mx(0, rd((asOfMs - dm) / 864e5)) : null, brandCnt: bk ? (bTot.get(bk) || 1) : 1, has_live_sibling: otherLive > 0, own_chain: ownChain, placebo: (fnv(raw.slug) / 4294967295) * 2 - 1 };
      const onWl = wSet.has(p.slug), baseEx = exclusionReason(p), reason = baseEx || (!live && !onWl && otherLive > 0 ? 'Live Sibling' : null);
      if (live) { liveAll.push(p); if (baseEx === null) { liveClean.push(p); if (p.mcap_usd > 0) comparables.push(p); } }
      else if (reason !== null && !onWl) { excluded.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason }); exclCounts[reason] = (exclCounts[reason] || 0) + 1; }
      else preToken.push({ ...p, tier: onWl ? 'watchlist' : (p.tvl_usd >= snapshot.floor_usd ? 'off_list' : 'early'), on_watchlist: onWl });
    }
    excluded.sort((a, b) => b.tvl_usd - a.tvl_usd || bySlug(a, b));
    const nT = (t) => preToken.filter((p) => p.tier === t).length;
    return { liveAll, liveClean, comparables, excluded, exclCounts, preToken, counts: { total: snapshot.protocols.length, live_all: liveAll.length, live_other: liveAll.length - comparables.length, comparables: comparables.length, excluded: excluded.length, pre_total: preToken.length, watchlist: nT('watchlist'), off_list: nT('off_list'), early: nT('early'), own_chains: preToken.filter((p) => p.own_chain).length } };
  }

  function fitHuberSizeCurve(comps, catLam = 20, extraFn = null, extraLam = 5) {
    const fn = extraFn ? (p) => [1, lnTvl(p), extraFn(p)] : (p) => [1, lnTvl(p)], lam = extraFn ? [0, 0.01, extraLam] : [0, 0.01];
    const n = comps.length, d = lam.length, X = comps.map(fn), y = comps.map((p) => ln(p.mcap_usd)), w = new Array(n).fill(1);
    let beta = new Array(d).fill(0);
    for (let it = 0; it < 30; it++) {
      const A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? lam[i] : 0))), rhs = new Array(d).fill(0);
      for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) { rhs[a] += w[i] * X[i][a] * y[i]; for (let b = 0; b < d; b++) A[a][b] += w[i] * X[i][a] * X[i][b]; }
      beta = solveLinear(A, rhs);
      const res = X.map((xi, i) => y[i] - dot(xi, beta)), sc = 1.25 * (median(res.map(ab)) * 1.4826 + 1e-6);
      for (let i = 0; i < n; i++) { const u = ab(res[i]) / sc; w[i] = u <= 1 ? 1 : 1 / u; }
    }
    const cSum = new Map(), cCnt = new Map(), catEff = new Map();
    comps.forEach((p, i) => { inc(cSum, p.category, y[i] - dot(X[i], beta)); inc(cCnt, p.category); });
    for (const [cat, s] of cSum) catEff.set(cat, catLam > 0 ? s / (cCnt.get(cat) + catLam) : 0);
    const resid = comps.map((p, i) => y[i] - (dot(X[i], beta) + (catEff.get(p.category) || 0))).sort((a, b) => a - b);
    return { beta, catEff, fn, n, q10: quant(resid, 0.1), q25: quant(resid, 0.25), q75: quant(resid, 0.75), q90: quant(resid, 0.9) };
  }

  function predictLaunchValue(p, m, noSec) {
    const catLog = noSec ? 0 : (m.catEff.get(p.category) || 0), logVal = dot(m.fn(p), m.beta) + catLog;
    return { cond_value_usd: mx(1000, rd(ex(logVal))), logVal, anchor: rd(ex(m.beta[0])), tvlMult: ex(m.beta[1] * lnTvl(p)), catMult: ex(catLog) };
  }

  function evaluateValueCourt(comps) {
    const n = comps.length, pool = comps.map((p, i) => ({ ...p, shiftG7: th(clamp(comps[(i + 17) % n].change_7d || 0, -60, 120) / 25) }));
    const ord = byDate(pool), cut = fl(n * 0.6), wfTr = ord.slice(0, cut).map((i) => pool[i]), wfTe = ord.slice(cut).map((i) => pool[i]);
    const stats = (e) => ({ rmse: r3(Math.sqrt(sum(e.map((v) => v * v)) / e.length)), med: r2(ex(median(e.map(ab)))) });
    const flatErr = pool.map((p) => ln(p.mcap_usd) - ln(mx(1, 0.25 * p.tvl_usd))), looPreds = new Map();
    let in50L = 0, in80L = 0, in50W = 0, in80W = 0;
    const step = (label, status, catLam, extraFn, extraLam, keep) => {
      const loo = pool.map((p, i) => {
        const m = fitHuberSizeCurve(pool.filter((_, j) => j !== i), catLam, extraFn, extraLam), pr = predictLaunchValue(p, m), err = ln(p.mcap_usd) - pr.logVal;
        if (keep) { looPreds.set(p.slug, { usd: pr.cond_value_usd, miss: r2(ex(ab(err))), dir: err >= 0 ? 'under' : 'over' }); if (err >= m.q25 && err <= m.q75) in50L++; if (err >= m.q10 && err <= m.q90) in80L++; }
        return err;
      });
      const mWf = fitHuberSizeCurve(wfTr, catLam, extraFn, extraLam);
      const wf = wfTe.map((p) => { const err = ln(p.mcap_usd) - predictLaunchValue(p, mWf).logVal; if (keep) { if (err >= mWf.q25 && err <= mWf.q75) in50W++; if (err >= mWf.q10 && err <= mWf.q90) in80W++; } return err; });
      return { label, status, loo: stats(loo), wf: stats(wf) };
    };
    const rows = [
      { label: 'Flat 0.25x TVL', status: 'baseline', loo: stats(flatErr), wf: stats(ord.slice(cut).map((i) => flatErr[i])) },
      step('+ Size curve: ln(TVL)', 'kept', 0, null, 0, false),
      step('+ Sector (L2 shrunk)', 'kept', 20, null, 0, true),
      step('+ Chain count: ln(ch)', 'not_kept', 20, (p) => ln(mx(1, p.chains.length)), 5, false),
      step('+ 7d TVL growth', 'not_kept', 20, (p) => th(clamp(p.change_7d || 0, -60, 120) / 40), 5, false),
      step('+ No-token age', 'not_kept', 20, (p) => ln((ageD(p) + 90) / 455), 5, false),
      step('+ Placebo: other 7d', 'rejected', 20, (p) => p.shiftG7, 1, false),
    ];
    return { nComps: n, wfTr: wfTr.length, wfTe: wfTe.length, kept: rows[2], baseline: rows[0], rows, looPreds, honesty: { loo50: rd(100 * in50L / n), loo80: rd(100 * in80L / n), wf50: rd(100 * in50W / wfTe.length), wf80: rd(100 * in80W / wfTe.length) } };
  }

  const ODDS_COLS = ['s_age', 'ln_tvl', 'g7', 'cat', 'ch_min', 'ch_max', 'brand_n'];

  function buildOddsMatrix(rows, trRows, trY, cols, isLoo, ageShift = 0) {
    const base = sum(trY) / trY.length, bLogit = ln(base / (1 - base)), cN = new Map(), cP = new Map(), chN = new Map(), chP = new Map();
    trRows.forEach((r, i) => { inc(cN, r.category); inc(cP, r.category, trY[i]); for (const ch of (r.chains.length ? r.chains : ['Other'])) { inc(chN, ch); inc(chP, ch, trY[i]); } });
    const shrunk = (nM, pM, k, sub, dN) => { const r = ((pM.get(k) || 0) - sub + 8 * base) / ((nM.get(k) || 0) - dN + 8); return ln(r / (1 - r)) - bLogit; };
    return rows.map((p, i) => {
      const sub = isLoo ? trY[i] : 0, dN = isLoo ? 1 : 0, chs = p.chains.length ? p.chains : ['Other'], chL = chs.map((ch) => shrunk(chN, chP, ch, sub, dN));
      const f = { s_age: sig((ageD(p) + ageShift - 850) / 200), ln_tvl: lnTvl(p), g7: th(clamp(p.change_7d || 0, -60, 120) / 25), cat: shrunk(cN, cP, p.category, sub, dN), ch_min: mn(...chL), ch_max: mx(...chL), brand_n: ln(mx(1, p.brandCnt || 1)), ln_ch: ln(mx(1, chs.length)), pl: p.placebo || 0 };
      return [1].concat(cols.map((k) => f[k]));
    });
  }

  function fitLogistic(X, y, lam) {
    const d = X[0].length, w = new Array(d).fill(0);
    for (let it = 0; it < 30; it++) {
      const g = new Array(d).fill(0), H = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j && i > 0 ? lam : 0)));
      for (let i = 0; i < X.length; i++) { const pr = sig(dot(X[i], w)), df = pr - y[i], wt = pr * (1 - pr) + 1e-6; for (let a = 0; a < d; a++) { g[a] += X[i][a] * df; for (let b = 0; b < d; b++) H[a][b] += wt * X[i][a] * X[i][b]; } }
      for (let a = 1; a < d; a++) g[a] += lam * w[a];
      const st = solveLinear(H, g);
      for (let a = 0; a < d; a++) w[a] -= st[a];
      if (mx(...st.map(ab)) < 1e-6) break;
    }
    return w;
  }

  function scoreClassifier(y, probs) {
    let brier = 0, wins = 0;
    const pos = [], neg = [];
    for (let i = 0; i < y.length; i++) { brier += (y[i] - probs[i]) ** 2; (y[i] ? pos : neg).push(probs[i]); }
    for (const a of pos) for (const b of neg) wins += a > b ? 1 : a === b ? 0.5 : 0;
    return { brier: r3(brier / y.length), auc: r3(pos.length && neg.length ? wins / (pos.length * neg.length) : 0.5) };
  }

  function evaluateOddsCourt(liveClean, preToken) {
    const pool = liveClean.concat(preToken).sort(bySlug), n = pool.length, y = pool.map((p) => (hasTok(p) ? 1 : 0));
    const ord = byDate(pool), cut = fl(n * 0.6), wfTr = ord.slice(0, cut).map((i) => pool[i]), wfTrY = ord.slice(0, cut).map((i) => y[i]), wfTe = ord.slice(cut).map((i) => pool[i]), wfTeY = ord.slice(cut).map((i) => y[i]);
    const fitPred = (trR, trY, teR, cols) => { const w = fitLogistic(buildOddsMatrix(trR, trR, trY, cols, true), trY, 2.5); return buildOddsMatrix(teR, trR, trY, cols, false).map((xi) => sig(dot(xi, w))); };
    const evalStep = (label, status, cols) => {
      const cvP = new Array(n).fill(0);
      for (let f = 0; f < 10; f++) { const trI = [], teI = []; for (let i = 0; i < n; i++) (i % 10 === f ? teI : trI).push(i); fitPred(trI.map((i) => pool[i]), trI.map((i) => y[i]), teI.map((i) => pool[i]), cols).forEach((p, k) => { cvP[teI[k]] = p; }); }
      return { label, status, cv10: scoreClassifier(y, cvP), wf: scoreClassifier(wfTeY, fitPred(wfTr, wfTrY, wfTe, cols)) };
    };
    const base = sum(y) / n, wfBase = sum(wfTrY) / wfTrY.length;
    const court = [
      { label: 'Base rate', status: 'baseline', cv10: { brier: r3(base * (1 - base)), auc: 0.5 }, wf: scoreClassifier(wfTeY, wfTeY.map(() => wfBase)) },
      ...[['+ Age S-curve', 1], ['+ Size: ln(TVL)', 2], ['+ 7d TVL flow', 3], ['+ Sector share', 4], ['+ Chain share', 6], ['+ Brand suite count', 7]].map(([l, k]) => evalStep(l, 'kept', ODDS_COLS.slice(0, k))),
      evalStep('+ Chain count', 'not_kept', ODDS_COLS.concat(['ln_ch'])),
      evalStep('+ Placebo: slug hash', 'rejected', ODDS_COLS.concat(['pl'])),
    ];
    const wFull = fitLogistic(buildOddsMatrix(pool, pool, y, ODDS_COLS, true), y, 2.5);
    const hazardBatch = (list) => {
      const X0 = buildOddsMatrix(list, pool, y, ODDS_COLS, false, 0), X1 = buildOddsMatrix(list, pool, y, ODDS_COLS, false, 365);
      return list.map((_, i) => { const f0 = sig(dot(X0[i], wFull)), f1 = sig(dot(X1[i], wFull)); return { f0: r3(f0), f1: r3(f1), prob: +clamp((f1 - f0) / mx(0.05, 1 - f0), 0.03, 0.85).toFixed(4) }; });
    };
    const preOdds = new Map();
    hazardBatch(preToken).forEach((od, i) => preOdds.set(preToken[i].slug, od));
    const ageCohorts = [[0, 180, '0-0.5y'], [180, 365, '0.5-1y'], [365, 730, '1-2y'], [730, 1095, '2-3y'], [1095, 1460, '3-4y'], [1460, 9999, '4y+'], [null, null, 'Pre-2021']].map(([lo, hi, label]) => {
      const s = pool.filter((p) => (lo === null ? p.age_days === null : p.age_days !== null && p.age_days >= lo && p.age_days < hi));
      return { label, n: s.length, rate: s.length ? r3(s.filter(hasTok).length / s.length) : 0 };
    });
    return { nPool: n, baseBrier: court[0].cv10.brier, kept: court[6], court, preOdds, ageCohorts, predictHazard: (p) => hazardBatch([p])[0].prob };
  }

  function runBootstrapRanks(comps, preToken, preOdds, m, draws = 200) {
    const rng = rngSeed(0x517cc1b7), nC = comps.length, nP = preToken.length, drawsM = Array.from({ length: nP }, () => new Array(draws));
    for (let b = 0; b < draws; b++) {
      const bm = fitHuberSizeCurve(Array.from({ length: nC }, () => comps[fl(rng() * nC)]), 20);
      preToken.map((p, idx) => ({ idx, slug: p.slug, ev: mx(1000, rd(predictLaunchValue(p, bm).cond_value_usd * ((preOdds.get(p.slug) || {}).prob || 0.25))) }))
        .sort((a, c) => c.ev - a.ev || bySlug(a, c)).forEach((item, r) => { drawsM[item.idx][b] = r + 1; });
    }
    const out = new Map();
    preToken.forEach((p, idx) => {
      const h = (preOdds.get(p.slug) || {}).prob || 0.25, cond = predictLaunchValue(p, m), rk = drawsM[idx].sort((a, b) => a - b);
      const qV = (q) => mx(1000, rd(ex(cond.logVal + q) * h));
      out.set(p.slug, { val_p10: qV(m.q10), val_p25: qV(m.q25), val_p75: qV(m.q75), val_p90: qV(m.q90), rank_low: mx(1, rd(quant(rk, 0.1))), rank_high: mn(nP, rd(quant(rk, 0.9))) });
    });
    return out;
  }

  function findNearestPeers(p, comps, looPreds) {
    const logT = ln(mx(p.tvl_usd, 1));
    return comps.map((c) => ({ c, d: (c.category === p.category ? 0 : 1.65) + ab(ln(mx(c.tvl_usd, 1)) - logT) }))
      .sort((a, b) => a.d - b.d || bySlug(a.c, b.c)).slice(0, 5)
      .map(({ c }) => { const l = looPreds ? looPreds.get(c.slug) : null; return { slug: c.slug, name: c.name, symbol: c.symbol || 'LIVE', category: c.category, tvl_usd: c.tvl_usd, mcap_usd: c.mcap_usd, looUsd: l ? l.usd : null, looMiss: l ? l.miss : null, looDir: l ? l.dir : null }; });
  }

  function pickCheapestChain(chains) {
    const list = chains && chains.length ? chains : ['Ethereum'], costOf = (ch) => GAS[ch] || (FAST.has(ch) ? [0.04, 1.1] : [0.18, 1.6]);
    let best = list[0], info = costOf(best);
    for (const ch of list) { const cur = costOf(ch); if (cur[0] < info[0]) { best = ch; info = cur; } }
    return { chain: best, tx: info[0], bridge: info[1] };
  }

  function detectRiskGuard(r) {
    if (r.has_live_sibling) return 'Sibling token live';
    if (r.change_7d !== null && r.change_7d <= -20) return `7d outflow (${r.change_7d.toFixed(0)}%)`;
    return r.tier === 'off_list' ? 'Parent protocol' : r.own_chain ? 'Own-chain name' : null;
  }

  function buildFarmPlan(r, cfg = {}) {
    const dep = cfg.deposit || 10000, drop = cfg.dropShare || 0.075, wks = cfg.weeks || 12, ch = pickCheapestChain(r.chains);
    const [slipBps, apr, sMin, wMin, dAct, wAct, rAct] = PLAN[r.category] || [3, 3.5, 35, 8, `Supply flagship ${r.category} vault`, 'Weekly health checks', 'Verify audits; exit on shrink'];
    const fGas = r2(ch.bridge + 2 * ch.tx), eGas = r2(2 * ch.tx), slip = r2(dep * slipBps / 1e4), wGas = r2(wks * ch.tx), xGas = r2(2 * ch.tx + ch.bridge * 0.5);
    const fees = r2(fGas + eGas + slip + wGas + xGas), cRate = mx(0, 4 - apr) / 100, carry = r2(dep * cRate * wks / 52), cost = r2(fees + carry);
    const hrs = r2((sMin + 45 + wks * wMin) / 60), share = dep / mx(r.tvl_usd + dep, 1), gross = r2(r.implied_value_usd * drop * share);
    const net = r2(gross - cost), netHr = r2(net / mx(hrs, 0.5)), marg = (r.implied_value_usd * drop) / mx(r.tvl_usd, 1) - (slipBps / 1e4 + cRate * wks / 52);
    const breakEven = marg > 0 ? mx(250, rd((fGas + eGas + wGas + xGas + 15 * hrs) / marg)) : null;
    const guard = detectRiskGuard(r), verdict = net <= 0 ? 'Skip' : guard ? 'Caution' : (netHr >= 15 && r.tvl_usd <= 500e6) ? 'Farm' : 'Thin';
    const stopM = (r.tvl_usd * 0.72 / 1e6).toFixed(1), depL = dep >= 1000 ? `$${(dep / 1000).toFixed(dep % 1000 ? 1 : 0)}K` : `$${dep}`;
    const mk = (when, c, mins, title, desc) => ({ when, cost: c, mins, title, desc });
    const steps = [
      mk('Day 0', 0, 10, 'Verify', `Open ${r.name} via DefiLlama "${r.slug}"; confirm no token & save docs.`),
      mk('Day 0', 0, 10, 'Wallet', `Use a dedicated wallet for ${r.name} on ${ch.chain} to isolate approvals.`),
      mk('Day 1', fGas, 15, `Fund (${ch.chain})`, `Bridge ${depL} + $${(fees + 5).toFixed(0)} gas on ${ch.chain} ($${f2(ch.tx)}/tx).`),
      mk('Day 1', r2(eGas + slip), sMin, `Deploy ${r.category}`, `${dAct} with ${depL} (${r3(share * 1e4)} bps of $${(r.tvl_usd / 1e6).toFixed(1)}M TVL).`),
      mk(`Wks 1-${wks}`, wGas, wks * wMin, 'Cadence', `${wAct} (${wMin}m/wk) from one address.`),
      mk('Bi-wkly', 0, 0, 'Risk', `${rAct}; carry vs 4% T-bill is $${f2(carry)} at ~${apr.toFixed(1)}% APR.`),
      mk('Any wk', 0, 0, 'Exit', `Unwind early if TVL < $${stopM}M (-28%), terms change, or token launches.`),
      mk(`Wk ${wks}`, xGas, 20, 'Unwind', `Withdraw & revoke; drop $${f2(gross)} vs $${f2(cost)} -> ${net >= 0 ? '+' : '-'}$${f2(ab(net))} (${netHr >= 0 ? '+' : '-'}$${f2(ab(netHr))}/hr).`),
    ];
    return { chain: ch.chain, tx: ch.tx, dep, drop, wks, apr, shareBps: r3(share * 1e4), fees, carry, hrs, gross, net, netHr, breakEven, guard, verdict, steps, farm_steps: steps.map((s) => `${s.when} (${s.mins ? s.mins + 'm' : 'incl.'}, ${s.cost ? '~$' + f2(s.cost) : '$0'}): ${s.title} — ${s.desc}`) };
  }

  const computeBoardChecksum = (rows) => fnv(rows.map((r) => `${r.rank}:${r.slug}:${r.implied_value_usd};`).join('')).toString(16).padStart(8, '0');

  function buildFullRadar(snapshot, farmCfg) {
    const uni = classifyUniverse(snapshot), valFit = fitHuberSizeCurve(uni.comparables, 20), valCourt = evaluateValueCourt(uni.comparables);
    const oddsModel = evaluateOddsCourt(uni.liveClean, uni.preToken), boot = runBootstrapRanks(uni.comparables, uni.preToken, oddsModel.preOdds, valFit, 200);
    const cfg = farmCfg || { deposit: 10000, dropShare: 0.075, weeks: 12 };
    const rows = uni.preToken.map((p) => {
      const c = predictLaunchValue(p, valFit), od = oddsModel.preOdds.get(p.slug) || { f0: 0.4, f1: 0.6, prob: 0.25 }, iv = boot.get(p.slug);
      const row = { ...p, cond_value_usd: c.cond_value_usd, anchor: c.anchor, tvlMult: r3(c.tvlMult), catMult: r3(c.catMult), f0: od.f0, f1: od.f1, hazard_12m: od.prob, implied_value_usd: mx(1000, rd(c.cond_value_usd * od.prob)), ...iv, peers: findNearestPeers(p, uni.comparables, valCourt.looPreds) };
      row.farm = buildFarmPlan(row, cfg); row.farm_steps = row.farm.farm_steps;
      return row;
    }).sort((a, b) => b.implied_value_usd - a.implied_value_usd || bySlug(a, b));
    rows.forEach((r, idx) => { r.rank = idx + 1; });
    const checksum = computeBoardChecksum(rows), totalImplied = sum(rows.map((r) => r.implied_value_usd));
    const evaluateWhatIf = (row) => {
      const sim = (patch, noSec, note = '') => { const alt = { ...row, ...patch }, val = mx(1000, rd(predictLaunchValue(alt, valFit, noSec).cond_value_usd * oddsModel.predictHazard(alt))); return { val, mult: r2(val / row.implied_value_usd), note }; };
      return [
        ['TVL halves (-50%)', { tvl_usd: rd(row.tvl_usd * 0.5) }, false],
        ['TVL doubles (+100%)', { tvl_usd: rd(row.tvl_usd * 2) }, false],
        ['+1 more year tokenless', { age_days: ageD(row) + 365 }, false, 'Survival decay'],
        ['+2 more years tokenless', { age_days: ageD(row) + 730 }, false, 'Past peak window'],
        ['Sector neutral (×1.00)', {}, true, 'Drops sector tilt'],
      ].map(([label, p, ns, nt]) => ({ label, ...sim(p, ns, nt) }));
    };
    return {
      as_of: snapshot.as_of, counts: uni.counts, exclCounts: uni.exclCounts, topExcluded: uni.excluded.slice(0, 6), excluded: uni.excluded, liveAll: uni.liveAll,
      comparables: uni.comparables.map((c) => { const l = valCourt.looPreds.get(c.slug) || {}; return { ...c, looUsd: l.usd, looMiss: l.miss, looDir: l.dir }; }).sort((a, b) => b.mcap_usd - a.mcap_usd),
      valModel: { beta: valFit.beta.map((v) => +v.toFixed(4)), mult100m: r3(ex(valFit.beta[0] + valFit.beta[1] * ln(2)) / 100e6), q25: valFit.q25, q75: valFit.q75 },
      valCourt, oddsModel, rows,
      integrity: { checksum, rows: rows.length, totalImplied, wlCovered: rows.filter((r) => r.on_watchlist).length, wlTotal: snapshot.watchlist.length, ledgerTotal: uni.counts.pre_total + uni.counts.live_all + uni.counts.excluded, snapshotTotal: snapshot.protocols.length },
      evaluateWhatIf,
    };
  }

  root.EPOCHModel = { classifyUniverse, fitHuberSizeCurve, predictLaunchValue, evaluateValueCourt, evaluateOddsCourt, runBootstrapRanks, findNearestPeers, pickCheapestChain, detectRiskGuard, buildFarmPlan, computeBoardChecksum, buildFullRadar };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.EPOCHModel;
})(typeof globalThis !== 'undefined' ? globalThis : this);
