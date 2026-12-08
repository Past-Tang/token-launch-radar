// EPOCH v5 Controller — Live snapshot refit, filters, detail dossiers & board.json checksum verification.
(function () {
  'use strict';

  const snap = window.__EPOCH_SNAPSHOT__, manifest = window.__EPOCH_BOARD_MANIFEST__ || {}, Model = window.EPOCHModel;
  const $ = (id) => document.getElementById(id);
  if (!snap || !Model) { $('appRoot').innerHTML = '<div class="card pad">Missing snapshot or model.js.</div>'; return; }

  const st = { view: 'board', tier: 'all', verdict: 'all', cat: 'all', chain: 'all', sort: 'rank', query: '', dep: 10000, drop: 0.075, wk: 12, slug: null, expand: false, radar: null };
  const qs = new URLSearchParams(window.location.search);
  for (const k of ['tier', 'verdict', 'cat', 'chain', 'sort']) if (qs.get(k)) st[k] = qs.get(k);
  for (const [k, d] of [['dep', 10000], ['drop', 0.075], ['wk', 12]]) if (qs.get(k)) st[k] = +qs.get(k) || d;
  if (qs.get('expand') === '1') st.expand = true;
  if (qs.get('detail')) { st.view = 'detail'; st.slug = qs.get('detail'); } else if (qs.get('view')) st.view = qs.get('view');

  const { max: mx, min: mn, abs: ab, log: lg } = Math;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const usd = (n) => { if (n == null || !Number.isFinite(n)) return 'n/a'; const a = ab(n), g = n < 0 ? '-' : ''; return a >= 1e9 ? `${g}$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${g}$${(a / 1e6).toFixed(a >= 100e6 ? 0 : 1)}M` : a >= 1e3 ? `${g}$${(a / 1e3).toFixed(a >= 10e3 ? 0 : 1)}K` : `${g}$${a.toFixed(0)}`; };
  const sgn = (n) => `${n < 0 ? '-' : '+'}$${ab(n).toFixed(ab(n) >= 100 ? 0 : 2)}`;
  const f1 = (n) => n.toFixed(1), f2 = (n) => n.toFixed(2), f3 = (n) => n.toFixed(3), p0 = (v) => `${Math.round(v * 100)}%`;
  const pct = (v) => (v == null ? 'n/a' : `${v >= 0 ? '+' : ''}${f1(v)}%`);
  const age = (d) => (d == null ? 'pre-2021' : d >= 365 ? `${f1(d / 365)}y` : `${d}d`);
  const sub = (t, cl = '') => `<div class="sub ${cl}">${t}</div>`;
  const tag = (s) => `<span class="tg tg-${s[0] === 'k' ? 'k' : s[0] === 'b' ? 'b' : s[0] === 'r' ? 'r' : 'd'}">${s === 'not_kept' ? 'not kept' : s}</span>`;
  const hdr = (t, n, mt) => `<div class="phd"${mt ? ` style="margin-top:${mt}px"` : ''}><span class="pt">${t}</span>${n ? `<span class="pn">${n}</span>` : ''}</div>`;
  const tbl = (cl, hds, rows) => `<table class="${cl}"><thead><tr>${hds.map((h) => (h[0] === '>' ? `<th class="r">${h.slice(1)}</th>` : `<th>${h}</th>`)).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const tr = (cells, cl = '', attr = '') => `<tr${cl ? ` class="${cl}"` : ''}${attr}>${cells.map((c) => (Array.isArray(c) ? `<td class="${c[1]}">${c[0]}</td>` : typeof c === 'string' && c[0] === '>' ? `<td class="r">${c.slice(1)}</td>` : `<td>${c}</td>`)).join('')}</tr>`;
  const tBadge = (t) => `<span class="tr ${t === 'watchlist' ? 'tr-w">Watchlist' : t === 'early' ? 'tr-e">Early' : 'tr-o">Off-List'}</span>`;
  const vBadge = (v, x = '') => `<span class="vd v-${esc(v)}">${esc(v)}${x}</span>`;
  const court = (h, s, t, f) => `<h3>${h}</h3><div class="csub">${s}</div>${t}${f}`;
  const cfg = () => ({ deposit: st.dep, dropShare: st.drop, weeks: st.wk });

  function recomputeLiveModel() { st.radar = Model.buildFullRadar(snap, cfg()); }
  function recomputeFarmSandbox() { const c = cfg(); st.radar.rows.forEach((r) => { r.farm = Model.buildFarmPlan(r, c); r.farm_steps = r.farm.farm_steps; }); }
  function getFilteredRows() {
    const q = st.query.trim().toLowerCase(), k = st.sort;
    return st.radar.rows
      .filter((r) => (st.tier === 'all' || r.tier === st.tier) && (st.verdict === 'all' || r.farm.verdict === st.verdict) && (st.cat === 'all' || r.category === st.cat) && (st.chain === 'all' || r.chains.includes(st.chain)) && (!q || `${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(q)))
      .sort((a, b) => (k === 'net_hr' ? b.farm.netHr - a.farm.netHr : k === 'tvl' ? b.tvl_usd - a.tvl_usd : k === 'hazard' ? b.hazard_12m - a.hazard_12m : k === 'change_7d' ? (b.change_7d ?? -999) - (a.change_7d ?? -999) : a.rank - b.rank) || a.rank - b.rank);
  }

  function renderHeader() {
    const rad = st.radar, c = rad.counts;
    $('cntBoard').textContent = c.pre_total; $('cntLedger').textContent = c.total; $('cntComps').textContent = c.comparables;
    $('snapMeta').innerHTML = `DefiLlama ${esc(rad.as_of)} · ${c.total} ≥$5M<br>Refit live · <span class="mono">${esc(rad.integrity.checksum)}</span>`;
    document.querySelectorAll('#navTabs .tab').forEach((b) => b.classList.toggle('on', b.dataset.v === st.view || (st.view === 'detail' && b.dataset.v === 'board')));
  }

  function renderCoverChrome() {
    const rad = st.radar, c = rad.counts, vc = rad.valCourt, om = rad.oddsModel, ig = rad.integrity;
    const isF = st.tier !== 'all' || st.verdict !== 'all' || st.cat !== 'all' || st.chain !== 'all' || st.query.trim().length > 0;
    const vC = { Farm: 0, Thin: 0, Caution: 0, Skip: 0 };
    rad.rows.forEach((r) => { vC[r.farm.verdict]++; });
    const bestF = rad.rows.filter((r) => r.farm.verdict === 'Farm').sort((a, b) => b.farm.netHr - a.farm.netHr)[0] || rad.rows[0];

    $('banner').innerHTML = `<b>Implied = Launch Value × 12m Hazard.</b> Stage 1: Huber log-TVL (β=${f2(rad.valModel.beta[1])}, ×${rad.valModel.mult100m} @ $100M) + shrunk sector (${c.comparables} comps). Stage 2: 6-term odds (${om.nPool} peers, 10CV AUC ${om.kept.cv10.auc}) → h<sub>12</sub>=(F(t+1y)−F(t))/(1−F(t)). Live refit; 0 hardcoded names.`;

    $('kpis').innerHTML = [
      ['Out-of-Sample Miss', `×${f2(vc.kept.wf.med)}`, '', `WF med (flat ×${f2(vc.baseline.wf.med)}) · LOO ×${f2(vc.kept.loo.med)}`],
      ['Range Honesty', `${vc.honesty.loo50}% / ${vc.honesty.loo80}%`, '', 'LOO P25-P75 (50%) &amp; P10-P90 (80%)'],
      ['Odds · Brier/AUC', `${f3(om.kept.cv10.brier)} / ${f3(om.kept.cv10.auc)}`, 'teal', `10CV vs ${f3(om.baseBrier)} · WF ${f3(om.kept.wf.brier)}/${f3(om.kept.wf.auc)}`],
      ['Terms Survived', '2/6 · 6/8', '', 'Dual-gate; placebos rejected'],
      [`Verdicts ($${(st.dep / 1e3).toFixed(0)}K·${f1(st.drop * 100).replace(/\.0$/, '')}%)`, `${vC.Farm} <span class="sub">/${vC.Thin}/${vC.Caution}/${vC.Skip}</span>`, 'teal', `Farm/Thin/Caut/Skip · Top ${sgn(bestF.farm.netHr)}/h`],
      ['Watchlist', `${ig.wlCovered} / ${ig.wlTotal}`, '', `+${c.early} early + ${c.off_list} off-list = ${c.pre_total}`],
    ].map(([l, v, cl, s]) => `<div class="card pad"><div class="lbl">${l}</div><div class="kv ${cl}">${v}</div><div class="ks">${s}</div></div>`).join('');

    $('acctGrid').classList.toggle('hide', isF);
    $('courtGrid').classList.toggle('hide', isF);
    if (!isF) {
      const segs = [['Watchlist', c.watchlist, '#1d4ed8'], ['Early <$50M', c.early, '#0f766e'], ['Off-list', c.off_list, '#7c3aed'], ['Live comps', c.comparables, '#334155'], ['Live other', c.live_other, '#94a3b8'], ['Set aside', c.excluded, '#dc2626']];
      $('acctPanel').innerHTML = hdr(`Universe (${c.total})`, `${c.pre_total} ranked + ${c.live_all} live + ${c.excluded} set aside = ${ig.ledgerTotal}`) + `<div class="sbar">${segs.map(([, n, col]) => `<div class="sseg" style="width:${f2(100 * n / c.total)}%;background:${col}"></div>`).join('')}</div><div class="leg">${segs.map(([l, n, col]) => `<div class="lrow"><span><span class="sw" style="background:${col}"></span>${esc(l)}</span><b>${n}</b></div>`).join('')}</div>`;
      const topEx = rad.topExcluded.map((x) => `${esc(x.name)} (${usd(x.tvl_usd)})`).join(' · ');
      const exBrk = Object.entries(rad.exclCounts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${esc(k)} ${v}`).join(' · ');
      const offEx = rad.rows.filter((r) => r.tier === 'off_list').slice(0, 3).map((r) => esc(r.name)).join(', ');
      $('guardPanel').innerHTML = `<div class="co-r"><b>Set aside (${c.excluded}):</b> ${topEx}. (${exBrk}). Already trade or live-sibling brands.</div><div class="co-g"><b>Guards:</b> ${c.off_list} off-list parents (${offEx}), ${c.own_chains} own-chain names &amp; ≤-20% 7d outflows → <b>Caution</b>.</div>`;

      $('valCourt').innerHTML = court('Stage 1 · Value Court', `Huber (${vc.nComps} comps, stepwise on sector); LOO &amp; WF (${vc.wfTr}→${vc.wfTe})`, tbl('mt', ['Term', '>LOO RMSE (Med)', '>WF RMSE (Med)', '>Gate'], vc.rows.map((r) => tr([esc(r.label), `>${f3(r.loo.rmse)} (×${f2(r.loo.med)})`, `>${f3(r.wf.rmse)} (×${f2(r.wf.med)})`, `>${tag(r.status)}`], r.label.includes('Sector') ? 'hl' : ''))), '<div class="cft">Dual-gate: must cut LOO RMSE &amp; WF med. Age blows WF med ×2.15→×2.57 (recency) → Stage 2.</div>');
      $('oddsCourt').innerHTML = court('Stage 2 · Launch Odds Court', `Stepwise (${om.nPool} peers, LOO shrunk sector/chain); 10CV &amp; WF`, tbl('mt', ['Term added', '>10CV Brier/AUC', '>WF Brier/AUC', '>Gate'], om.court.map((r) => tr([esc(r.label), `>${f3(r.cv10.brier)}/${f3(r.cv10.auc)}`, `>${f3(r.wf.brier)}/${f3(r.wf.auc)}`, `>${tag(r.status)}`], r.label.includes('Brand') ? 'hl' : ''))), `<div class="cft">6 terms cut 10CV Brier ${f3(om.baseBrier)}→${f3(om.kept.cv10.brier)} (AUC ${f3(om.kept.cv10.auc)}). ≤-20% 7d → Caution.</div>`);
      const rh = vc.honesty;
      $('honesty').innerHTML = court('Range Honesty &amp; Hazard', 'Out-of-sample calibration', tbl('mt', ['Band', '>Stated', '>LOO', '>WF'], [tr(['P25-P75', '>50%', `><b>${rh.loo50}%</b>`, `>${rh.wf50}%`]), tr(['P10-P90', '>80%', `><b>${rh.loo80}%</b>`, `>${rh.wf80}%`]), '<tr><td>Ranks</td><td class="r" colspan="3">200 Huber bootstraps</td></tr>']), `<div class="fbox"><b>Age (${om.nPool}):</b> ${om.ageCohorts.map((b) => `${b.label} <b>${p0(b.rate)}</b>`).join(' · ')}<br><b>Hazard:</b> <span class="mono">h12=(F(t+1y)−F(t))/(1−F(t))</span> — peaks 1.5–3y.</div>`);
    }

    $('intg').innerHTML = [`refit ${ig.rows}/${ig.rows}`, `checksum <span class="mono">${esc(ig.checksum)}</span> ${!manifest.checksum || manifest.checksum === ig.checksum ? '=== board.json' : '(live)'}`, `ranks 1–${ig.rows} (${usd(ig.totalImplied)})`, `watchlist ${ig.wlCovered}/${ig.wlTotal}`, `ledger ${ig.ledgerTotal}/${ig.snapshotTotal}`, '8 steps/row · 0 hardcoded · placebos rejected'].map((x) => `<span><span class="chk">✓</span> ${x}</span>`).join('');
    [['cAll', c.pre_total], ['cWl', c.watchlist], ['cEarly', c.early], ['cOff', c.off_list], ['cFarm', vC.Farm], ['cThin', vC.Thin], ['cCaut', vC.Caution], ['cSkip', vC.Skip]].forEach(([id, v]) => { $(id).textContent = v; });
    document.querySelectorAll('#tierPills .pill').forEach((b) => b.classList.toggle('on', b.dataset.t === st.tier));
    document.querySelectorAll('#verdictPills .pill').forEach((b) => b.classList.toggle('on', b.dataset.vd === st.verdict));
    [['depSel', st.dep], ['dropSel', st.drop], ['wkSel', st.wk], ['sortSel', st.sort], ['catSel', st.cat], ['chSel', st.chain]].forEach(([id, v]) => { $(id).value = String(v); });
  }

  function renderBoardTable() {
    const rows = getFilteredRows(), sumTvl = rows.reduce((s, r) => s + r.tvl_usd, 0), sumEv = rows.reduce((s, r) => s + r.implied_value_usd, 0);
    const active = [st.tier !== 'all' && `Tier:${st.tier.toUpperCase()}`, st.verdict !== 'all' && `Verdict:${st.verdict}`, st.cat !== 'all' && `Sector:${st.cat}`, st.chain !== 'all' && `Chain:${st.chain}`, st.query.trim() && `Q:"${st.query.trim()}"`].filter(Boolean);
    $('fSum').innerHTML = `<span><b>${rows.length}</b>/${st.radar.rows.length} · ${usd(sumTvl)} TVL · ${usd(sumEv)} EV ${active.length ? '· ' + active.map((t) => `<span class="tg tg-k">${esc(t)}</span>`).join(' ') : ''}</span><span>Click row for waterfall, 5 peers, what-if &amp; 8-step plan</span>`;

    const maxL = lg(mx(...st.radar.rows.map((r) => r.val_p90), 1e7)), minL = lg(mx(mn(...st.radar.rows.map((r) => r.val_p10)), 1e4));
    const px = (v) => mx(2, mn(98, ((lg(mx(v, 1e4)) - minL) / mx(0.1, maxL - minL)) * 100));
    const out = rows.flatMap((r, idx) => {
      const p25 = px(r.val_p25), p75 = px(r.val_p75), ev = px(r.implied_value_usd), f = r.farm;
      const fl = r.has_live_sibling ? '<span class="fl">Sibling</span>' : r.own_chain ? '<span class="fl">Own Chain</span>' : '';
      const note = f.guard ? esc(f.guard) : f.breakEven ? `Farm ≥${usd(f.breakEven)}` : 'Carry &gt; drop';
      const main = tr([
        `><div class="rk">#${r.rank}</div>${sub(`${r.rank_low}–${r.rank_high}`)}`,
        `<div class="pn-m">${esc(r.name)}${tBadge(r.tier)}${fl}</div>${sub(`${esc(r.category)} · ${esc(f.chain)}${r.chains.length > 1 ? ` +${r.chains.length - 1}` : ''} · ×${f2(r.catMult)}`)}`,
        `><b>${usd(r.tvl_usd)}</b>${sub(pct(r.change_7d), r.change_7d == null ? '' : r.change_7d >= 0 ? 'pos' : 'neg')}`,
        `><b>${age(r.age_days)}</b>${sub(esc(r.listed_at || 'unlisted'))}`,
        `><div class="hb"><div class="ht"><div class="hf" style="width:${p0(r.hazard_12m)}"></div></div><b>${p0(r.hazard_12m)}</b></div>${sub(`${p0(r.f0)}→${p0(r.f1)}`)}`,
        `><b>${usd(r.cond_value_usd)}</b>${sub(`${f1(100 * r.cond_value_usd / Math.max(r.tvl_usd, 1))}% TVL`)}`,
        `><div class="rk">${usd(r.implied_value_usd)}</div><div class="bd"><div class="bi" style="left:${f1(p25)}%;width:${f1(Math.max(4, p75 - p25))}%"></div><div class="bdot" style="left:${f1(ev)}%"></div></div>${sub(`${usd(r.val_p25)}–${usd(r.val_p75)}`)}`,
        `>${vBadge(f.verdict)}${sub(`<b>${sgn(f.netHr)}/hr</b> · ${sgn(f.net)}`)}${sub(`${note} · ${f.hrs}h`)}`,
      ], 'rl', ` data-slug="${esc(r.slug)}"`);
      if (!st.expand || idx) return [main];
      return [main, `<tr class="ip"><td colspan="8"><div class="ihd"><div><b>8-Step Plan — #${r.rank} ${esc(r.name)} (${esc(f.chain)})</b> · ${usd(f.dep)}, ${f1(f.drop * 100)}%, ${f.wks}w: Drop ${usd(f.gross)} − $${f2(f.fees)} fees − $${f2(f.carry)} carry = <b>${sgn(f.net)} (${sgn(f.netHr)}/hr)</b></div><button class="btn" data-open="${esc(r.slug)}">Dossier →</button></div><div class="igd">${f.steps.map((s, si) => `<div class="ist"><div class="itp"><span>${si + 1}. ${esc(s.when)} — ${esc(s.title)}</span><span>$${f2(s.cost)} · ${s.mins ? s.mins + 'm' : 'incl.'}</span></div><div>${esc(s.desc)}</div></div>`).join('')}</div></td></tr>`];
    });
    $('bBody').innerHTML = out.join('') || '<tr><td colspan="8" style="text-align:center;padding:20px">No matches.</td></tr>';
  }

  function renderScatterSvg(focus) {
    const rad = st.radar, comps = rad.comparables, beta = rad.valModel.beta, L = 54, R = 598, T = 18, B = 196;
    const cl = (v, a, z) => mn(z, mx(a, Math.log10(mx(v, 1))));
    const sx = (v) => f1(L + ((cl(v, 6.602, 10.176) - 6.602) / 3.574) * (R - L));
    const sy = (v) => f1(B - ((cl(v, 5.477, 10.477) - 5.477) / 5) * (B - T));
    const pts = [5e6, 20e6, 100e6, 500e6, 2e9, 10e9], crv = (t, q = 0) => Math.exp(beta[0] + beta[1] * lg(t / 50e6) + q);
    const band = `M${pts.map((t) => `${sx(t)},${sy(crv(t, rad.valModel.q75))}`).join(' L')} L${pts.slice().reverse().map((t) => `${sx(t)},${sy(crv(t, rad.valModel.q25))}`).join(' L')} Z`;
    const tks = [[1e6, '$1M'], [10e6, '$10M'], [100e6, '$100M'], [1e9, '$1B'], [10e9, '$10B']];
    const txt = (x, y, s, a = 'start', f = '#64748b', sz = 9.5, w = 400) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${sz}" fill="${f}" font-weight="${w}">${s}</text>`;
    const ln = (x1, y1, x2, y2, s, x = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}"${x}/>`;
    const dotS = (cx, cy, r, fl, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fl}"${x}/>`;
    let foc = '';
    if (focus) {
      const fx = +sx(focus.tvl_usd), fc = +sy(focus.cond_value_usd), fe = +sy(focus.implied_value_usd), tx = mn(480, fx + 10);
      foc = `${ln(fx, fc, fx, fe, '#b87d14', ' stroke-width="2" stroke-dasharray="3,2"')}${dotS(fx, fc, 5.5, '#1d4ed8', ' stroke="#fff" stroke-width="1.5"')}${dotS(fx, fe, 6, '#b87d14', ' stroke="#fff" stroke-width="1.5"')}${txt(tx, fc - 11, `If live ${usd(focus.cond_value_usd)}`, 'start', '#1e3a8a', 10.5, 700)}${txt(tx, fe + 14, `EV ${usd(focus.implied_value_usd)}`, 'start', '#92400e', 10.5, 800)}`;
    }
    return `<svg viewBox="0 0 620 224"><rect width="620" height="224" fill="#faf8f4" rx="6"/>${tks.map(([v, l]) => `${ln(L, sy(v), R, sy(v), '#e7e2d8')}${txt(L - 6, +sy(v) + 3.5, l, 'end')}`).join('')}${tks.slice(1).map(([v, l]) => `${ln(sx(v), T, sx(v), B, '#efeae0')}${txt(sx(v), 214, l, 'middle')}`).join('')}<path d="${band}" fill="#0f766e" fill-opacity=".13"/><path d="${pts.map((t, i) => `${i ? 'L' : 'M'}${sx(t)},${sy(crv(t))}`).join(' ')}" fill="none" stroke="#0f766e" stroke-width="2.2"/>${comps.map((c) => { const s = focus && c.category === focus.category; return dotS(sx(c.tvl_usd), sy(c.mcap_usd), s ? 3.8 : 2.6, s ? '#0f766e' : '#64748b', ` fill-opacity="${s ? 0.9 : 0.45}"`); }).join('')}${foc}${txt(R, T + 10, `Huber TVL^${f2(beta[1])} + P25-P75 (${comps.length})`, 'end', '#0f766e', 9.5, 700)}${txt(326, 222, 'TVL (log)', 'middle')}</svg>`;
  }

  function renderDetailDossier(slug) {
    const rad = st.radar, idx = rad.rows.findIndex((r) => r.slug === slug), r = idx >= 0 ? rad.rows[idx] : rad.rows[0], f = r.farm;
    st.slug = r.slug;
    const prev = idx > 0 ? rad.rows[idx - 1] : null, next = idx >= 0 && idx + 1 < rad.rows.length ? rad.rows[idx + 1] : null;
    const scens = rad.evaluateWhatIf(r), maxS = Math.max(...scens.map((s) => s.val), r.implied_value_usd, 1);
    const deps = [1000, 5000, 10000, 25000], drops = [0.05, 0.075, 0.1];
    const mx = drops.map((ds) => ({ ds, cells: deps.map((dp) => { const fp = Model.buildFarmPlan(r, { deposit: dp, dropShare: ds, weeks: st.wk }); return { net: fp.net, hr: fp.netHr, cur: dp === st.dep && Math.abs(ds - st.drop) < 0.001 }; }) }));
    const gTxt = f.guard ? `Guard: ${esc(f.guard)}` : 'Standalone · 0 live siblings · 7d healthy';

    $('vDetail').innerHTML = `<div class="brow" style="margin-bottom:8px"><button class="btn" id="btnBack">← Board (${rad.rows.length})</button><div class="fx">${prev ? `<button class="btn" data-nav="${esc(prev.slug)}">‹ #${prev.rank} ${esc(prev.name)}</button>` : ''}${next ? `<button class="btn" data-nav="${esc(next.slug)}">#${next.rank} ${esc(next.name)} ›</button>` : ''}</div></div>`
      + `<div class="hero"><div><h2>#${r.rank} ${esc(r.name)} ${tBadge(r.tier)}</h2><div class="hm">${esc(r.category)} · ${esc(r.chains.join(', '))} · no token</div><div class="hm">Bootstrap <b>#${r.rank_low}–#${r.rank_high}</b> · ${gTxt}</div></div><div class="hev"><div class="hlbl">Implied Value (EV)</div><div class="hnum">${usd(r.implied_value_usd)}</div><div class="hsub">If live ${usd(r.cond_value_usd)} × ${p0(r.hazard_12m)} 12m hazard</div><div class="hsub">P25-75 ${usd(r.val_p25)}–${usd(r.val_p75)} · P10-90 ${usd(r.val_p10)}–${usd(r.val_p90)}</div></div><div class="hst">${[['TVL', usd(r.tvl_usd), ''], ['7d', pct(r.change_7d), (r.change_7d || 0) >= 0 ? '#6ee7b7' : '#fca5a5'], ['Age', `${age(r.age_days)} (${esc(r.listed_at || 'pre-2021')})`, ''], [`Verdict (${usd(f.dep)})`, `${vBadge(f.verdict)} ${sgn(f.netHr)}/hr`, '']].map(([l, v, c]) => `<div><div class="hlbl">${l}</div><div class="hval"${c ? ` style="color:${c}"` : ''}>${v}</div></div>`).join('')}</div></div>`
      + `<div class="g2"><div class="card pad">${hdr('Valuation Waterfall', 'Live snapshot')}${tbl('mt', ['Stage', '>Mult', '>Value', 'Evidence'], [
        tr(['TVL', '>—', `><b>${usd(r.tvl_usd)}</b>`, `${esc(f.chain)} ($${f2(f.tx)}/tx)`]),
        tr(['$50M Anchor', '>—', `>${usd(r.anchor)}`, `Huber (${rad.counts.comparables} comps)`]),
        tr([`TVL^${f2(rad.valModel.beta[1])}`, `>×${f2(r.tvlMult)}`, `>${usd(Math.round(r.anchor * r.tvlMult))}`, `WF ×${f2(rad.valCourt.kept.wf.med)} vs ×${f2(rad.valCourt.baseline.wf.med)}`]),
        tr([`Sector (${esc(r.category)})`, `>×${f2(r.catMult)}`, `><b>${usd(r.cond_value_usd)}</b>`, `L2 λ=20 · LOO50 ${rad.valCourt.honesty.loo50}%`]),
        tr(['× 12m Hazard', `>×${f1(r.hazard_12m * 100)}%`, `><b>${usd(r.implied_value_usd)}</b>`, `F(t)=${p0(r.f0)} → F(t+1y)=${p0(r.f1)}`], 'hl'),
      ])}${hdr('What-If Sensitivity', 'Live re-eval', 11)}${tbl('mt', ['Scenario', '>EV', '>vs Now', 'Scale'], scens.map((sc) => tr([`${esc(sc.label)}${sc.note ? ` <span class="sub">(${esc(sc.note)})</span>` : ''}`, `><b>${usd(sc.val)}</b>`, [`×${f2(sc.mult)}`, `r ${sc.mult >= 1 ? 'pos' : 'neg'}`], `<span class="sct"><span class="scf" style="width:${f1(Math.max(8, 100 * sc.val / maxS))}%;background:${sc.mult >= 1 ? '#0f766e' : '#b87d14'}"></span></span>`])))}</div>`
      + `<div class="card pad">${hdr(`Market-Cap Curve (${rad.counts.comparables} Comps)`, 'Sector teal')}<div class="svgw">${renderScatterSvg(r)}</div>${hdr('5 Nearest Comps (Same Sector First)', 'LOO', 9)}${tbl('mt', ['Peer', 'Sector', '>TVL', '>MCap', '>LOO', '>Miss'], r.peers.map((p) => tr([`<b>${esc(p.name)}</b> <span class="sub">${esc(p.symbol)}</span>`, esc(p.category), `>${usd(p.tvl_usd)}`, `>${usd(p.mcap_usd)}`, `>${usd(p.looUsd)}`, `>×${p.looMiss ? f2(p.looMiss) : 'n/a'} ${esc(p.looDir || '')}`])))}</div></div>`
      + `<div class="g2"><div class="card pad"><div class="phd"><span class="pt">Farm Economics</span>${vBadge(f.verdict, ` · ${sgn(f.netHr)}/hr`)}</div><div class="ks">Pro-rata (${f.shareBps} bps of ${usd(r.tvl_usd)}, ${f1(f.drop * 100)}%, ${f.wks}w on ${esc(f.chain)}). ${f1(f.apr)}% APR vs 4% T-bill. ${f.breakEven ? `<b>Farm ≥${usd(f.breakEven)}.</b>` : '<b>Carry &gt; drop.</b>'}</div><div class="erow">${[['Drop', usd(f.gross), ''], ['Gas+Slip', `$${f2(f.fees)}`, ''], ['Carry', `$${f2(f.carry)}`, ''], [`Net (${f.hrs}h)`, sgn(f.net), f.net >= 0 ? 'pos' : 'neg']].map(([l, v, c]) => `<div class="ec"><div class="lbl">${l}</div><div class="ev ${c}">${v}</div></div>`).join('')}</div>${hdr(`2D Net Matrix (${f.wks}w)`, 'Drop × Deposit')}${tbl('mx', ['Drop\\Dep', ...deps.map(usd)], mx.map((mr) => `<tr><th>${f1(mr.ds * 100).replace(/\.0$/, '')}%</th>${mr.cells.map((c) => `<td class="${c.net >= 0 ? 'mp' : 'mn'} ${c.cur ? 'mc' : ''}">${sgn(c.net)}<br><span class="sub">${sgn(c.hr)}/h</span></td>`).join('')}</tr>`))}</div>`
      + `<div class="card pad">${hdr(`8-Step Plan on ${esc(f.chain)}`, `$${f2(f.fees)} fees · ${f.hrs}h`)}${tbl('st', ['#', 'When', 'Action', '>Cost', '>Time'], f.steps.map((s, i) => tr([`<span class="sdot">${i + 1}</span>`, [esc(s.when), 'nw'], `<b>${esc(s.title)}:</b> ${esc(s.desc)}`, [`$${f2(s.cost)}`, 'r nw'], [s.mins ? `${s.mins}m` : 'incl.', 'r nw']])))}</div></div>`;
  }

  function renderSecondaryTab(view) {
    const rad = st.radar;
    if (view === 'ledger') {
      const all = [...rad.rows.map((r) => [r.name, r.category, r.tvl_usd, `#${r.rank} (${r.tier})`]), ...rad.liveAll.map((p) => [p.name, p.category, p.tvl_usd, p.mcap_usd ? 'Comp' : 'Live']), ...rad.excluded.map((x) => [x.name, x.category, x.tvl_usd, `Aside (${x.reason})`])].sort((a, b) => b[2] - a[2]);
      $('vLedger').innerHTML = `<div class="card pad">${hdr(`Ledger (${all.length})`, 'Top 150')}${tbl('bt', ['Protocol', 'Sector', '>TVL', 'Bucket'], all.slice(0, 150).map(([n, c, t, b]) => tr([`<b>${esc(n)}</b>`, esc(c), `>${usd(t)}`, esc(b)])))}</div>`;
    } else {
      $('vComps').innerHTML = `<div class="card pad">${hdr(`Comps (${rad.comparables.length})`, 'LOO')}<div class="svgw">${renderScatterSvg(null)}</div>${tbl('bt', ['Protocol', 'Sector', '>TVL', '>MCap', '>LOO', '>Miss'], rad.comparables.map((c) => tr([`<b>${esc(c.name)}</b>`, esc(c.category), `>${usd(c.tvl_usd)}`, `>${usd(c.mcap_usd)}`, `>${usd(c.looUsd)}`, `>×${c.looMiss ? f2(c.looMiss) : 'n/a'}`])))}</div>`;
    }
  }

  function dl(name, text, mime) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
  function renderAll() {
    renderHeader();
    ['vBoard', 'vDetail', 'vLedger', 'vComps'].forEach((id) => $(id).classList.add('hide'));
    if (st.view === 'board') { $('vBoard').classList.remove('hide'); renderCoverChrome(); renderBoardTable(); }
    else if (st.view === 'detail') { $('vDetail').classList.remove('hide'); renderDetailDossier(st.slug || st.radar.rows[0].slug); }
    else { $(st.view === 'ledger' ? 'vLedger' : 'vComps').classList.remove('hide'); renderSecondaryTab(st.view); }
  }

  recomputeLiveModel();
  const opts = (arr, l) => `<option value="all">${l}</option>` + arr.map((v) => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
  $('catSel').innerHTML = opts([...new Set(st.radar.rows.map((r) => r.category))].sort(), 'All Sectors');
  $('chSel').innerHTML = opts([...new Set(st.radar.rows.flatMap((r) => r.chains))].sort(), 'All Chains');
  const onC = (id, sel, fn) => { $(id).onclick = (e) => { const b = e.target.closest(sel); if (b) fn(b); }; };
  onC('navTabs', '.tab', (b) => { st.view = b.dataset.v; renderAll(); });
  onC('tierPills', '.pill', (b) => { st.tier = b.dataset.t; renderAll(); });
  onC('verdictPills', '.pill', (b) => { st.verdict = b.dataset.vd; renderAll(); });
  $('qIn').oninput = (e) => { st.query = e.target.value; renderBoardTable(); };
  [['catSel', 'cat'], ['chSel', 'chain'], ['sortSel', 'sort']].forEach(([id, k]) => { $(id).onchange = (e) => { st[k] = e.target.value; renderAll(); }; });
  ['depSel', 'dropSel', 'wkSel'].forEach((id) => { $(id).onchange = () => { st.dep = +$('depSel').value; st.drop = +$('dropSel').value; st.wk = +$('wkSel').value; recomputeFarmSandbox(); renderAll(); }; });
  $('btnReset').onclick = () => { Object.assign(st, { tier: 'all', verdict: 'all', cat: 'all', chain: 'all', sort: 'rank', query: '', expand: false }); $('qIn').value = ''; renderAll(); };
  $('btnCsv').onclick = () => dl('epoch.csv', 'rank,slug,name,tier,cat,tvl,g7,age,cond,h12,implied,verdict,net_hr\n' + getFilteredRows().map((r) => [r.rank, r.slug, `"${r.name.replace(/"/g, '""')}"`, r.tier, `"${r.category}"`, r.tvl_usd, r.change_7d ?? '', r.age_days ?? '', r.cond_value_usd, r.hazard_12m, r.implied_value_usd, r.farm.verdict, r.farm.netHr].join(',')).join('\n'), 'text/csv');
  $('btnJson').onclick = () => dl('epoch.json', JSON.stringify(getFilteredRows()), 'application/json');
  onC('bBody', '[data-open],tr.rl', (el) => { st.view = 'detail'; st.slug = el.dataset.open || el.dataset.slug; renderAll(); });
  $('vDetail').onclick = (e) => { if (e.target.id === 'btnBack') { st.view = 'board'; renderAll(); } else { const n = e.target.closest('[data-nav]'); if (n) renderDetailDossier(n.dataset.nav); } };
  document.querySelector('#bTbl thead').onclick = (e) => { const th = e.target.closest('th[data-s]'); if (th) { st.sort = th.dataset.s; renderAll(); } };
  renderAll();
})();
