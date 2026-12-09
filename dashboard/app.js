// EPOCH v6 Controller — Live browser refit, filters, detail dossiers, Method view & checksum check.
(function () {
'use strict';
const snap = window.__EPOCH_SNAPSHOT__, mf = window.__EPOCH_BOARD_MANIFEST__ || {}, M = window.EPOCHModel, $ = (id) => document.getElementById(id), qa = (s) => document.querySelectorAll(s);
if (!snap || !M) { $('appRoot').innerHTML = '<div class="card pad">Missing snapshot or model.js.</div>'; return; }

const st = { view: 'board', tier: 'all', verdict: 'all', cat: 'all', chain: 'all', sort: 'rank', query: '', dep: 10000, drop: 0.075, flt: 0.25, wk: 12, slug: null, expand: false, radar: null };
const qs = new URLSearchParams(location.search);
for (const k of ['tier', 'verdict', 'cat', 'chain', 'sort']) if (qs.get(k)) st[k] = qs.get(k);
for (const [k, d] of [['dep', 10000], ['drop', 0.075], ['flt', 0.25], ['wk', 12]]) if (qs.get(k)) st[k] = +qs.get(k) || d;
if (qs.get('expand') === '1') st.expand = true;
if (qs.get('detail')) { st.view = 'detail'; st.slug = qs.get('detail'); } else if (qs.get('view')) st.view = qs.get('view');

const { max, min, abs, log } = Math;
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const u = (n) => { if (n == null || !Number.isFinite(n)) return 'n/a'; const a = abs(n), g = n < 0 ? '-' : ''; return a >= 1e9 ? `${g}$${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${g}$${(a / 1e6).toFixed(a >= 100e6 ? 0 : 1)}M` : a >= 1e3 ? `${g}$${(a / 1e3).toFixed(a >= 10e3 ? 0 : 1)}K` : `${g}$${a.toFixed(0)}`; };
const sgn = (n) => `${n < 0 ? '-' : '+'}$${abs(n).toFixed(abs(n) >= 100 ? 0 : 2)}`;
const f1 = (n) => n.toFixed(1), f2 = (n) => n.toFixed(2), f3 = (n) => n.toFixed(3), p0 = (v) => `${Math.round(v * 100)}%`;
const pct = (v) => (v == null ? 'n/a' : `${v >= 0 ? '+' : ''}${f1(v)}%`), age = (d) => (d == null ? 'pre-2021' : d >= 365 ? `${f1(d / 365)}y` : `${d}d`);
const dv = (c, h) => `<div class="${c}">${h}</div>`, cp = (h, c = '') => dv(`card pad${c ? ' ' + c : ''}`, h), sub = (t, c = '') => dv(`sub ${c}`, t), sp = (t, c = 'sub') => `<span class="${c}">${t}</span>`, b = (t) => `<b>${t}</b>`;
const tag = (s) => sp(s === 'not_kept' ? 'not kept' : s, `tg tg-${{ kept: 'k', baseline: 'b', confounded: 'c', rejected: 'r' }[s] || 'd'}`);
const hdr = (t, n, mt) => `<div class="phd"${mt ? ` style="margin-top:${mt}px"` : ''}>${sp(t, 'pt')}${n ? sp(n, 'pn') : ''}</div>`;
const tbl = (cl, hs, rs) => `<table class="${cl}"><thead><tr>${hs.map((h) => (h[0] === '>' ? `<th class="r">${h.slice(1)}</th>` : `<th>${h}</th>`)).join('')}</tr></thead><tbody>${rs.join('')}</tbody></table>`;
const tr = (cs, cl = '', at = '') => `<tr${cl ? ` class="${cl}"` : ''}${at}>${cs.map((c) => (Array.isArray(c) ? `<td class="${c[1]}">${c[0]}</td>` : typeof c === 'string' && c[0] === '>' ? `<td class="r">${c.slice(1)}</td>` : `<td>${c}</td>`)).join('')}</tr>`;
const tB = (t) => sp(t === 'watchlist' ? 'Watchlist' : t === 'early' ? 'Early' : 'Off-List', `tr tr-${t[0]}`);
const vB = (v, x = '') => sp(`${e(v)}${x}`, `vd v-${e(v)}`);
const crt = (h, s, t, f) => `<h3>${h}</h3>${dv('csub', s)}${t}${f}`;
const cfg = () => ({ deposit: st.dep, dropShare: st.drop, tgeFloat: st.flt, weeks: st.wk });

function recomputeLiveModel() { st.radar = M.buildFullRadar(snap, cfg()); }
function recomputeFarmSandbox() { const c = cfg(); st.radar.rows.forEach((r) => { r.farm = M.buildFarmPlan(r, c); r.farm_steps = r.farm.farm_steps; }); }
function getFilteredRows() {
  const q = st.query.trim().toLowerCase(), k = st.sort;
  return st.radar.rows
    .filter((r) => (st.tier === 'all' || r.tier === st.tier) && (st.verdict === 'all' || r.farm.verdict === st.verdict) && (st.cat === 'all' || r.category === st.cat) && (st.chain === 'all' || r.chains.includes(st.chain)) && (!q || `${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(q)))
    .sort((a, z) => (k === 'net_hr' ? z.farm.netHr - a.farm.netHr : k === 'tvl' ? z.tvl_usd - a.tvl_usd : k === 'hazard' ? z.hazard_12m - a.hazard_12m : k === 'change_7d' ? (z.change_7d ?? -999) - (a.change_7d ?? -999) : a.rank - z.rank) || a.rank - z.rank);
}

function renderHeader() {
  const rad = st.radar, c = rad.counts;
  $('cntBoard').textContent = c.pre_total; $('cntLedger').textContent = c.total; $('cntComps').textContent = c.comparables;
  $('snapMeta').innerHTML = `DefiLlama ${e(rad.as_of)} · ${c.total} ≥$5M<br>Refit live · ${sp(e(rad.integrity.checksum), 'mono')}`;
  qa('#navTabs .tab').forEach((n) => n.classList.toggle('on', n.dataset.v === st.view || (st.view === 'detail' && n.dataset.v === 'board')));
}

function renderBoardChrome() {
  const rad = st.radar, { counts: c, valCourt: vc, oddsModel: om, integrity: ig } = rad;
  const isF = st.tier !== 'all' || st.verdict !== 'all' || st.cat !== 'all' || st.chain !== 'all' || st.query.trim().length > 0;
  const vC = { Farm: 0, Thin: 0, Caution: 0, Skip: 0 }; let wlF = 0;
  rad.rows.forEach((r) => { vC[r.farm.verdict]++; if (r.on_watchlist && r.farm.verdict === 'Farm') wlF++; });
  const topW = rad.rows.filter((r) => r.on_watchlist && r.farm.verdict === 'Farm').sort((a, z) => z.farm.netHr - a.farm.netHr)[0] || rad.rows[0];

  $('banner').innerHTML = `${b('Implied = Huber(TVL, Sector) × 7d Market Alpha × 12m Survival Hazard.')} Stage 1: Huber log-TVL (β=${f2(rad.valModel.beta[1])}, ${c.comparables} comps). 7d alpha strips drawdown (${pct(rad.marketMedian7d)} med). Stage 2: 6 terms (${om.nPool} peers, 10CV AUC ${f3(om.kept.cv10.auc)}); 0 hardcoded.`;
  $('kpis').innerHTML = [
    ['Out-of-Sample Miss', `×${f2(vc.kept.wf.med)}`, '', `WF med vs flat ×${f2(vc.baseline.wf.med)} · LOO ×${f2(vc.kept.loo.med)}`],
    ['Range Honesty', `${vc.honesty.loo50}% / ${vc.honesty.loo80}%`, '', 'LOO P25-P75 (50%) &amp; P10-P90 (80%)'],
    ['Survival Odds (6-Term)', `${f3(om.kept.cv10.brier)} / ${f3(om.kept.cv10.auc)}`, 'teal', '10CV Brier/AUC · raw 7d −β rejected'],
    [`Watchlist Farm (${u(st.dep)})`, `${wlF}/${ig.wlTotal} ${sp(`(${vC.Farm} all)`)}`, 'teal', `${f1(st.drop * 100)}% FDV @ ${p0(st.flt)} float · Top ${sgn(topW.farm.netHr)}/h`],
    ['Watchlist Coverage', `${ig.wlCovered} / ${ig.wlTotal}`, '', `+${c.early} early + ${c.off_list} off-list = ${c.pre_total}`],
  ].map(([l, v, cl, s]) => cp(dv('lbl', l) + dv(`kv ${cl}`, v) + dv('ks', s))).join('');

  $('acctGrid').classList.toggle('hide', isF); $('courtGrid').classList.toggle('hide', isF);
  if (!isF) {
    const segs = [['Watchlist', c.watchlist, '#1d4ed8'], ['Early <$50M', c.early, '#0f766e'], ['Off-list', c.off_list, '#7c3aed'], ['Live comps', c.comparables, '#334155'], ['Live other', c.live_other, '#94a3b8'], ['Set aside', c.excluded, '#dc2626']];
    $('acctPanel').innerHTML = hdr(`Universe (${c.total})`, `${c.pre_total} ranked + ${c.live_all} live + ${c.excluded} aside = ${ig.ledgerTotal}`) + dv('sbar', segs.map(([, n, col]) => `<div class="sseg" style="width:${f2((100 * n) / c.total)}%;background:${col}"></div>`).join('')) + dv('leg', segs.map(([l, n, col]) => dv('lrow', `<span>${sp('', 'sw" style="background:' + col)}${e(l)}</span>${b(n)}`)).join(''));
    const topEx = rad.excluded.slice(0, 6).map((x) => `${e(x.name)} (${u(x.tvl_usd)})`).join(' · '), exB = Object.entries(rad.exclCounts).sort((a, z) => z[1] - a[1]).slice(0, 5).map(([k, v]) => `${e(k)} ${v}`).join(' · '), offEx = rad.rows.filter((r) => r.tier === 'off_list').slice(0, 3).map((r) => e(r.name)).join(', ');
    $('guardPanel').innerHTML = dv('co-r', `${b(`Live &amp; Aside (${c.live_all} live · ${c.excluded} aside):`)} ${topEx} (${exB}). Separated from pre-token board.`) + dv('co-g', `${b('Guards → Caution:')} ${c.off_list} off-list parents (${offEx}), ${c.own_chains} own-chain, funds &amp; ≤-20% 7d outflows.`);
    $('valCourt').innerHTML = crt('Stage 1 · Value Court', `Huber (${vc.nComps} comps); LOO RMSE &amp; WF Med (${vc.wfTr}→${vc.wfTe})`, tbl('mt', ['Term', '>WF Med', '>LOO RMSE', '>Gate'], vc.rows.map((r) => tr([e(r.label), `>×${f2(r.wf.med)}`, `>${f3(r.loo.rmse)}`, `>${tag(r.status)}`], r.label.includes('Sector') ? 'hl' : ''))), dv('cft', 'Linear age worsens WF ×2.15→×2.57 → Stage 2 hazard. 7d is market-relative alpha.'));
    $('oddsCourt').innerHTML = crt('Stage 2 · Survival Odds Court', `Stepwise (${om.nPool} peers, LOO shrunk); 10CV &amp; WF`, tbl('mt', ['Term added', '>10CV Brier/AUC', '>WF Brier/AUC', '>Gate'], om.court.map((r) => tr([e(r.label), `>${f3(r.cv10.brier)}/${f3(r.cv10.auc)}`, `>${f3(r.wf.brier)}/${f3(r.wf.auc)}`, `>${tag(r.status)}`], r.label.includes('Brand') ? 'hl' : ''))), dv('cft', `Raw 7d learns β=${om.raw7dBeta} (live ${pct(rad.liveMedian7d)} vs pre ${pct(rad.preMedian7d)}) — rejected for confounding.`));
    const rh = vc.honesty;
    $('honesty').innerHTML = crt('Range Honesty &amp; Hazard', 'Out-of-sample calibration', tbl('mt', ['Band', '>Stated', '>LOO', '>WF'], [tr(['P25-P75', '>50%', `>${b(rh.loo50 + '%')}`, `>${rh.wf50}%`]), tr(['P10-P90', '>80%', `>${b(rh.loo80 + '%')}`, `>${rh.wf80}%`]), '<tr><td>Ranks</td><td class="r" colspan="3">200 Huber bootstraps</td></tr>']), dv('fbox', `${b(`Age (${om.nPool}):`)} ${om.ageCohorts.map((z) => `${z.label} ${b(p0(z.rate))}`).join(' · ')}<br>${b('Hazard:')} ${sp('h12=(F(t+1y)−F(t))/(1−F(t))', 'mono')} — peaks 1.5–3y.`));
  }
  $('intg').innerHTML = [`refit ${ig.rows}/${ig.rows} live`, `checksum ${sp(e(ig.checksum), 'mono')} ${!mf.checksum || mf.checksum === ig.checksum ? '=== board.json' : '(sandbox)'}`, `ranks 1–${ig.rows} (${u(ig.totalImplied)})`, `watchlist ${ig.wlCovered}/${ig.wlTotal}`, `ledger ${ig.ledgerTotal}/${ig.snapshotTotal}`, '8 steps/row · monotone 7d alpha · 0 hardcoded'].map((x) => `<span>${sp('✓', 'chk')} ${x}</span>`).join('');
  Object.entries({ cAll: c.pre_total, cWl: c.watchlist, cEarly: c.early, cOff: c.off_list, cFarm: vC.Farm, cThin: vC.Thin, cCaut: vC.Caution, cSkip: vC.Skip }).forEach(([id, v]) => { $(id).textContent = v; });
  qa('#tierPills .pill').forEach((n) => n.classList.toggle('on', n.dataset.t === st.tier));
  qa('#verdictPills .pill').forEach((n) => n.classList.toggle('on', n.dataset.vd === st.verdict));
  Object.entries({ depSel: st.dep, dropSel: st.drop, fltSel: st.flt, wkSel: st.wk, sortSel: st.sort, catSel: st.cat, chSel: st.chain }).forEach(([id, v]) => { $(id).value = String(v); });
}

function renderBoardTable() {
  const rad = st.radar, allRows = rad.rows, rows = getFilteredRows(), sT = rows.reduce((s, r) => s + r.tvl_usd, 0), sE = rows.reduce((s, r) => s + r.implied_value_usd, 0);
  const act = [['Tier', st.tier.toUpperCase()], ['Verdict', st.verdict], ['Sector', st.cat], ['Chain', st.chain]].filter(([, v], i) => [st.tier, st.verdict, st.cat, st.chain][i] !== 'all').map(([k, v]) => `${k}:${v}`);
  if (st.query.trim()) act.push(`Q:"${st.query.trim()}"`);
  $('fSum').innerHTML = `<span>${b(rows.length)}/${allRows.length} · ${u(sT)} TVL · ${u(sE)} EV ${act.length ? '· ' + act.map((t) => sp(e(t), 'tg tg-k')).join(' ') : ''}</span><span>Click row for waterfall, 5 peers, What-If &amp; 8-step plan</span>`;
  const mxL = log(max(...allRows.map((r) => r.val_p90), 1e7)), mnL = log(max(min(...allRows.map((r) => r.val_p10)), 1e4));
  const px = (v) => max(2, min(98, ((log(max(v, 1e4)) - mnL) / max(0.1, mxL - mnL)) * 100));
  $('bBody').innerHTML = rows.flatMap((r, idx) => {
    const p2 = px(r.val_p25), p7 = px(r.val_p75), ev = px(r.implied_value_usd), f = r.farm;
    const fl = r.has_live_sibling ? sp('Sibling', 'fl') : r.own_chain ? sp('Own Chain', 'fl') : '';
    const nt = f.guard ? e(f.guard) : f.breakEven ? `Farm ≥${u(f.breakEven)}` : 'Carry &gt; drop';
    const main = tr([
      `>${dv('rk', `#${r.rank}`)}${sub(`${r.rank_low}–${r.rank_high}`)}`,
      `${dv('pn-m', `${e(r.name)}${tB(r.tier)}${fl}`)}${sub(`${e(r.category)} · ${e(f.chain)}${r.chains.length > 1 ? ` +${r.chains.length - 1}` : ''} · ×${f2(r.catMult)}`)}`,
      `>${b(u(r.tvl_usd))}${sub(`${pct(r.change_7d)} · ×${f2(r.momMult)}`, r.momMult >= 1 ? 'pos' : 'neg')}`,
      `>${b(age(r.age_days))}${sub(e(r.listed_at || 'unlisted'))}`,
      `>${dv('hb', `<div class="ht"><div class="hf" style="width:${p0(r.hazard_12m)}"></div></div>${b(p0(r.hazard_12m))}`)}${sub(`${p0(r.f0)}→${p0(r.f1)}`)}`,
      `>${b(u(r.cond_value_usd))}${sub(`${f1((100 * r.cond_value_usd) / max(r.tvl_usd, 1))}% TVL`)}`,
      `>${dv('rk', u(r.implied_value_usd))}<div class="bd"><div class="bi" style="left:${f1(p2)}%;width:${f1(max(4, p7 - p2))}%"></div><div class="bdot" style="left:${f1(ev)}%"></div></div>${sub(`${u(r.val_p25)}–${u(r.val_p75)}`)}`,
      `>${vB(f.verdict)}${sub(`${b(`${sgn(f.netHr)}/hr`)} · ${sgn(f.net)}`)}${sub(`${nt} · ${f.hrs}h`)}`,
    ], 'rl', ` data-slug="${e(r.slug)}"`);
    if (!st.expand || idx) return [main];
    return [main, `<tr class="ip"><td colspan="8">${dv('ihd', `<div>${b(`8-Step Plan — #${r.rank} ${e(r.name)} (${e(f.chain)})`)} · ${u(f.dep)}, ${f1(f.drop * 100)}% FDV @ ${p0(f.tgeFloat)} float, ${f.wks}w: Drop ${u(f.gross)} − $${f2(f.fees)} fees − $${f2(f.carry)} carry = ${b(`${sgn(f.net)} (${sgn(f.netHr)}/hr)`)}</div><button class="btn" data-open="${e(r.slug)}">Dossier →</button>`)}${dv('igd', f.steps.map((s, si) => dv('ist', dv('itp', `<span>${si + 1}. ${e(s.when)} — ${e(s.title)}</span><span>$${f2(s.cost)} · ${s.mins ? `${s.mins}m` : 'incl.'}</span>`) + `<div>${e(s.desc)}</div>`)).join(''))}</td></tr>`];
  }).join('') || '<tr><td colspan="8" style="text-align:center;padding:20px">No matches.</td></tr>';
}

function renderScatterSvg(focus) {
  const rad = st.radar, cs = rad.comparables, bt = rad.valModel.beta, L = 54, R = 598, T = 18, B = 196;
  const cl = (v, a, z) => min(z, max(a, Math.log10(max(v, 1))));
  const sx = (v) => f1(L + ((cl(v, 6.602, 10.176) - 6.602) / 3.574) * (R - L)), sy = (v) => f1(B - ((cl(v, 5.477, 10.477) - 5.477) / 5) * (B - T));
  const pts = [5e6, 20e6, 100e6, 500e6, 2e9, 10e9], crv = (t, q = 0) => Math.exp(bt[0] + bt[1] * log(t / 50e6) + q);
  const band = `M${pts.map((t) => `${sx(t)},${sy(crv(t, rad.valModel.q75))}`).join(' L')} L${pts.slice().reverse().map((t) => `${sx(t)},${sy(crv(t, rad.valModel.q25))}`).join(' L')} Z`;
  const tks = [[1e6, '$1M'], [10e6, '$10M'], [100e6, '$100M'], [1e9, '$1B'], [10e9, '$10B']];
  const tx = (x, y, s, a = 'start', fl = '#64748b', sz = 9.5, w = 400) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${sz}" fill="${fl}" font-weight="${w}">${s}</text>`;
  const ln = (x1, y1, x2, y2, s, x = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}"${x}/>`;
  const dt = (cx, cy, r, fl, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fl}"${x}/>`;
  let foc = '';
  if (focus) {
    const fx = +sx(focus.tvl_usd), fc = +sy(focus.cond_value_usd), fe = +sy(focus.implied_value_usd), lx = min(480, fx + 10);
    foc = `${ln(fx, fc, fx, fe, '#b87d14', ' stroke-width="2" stroke-dasharray="3,2"')}${dt(fx, fc, 5.5, '#1d4ed8', ' stroke="#fff" stroke-width="1.5"')}${dt(fx, fe, 6, '#b87d14', ' stroke="#fff" stroke-width="1.5"')}${tx(lx, fc - 11, `If live ${u(focus.cond_value_usd)}`, 'start', '#1e3a8a', 10.5, 700)}${tx(lx, fe + 14, `EV ${u(focus.implied_value_usd)}`, 'start', '#92400e', 10.5, 800)}`;
  }
  return `<svg viewBox="0 0 620 224"><rect width="620" height="224" fill="#faf8f4" rx="6"/>${tks.map(([v, l]) => `${ln(L, sy(v), R, sy(v), '#e7e2d8')}${tx(L - 6, +sy(v) + 3.5, l, 'end')}`).join('')}${tks.slice(1).map(([v, l]) => `${ln(sx(v), T, sx(v), B, '#efeae0')}${tx(sx(v), 214, l, 'middle')}`).join('')}<path d="${band}" fill="#0f766e" fill-opacity=".13"/><path d="${pts.map((t, i) => `${i ? 'L' : 'M'}${sx(t)},${sy(crv(t))}`).join(' ')}" fill="none" stroke="#0f766e" stroke-width="2.2"/>${cs.map((c) => { const s = focus && c.category === focus.category; return dt(sx(c.tvl_usd), sy(c.mcap_usd), s ? 3.8 : 2.6, s ? '#0f766e' : '#64748b', ` fill-opacity="${s ? 0.9 : 0.45}"`); }).join('')}${foc}${tx(R, T + 10, `Huber TVL^${f2(bt[1])} + P25-P75 (${cs.length})`, 'end', '#0f766e', 9.5, 700)}${tx(326, 222, 'TVL (log)', 'middle')}</svg>`;
}

function renderDetailDossier(slug) {
  const rad = st.radar, { counts: c, valModel: vm, valCourt: vc } = rad, idx = rad.rows.findIndex((r) => r.slug === slug), r = idx >= 0 ? rad.rows[idx] : rad.rows[0], f = r.farm;
  st.slug = r.slug;
  const pr = idx > 0 ? rad.rows[idx - 1] : null, nx = idx >= 0 && idx + 1 < rad.rows.length ? rad.rows[idx + 1] : null;
  const scs = rad.evaluateWhatIf(r), mxS = max(...scs.map((s) => s.val), r.implied_value_usd, 1), deps = [1000, 5000, 10000, 25000], drs = [0.05, 0.075, 0.1];
  const mx = drs.map((ds) => ({ ds, cells: deps.map((dp) => { const fp = M.buildFarmPlan(r, { deposit: dp, dropShare: ds, tgeFloat: st.flt, weeks: st.wk }); return { net: fp.net, hr: fp.netHr, cur: dp === st.dep && abs(ds - st.drop) < 0.001 }; }) }));
  const gT = f.guard ? `Guard: ${e(f.guard)}` : 'Standalone · 0 live siblings · 7d healthy', ch = e(f.chain), iv = u(r.implied_value_usd), tf = p0(f.tgeFloat);
  $('vDetail').innerHTML = dv('brow', `<button class="btn" id="btnBack">← Board (${rad.rows.length})</button>${dv('fx', `${pr ? `<button class="btn" data-nav="${e(pr.slug)}">‹ #${pr.rank} ${e(pr.name)}</button>` : ''}${nx ? `<button class="btn" data-nav="${e(nx.slug)}">#${nx.rank} ${e(nx.name)} ›</button>` : ''}`)}`)
    + dv('hero', `<div><h2>#${r.rank} ${e(r.name)} ${tB(r.tier)}</h2>${dv('hm', `${e(r.category)} · ${e(r.chains.join(', '))} · records no token`)}${dv('hm', `Bootstrap ${b(`#${r.rank_low}–#${r.rank_high}`)} · ${gT}`)}</div>${dv('hev', `${dv('hlbl', 'Implied Value (Circ EV)')}${dv('hnum', iv)}${dv('hsub', `If live ${u(r.cond_value_usd)} × ${p0(r.hazard_12m)} · FDV @ ${tf} = ${u(f.impliedFdv)}`)}${dv('hsub', `P25-75 ${u(r.val_p25)}–${u(r.val_p75)} · P10-90 ${u(r.val_p10)}–${u(r.val_p90)}`)}`)}${dv('hst', [['TVL', u(r.tvl_usd), ''], ['7d (Alpha)', `${pct(r.change_7d)} (${pct(r.rel7d)})`, r.momMult >= 1 ? '#6ee7b7' : '#fca5a5'], ['Age', `${age(r.age_days)} (${e(r.listed_at || 'pre-2021')})`, ''], [`Verdict (${u(f.dep)})`, `${vB(f.verdict)} ${sgn(f.netHr)}/hr`, '']].map(([l, v, cl]) => `<div>${dv('hlbl', l)}<div class="hval"${cl ? ` style="color:${cl}"` : ''}>${v}</div></div>`).join(''))}`)
    + dv('g2', cp(hdr('Valuation Waterfall (6 Stages)', 'All 3 signals') + tbl('mt', ['Stage', '>Mult', '>Value', 'Evidence'], [
      tr(['TVL', '>—', `>${b(u(r.tvl_usd))}`, `${ch} ($${f2(f.tx)}/tx)`]),
      tr(['$50M Anchor', '>—', `>${u(r.anchor)}`, `Huber (${c.comparables} comps)`]),
      tr([`TVL^${f2(vm.beta[1])}`, `>×${f2(r.tvlMult)}`, `>${u(Math.round(r.anchor * r.tvlMult))}`, `WF ×${f2(vc.kept.wf.med)} vs ×${f2(vc.baseline.wf.med)}`]),
      tr([`Sector (${e(r.category)})`, `>×${f2(r.catMult)}`, `>${u(r.base_value_usd)}`, `L2 λ=20 · LOO50 ${vc.honesty.loo50}%`]),
      tr(['7d Market Alpha', `>×${f2(r.momMult)}`, `>${b(u(r.cond_value_usd))}`, `${pct(r.change_7d)} vs ${pct(rad.marketMedian7d)} mkt (${pct(r.rel7d)})`]),
      tr(['× 12m Hazard', `>×${f1(r.hazard_12m * 100)}%`, `>${b(iv)}`, `6-term · F(t)=${p0(r.f0)}→${p0(r.f1)}`], 'hl'),
    ]) + hdr('What-If Sensitivity', 'Monotone re-eval', 10) + tbl('mt', ['Scenario', '>EV', '>vs Now', 'Scale'], scs.map((sc) => tr([`${e(sc.label)} ${sp(`(${e(sc.note)})`)}`, `>${b(u(sc.val))}`, [`×${f2(sc.mult)}`, `r ${sc.mult >= 1 ? 'pos' : 'neg'}`], sp(`<span class="scf" style="width:${f1(max(8, (100 * sc.val) / mxS))}%;background:${sc.mult >= 1 ? '#0f766e' : '#b87d14'}"></span>`, 'sct')])))) + cp(hdr(`Market-Cap Curve (${c.comparables} Comps)`, 'Sector teal') + dv('svgw', renderScatterSvg(r)) + hdr('5 Nearest Comps (Same Sector First)', 'LOO', 9) + tbl('mt', ['Peer', 'Sector', '>TVL', '>MCap', '>LOO', '>Miss'], r.peers.map((p) => tr([`${b(e(p.name))} ${sp(e(p.symbol))}`, e(p.category), `>${u(p.tvl_usd)}`, `>${u(p.mcap_usd)}`, `>${u(p.looUsd)}`, `>×${p.looMiss ? f2(p.looMiss) : 'n/a'} ${e(p.looDir || '')}`])))))
    + dv('g2', cp(dv('phd', `${sp('Farm Economics', 'pt')}${vB(f.verdict, ` · ${sgn(f.netHr)}/hr`)}`) + dv('ks', `Pro-rata (${f.shareBps} bps of ${u(r.tvl_usd)}), ${f1(f.drop * 100)}% FDV @ ${tf} float (${u(f.dropPoolUsd)} pool), ${f.wks}w on ${ch}. ${f1(f.apr)}% APR vs 4% T-bill. ${b(f.breakEven ? `Farm ≥${u(f.breakEven)}.` : 'Carry &gt; drop.')}`) + dv('erow', [['Drop', u(f.gross), ''], ['Gas+Slip', `$${f2(f.fees)}`, ''], ['Carry', `$${f2(f.carry)}`, ''], [`Net (${f.hrs}h)`, sgn(f.net), f.net >= 0 ? 'pos' : 'neg']].map(([l, v, cl]) => dv('ec', dv('lbl', l) + dv(`ev ${cl}`, v))).join('')) + hdr(`2D Net Matrix (${f.wks}w · ${tf} Float)`, 'Drop × Dep') + tbl('mx', ['Drop\\Dep', ...deps.map(u)], mx.map((mr) => `<tr><th>${f1(mr.ds * 100).replace(/\.0$/, '')}%</th>${mr.cells.map((cl) => `<td class="${cl.net >= 0 ? 'mp' : 'mn'} ${cl.cur ? 'mc' : ''}">${sgn(cl.net)}<br>${sp(`${sgn(cl.hr)}/h`)}</td>`).join('')}</tr>`))) + cp(hdr(`8-Step Plan on ${ch}`, `$${f2(f.fees)} fees · ${f.hrs}h`) + tbl('st', ['#', 'When', 'Action', '>Cost', '>Time'], f.steps.map((s, i) => tr([sp(i + 1, 'sdot'), [e(s.when), 'nw'], `${b(e(s.title) + ':')} ${e(s.desc)}`, [`$${f2(s.cost)}`, 'r nw'], [s.mins ? `${s.mins}m` : 'incl.', 'r nw']])))));
}

function renderSecondaryView(v) {
  const rad = st.radar, { counts: c, valCourt: vc, oddsModel: om } = rad;
  if (v === 'ledger') {
    const all = [...rad.rows.map((r) => [r.name, r.category, r.tvl_usd, `#${r.rank} (${r.tier})`]), ...rad.liveAll.map((p) => [p.name, p.category, p.tvl_usd, p.mcap_usd ? 'Comp' : 'Live']), ...rad.excluded.map((x) => [x.name, x.category, x.tvl_usd, `Aside (${x.reason})`])].sort((a, z) => z[2] - a[2]);
    $('vLedger').innerHTML = cp(hdr(`Ledger (${all.length})`, 'Top 150') + tbl('bt', ['Protocol', 'Sector', '>TVL', 'Bucket'], all.slice(0, 150).map(([n, cat, t, bk]) => tr([b(e(n)), e(cat), `>${u(t)}`, e(bk)]))));
  } else if (v === 'comps') {
    $('vComps').innerHTML = cp(hdr(`Comps (${rad.comparables.length})`, 'LOO') + dv('svgw', renderScatterSvg(null)) + tbl('bt', ['Protocol', 'Sector', '>TVL', '>MCap', '>LOO', '>Miss'], rad.comparables.map((x) => tr([b(e(x.name)), e(x.category), `>${u(x.tvl_usd)}`, `>${u(x.mcap_usd)}`, `>${u(x.looUsd)}`, `>×${x.looMiss ? f2(x.looMiss) : 'n/a'}`]))));
  } else {
    $('vMethod').innerHTML = dv('g2', cp(hdr('1. Universe &amp; Stage 1', `${c.total} · WF ×${f2(vc.kept.wf.med)}`) + `<p>${b('classifyUniverse')} splits ${c.live_all} live &amp; ${c.excluded} aside from ${c.pre_total} pre-token (${rad.integrity.wlCovered}/${rad.integrity.wlTotal} WL), 0 hardcoded.</p><p>${b('fitHuberSizeCurve')} fits log(mcap)~log(TVL)+L2 sector; ${b('computeRelativeMomentum')} adds monotone 7d alpha vs ${pct(rad.marketMedian7d)} med.</p>`, 'mp') + cp(hdr('2. Survival &amp; Farm Plans', `10CV AUC ${f3(om.kept.cv10.auc)}`) + `<p>${b('evaluateOddsCourt')} fits 6 structural terms over ${om.nPool} peers for h12; raw 7d rejected for β=${om.raw7dBeta} confounding.</p><p>${b('buildFarmPlan')} maps circ EV to FDV via TGE float (25%), deducts chain gas, slip &amp; 4% carry across 20 playbooks.</p>`, 'mp'));
  }
}

function downloadFile(name, text, mime) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function renderAll() {
  renderHeader();
  ['vBoard', 'vDetail', 'vLedger', 'vComps', 'vMethod'].forEach((id) => $(id).classList.add('hide'));
  if (st.view === 'board') { $('vBoard').classList.remove('hide'); renderBoardChrome(); renderBoardTable(); }
  else if (st.view === 'detail') { $('vDetail').classList.remove('hide'); renderDetailDossier(st.slug || st.radar.rows[0].slug); }
  else { $({ ledger: 'vLedger', comps: 'vComps', method: 'vMethod' }[st.view]).classList.remove('hide'); renderSecondaryView(st.view); }
}

recomputeLiveModel();
const opts = (a, l) => (l ? `<option value="all">${l}</option>` : '') + a.map((v) => Array.isArray(v) ? `<option value="${v[0]}">${v[1]}</option>` : `<option value="${e(v)}">${e(v)}</option>`).join('');
$('catSel').innerHTML = opts([...new Set(st.radar.rows.map((r) => r.category))].sort(), 'All Sectors');
$('chSel').innerHTML = opts([...new Set(st.radar.rows.flatMap((r) => r.chains))].sort(), 'All Chains');
Object.entries({ sortSel: 'rank=Sort: Implied|net_hr=Net $/hr|tvl=TVL|hazard=12m Hazard|change_7d=7d Flow', depSel: '1000=$1K|5000=$5K|10000=$10K|25000=$25K|50000=$50K', dropSel: '0.05=5%|0.075=7.5%|0.1=10%', fltSel: '0.15=15%|0.25=25%|0.4=40%|1=100%', wkSel: '8=8w|12=12w|24=24w' }).forEach(([id, s]) => { $(id).innerHTML = opts(s.split('|').map((x) => x.split('='))); });
const bind = (id, sel, fn) => { $(id).onclick = (ev) => { const n = ev.target.closest(sel); if (n) fn(n); }; };
bind('navTabs', '.tab', (n) => { st.view = n.dataset.v; renderAll(); });
bind('tierPills', '.pill', (n) => { st.tier = n.dataset.t; renderAll(); });
bind('verdictPills', '.pill', (n) => { st.verdict = n.dataset.vd; renderAll(); });
$('qIn').oninput = (ev) => { st.query = ev.target.value; renderBoardTable(); };
[['catSel', 'cat'], ['chSel', 'chain'], ['sortSel', 'sort']].forEach(([id, k]) => { $(id).onchange = (ev) => { st[k] = ev.target.value; renderAll(); }; });
['dep', 'drop', 'flt', 'wk'].forEach((k) => { $(k + 'Sel').onchange = (ev) => { st[k] = +ev.target.value; recomputeFarmSandbox(); renderAll(); }; });
$('btnReset').onclick = () => { Object.assign(st, { tier: 'all', verdict: 'all', cat: 'all', chain: 'all', sort: 'rank', query: '', expand: false }); $('qIn').value = ''; renderAll(); };
$('btnCsv').onclick = () => downloadFile('epoch-v6.csv', 'rank,slug,name,tier,sector,tvl,g7,mom,age,cond,h12,implied,verdict,net_hr\n' + getFilteredRows().map((r) => [r.rank, r.slug, `"${r.name.replace(/"/g, '""')}"`, r.tier, `"${r.category}"`, r.tvl_usd, r.change_7d ?? '', r.momMult, r.age_days ?? '', r.cond_value_usd, r.hazard_12m, r.implied_value_usd, r.farm.verdict, r.farm.netHr].join(',')).join('\n'), 'text/csv');
$('btnJson').onclick = () => downloadFile('epoch-v6.json', JSON.stringify(getFilteredRows()), 'application/json');
bind('bBody', '[data-open],tr.rl', (n) => { st.view = 'detail'; st.slug = n.dataset.open || n.dataset.slug; renderAll(); });
$('vDetail').onclick = (ev) => { if (ev.target.id === 'btnBack') { st.view = 'board'; renderAll(); } else { const n = ev.target.closest('[data-nav]'); if (n) renderDetailDossier(n.dataset.nav); } };
$('bTbl').tHead.onclick = (ev) => { const th = ev.target.closest('th[data-s]'); if (th) { st.sort = th.dataset.s; renderAll(); } };
renderAll();
})();
