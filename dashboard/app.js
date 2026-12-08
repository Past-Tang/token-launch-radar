// EPOCH Token Launch Radar — Interactive UI Controller (shares dashboard/model.js with main.ts)
(function () {
  'use strict';
  const D = window.__EPOCH_DATA__, M = window.EpochModel;
  if (!D || !M) return;

  const st = { view: 'radar', tier: 'all', verdict: 'all', category: '', chain: '', sort: 'rank', search: '', deposit: 5000, poolPct: 25, selectedSlug: null };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const usd = (v) => M.fmtUsd(Number(v) || 0);
  const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`);
  const age = (d) => (d == null ? 'n/a' : d >= 365 ? `${(d / 365).toFixed(1)}y` : `${d}d`);
  const vChip = (c) => (c === 'prime' ? 'chip-emerald' : c === 'selective' ? 'chip-amber' : c === 'verify' ? 'chip-plum' : 'chip-crimson');
  const tLbl = (t) => (t === 'watchlist' ? 'WATCHLIST' : t === 'sub_product' ? 'PARENT-LINKED' : 'EARLY <$50M');
  const tChip = (t) => (t === 'watchlist' ? 'chip-blue' : t === 'sub_product' ? 'chip-plum' : 'chip-slate');

  function recomputeFarms() {
    for (const r of D.rows) r.liveFarm = M.buildCostedFarmPlan(r, r.implied_value_usd, r.peer_rate, st.deposit, st.poolPct);
  }

  function getFilteredRows() {
    const q = st.search.trim().toLowerCase();
    const out = D.rows.filter((r) => {
      if (st.tier !== 'all' && r.tier !== st.tier) return false;
      if (st.verdict !== 'all' && r.liveFarm.verdict_code !== st.verdict) return false;
      if (st.category && r.category !== st.category) return false;
      if (st.chain && !r.chains.includes(st.chain)) return false;
      if (q && !`${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')} ${r.liveFarm.verdict}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const cmp = {
      rank: (a, b) => a.rank - b.rank,
      net_hr: (a, b) => b.liveFarm.net_per_hour - a.liveFarm.net_per_hour || a.rank - b.rank,
      tvl: (a, b) => b.tvl_usd - a.tvl_usd || a.rank - b.rank,
      chg7d: (a, b) => (b.change_7d ?? -999) - (a.change_7d ?? -999) || a.rank - b.rank,
      peer: (a, b) => b.peer_rate - a.peer_rate || a.rank - b.rank,
      age: (a, b) => (b.age_days ?? -1) - (a.age_days ?? -1) || a.rank - b.rank,
    }[st.sort] || ((a, b) => a.rank - b.rank);
    return out.sort(cmp);
  }

  const kpi = (l, b, c, m, s) => `<div class="kpi-card"><div class="kpi-label"><span>${l}</span><span class="chip ${c}">${b}</span></div><div class="kpi-main">${m}</div><div class="kpi-sub">${s}</div></div>`;

  function renderKpis(rows) {
    const c = D.counts, v = D.model.validation, coh = D.model.cohort;
    const pr = rows.filter((r) => r.liveFarm.verdict_code === 'prime').length;
    const se = rows.filter((r) => r.liveFarm.verdict_code === 'selective').length;
    const best = rows.length ? Math.max(...rows.map((r) => r.liveFarm.net_per_hour)) : 0;
    const gs = rows.map((r) => r.liveFarm.gas_usd).sort((a, b) => a - b), mG = gs.length ? gs[gs.length >> 1] : 0;
    $('kpiStrip').innerHTML = [
      kpi('Universe Accounting', '100% Watchlist', 'chip-blue', `${c.pre_total} <small>pre-token of ${c.total}</small>`,
        `<strong>${c.watchlist}/40</strong> WL &middot; <strong>${c.early}</strong> Early &middot; <strong>${c.sub_product}</strong> Sub &middot; <strong>${c.live_all}</strong> Live &middot; <strong>${c.excluded}</strong> Excl`),
      kpi('Held-Out Valuation Proof', '-40% WF Error', 'chip-emerald', `${v.huber_wf.med_factor}&times; <small>WF err (vs ${v.starter_wf.med_factor}&times; linear)</small>`,
        `5CV Med <strong>${v.huber_5cv.med_factor}&times;</strong> &middot; RMSE <strong>${v.huber_5cv.rmse}</strong> &middot; &beta;<sub>TVL</sub>=<strong>${D.model.beta[1].toFixed(2)}</strong> &middot; n=<strong>${v.n_comps}</strong>`),
      kpi('Peer Tokenization Odds', `5CV AUC ${coh.cv_auc}`, 'chip-blue', `Brier ${coh.cv_brier} <small>vs 0.247 base</small>`,
        `Lending <strong>74%</strong> &middot; DEXs <strong>67%</strong> &middot; Curators <strong>13%</strong> &middot; n=<strong>${coh.n_pool}</strong>`),
      kpi(`Farm Alpha (${usd(st.deposit)} · ${st.poolPct}% Pool)`, rows.length === D.rows.length ? 'Full Board' : 'Filtered', 'chip-emerald',
        `${pr} <small>Prime &middot; ${se} Selective</small>`,
        `Top net <strong>$${best.toFixed(0)}/hr</strong> &middot; Med gas <strong>$${mG.toFixed(2)}</strong> &middot; Rows <strong>${rows.length}</strong>`),
    ].join('');
  }

  function renderScatterSvg(rows) {
    const W = 680, H = 98, pL = 42, pR = 14, pT = 9, pB = 16;
    const x0 = Math.log10(5e6), x1 = Math.log10(1.2e10), y0 = Math.log10(4e5), y1 = Math.log10(3e9);
    const sx = (v) => pL + ((Math.log10(Math.max(v, 5e6)) - x0) / (x1 - x0)) * (W - pL - pR);
    const sy = (v) => H - pB - ((Math.log10(Math.max(v, 4e5)) - y0) / (y1 - y0)) * (H - pT - pB);
    let g = '';
    for (const [v, l] of [[1e6, '$1M'], [1e7, '$10M'], [1e8, '$100M'], [1e9, '$1B']]) { const y = sy(v).toFixed(1); g += `<line x1="${pL}" y1="${y}" x2="${W - pR}" y2="${y}" stroke="#ece7dc"/><text x="${pL - 5}" y="${+y + 3}" text-anchor="end" font-size="8.8" fill="#767f8e" font-family="Consolas,monospace">${l}</text>`; }
    for (const [v, l] of [[1e7, '$10M'], [1e8, '$100M'], [1e9, '$1B'], [1e10, '$10B']]) { const x = sx(v).toFixed(1); g += `<line x1="${x}" y1="${pT}" x2="${x}" y2="${H - pB}" stroke="#f2eee4"/><text x="${x}" y="${H - 3}" text-anchor="middle" font-size="8.8" fill="#767f8e" font-family="Consolas,monospace">${l}</text>`; }
    const b = D.model.beta, lin = [], hub = [];
    for (let k = 0; k <= 24; k++) { const t = 10 ** (x0 + (k / 24) * (x1 - x0)), lv = 0.25 * t, hv = Math.exp(b[0] + b[1] * Math.log(t / 50e6)); if (lv <= 3e9) lin.push(`${sx(t).toFixed(1)},${sy(lv).toFixed(1)}`); hub.push(`${sx(t).toFixed(1)},${sy(hv).toFixed(1)}`); }
    const cD = D.live_comps.map((c) => `<circle cx="${sx(c.tvl_usd).toFixed(1)}" cy="${sy(Math.min(2.8e9, Math.max(4.5e5, c.mcap_usd))).toFixed(1)}" r="2.3" fill="#94a3b8" fill-opacity=".56"/>`).join('');
    const rD = rows.slice(0, 28).map((r) => `<circle cx="${sx(r.tvl_usd).toFixed(1)}" cy="${sy(r.cond_value_usd).toFixed(1)}" r="3.1" fill="${r.liveFarm.verdict_code === 'prime' ? '#0b7a54' : r.on_watchlist ? '#1d4ed8' : '#b45309'}" stroke="#fff" stroke-width=".8"/>`).join('');
    const hY = sy(Math.exp(b[0] + b[1] * Math.log(8e9 / 50e6)));
    $('scatterWrap').innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}<polyline fill="none" stroke="#b42318" stroke-width="1.4" stroke-dasharray="4,3" points="${lin.join(' ')}"/><polyline fill="none" stroke="#1d4ed8" stroke-width="2" points="${hub.join(' ')}"/>${cD}${rD}<rect x="${W - 196}" y="${pT - 2}" width="182" height="12" rx="3" fill="#fff" fill-opacity=".9"/><text x="${W - pR - 4}" y="${pT + 7}" text-anchor="end" font-size="9" font-weight="700" fill="#b42318">0.25&times; TVL overvalues mega-TVL</text><rect x="${W - 106}" y="${(hY - 14).toFixed(1)}" width="92" height="11" rx="3" fill="#fff" fill-opacity=".9"/><text x="${W - pR - 4}" y="${(hY - 5).toFixed(1)}" text-anchor="end" font-size="9" font-weight="700" fill="#1d4ed8">Huber TVL^${b[1].toFixed(2)}</text></svg>`;
  }

  function renderSectorSvg() {
    const cats = D.model.cohort.top_categories.slice(0, 7), W = 520, H = 98, rH = 13.4, pL = 126, pR = 88, bW = W - pL - pR;
    $('sectorWrap').innerHTML = `<svg viewBox="0 0 ${W} ${H}">${cats.map((c, i) => {
      const y = 3 + i * rH, w = Math.max(4, c.rate * bW), col = c.rate >= 0.6 ? '#0b7a54' : c.rate >= 0.4 ? '#1d4ed8' : '#b45309';
      const nm = c.category === 'Onchain Capital Allocator' ? 'Capital Allocator' : c.category;
      return `<g><text x="${pL - 6}" y="${y + 8.5}" text-anchor="end" font-size="9.5" fill="#2c3340" font-weight="600">${esc(nm)}</text><rect x="${pL}" y="${y + 1.5}" width="${bW}" height="8.5" rx="2.5" fill="#efeae0"/><rect x="${pL}" y="${y + 1.5}" width="${w.toFixed(1)}" height="8.5" rx="2.5" fill="${col}"/><text x="${pL + bW + 6}" y="${y + 8.5}" font-size="9.3" font-family="Consolas,monospace" font-weight="700" fill="#16181d">${Math.round(c.rate * 100)}% (${c.live}/${c.total})</text></g>`;
    }).join('')}</svg>`;
  }

  function renderPills() {
    const c = D.counts, vc = { prime: 0, selective: 0, crowded: 0, verify: 0 };
    for (const r of D.rows) vc[r.liveFarm.verdict_code]++;
    $('tierPills').innerHTML = [['all', `All (${c.pre_total})`], ['watchlist', `Watchlist (${c.watchlist})`], ['early', `Early <$50M (${c.early})`], ['sub_product', `Sub-Product (${c.sub_product})`]]
      .map(([k, l]) => `<button type="button" class="pill ${st.tier === k ? 'active' : ''}" data-tier="${k}">${l}</button>`).join('');
    $('verdictPills').innerHTML = [['all', 'All Verdicts', 'active'], ['prime', `Prime (${vc.prime})`, 'active-emerald'], ['selective', `Selective (${vc.selective})`, 'active-amber'], ['crowded', `Crowded (${vc.crowded})`, 'active-crimson'], ['verify', `Verify Parent (${vc.verify})`, 'active-plum']]
      .map(([k, l, cls]) => `<button type="button" class="pill ${st.verdict === k ? cls : ''}" data-verdict="${k}">${l}</button>`).join('');
  }

  function renderFilterStatus(rows) {
    const sL = { rank: 'Implied Value', net_hr: 'Farm Net $/hr', tvl: 'TVL', chg7d: '7d Growth', peer: 'Peer Rate', age: 'Age' }[st.sort];
    if (st.selectedSlug) {
      const sel = D.rows.find((x) => x.slug === st.selectedSlug);
      $('filterStatus').innerHTML = `<div class="filter-tags"><button type="button" class="btn-ghost" id="backBoardBtn">&larr; Show Charts &amp; Full Filters</button><span class="active-tag">Inspecting #${sel ? sel.rank : ''} ${esc(sel ? sel.name : '')}</span></div><div>Showing <strong>${rows.length}</strong> rows sorted by <strong>${sL}</strong> &middot; Live economics at ${usd(st.deposit)} / ${st.poolPct}% pool</div>`;
      $('backBoardBtn').addEventListener('click', () => { st.selectedSlug = null; renderAll(); });
      return;
    }
    const tags = [];
    if (st.tier !== 'all') tags.push(`Tier: ${tLbl(st.tier)}`);
    if (st.verdict !== 'all') tags.push(`Verdict: ${st.verdict.toUpperCase()}`);
    if (st.category) tags.push(`Category: ${st.category}`);
    if (st.chain) tags.push(`Chain: ${st.chain}`);
    if (st.search.trim()) tags.push(`Query: "${st.search.trim()}"`);
    $('filterStatus').innerHTML = `<div class="filter-tags"><span>Showing <strong>${rows.length}</strong> of ${D.rows.length} pre-token protocols</span>${tags.length ? tags.map((t) => `<span class="active-tag">${esc(t)}</span>`).join('') : '<span class="active-tag">Full 198 pre-token universe</span>'}</div><div>Sorted by <strong>${sL}</strong> &middot; Click any row for 2-stage model &amp; 5-step costed farm plan</div>`;
  }

  function renderTable(rows) {
    const lMax = Math.log10(Math.max(...D.rows.map((r) => r.val_p90), 1)), pos = (v) => Math.max(0, Math.min(100, ((Math.log10(Math.max(v, 1e6)) - 6) / (lMax - 6)) * 100));
    $('radarBody').innerHTML = rows.map((r) => {
      const f = r.liveFarm, p10 = pos(r.val_p10), p90 = pos(r.val_p90), pm = pos(r.implied_value_usd);
      const cC = r.change_7d == null ? '' : r.change_7d >= 0 ? 'pos' : 'neg', nC = f.net_per_hour >= 25 ? 'pos' : f.net_per_hour < 0 ? 'neg' : '';
      return `<tr class="${r.slug === st.selectedSlug ? 'selected' : ''}" data-slug="${esc(r.slug)}">` +
        `<td class="col-rank"><span class="rank-num">#${r.rank}</span><span class="rank-band">#${r.rank_low}&ndash;${r.rank_high}</span></td>` +
        `<td class="col-proto"><div class="proto-name">${esc(r.name)} <span class="chip ${tChip(r.tier)}">${tLbl(r.tier)}</span>${r.live_siblings.length ? ' <span class="chip chip-crimson">Sibling</span>' : ''}</div><div class="proto-meta">${esc(r.category)} &middot; ${r.chains.length}ch</div></td>` +
        `<td class="col-num"><span class="mono-strong">${usd(r.tvl_usd)}</span><span class="mono-sub ${cC}">${pct(r.change_7d)}</span></td>` +
        `<td class="col-num hide-narrow"><span class="mono-strong">${age(r.age_days)}</span><span class="mono-sub">${esc(r.listed_at || 'n/a')}</span></td>` +
        `<td class="col-val"><span class="mono-strong">${usd(r.implied_value_usd)}</span><span class="mono-sub">If live ${usd(r.cond_value_usd)} &times; ${Math.round(r.peer_rate * 100)}%</span><div class="band-bar"><div class="band-span" style="left:${p10.toFixed(1)}%;width:${Math.max(3, p90 - p10).toFixed(1)}%"></div><div class="band-dot" style="left:${pm.toFixed(1)}%"></div></div></td>` +
        `<td class="col-num hide-narrow"><span class="mono-strong">${Math.round(r.peer_rate * 100)}%</span><span class="mono-sub">Cat ${Math.round(r.cat_peer_rate * 100)}%</span></td>` +
        `<td class="col-chain hide-narrow"><span class="mono-strong">${esc(f.chain)}</span><span class="mono-sub">$${f.total_cost_usd.toFixed(2)} &middot; ${f.active_hours}h</span></td>` +
        `<td class="col-verdict"><span class="chip ${vChip(f.verdict_code)}">${esc(f.verdict)}</span><span class="mono-sub ${nC}">${f.net_per_hour >= 0 ? '+' : ''}$${f.net_per_hour.toFixed(1)}/hr</span></td></tr>`;
    }).join('');
  }

  function renderDetail() {
    const stage = $('boardStage'), drawer = $('detailDrawer'), open = Boolean(st.selectedSlug);
    $('chartsRow').classList.toggle('hidden', open); $('toolbarBar').classList.toggle('hidden', open);
    if (!open) { stage.classList.remove('with-detail'); drawer.classList.add('hidden'); return; }
    const r = D.rows.find((x) => x.slug === st.selectedSlug); if (!r) return;
    stage.classList.add('with-detail'); drawer.classList.remove('hidden');
    const f = r.liveFarm, fac = r.factors, oc = r.odds_contrib || {}, sgn = (x) => `${x >= 0 ? '+' : ''}${Number(x || 0).toFixed(2)}`;
    const eC = f.verdict_code === 'prime' ? '' : f.verdict_code === 'selective' ? 'warn' : 'bad';
    const chTxt = r.chains.slice(0, 5).join(', ') + (r.chains.length > 5 ? ` +${r.chains.length - 5}` : '');
    const fp = (l, v) => `<div class="factor-pill"><span>${l}</span><strong>${v}</strong></div>`;
    const ec = (l, v, c) => `<div class="econ-cell"><span>${l}</span><strong class="${c || ''}">${v}</strong></div>`;
    $('detailContent').innerHTML = `<div class="detail-head"><div><h2 class="detail-title">#${r.rank} ${esc(r.name)} <span class="chip ${tChip(r.tier)}">${tLbl(r.tier)}</span> <span class="chip ${vChip(f.verdict_code)}">${esc(f.verdict)}</span></h2><div class="detail-sub">${esc(r.category)} &middot; TVL ${usd(r.tvl_usd)} (${pct(r.change_7d)} 7d) &middot; Age ${age(r.age_days)} &middot; Chains: ${esc(chTxt)}</div></div><button type="button" class="close-btn" id="closeDetailBtn">Close &times;</button></div><div class="detail-body"><div class="detail-grid-2"><div class="d-box"><h3><span>Two-Stage Implied Value (EV)</span><span class="chip chip-blue">Rank #${r.rank_low}&ndash;#${r.rank_high}</span></h3><div class="val-hero">${usd(r.implied_value_usd)} <span class="val-band-text" style="display:inline">= ${usd(r.cond_value_usd)} &times; ${Math.round(r.peer_rate * 100)}%</span></div><div class="val-band-text">Bootstrap P10&ndash;P90: ${usd(r.val_p10)} &ndash; ${usd(r.val_p90)} &middot; Cond/TVL ${(r.mcap_tvl_ratio * 100).toFixed(1)}%</div><div class="factor-list">${fp('1: $50M Base', usd(fac.anchor_usd))}${fp('1: TVL^0.41', `&times;${fac.tvl_mult.toFixed(2)}`)}${fp('1: Chain Focus', `&times;${fac.chain_mult.toFixed(2)}`)}${fp('2: Age Logit', sgn(oc.age))}${fp('2: 7d Flow', sgn(oc.flow7d))}${fp('2: Cat+Chains', sgn((oc.cat || 0) + (oc.chains || 0)))}</div></div><div class="d-box"><h3><span>Nearest Live Comparables</span><span class="chip chip-slate">Peer ${Math.round(r.peer_rate * 100)}%</span></h3><table class="mini-table"><thead><tr><th>Live Peer</th><th class="r">TVL</th><th class="r">MCap</th><th class="r">Ratio</th></tr></thead><tbody>${r.nearest_comps.map((c) => `<tr><td><strong>${esc(c.name)}</strong> <span class="mono-sub">${esc(c.category)}</span></td><td class="r">${usd(c.tvl_usd)}</td><td class="r">${usd(c.mcap_usd)}</td><td class="r">${(c.ratio * 100).toFixed(1)}%</td></tr>`).join('')}</tbody></table><div class="val-band-text" style="margin-top:4px">Sector cohort: ${r.cat_peer_live}/${r.cat_peer_total} (${Math.round(r.cat_peer_rate * 100)}%) live peers</div></div></div><div class="econ-bar ${eC}">${ec('Ticket / Route', `${usd(f.deposit_usd)} ${esc(f.chain)}`)}${ec('Pro-Rata Share', `${(f.share_pct * 100).toFixed(3)} bps`)}${ec('Peer-Wtd Gross', `$${f.gross_ev_usd.toFixed(0)}`)}${ec('Total Friction', `$${f.total_cost_usd.toFixed(2)} (${f.active_hours}h)`)}${ec('Net $/Hour', `${f.net_per_hour >= 0 ? '+' : ''}$${f.net_per_hour.toFixed(2)}/hr`, f.net_per_hour >= 0 ? 'pos' : 'neg')}</div><div class="d-box"><h3><span>Concrete Costed 5-Step Farm Plan (${f.hold_days}d)</span><span>Gas $${f.gas_usd.toFixed(2)} &middot; Slip $${f.slippage_usd.toFixed(2)} &middot; Carry $${f.opp_cost_usd.toFixed(2)}</span></h3><div class="steps-list">${f.steps.map((s, i) => `<div class="step-item"><div class="step-num">${i + 1}</div><div><div class="step-title">${esc(s.title)}</div><div class="step-text">${esc(s.text)}</div></div><div class="step-cost"><strong>$${s.cost_usd.toFixed(2)}</strong><span>${esc(s.duration)}</span></div></div>`).join('')}</div></div></div>`;
    $('closeDetailBtn').addEventListener('click', () => { st.selectedSlug = null; renderAll(); });
  }

  function renderCompsAndAudit() {
    $('scaleTierPills').innerHTML = D.model.scale_tiers.map((t) => `<div class="tier-mini"><span>TVL ${esc(t.label)} (n=${t.n})</span><strong>Med ${(t.med_ratio * 100).toFixed(1)}% &middot; ${usd(t.med_mcap)}</strong></div>`).join('');
    $('compsBody').innerHTML = D.live_comps.map((c, i) => `<tr><td class="mono-sub">${i + 1}</td><td><strong>${esc(c.name)}</strong> <span class="chip chip-slate">${esc(c.symbol)}</span></td><td>${esc(c.category)}</td><td class="col-num mono-strong">${usd(c.tvl_usd)}</td><td class="col-num mono-strong">${usd(c.mcap_usd)}</td><td class="col-num mono-sub">${(c.ratio * 100).toFixed(1)}%</td><td class="col-num mono-sub">${usd(c.model_pred)}</td><td class="col-num ${c.change_7d >= 0 ? 'pos' : 'neg'}">${pct(c.change_7d)}</td></tr>`).join('');
    const v = D.model.validation, b = D.model.beta, c = D.counts, ex = Object.entries(D.excl_counts).sort((a, d) => d[1] - a[1]);
    const ab = (v.ablation || []).map((a) => `<tr><td>${a.kept ? '<strong>' : ''}${esc(a.label)}${a.kept ? '</strong>' : ''}</td><td class="r ${a.kept ? 'pos' : ''}">${a.cv5.rmse}</td><td class="r ${a.kept ? 'pos' : ''}">${a.cv5.med_factor}&times;</td><td class="r ${a.kept ? 'pos' : ''}">${a.wf.rmse}</td><td class="r ${a.kept ? 'pos' : ''}">${a.wf.med_factor}&times;</td></tr>`).join('');
    $('auditContent').innerHTML = `<div class="audit-card"><h2>1. Held-Out Feature Ablation Proof (n=${v.n_comps} Live Comps)</h2><p>Evaluated by <code>runHeldOutAblation()</code> &amp; <code>fitHuberSizeCurve()</code> (walk-forward oldest ${v.wf_train} &rarr; newest ${v.wf_test}). 7d flow &amp; age are moved to Stage 2 <code>fitPeerTokenOdds()</code> (5CV AUC ${D.model.cohort.cv_auc}, Brier ${D.model.cohort.cv_brier}).</p><table class="mini-table"><thead><tr><th>Specification</th><th class="r">5CV RMSE</th><th class="r">5CV Med</th><th class="r">WF RMSE</th><th class="r">WF Med</th></tr></thead><tbody>${ab}</tbody></table><p style="margin-top:7px">Stage 1 Huber: <code>&beta;0=${b[0]}</code>, <code>&beta;_TVL=${b[1]}</code>, <code>&beta;_ch=${b[2]}</code>.</p></div><div class="audit-card"><h2>2. Complete 758-Protocol Universe Accounting</h2><p>Partitioned by <code>classifyUniverse()</code>: ${c.live_all} live + ${c.excluded} excluded + ${c.pre_total} ranked (${c.watchlist} watchlist + ${c.sub_product} sub-product + ${c.early} early) = <strong>${c.total}</strong>.</p><table class="mini-table"><thead><tr><th>Excluded Pre-Token Rule</th><th class="r">Count</th></tr></thead><tbody>${ex.map(([k, n]) => `<tr><td>${esc(k)}</td><td class="r">${n}</td></tr>`).join('')}</tbody></table></div>`;
  }

  function renderAll() {
    recomputeFarms();
    const rows = getFilteredRows();
    renderKpis(rows); renderPills(); renderFilterStatus(rows);
    if (!st.selectedSlug) renderScatterSvg(rows);
    renderTable(rows); renderDetail();
  }

  function init() {
    $('metaSub').textContent = `DefiLlama ${D.as_of} · Huber TVL^${D.model.beta[1].toFixed(2)} (WF ${D.model.validation.huber_wf.med_factor}x) × Peer Odds (AUC ${D.model.cohort.cv_auc}) · ${D.counts.watchlist}/40 WL + ${D.counts.early} early`;
    $('cntRadar').textContent = String(D.counts.pre_total); $('cntComps').textContent = String(D.counts.comparables);
    $('cntAudit').textContent = String(D.counts.total); $('footDate').textContent = D.as_of;
    $('cvBadge').textContent = `WF ${D.model.validation.huber_wf.med_factor}x vs ${D.model.validation.starter_wf.med_factor}x`;
    $('aucBadge').textContent = String(D.model.cohort.cv_auc);
    $('catFilter').innerHTML = '<option value="">All Categories</option>' + [...new Set(D.rows.map((r) => r.category))].sort().map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('chainFilter').innerHTML = '<option value="">All Chains</option>' + [...new Set(D.rows.flatMap((r) => r.chains))].sort().map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    renderSectorSvg(); renderCompsAndAudit();

    const p = new URLSearchParams(window.location.search);
    if (p.get('tier')) st.tier = p.get('tier');
    if (p.get('verdict')) st.verdict = p.get('verdict');
    if (p.get('sort')) { st.sort = p.get('sort'); $('sortSelect').value = st.sort; }
    if (p.get('select')) st.selectedSlug = p.get('select');
    if (p.get('deposit')) { st.deposit = Number(p.get('deposit')) || 5000; $('depositSelect').value = String(st.deposit); }
    document.querySelectorAll('.tab').forEach((btn) => btn.addEventListener('click', () => {
      st.view = btn.dataset.view;
      document.querySelectorAll('.tab').forEach((b) => { b.classList.toggle('active', b === btn); b.setAttribute('aria-selected', String(b === btn)); });
      ['radar', 'comps', 'audit'].forEach((v) => $(`view${v[0].toUpperCase()}${v.slice(1)}`).classList.toggle('hidden', st.view !== v));
    }));
    const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
    [['tierPills','click',e=>{const b=e.target.closest('button[data-tier]');if(b){st.tier=b.dataset.tier;renderAll();}}],
     ['verdictPills','click',e=>{const b=e.target.closest('button[data-verdict]');if(b){st.verdict=b.dataset.verdict;renderAll();}}],
     ['catFilter','change',e=>{st.category=e.target.value;renderAll();}],['chainFilter','change',e=>{st.chain=e.target.value;renderAll();}],
     ['sortSelect','change',e=>{st.sort=e.target.value;renderAll();}],['searchInput','input',e=>{st.search=e.target.value;renderAll();}],
     ['depositSelect','change',e=>{st.deposit=+e.target.value;renderAll();}],['poolSelect','change',e=>{st.poolPct=+e.target.value;renderAll();}],
     ['resetBtn','click',()=>{Object.assign(st,{tier:'all',verdict:'all',category:'',chain:'',sort:'rank',search:''});['catFilter','chainFilter','searchInput'].forEach(k=>$(k).value='');$('sortSelect').value='rank';renderAll();}],
     ['radarBody','click',e=>{const tr=e.target.closest('tr[data-slug]');if(tr){st.selectedSlug=tr.dataset.slug===st.selectedSlug?null:tr.dataset.slug;renderAll();}}]]
      .forEach(([id, ev, fn]) => on(id, ev, fn));
    $('radarTable').querySelector('thead').addEventListener('click', (e) => { const th = e.target.closest('th[data-sort]'); if (th) { st.sort = th.dataset.sort; $('sortSelect').value = st.sort; renderAll(); } });
    renderAll();
  }
  init();
})();
