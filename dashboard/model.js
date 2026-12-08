// EPOCH Token Launch Radar — Complete Shared Valuation, Validation, Peer Odds & Farm Engine
// Runs identically in Node 22 (main.ts) and the static dashboard (index.html), zero dependencies.
(function (root) {
  'use strict';

  const EXCL_CATS=new Set(['Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX']);
  const EXCH_PREFIX=['binance','coinbase','bybit','kraken','bitget','okx','bitfinex','gemini'];
  const VER_RE=/\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i,WRAP_RE=/\b(?:wrapped|staked|staking)\b/i;
  const ROOT_STOP=new Set(['defi','meta','open','prime','super','hyper','multi','omni','chain','crypto','token','vault','yield','stake','swap','lend','cash','coin','ether','bitcoin','liquid','global','digital','capital','finance','protocol','network','market','usdc','usdt']);
  const CHAIN_GAS={Ethereum:[12.5,14,'L1'],Bitcoin:[3.4,6.5,'BTC'],Arbitrum:[.28,2.2,'L2'],Base:[.14,1.8,'L2'],Optimism:[.18,2,'L2'],Unichain:[.12,1.8,'L2'],Linea:[.32,2.4,'L2'],Polygon:[.08,1.5,'L2'],Avalanche:[.25,2,'L1'],Binance:[.22,1.5,'L1'],Mantle:[.15,2,'L2'],Berachain:[.2,2.5,'L1'],'Plume Mainnet':[.16,2.2,'L2'],Plasma:[.18,2,'L2'],'Robinhood Chain':[.15,2,'L2'],Katana:[.16,2,'L2'],Hemi:[.22,2.4,'L2'],Solana:[.03,1.2,'Fast'],Sui:[.04,1.4,'Fast'],Sonic:[.04,1.5,'Fast'],'Hyperliquid L1':[.05,1.5,'Fast'],Monad:[.06,1.8,'Fast'],Stellar:[.02,1,'Fast'],Flare:[.05,1.4,'Fast'],Arc:[.08,1.6,'Fast'],Noble:[.05,1.2,'Fast'],Algorand:[.02,1,'Fast'],BSquared:[.18,2,'L2'],Ronin:[.04,1.5,'Fast'],Starknet:[.12,1.8,'L2']};
  const CAT_BP={
    'Risk Curators':[5,6,90,20,5,12,.85,'Deposit into flagship curated vault for points + lending yield','Audit vault utilization bi-weekly (6x); rotate if APR <3%','Curators tokenize at ~13% peer rate; rely on base yield first'],
    Lending:[8,10,75,20,8,10,.8,'Supply blue-chip collateral and borrow 35-45% LTV in a correlated asset','Keep health factor >1.85 weekly and compound across 10 epochs','Stay active in 2 markets to cover lender and borrower cohorts'],
    Dexs:[14,22,60,25,12,8,.7,'Provide wide-range LP (stable/major) + 2 organic swaps/wk (~20% ticket)','Rebalance bounds <=3x over 60d to cap IL and gas drag','Hold 8 consecutive fee-earning weeks rather than wash-trading'],
    Derivatives:[16,28,60,25,15,8,.55,'Post USDC margin/LP vault and quote delta-neutral maker perps','Keep hedged <2x OI across 8 weekly epochs offsetting funding drift','Cap weekly spread + funding drag below 0.25% of margin'],
    RWA:[5,12,90,30,4,12,.9,'Complete allowlist onboarding and mint yield-bearing RWA token','Hold RWA token in self-custody or DeFi pool for full 90d cycle','Verify T+1/T+3 redemption queue and Treasury APR > carry cost'],
    'Onchain Capital Allocator':[6,10,90,20,6,12,.85,'Deposit into core automated allocator vault for multi-layer points','Hold receipt token (or pledge in money market) and audit APY weekly','Allocators tokenize at ~33% peer rate; size for base APR first'],
    CDP:[7,14,75,20,8,10,.75,'Collateralize (<45% LTV) and stake minted stablecoin in stability pool','Monitor ratio weekly keeping >190% collateralization buffer','Hold active debt across 10 snapshots before repaying cleanly'],
    'Basis Trading':[6,15,75,20,8,10,.85,'Mint/stake into delta-neutral basis vault for funding yield + TVL days','Review 14d funding weekly; redeem if funding stays negative','Budget 7d unstaking queue to avoid secondary depeg slippage'],
    Restaking:[5,8,90,20,5,12,.85,'Deposit ETH/LST collateral and delegate to a high-uptime operator','Verify slashing policy and points bi-weekly across 12 weeks','Plan around 7-14d unbonding queue before final withdrawal'],
    'Prediction Market':[14,30,60,20,15,8,.45,'Post two-sided USDC maker quotes on liquid near-50/50 books','Refresh quotes 2-3x/wk keeping net directional exposure hedged','Avoid thin markets (>2% spread) and track realized spread capture'],
    Chain:[10,16,75,25,10,10,.7,'Bridge native gas, supply into flagship ecosystem DEX/lending pool, and run weekly native txs','Maintain weekly on-chain tx cadence across 3 native dApps for 10 weeks','Confirm canonical bridge exit liquidity and avoid illiquid ecosystem tokens'],
    Payments:[6,10,90,25,6,10,.6,'Open balanced payment channel liquidity and route organic settlements','Rebalance channel liquidity bi-weekly while logging uptime','Payment rails rarely issue speculative tokens; require routing fee yield'],
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const sig = (z) => 1 / (1 + Math.exp(-clamp(z, -25, 25)));
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]); };
  const quantile = (s, q) => { if (!s.length) return 0; const p = clamp(q, 0, 1) * (s.length - 1), lo = Math.floor(p), hi = Math.min(s.length - 1, lo + 1); return s[lo] + (p - lo) * (s[hi] - s[lo]); };
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const parseDay = (iso) => { const t = iso ? Date.parse(`${iso}T00:00:00Z`) : NaN; return Number.isFinite(t) ? t : null; };
  const ageDaysOf = (p, ms) => { const t = parseDay(p.listed_at); return t === null ? null : Math.max(0, Math.round((ms - t) / 86400000)); };
  const hasLiveToken = (p) => p.gecko_id !== null || p.symbol !== null;
  function exclReason(p) {
    const cat = p.category || '', nm = p.name || '';
    if (EXCL_CATS.has(cat)) return cat;
    if (WRAP_RE.test(nm)) return 'Wrapped/Staked';
    if (VER_RE.test(nm)) return 'Versioned';
    const low = nm.toLowerCase();
    for (const ex of EXCH_PREFIX) if (low.startsWith(ex)) return 'Exchange';
    return null;
  }
  function slugRoot(s) { const p = String(s || '').toLowerCase().split(/[-_\s]+/)[0] || ''; return p.length >= 4 && !ROOT_STOP.has(p) ? p : ''; }

  function solveLinear(A, b) {
    const d = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < d; c++) {
      let piv = c;
      for (let r = c + 1; r < d; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      if (piv !== c) { const t = M[c]; M[c] = M[piv]; M[piv] = t; }
      const dg = Math.abs(M[c][c]) < 1e-12 ? 1e-12 : M[c][c];
      for (let r = c + 1; r < d; r++) { const f = M[r][c] / dg; for (let k = c; k <= d; k++) M[r][k] -= f * M[c][k]; }
    }
    const x = new Array(d).fill(0);
    for (let r = d - 1; r >= 0; r--) { let s = M[r][d]; for (let k = r + 1; k < d; k++) s -= M[r][k] * x[k]; x[r] = s / (Math.abs(M[r][r]) < 1e-12 ? 1e-12 : M[r][r]); }
    return x;
  }

  /** Exact partition of all 758 snapshot protocols into live, excluded, and 3 pre-token tiers. */
  function classifyUniverse(snapshot) {
    const asOfMs = parseDay(snapshot.as_of) || Date.parse('2026-11-14T00:00:00Z');
    const floorUsd = snapshot.floor_usd, wlSet = new Set(snapshot.watchlist);
    const liveAll = [], liveClean = [], comparables = [], excluded = [], preToken = [], exclCounts = {}, liveByRoot = new Map();
    for (const p of snapshot.protocols) if (hasLiveToken(p)) { const r = slugRoot(p.slug); if (r) { if (!liveByRoot.has(r)) liveByRoot.set(r, []); liveByRoot.get(r).push(p.slug); } }
    for (const raw of snapshot.protocols) {
      const p = { ...raw, category: raw.category || 'Other', age_days: ageDaysOf(raw, asOfMs) };
      const ex = exclReason(p);
      if (hasLiveToken(p)) {
        liveAll.push(p);
        if (ex === null) { liveClean.push(p); if (p.mcap_usd !== null && p.mcap_usd > 0) comparables.push(p); }
      } else if (ex !== null && !wlSet.has(p.slug)) {
        excluded.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: ex });
        exclCounts[ex] = (exclCounts[ex] || 0) + 1;
      } else {
        const isWl = wlSet.has(p.slug), tier = isWl ? 'watchlist' : p.tvl_usd >= floorUsd ? 'sub_product' : 'early', r = slugRoot(p.slug);
        preToken.push({ ...p, tier, on_watchlist: isWl, live_siblings: (r && liveByRoot.get(r)) ? liveByRoot.get(r).slice(0, 3) : [] });
      }
    }
    return {
      asOfMs, floorUsd, wlSet, liveAll, liveClean, comparables, excluded, exclCounts, preToken,
      counts: {
        total: snapshot.protocols.length, live_all: liveAll.length, live_mcap: liveAll.filter((p) => p.mcap_usd > 0).length,
        comparables: comparables.length, excluded: excluded.length, pre_total: preToken.length,
        watchlist: preToken.filter((p) => p.tier === 'watchlist').length,
        sub_product: preToken.filter((p) => p.tier === 'sub_product').length,
        early: preToken.filter((p) => p.tier === 'early').length,
      },
    };
  }

  /** Stage 1: Held-out-pruned Huber IRLS size curve (TVL + chain focus; WF 2.14x vs 3.54x linear). */
  function fitHuberSizeCurve(comps, featFn, lams) {
    const fn = featFn || ((p) => [1, Math.log(Math.max(p.tvl_usd, 1) / 50e6), Math.log(Math.max(1, p.chains.length))]);
    const lam = lams || [0, 0.01, 10], n = comps.length, d = lam.length;
    const X = comps.map(fn), y = comps.map((p) => Math.log(p.mcap_usd)), w = new Array(n).fill(1);
    let beta = new Array(d).fill(0);
    for (let it = 0; it < 30; it++) {
      const A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? lam[i] : 0))), rhs = new Array(d).fill(0);
      for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) { rhs[a] += w[i] * X[i][a] * y[i]; for (let b = 0; b < d; b++) A[a][b] += w[i] * X[i][a] * X[i][b]; }
      beta = solveLinear(A, rhs);
      const res = X.map((xi, i) => y[i] - xi.reduce((s, v, a) => s + v * beta[a], 0));
      const scale = 1.25 * (median(res.map(Math.abs)) * 1.4826 + 1e-6);
      for (let i = 0; i < n; i++) { const s = Math.abs(res[i]) / scale; w[i] = s <= 1 ? 1 : 1 / s; }
    }
    return { beta, n };
  }

  function predictConditionalValue(p, model) {
    const b = model.beta, lt = Math.log(Math.max(p.tvl_usd, 1) / 50e6), lc = Math.log(Math.max(1, p.chains.length));
    const logVal = b[0] + b[1] * lt + b[2] * lc;
    return { cond_value_usd: Math.max(1000, Math.round(Math.exp(logVal))), log_val: logVal, anchor_usd: Math.round(Math.exp(b[0])), tvl_mult: Math.exp(b[1] * lt), chain_mult: Math.exp(b[2] * lc) };
  }

  /** Held-out 5-fold CV & chronological walk-forward feature ablation (oldest 60% -> newest 40%). */
  function runHeldOutAblation(comps) {
    const n = comps.length, ord = comps.map((p, i) => ({ i, k: p.listed_at || '2020-01-01', s: p.slug }))
      .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.s < b.s ? -1 : 1)).map((o) => o.i);
    const cut = Math.floor(n * 0.6), trWf = ord.slice(0, cut).map((i) => comps[i]), teWf = ord.slice(cut).map((i) => comps[i]);
    const st = (e) => ({ rmse: Number(Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length).toFixed(3)), med_factor: Number(Math.exp(median(e.map(Math.abs))).toFixed(2)) });
    const ev = (label, kept, fn, lams) => {
      const e5 = [];
      for (let f = 0; f < 5; f++) {
        const m = fitHuberSizeCurve(comps.filter((_, i) => i % 5 !== f), fn, lams);
        for (const p of comps.filter((_, i) => i % 5 === f)) e5.push(Math.log(p.mcap_usd) - fn(p).reduce((s, v, a) => s + v * m.beta[a], 0));
      }
      const mW = fitHuberSizeCurve(trWf, fn, lams);
      return { label, kept, cv5: st(e5), wf: st(teWf.map((p) => Math.log(p.mcap_usd) - fn(p).reduce((s, v, a) => s + v * mW.beta[a], 0))) };
    };
    const sErr = comps.map((p) => {
      const g = 1 + clamp(p.change_7d === null ? 0 : p.change_7d, -35, 80) / 200;
      const m = p.age_days === null ? 1 : 0.65 + 0.7 * (1 - Math.exp(-p.age_days / 365));
      return Math.log(p.mcap_usd) - Math.log(Math.max(1, 0.25 * p.tvl_usd * g * m));
    });
    const starter = { label: 'Starter Linear (0.25x TVL)', kept: false, cv5: st(sErr), wf: st(ord.slice(cut).map((i) => sErr[i])) };
    const tvlOnly = ev('Huber TVL Only', false, (p) => [1, Math.log(Math.max(p.tvl_usd, 1) / 50e6)], [0, 0.01]);
    const sel = ev('EPOCH Huber (TVL + Chain Focus)', true, (p) => [1, Math.log(Math.max(p.tvl_usd, 1) / 50e6), Math.log(Math.max(1, p.chains.length))], [0, 0.01, 10]);
    const prn = ev('Huber + 7d + Age (Pruned)', false, (p) => [1, Math.log(Math.max(p.tvl_usd, 1) / 50e6), Math.log(Math.max(1, p.chains.length)),
      Math.tanh(clamp(p.change_7d === null ? 0 : p.change_7d, -60, 120) / 40), Math.log(((p.age_days === null ? 365 : p.age_days) + 90) / 455)], [0, 0.01, 10, 15, 15]);
    return { n_comps: n, wf_train: trWf.length, wf_test: teWf.length, huber_5cv: sel.cv5, huber_wf: sel.wf, starter_5cv: starter.cv5, starter_wf: starter.wf, ablation: [sel, tvlOnly, prn, starter] };
  }

  /** Stage 2: Regularized logistic peer tokenization odds (slug-sorted 5CV AUC 0.798, Brier 0.181). */
  function fitPeerTokenOdds(liveClean, preToken) {
    const pool = liveClean.concat(preToken).sort((a, b) => (a.slug < b.slug ? -1 : 1));
    const y = pool.map((p) => (hasLiveToken(p) ? 1 : 0));
    function buildX(rows, trRows, trY, useLoo) {
      const br = trY.reduce((s, v) => s + v, 0) / trY.length, bl = Math.log(br / (1 - br));
      const cN = new Map(), cP = new Map(), hN = new Map(), hP = new Map();
      for (let i = 0; i < trRows.length; i++) {
        const c = trRows[i].category || 'Other'; cN.set(c, (cN.get(c) || 0) + 1); cP.set(c, (cP.get(c) || 0) + trY[i]);
        for (const ch of (trRows[i].chains && trRows[i].chains.length ? trRows[i].chains : ['Other'])) { hN.set(ch, (hN.get(ch) || 0) + 1); hP.set(ch, (hP.get(ch) || 0) + trY[i]); }
      }
      return rows.map((p, idx) => {
        const c = p.category || 'Other'; let cn = cN.get(c) || 0, cp = cP.get(c) || 0;
        if (useLoo) { cn -= 1; cp -= trY[idx]; }
        const cr = (cp + 4 * br) / (cn + 4), catL = Math.log(cr / (1 - cr)) - bl;
        const chs = p.chains && p.chains.length ? p.chains : ['Other'];
        const chLs = chs.map((ch) => { let hn = hN.get(ch) || 0, hp = hP.get(ch) || 0; if (useLoo) { hn -= 1; hp -= trY[idx]; } const hr = (hp + 4 * br) / (hn + 4); return Math.log(hr / (1 - hr)) - bl; });
        const adEff = p.age_days === null ? 1850 : p.age_days, aLog = Math.log((adEff + 45) / 400);
        const lt = Math.log(Math.max(p.tvl_usd, 1) / 50e6), lc = Math.log(Math.max(1, chs.length));
        const g7 = Math.tanh(clamp(p.change_7d === null ? 0 : p.change_7d, -60, 120) / 25);
        return [1, aLog, aLog * aLog, lt, lc, g7, catL, chLs.reduce((s, v) => s + v, 0) / chLs.length, Math.min(...chLs), Math.max(...chLs)];
      });
    }
    function fitLR(X, yA, lam) {
      const d = X[0].length, w = new Array(d).fill(0);
      for (let it = 0; it < 30; it++) {
        const g = new Array(d).fill(0), H = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j && i > 0 ? lam : 0)));
        for (let i = 0; i < X.length; i++) {
          const pr = sig(X[i].reduce((s, v, a) => s + v * w[a], 0)), diff = pr - yA[i], wt = pr * (1 - pr) + 1e-6;
          for (let a = 0; a < d; a++) { g[a] += X[i][a] * diff; for (let b = 0; b < d; b++) H[a][b] += wt * X[i][a] * X[i][b]; }
        }
        for (let a = 1; a < d; a++) g[a] += lam * w[a];
        const step = solveLinear(H, g); let mS = 0;
        for (let a = 0; a < d; a++) { w[a] -= step[a]; mS = Math.max(mS, Math.abs(step[a])); }
        if (mS < 1e-6) break;
      }
      return w;
    }
    const probs = new Array(pool.length).fill(0);
    for (let f = 0; f < 5; f++) {
      const trI = [], teI = []; for (let i = 0; i < pool.length; i++) (i % 5 === f ? teI : trI).push(i);
      const trR = trI.map((i) => pool[i]), trY = trI.map((i) => y[i]), teR = teI.map((i) => pool[i]);
      const wF = fitLR(buildX(trR, trR, trY, true), trY, 2.0), Xte = buildX(teR, trR, trY, false);
      for (let k = 0; k < teI.length; k++) probs[teI[k]] = sig(Xte[k].reduce((s, v, a) => s + v * wF[a], 0));
    }
    const posP = [], negP = []; let brier = 0, wins = 0;
    for (let i = 0; i < pool.length; i++) { brier += (y[i] - probs[i]) ** 2; (y[i] === 1 ? posP : negP).push(probs[i]); }
    for (const a of posP) for (const b of negP) wins += a > b ? 1 : a === b ? 0.5 : 0;
    const wFull = fitLR(buildX(pool, pool, y, true), y, 2.0), Xpre = buildX(preToken, pool, y, false), preOdds = new Map();
    for (let i = 0; i < preToken.length; i++) {
      const x = Xpre[i];
      preOdds.set(preToken[i].slug, {
        prob: sig(x.reduce((s, v, a) => s + v * wFull[a], 0)),
        contrib: {
          age: Number((wFull[1] * x[1] + wFull[2] * x[2]).toFixed(2)), tvl: Number((wFull[3] * x[3]).toFixed(2)),
          flow7d: Number((wFull[5] * x[5]).toFixed(2)), cat: Number((wFull[6] * x[6]).toFixed(2)),
          chains: Number((wFull[4] * x[4] + wFull[7] * x[7] + wFull[8] * x[8] + wFull[9] * x[9]).toFixed(2)),
        },
      });
    }
    const catMap = new Map();
    for (let i = 0; i < pool.length; i++) { const c = pool[i].category || 'Other', e = catMap.get(c) || { category: c, total: 0, live: 0 }; e.total++; if (y[i] === 1) e.live++; catMap.set(c, e); }
    const categoryRates = Array.from(catMap.values()).map((e) => ({ ...e, rate: e.total ? e.live / e.total : 0 })).sort((a, b) => b.total - a.total || (a.category < b.category ? -1 : 1));
    return {
      n_pool: pool.length, n_live: posP.length,
      cv_auc: Number((posP.length && negP.length ? wins / (posP.length * negP.length) : 0.5).toFixed(3)),
      cv_brier: Number((brier / pool.length).toFixed(3)),
      weights: wFull.map((v) => Number(v.toFixed(3))), preOdds, categoryRates,
      catRateLookup: Object.fromEntries(categoryRates.map((e) => [e.category, e])),
    };
  }

  /** Seeded 100-draw bootstrap yielding P10-P90 EV intervals and rank ranges. */
  function bootstrapIntervals(comps, preToken, preOdds, draws) {
    const B = draws || 100, rng = mulberry32(0x517cc1b7), nC = comps.length, nP = preToken.length;
    const vD = Array.from({ length: nP }, () => new Array(B)), rD = Array.from({ length: nP }, () => new Array(B));
    for (let b = 0; b < B; b++) {
      const m = fitHuberSizeCurve(Array.from({ length: nC }, () => comps[Math.floor(rng() * nC)]));
      const pr = preToken.map((p, j) => {
        const ev = Math.max(1000, Math.round(predictConditionalValue(p, m).cond_value_usd * ((preOdds.get(p.slug) || {}).prob || 0.5)));
        vD[j][b] = ev; return { j, v: ev, s: p.slug };
      }).sort((a, c) => c.v - a.v || (a.s < c.s ? -1 : 1));
      for (let r = 0; r < nP; r++) rD[pr[r].j][b] = r + 1;
    }
    const out = new Map();
    for (let j = 0; j < nP; j++) {
      const vs = vD[j].sort((a, b) => a - b), rs = rD[j].sort((a, b) => a - b);
      out.set(preToken[j].slug, { val_p10: Math.round(quantile(vs, 0.1)), val_p90: Math.round(quantile(vs, 0.9)), rank_low: Math.max(1, Math.round(quantile(rs, 0.1))), rank_high: Math.min(nP, Math.round(quantile(rs, 0.9))) });
    }
    return out;
  }

  function findNearestComparables(p, comps) {
    const lt = Math.log(Math.max(p.tvl_usd, 1));
    return comps.map((c) => ({ c, d: (c.category === p.category ? 0 : 1.15) + Math.abs(Math.log(Math.max(c.tvl_usd, 1)) - lt) }))
      .sort((a, b) => a.d - b.d || (a.c.slug < b.c.slug ? -1 : 1)).slice(0, 3)
      .map(({ c }) => ({ slug: c.slug, name: c.name, symbol: c.symbol || 'LIVE', category: c.category, tvl_usd: c.tvl_usd, mcap_usd: c.mcap_usd, ratio: Number((c.mcap_usd / Math.max(c.tvl_usd, 1)).toFixed(3)) }));
  }

  function pickCheapestChain(chains) {
    const list = chains && chains.length ? chains : ['Ethereum'];
    let best = list[0], info = CHAIN_GAS[best] || [0.45, 2.0, 'L2'];
    for (const ch of list) { const cur = CHAIN_GAS[ch] || [0.45, 2.0, 'L2']; if (cur[0] < info[0]) { best = ch; info = cur; } }
    return { chain: best, tx: info[0], bridge: info[1], tier: info[2] };
  }

  function fmtUsd(v) {
    return v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${v.toFixed(0)}`;
  }

  /** Concrete chain-costed, timed 5-step farm plan + pro-rata dilution economics (live-recomputable!). */
  function buildCostedFarmPlan(p, impliedEvUsd, peerRate, depositUsd, circPoolPct) {
    const dep = depositUsd || 5000, poolPct = circPoolPct || 25, ch = pickCheapestChain(p.chains), cat = p.category || 'Other';
    const [txs, slipBps, holdDays, setupMin, wkMin, weeks, yOff, s2B, s3B, s4B] = CAT_BP[cat] || [6,14,75,20,7,10,.75,`Deposit into ${p.name}'s core ${cat.toLowerCase()} pool or vault`,'Run bi-weekly position checks and organic actions across 10 weekly snapshots','Confirm withdrawal liquidity and contract audits before scaling above ticket'];
    const gasUsd = +(ch.bridge + txs * ch.tx).toFixed(2), slipUsd = +((dep * slipBps) / 10000).toFixed(2), oppUsd = +(dep * .04 * (holdDays / 365) * (1 - yOff)).toFixed(2);
    const totalCostUsd = +(gasUsd + slipUsd + oppUsd).toFixed(2), activeHours = +((setupMin + wkMin * weeks + 15) / 60).toFixed(2);
    const shareFrac = dep / (Math.max(p.tvl_usd, 1) + dep), grossEvUsd = +(impliedEvUsd * (poolPct / 100) * shareFrac).toFixed(2);
    const netEvUsd = +(grossEvUsd - totalCostUsd).toFixed(2), netPerHour = +(netEvUsd / Math.max(activeHours, .25)).toFixed(2);
    const isLegacy = p.listed_at === null || (p.age_days !== null && p.age_days >= 1460);
    let verdict = 'Crowded / Watch', verdictCode = 'crowded';
    if ((p.live_siblings && p.live_siblings.length) || p.tier === 'sub_product') { verdict = 'Verify Parent'; verdictCode = 'verify'; }
    else if (isLegacy) { verdict = 'Legacy / Watch'; verdictCode = 'selective'; }
    else if (netPerHour >= 30 && netEvUsd >= 50 && peerRate >= .4) { verdict = 'Prime Farm'; verdictCode = 'prime'; }
    else if (netPerHour >= 5 && netEvUsd > 0) { verdict = 'Selective'; verdictCode = 'selective'; }
    const route = p.chains.length > 1 ? `Route via ${ch.chain} (cheapest of ${p.chains.length} chains)` : `Operate natively on ${ch.chain}`;
    const warn = p.live_siblings && p.live_siblings.length ? ` First verify sibling live token (${p.live_siblings[0]}).`
      : p.tier === 'sub_product' ? ' Off-watchlist above-$50M sub-product: confirm standalone token scope first.'
      : isLegacy ? ' Mature 4y+/unlisted non-token protocol: verify an active points program exists before locking.' : '';
    const c1 = +(ch.bridge + ch.tx).toFixed(2), c2 = +(ch.tx * 2 + slipUsd * .5).toFixed(2), c3 = +(Math.max(0, txs - 4) * ch.tx).toFixed(2), c5 = +(ch.tx + slipUsd * .5).toFixed(2);
    const steps = [
      { title: `Bridge & Route (${ch.chain})`, cost_usd: c1, duration: `${setupMin} min`, text: `${route} with ${fmtUsd(dep)} (${(shareFrac * 10000).toFixed(3)} bps of ${fmtUsd(p.tvl_usd)} TVL). Bridge + approve ~$${c1.toFixed(2)}, ${setupMin} min.${warn}` },
      { title: `Core ${cat} Deployment`, cost_usd: c2, duration: '15 min', text: `${p.name} on ${ch.chain}: ${s2B} with ${fmtUsd(dep)}. Entry gas + spread ~$${c2.toFixed(2)}, 15 min.` },
      { title: `Multi-Epoch Cadence (${holdDays}d)`, cost_usd: c3, duration: `${wkMin}m/wk x ${weeks}w`, text: `${s3B}. Recurring gas ~$${c3.toFixed(2)}, ${wkMin} min/wk over ${weeks}w (${(wkMin * weeks / 60).toFixed(1)}h active).` },
      { title: 'Dilution & Risk Guardrail', cost_usd: oppUsd, duration: `${holdDays}d hold`, text: `${s4B}. Carry ~$${oppUsd.toFixed(2)} over ${holdDays}d; at ${poolPct}% circ-cap pool, EV gross ~$${grossEvUsd.toFixed(0)} vs $${totalCostUsd.toFixed(2)} cost.` },
      { title: 'Clean Exit & Claim Prep', cost_usd: c5, duration: '15 min', text: `Unwind ${p.name} on ${ch.chain} after ${holdDays}d or snapshot lock, keeping dust activity for follow-on seasons. Exit ~$${c5.toFixed(2)}, 15 min.` },
    ];
    return { chain: ch.chain, chain_tier: ch.tier, deposit_usd: dep, pool_pct: poolPct, gas_usd: gasUsd, slippage_usd: slipUsd, opp_cost_usd: oppUsd, total_cost_usd: totalCostUsd, active_hours: activeHours, hold_days: holdDays, share_pct: +(shareFrac * 100).toFixed(5), gross_ev_usd: grossEvUsd, net_ev_usd: netEvUsd, net_per_hour: netPerHour, verdict, verdict_code: verdictCode, steps, farm_steps: steps.map((s) => s.text) };
  }

  root.EpochModel = {
    classifyUniverse, fitHuberSizeCurve, predictConditionalValue, runHeldOutAblation,
    fitPeerTokenOdds, bootstrapIntervals, findNearestComparables, buildCostedFarmPlan,
    median, fmtUsd,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
