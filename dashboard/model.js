// Meridian Token Launch Radar — Shared Huber Valuation, Cohort Odds & Farm Economics Engine
// Runs identically in Node 22 (main.ts) and the browser (index.html) with zero dependencies.
(function (root) {
  'use strict';

  const EXCL_CATS = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
  const EXCH_PREFIX = ['binance', 'coinbase', 'bybit', 'kraken', 'bitget', 'okx', 'bitfinex', 'gemini'];
  const VER_RE = /\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i;
  const WRAP_RE = /\b(?:wrapped|staked|staking)\b/i;
  const ROOT_STOP = new Set([
    'defi', 'meta', 'open', 'prime', 'super', 'hyper', 'multi', 'omni', 'chain', 'crypto', 'token',
    'vault', 'yield', 'stake', 'swap', 'lend', 'cash', 'coin', 'ether', 'bitcoin', 'liquid',
    'global', 'digital', 'capital', 'finance', 'protocol', 'network', 'market', 'usdc', 'usdt',
  ]);
  const CHAIN_GAS = {
    Ethereum:[12.5,14,'L1'],Bitcoin:[3.4,6.5,'BTC'],Arbitrum:[.28,2.2,'L2'],Base:[.14,1.8,'L2'],
    Optimism:[.18,2,'L2'],Unichain:[.12,1.8,'L2'],Linea:[.32,2.4,'L2'],Polygon:[.08,1.5,'L2'],
    Avalanche:[.25,2,'L1'],Binance:[.22,1.5,'L1'],Mantle:[.15,2,'L2'],Berachain:[.2,2.5,'L1'],
    'Plume Mainnet':[.16,2.2,'L2'],Plasma:[.18,2,'L2'],'Robinhood Chain':[.15,2,'L2'],
    Katana:[.16,2,'L2'],Hemi:[.22,2.4,'L2'],Solana:[.03,1.2,'Fast'],Sui:[.04,1.4,'Fast'],
    Sonic:[.04,1.5,'Fast'],'Hyperliquid L1':[.05,1.5,'Fast'],Monad:[.06,1.8,'Fast'],
    Stellar:[.02,1,'Fast'],Flare:[.05,1.4,'Fast'],Arc:[.08,1.6,'Fast'],Noble:[.05,1.2,'Fast'],
  };
  const CAT_BP = {
    'Risk Curators': [5, 6, 90, 20, 5, 12, 0.85, 'Deposit into flagship curated vault for points + lending yield', 'Audit vault utilization bi-weekly (6x); rotate if APR <3%', 'Curators tokenize at ~13% peer rate; rely on base yield first'],
    Lending: [8, 10, 75, 20, 8, 10, 0.80, 'Supply blue-chip collateral and borrow 35-45% LTV in a correlated asset', 'Keep health factor >1.85 weekly and compound across 10 epochs', 'Stay active in 2 markets to cover lender and borrower cohorts'],
    Dexs: [14, 22, 60, 25, 12, 8, 0.70, 'Provide wide-range LP (stable/major) plus 2 organic swaps/wk (~20% ticket)', 'Rebalance bounds <=3x over 60d to cap IL and gas drag', 'Hold 8 consecutive fee-earning weeks rather than wash-trading'],
    Derivatives: [16, 28, 60, 25, 15, 8, 0.55, 'Post USDC margin/LP vault and quote delta-neutral maker perps', 'Keep hedged <2x OI across 8 weekly epochs offsetting funding drift', 'Cap weekly spread + funding drag below 0.25% of margin'],
    RWA: [5, 12, 90, 30, 4, 12, 0.90, 'Complete allowlist onboarding and mint yield-bearing RWA token', 'Hold RWA token in self-custody or DeFi pool for full 90d cycle', 'Verify T+1/T+3 redemption queue and Treasury APR > carry cost'],
    'Onchain Capital Allocator': [6, 10, 90, 20, 6, 12, 0.85, 'Deposit into core automated allocator vault for multi-layer points', 'Hold receipt token (or pledge in money market) and audit APY weekly', 'Allocators tokenize at ~33% peer rate; size for base APR first'],
    CDP: [7, 14, 75, 20, 8, 10, 0.75, 'Collateralize (<45% LTV) and stake minted stablecoin in stability pool', 'Monitor ratio weekly keeping >190% collateralization buffer', 'Hold active debt across 10 snapshots before repaying cleanly'],
    'Basis Trading': [6, 15, 75, 20, 8, 10, 0.85, 'Mint/stake into delta-neutral basis vault for funding yield + TVL days', 'Review 14d funding weekly; redeem if funding stays negative', 'Budget 7d unstaking queue to avoid secondary depeg slippage'],
    Restaking: [5, 8, 90, 20, 5, 12, 0.85, 'Deposit ETH/LST collateral and delegate to a high-uptime operator', 'Verify slashing policy and points bi-weekly across 12 weeks', 'Plan around 7-14d unbonding queue before final withdrawal'],
    'Prediction Market': [14, 30, 60, 20, 15, 8, 0.45, 'Post two-sided USDC maker quotes on liquid near-50/50 books', 'Refresh quotes 2-3x/wk keeping net directional exposure hedged', 'Avoid thin markets (>2% spread) and track realized spread capture'],
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const sigmoid = (z) => 1 / (1 + Math.exp(-clamp(z, -25, 25)));
  const median = (a) => {
    if (!a.length) return 0;
    const s = a.slice().sort((x, y) => x - y), m = s.length >> 1;
    return s.length % 2 ? s[m] : 0.5 * (s[m - 1] + s[m]);
  };
  const quantile = (sorted, q) => {
    if (!sorted.length) return 0;
    const p = clamp(q, 0, 1) * (sorted.length - 1), lo = Math.floor(p), hi = Math.min(sorted.length - 1, lo + 1);
    return sorted[lo] + (p - lo) * (sorted[hi] - sorted[lo]);
  };
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const parseDay = (iso) => { const t = iso ? Date.parse(`${iso}T00:00:00Z`) : NaN; return Number.isFinite(t) ? t : null; };
  const ageDaysOf = (p, asOfMs) => { const t = parseDay(p.listed_at); return t === null ? null : Math.max(0, Math.round((asOfMs - t) / 86400000)); };
  const hasLiveToken = (p) => p.gecko_id !== null || p.symbol !== null;
  function exclusionReason(p) {
    const cat = p.category || '', name = p.name || '';
    if (EXCL_CATS.has(cat)) return cat;
    if (WRAP_RE.test(name)) return 'Wrapped/Staked';
    if (VER_RE.test(name)) return 'Versioned';
    const low = name.toLowerCase();
    for (const ex of EXCH_PREFIX) if (low.startsWith(ex)) return 'Exchange';
    return null;
  }
  function slugRoot(slug) {
    const part = String(slug || '').toLowerCase().split(/[-_\s]+/)[0] || '';
    return part.length >= 4 && !ROOT_STOP.has(part) ? part : '';
  }

  /** Gaussian elimination with partial pivoting for dense small systems. */
  function solveLinear(A, b) {
    const d = b.length, M = A.map((r, i) => r.concat([b[i]]));
    for (let c = 0; c < d; c++) {
      let piv = c;
      for (let r = c + 1; r < d; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
      if (piv !== c) { const t = M[c]; M[c] = M[piv]; M[piv] = t; }
      const dg = Math.abs(M[c][c]) < 1e-12 ? 1e-12 : M[c][c];
      for (let r = c + 1; r < d; r++) {
        const f = M[r][c] / dg;
        for (let k = c; k <= d; k++) M[r][k] -= f * M[c][k];
      }
    }
    const x = new Array(d).fill(0);
    for (let r = d - 1; r >= 0; r--) {
      let s = M[r][d];
      for (let k = r + 1; k < d; k++) s -= M[r][k] * x[k];
      x[r] = s / (Math.abs(M[r][r]) < 1e-12 ? 1e-12 : M[r][r]);
    }
    return x;
  }

  /** Partition all 758 snapshot protocols into live, excluded, and 3 pre-token tiers. */
  function classifyUniverse(snapshot) {
    const asOfMs = parseDay(snapshot.as_of) || Date.parse('2026-11-14T00:00:00Z');
    const floorUsd = snapshot.floor_usd, wlSet = new Set(snapshot.watchlist);
    const liveAll = [], liveClean = [], comparables = [], excluded = [], preToken = [];
    const exclCounts = {}, liveByRoot = new Map();
    for (const p of snapshot.protocols) {
      if (hasLiveToken(p)) {
        const r = slugRoot(p.slug);
        if (r) { if (!liveByRoot.has(r)) liveByRoot.set(r, []); liveByRoot.get(r).push(p.slug); }
      }
    }
    for (const raw of snapshot.protocols) {
      const p = { ...raw, category: raw.category || 'Other', age_days: ageDaysOf(raw, asOfMs) };
      const ex = exclusionReason(p);
      if (hasLiveToken(p)) {
        liveAll.push(p);
        if (ex === null) { liveClean.push(p); if (p.mcap_usd !== null && p.mcap_usd > 0) comparables.push(p); }
      } else if (ex !== null && !wlSet.has(p.slug)) {
        excluded.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason: ex });
        exclCounts[ex] = (exclCounts[ex] || 0) + 1;
      } else {
        const isWl = wlSet.has(p.slug), tier = isWl ? 'watchlist' : p.tvl_usd >= floorUsd ? 'sub_product' : 'early';
        const r = slugRoot(p.slug);
        preToken.push({ ...p, tier, on_watchlist: isWl, live_siblings: (r && liveByRoot.get(r)) ? liveByRoot.get(r).slice(0, 3) : [] });
      }
    }
    return {
      asOfMs, floorUsd, wlSet, liveAll, liveClean, comparables, excluded, exclCounts, preToken,
      counts: {
        total: snapshot.protocols.length, live_all: liveAll.length,
        live_mcap: liveAll.filter((p) => p.mcap_usd > 0).length, comparables: comparables.length,
        excluded: excluded.length, pre_total: preToken.length,
        watchlist: preToken.filter((p) => p.tier === 'watchlist').length,
        sub_product: preToken.filter((p) => p.tier === 'sub_product').length,
        early: preToken.filter((p) => p.tier === 'early').length,
      },
    };
  }

  function valuationFeatures(p) {
    return [
      1, Math.log(Math.max(p.tvl_usd, 1) / 50e6),
      Math.tanh(clamp(p.change_7d === null ? 0 : p.change_7d, -60, 120) / 40),
      Math.log(((p.age_days === null ? 365 : p.age_days) + 90) / 455),
      Math.log(Math.max(1, p.chains.length)),
    ];
  }

  /** Huber IRLS ridge regression + empirical-Bayes category shrinkage on live comparables. */
  function fitHuberValuation(comps) {
    const lams = [0, 0.01, 25, 25, 12], delta = 1.25, kEb = 20, n = comps.length, d = 5;
    const X = comps.map(valuationFeatures), y = comps.map((p) => Math.log(p.mcap_usd));
    const w = new Array(n).fill(1);
    let beta = new Array(d).fill(0);
    for (let it = 0; it < 30; it++) {
      const A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? lams[i] : 0)));
      const rhs = new Array(d).fill(0);
      for (let i = 0; i < n; i++) {
        for (let a = 0; a < d; a++) {
          rhs[a] += w[i] * X[i][a] * y[i];
          for (let b = 0; b < d; b++) A[a][b] += w[i] * X[i][a] * X[i][b];
        }
      }
      beta = solveLinear(A, rhs);
      const res = X.map((xi, i) => y[i] - xi.reduce((s, v, a) => s + v * beta[a], 0));
      const scale = delta * (median(res.map(Math.abs)) * 1.4826 + 1e-6);
      for (let i = 0; i < n; i++) { const s = Math.abs(res[i]) / scale; w[i] = s <= 1 ? 1 : 1 / s; }
    }
    const catRes = new Map();
    for (let i = 0; i < n; i++) {
      const pred = X[i].reduce((s, v, a) => s + v * beta[a], 0), cat = comps[i].category || 'Other';
      if (!catRes.has(cat)) catRes.set(cat, []);
      catRes.get(cat).push(y[i] - pred);
    }
    const catAdj = {};
    for (const [cat, arr] of catRes.entries()) catAdj[cat] = (arr.length / (arr.length + kEb)) * median(arr);
    return { beta, catAdj, kEb, n };
  }

  function predictValuation(p, model) {
    const f = valuationFeatures(p), b = model.beta, catLog = model.catAdj[p.category || 'Other'] || 0;
    const logVal = b[0] + b[1] * f[1] + b[2] * f[2] + b[3] * f[3] + b[4] * f[4] + catLog;
    return {
      value_usd: Math.max(1000, Math.round(Math.exp(logVal))), log_val: logVal,
      factors: {
        anchor_usd: Math.round(Math.exp(b[0])), tvl_mult: Math.exp(b[1] * f[1]),
        growth_mult: Math.exp(b[2] * f[2]), age_mult: Math.exp(b[3] * f[3]),
        chain_mult: Math.exp(b[4] * f[4]), cat_mult: Math.exp(catLog),
      },
    };
  }

  /** L2-regularized logistic cohort tokenization rate on clean DeFi peers (n=442). */
  function fitCohortTokenRate(liveClean, preToken) {
    const pool = liveClean.concat(preToken), y = pool.map((p) => (hasLiveToken(p) ? 1 : 0));
    const medAge = median(pool.map((p) => p.age_days).filter((v) => v !== null)) || 558;
    function buildX(rows, trRows, trY, useLoo) {
      const br = trY.reduce((s, v) => s + v, 0) / trY.length, bl = Math.log(br / (1 - br));
      const cN = new Map(), cP = new Map(), hN = new Map(), hP = new Map();
      for (let i = 0; i < trRows.length; i++) {
        const c = trRows[i].category || 'Other', c0 = (trRows[i].chains && trRows[i].chains[0]) || 'Other';
        cN.set(c, (cN.get(c) || 0) + 1); cP.set(c, (cP.get(c) || 0) + trY[i]);
        hN.set(c0, (hN.get(c0) || 0) + 1); hP.set(c0, (hP.get(c0) || 0) + trY[i]);
      }
      return rows.map((p, idx) => {
        const c = p.category || 'Other', c0 = (p.chains && p.chains[0]) || 'Other';
        let cn = cN.get(c) || 0, cp = cP.get(c) || 0, hn = hN.get(c0) || 0, hp = hP.get(c0) || 0;
        if (useLoo) { cn -= 1; cp -= trY[idx]; hn -= 1; hp -= trY[idx]; }
        const cr = (cp + 6 * br) / (cn + 6), hr = (hp + 8 * br) / (hn + 8);
        const aLog = Math.log(((p.age_days === null ? medAge : p.age_days) + 60) / 425);
        return [1, aLog, aLog * aLog, Math.log(Math.max(p.tvl_usd, 1) / 50e6), Math.log(Math.max(1, p.chains.length)),
          Math.log(cr / (1 - cr)) - bl, Math.log(hr / (1 - hr)) - bl];
      });
    }
    function fitLR(X, yA, lam) {
      const d = X[0].length, w = new Array(d).fill(0);
      for (let it = 0; it < 28; it++) {
        const g = new Array(d).fill(0);
        const H = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j && i > 0 ? lam : 0)));
        for (let i = 0; i < X.length; i++) {
          const pr = sigmoid(X[i].reduce((s, v, a) => s + v * w[a], 0)), diff = pr - yA[i], wt = pr * (1 - pr) + 1e-6;
          for (let a = 0; a < d; a++) { g[a] += X[i][a] * diff; for (let b = 0; b < d; b++) H[a][b] += wt * X[i][a] * X[i][b]; }
        }
        for (let a = 1; a < d; a++) g[a] += lam * w[a];
        const step = solveLinear(H, g);
        let maxS = 0;
        for (let a = 0; a < d; a++) { w[a] -= step[a]; maxS = Math.max(maxS, Math.abs(step[a])); }
        if (maxS < 1e-6) break;
      }
      return w;
    }
    const probs = new Array(pool.length).fill(0);
    for (let fold = 0; fold < 5; fold++) {
      const trI = [], teI = [];
      for (let i = 0; i < pool.length; i++) (i % 5 === fold ? teI : trI).push(i);
      const trR = trI.map((i) => pool[i]), trY = trI.map((i) => y[i]), teR = teI.map((i) => pool[i]);
      const wF = fitLR(buildX(trR, trR, trY, true), trY, 3.0), Xte = buildX(teR, trR, trY, false);
      for (let k = 0; k < teI.length; k++) probs[teI[k]] = sigmoid(Xte[k].reduce((s, v, a) => s + v * wF[a], 0));
    }
    const posP = [], negP = [];
    let brier = 0, wins = 0;
    for (let i = 0; i < pool.length; i++) { brier += (y[i] - probs[i]) ** 2; (y[i] === 1 ? posP : negP).push(probs[i]); }
    for (const a of posP) for (const b of negP) wins += a > b ? 1 : a === b ? 0.5 : 0;
    const wFull = fitLR(buildX(pool, pool, y, true), y, 3.0), Xpre = buildX(preToken, pool, y, false);
    const preRates = new Map();
    for (let i = 0; i < preToken.length; i++) preRates.set(preToken[i].slug, sigmoid(Xpre[i].reduce((s, v, a) => s + v * wFull[a], 0)));
    const catMap = new Map();
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i].category || 'Other', e = catMap.get(c) || { category: c, total: 0, live: 0 };
      e.total++; if (y[i] === 1) e.live++; catMap.set(c, e);
    }
    const categoryRates = Array.from(catMap.values()).map((e) => ({ ...e, rate: e.total ? e.live / e.total : 0 }))
      .sort((a, b) => b.total - a.total || (a.category < b.category ? -1 : 1));
    return {
      n_pool: pool.length, n_live: posP.length,
      cv_auc: Number((posP.length && negP.length ? wins / (posP.length * negP.length) : 0.5).toFixed(3)),
      cv_brier: Number((brier / pool.length).toFixed(3)),
      weights: wFull.map((v) => Number(v.toFixed(3))), preRates, categoryRates,
      catRateLookup: Object.fromEntries(categoryRates.map((e) => [e.category, e])),
    };
  }

  function pickCheapestChain(chains) {
    const list = chains && chains.length ? chains : ['Ethereum'];
    let best = list[0], info = CHAIN_GAS[best] || [0.45, 2.0, 'L2'];
    for (const ch of list) { const cur = CHAIN_GAS[ch] || [0.45, 2.0, 'L2']; if (cur[0] < info[0]) { best = ch; info = cur; } }
    return { chain: best, tx: info[0], bridge: info[1], tier: info[2] };
  }

  function fmtUsd(v) {
    return v >= 1e9 ? `$${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M`
      : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${v.toFixed(0)}`;
  }

  /** Concrete chain-costed, timed farm plan + pro-rata dilution math (live-recomputable!). */
  function buildCostedFarmPlan(p, impliedValUsd, peerRate, depositUsd, circPoolPct) {
    const dep = depositUsd || 5000, poolPct = circPoolPct || 25;
    const ch = pickCheapestChain(p.chains), cat = p.category || 'Other';
    const [txs, slipBps, holdDays, setupMin, wkMin, weeks, yOff, s2B, s3B, s4B] = CAT_BP[cat] || [
      6, 14, 75, 20, 7, 10, 0.75, `Deposit into ${p.name}'s core ${cat.toLowerCase()} pool or vault`,
      'Run bi-weekly position checks and organic actions across 10 weekly snapshots',
      'Confirm withdrawal liquidity and contract audits before scaling above ticket',
    ];
    const gasUsd = Number((ch.bridge + txs * ch.tx).toFixed(2));
    const slipUsd = Number(((dep * slipBps) / 10000).toFixed(2));
    const oppUsd = Number((dep * 0.04 * (holdDays / 365) * (1 - yOff)).toFixed(2));
    const totalCostUsd = Number((gasUsd + slipUsd + oppUsd).toFixed(2));
    const activeHours = Number(((setupMin + wkMin * weeks + 15) / 60).toFixed(2));
    const shareFrac = dep / (Math.max(p.tvl_usd, 1) + dep);
    const grossEvUsd = Number((impliedValUsd * (poolPct / 100) * shareFrac * Math.max(0.15, peerRate)).toFixed(2));
    const netEvUsd = Number((grossEvUsd - totalCostUsd).toFixed(2));
    const netPerHour = Number((netEvUsd / Math.max(activeHours, 0.25)).toFixed(2));

    let verdict = 'Crowded / Watch', verdictCode = 'crowded';
    if ((p.live_siblings && p.live_siblings.length) || p.tier === 'sub_product') { verdict = 'Verify Parent'; verdictCode = 'verify'; }
    else if (netPerHour >= 30 && netEvUsd >= 50 && peerRate >= 0.40) { verdict = 'Prime Farm'; verdictCode = 'prime'; }
    else if (netPerHour >= 5 && netEvUsd > 0) { verdict = 'Selective'; verdictCode = 'selective'; }

    const route = p.chains.length > 1 ? `Route via ${ch.chain} (cheapest of ${p.chains.length} chains)` : `Operate natively on ${ch.chain}`;
    const warn = p.live_siblings && p.live_siblings.length ? ` First check sibling live token (${p.live_siblings[0]}).`
      : p.tier === 'sub_product' ? ' Off-watchlist above-$50M sub-product: confirm standalone token scope first.' : '';
    const c1 = Number((ch.bridge + ch.tx).toFixed(2)), c2 = Number((ch.tx * 2 + slipUsd * 0.5).toFixed(2));
    const c3 = Number((Math.max(0, txs - 4) * ch.tx).toFixed(2)), c5 = Number((ch.tx + slipUsd * 0.5).toFixed(2));
    const steps = [
      { title: `Bridge & Route (${ch.chain})`, cost_usd: c1, duration: `${setupMin} min`,
        text: `${route} with ${fmtUsd(dep)} (${(shareFrac * 10000).toFixed(3)} bps of ${fmtUsd(p.tvl_usd)} TVL). Bridge + approve ~$${c1.toFixed(2)}, ${setupMin} min.${warn}` },
      { title: `Core ${cat} Deployment`, cost_usd: c2, duration: '15 min',
        text: `${p.name} on ${ch.chain}: ${s2B} with ${fmtUsd(dep)}. Entry gas + spread ~$${c2.toFixed(2)}, 15 min.` },
      { title: `Multi-Epoch Cadence (${holdDays}d)`, cost_usd: c3, duration: `${wkMin}m/wk x ${weeks}w`,
        text: `${s3B}. Recurring gas ~$${c3.toFixed(2)}, ${wkMin} min/wk over ${weeks}w (${(wkMin * weeks / 60).toFixed(1)}h active).` },
      { title: 'Dilution & Risk Guardrail', cost_usd: oppUsd, duration: `${holdDays}d hold`,
        text: `${s4B}. Carry ~$${oppUsd.toFixed(2)} over ${holdDays}d; at ${poolPct}% circ-cap pool, peer-weighted gross ~$${grossEvUsd.toFixed(0)} vs $${totalCostUsd.toFixed(2)} cost.` },
      { title: 'Clean Exit & Claim Prep', cost_usd: c5, duration: '15 min',
        text: `Unwind ${p.name} on ${ch.chain} after ${holdDays}d or snapshot lock, keeping dust activity for follow-on seasons. Exit ~$${c5.toFixed(2)}, 15 min.` },
    ];
    return {
      chain: ch.chain, chain_tier: ch.tier, deposit_usd: dep, pool_pct: poolPct,
      gas_usd: gasUsd, slippage_usd: slipUsd, opp_cost_usd: oppUsd, total_cost_usd: totalCostUsd,
      active_hours: activeHours, hold_days: holdDays, share_pct: Number((shareFrac * 100).toFixed(5)),
      gross_ev_usd: grossEvUsd, net_ev_usd: netEvUsd, net_per_hour: netPerHour,
      verdict, verdict_code: verdictCode, steps, farm_steps: steps.map((s) => s.text),
    };
  }

  root.MeridianModel = {
    classifyUniverse, fitHuberValuation, predictValuation, fitCohortTokenRate,
    buildCostedFarmPlan, clamp, median, quantile, fmtUsd,
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
