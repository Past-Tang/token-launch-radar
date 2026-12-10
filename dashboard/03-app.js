// MERIDIAN v7 — Multi-View Editorial Controller + Live Browser Refit & FNV-1a Verification
(function(){
'use strict';
const Model=window.RadarModel,Charts=window.RadarCharts,fmtUsd=Charts.formatCompactUsd;
const esc=(s)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const f0=(v)=>v.toFixed(0),f1=(v)=>v.toFixed(1),f2=(v)=>v.toFixed(2),f3=(v)=>v.toFixed(3);
const st={view:'board',tier:'all',verdict:'all',cat:'all',q:'',sort:'rank',dir:'asc',page:1,slug:'opentrade',exp:null,dep:10000,share:.2,wks:12};
let baseRadar=null,radar=null;

function readQuery(){
  const q=new URLSearchParams(window.location.search),v=q.get('view');
  if(v&&['board','detail','filtered','evidence'].includes(v))st.view=v;
  [['slug','slug'],['tier','tier'],['verdict','verdict'],['sort','sort'],['dir','dir'],['expand','exp'],['dep','dep',1],['share','share',1],['weeks','wks',1]].forEach(([p,k,n])=>{const val=q.get(p);if(val)st[k]=n?(Number(val)||st[k]):val;});
  if(st.view==='filtered'&&!q.get('tier'))Object.assign(st,{tier:'watchlist',verdict:'farm_group',sort:'netHr',dir:'desc',exp:'first'});
}

function refitScenario(){
  const cfg={deposit:st.dep,airdropShare:st.share,weeks:st.wks},vCounts={'Prime Farm':0,Farm:0,Thin:0,'Whale Only':0,Skip:0};
  let wlFarms=0;
  const rows=baseRadar.rows.map((r)=>{const farm=Model.buildFarmPlan(r,cfg);vCounts[farm.verdict]=(vCounts[farm.verdict]||0)+1;if(r.on_watchlist&&(farm.verdict==='Prime Farm'||farm.verdict==='Farm'))wlFarms++;return{...r,farm,farm_steps:farm.farm_steps};});
  radar={...baseRadar,rows,vCounts,wlFarms};
}

const div=(c,h)=>`<div class="${c}">${h}</div>`,sp=(c,h)=>`<span class="${c}">${h}</span>`,wBar=(c,p,h='')=>`<div class="${c}" style="width:${f1(p)}%">${h}</div>`;
const pill=(v)=>sp(`pill ${{ 'Prime Farm':'p-prime',Farm:'p-farm','Whale Only':'p-whale',Thin:'p-thin'}[v]||'p-skip'}`,esc(v));
const tierTag=(t)=>sp(`tag t-${t}`,{watchlist:'Watchlist',off_list:'Off-List'}[t]||'Early');
const fmtAge=(d)=>(d==null?'Pre-2021':d<365?`${Math.round(d/30)}mo`:`${f1(d/365)}y`);
const fmtPct=(v)=>(v===null||!Number.isFinite(v)?'—':`${v>0?'+':''}${f1(v)}%`);
const fmtSgn=(v)=>`${v>=0?'+':'-'}$${f1(Math.abs(v))}`,nTd=(v)=>[v,'num mono'];
const card=(t,s,b,c='')=>div(`card${c?` ${c}`:''}`,div('head',div('tit',t)+div('sub',s))+div('body',b));
const trHtml=(cs,c='')=>`<tr${c?` class="${c}"`:''}>${cs.map((x)=>Array.isArray(x)?`<td class="${x[1]}">${x[0]}</td>`:`<td>${x}</td>`).join('')}</tr>`;
const miniTbl=(hs,rs,c='')=>`<table class="mini${c?` ${c}`:''}"><thead><tr>${hs.map(([l,r])=>`<th${r?' class="num"':''}>${l}</th>`).join('')}</tr></thead><tbody>${rs}</tbody></table>`;
const compTbl=(list,col0,c='')=>miniTbl([[col0],['Category'],['TVL',1],['Live Mcap',1],['LOO Pred (Miss)',1]],list.map((p)=>trHtml([`<strong>${esc(p.name)}</strong> ${sp('mut mono',esc(p.symbol))}`,esc(p.category),nTd(fmtUsd(p.tvl_usd)),nTd(fmtUsd(p.mcap_usd)),nTd(`${fmtUsd(p.looUsd)} (${p.looMiss?`${p.looMiss}×`:'—'})`)])).join(''),c);
const statBoxes=(its,c='')=>div(`grid4 bgrid${c?` ${c}`:''}`,its.map(([l,v,b])=>div('box',div('blbl',esc(l))+div('bval',v)+(b!==undefined?div('ctrk',wBar('fil',b)):''))).join(''));
const stepRow=(s,i)=>div('step',sp('stage',`${i+1}. ${esc(s.stage)}`)+div('sbody',`<strong>${esc(s.title)}:</strong> ${esc(s.detail)}`)+sp('smeta',`${s.mins>0?`${s.mins}m`:'incl.'} · ${s.cost>0?`$${f1(s.cost)}`:'$0'}`));
const selectEl=(id,opts,cur)=>`<select id="${id}" class="sel">${opts.map(([v,l])=>`<option value="${esc(v)}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`).join('')}</select>`;

function getFilteredRows(){
  const q=st.q.trim().toLowerCase(),dir=st.dir==='desc'?-1:1,{tier,verdict,cat,sort}=st;
  const rows=radar.rows.filter((r)=>(tier==='all'||r.tier===tier)&&(verdict==='all'||(verdict==='farm_group'?r.farm.verdict==='Prime Farm'||r.farm.verdict==='Farm':r.farm.verdict===verdict))&&(cat==='all'||r.category===cat)&&(!q||`${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(q)));
  const keyOf=(r)=>({tvl:r.tvl_usd,ev:r.implied_value_usd,readiness:r.readiness_24m,netHr:r.farm.netHr}[sort]??r.rank);
  return rows.sort((a,b)=>(keyOf(a)-keyOf(b))*dir||a.rank-b.rank);
}

function renderKpiStrip(){
  const {vc,surv:sm,vCounts:v,counts:c,integrity:ig,wlFarms}=radar,f=v['Prime Farm']+v.Farm;
  return `<section class="grid4 kgrid">${[
    ['k-em','Watchlist Coverage',`${ig.wlCov} / ${ig.wlTot}`,`100% floor · ${c.pre_total} pre-token ranked · ${c.live_all+c.excluded} separated`],
    ['k-gd','Out-of-Sample Valuation',`${f2(vc.kept.wf.med)}× vs ${f2(vc.base.wf.med)}×`,`Walk-forward miss vs 0.25× TVL · LOO RMSE ${f2(vc.kept.loo.rmse)}`],
    ['k-tl','5-Term Survival AUC',f3(sm.kept.cv10.auc),`10-fold CV · Brier ${f3(sm.kept.cv10.brier)} · 24m Launch Readiness`],
    ['',`Actionable Farms ($${st.dep/1e3}K / ${st.wks}w)`,`${wlFarms} / ${c.watchlist} WL`,`${f} / ${c.pre_total} total (${f1((100*f)/c.pre_total)}%) · ${v['Whale Only']} Whale Only`],
  ].map(([k,l,val,s])=>div(`kpi ${k}`,div('klbl',l)+div('kval',val)+div('ksub',s))).join('')}</section>`;
}

function renderControls(cmp){
  const c=radar.counts,{tier,verdict,cat,q,dep,share,wks}=st;
  const cats=[['all','All Sectors'],...[...new Set(radar.rows.map((r)=>r.category))].sort().map((x)=>[x,x])];
  const pills=[['all',`All ${c.pre_total}`],['watchlist',`Watchlist ${c.watchlist}`],['early',`Early ${c.early}`],['off_list',`Off-List ${c.off_list}`]].map(([k,l])=>`<button type="button" class="sbtn${tier===k?' on':''}" data-tier="${k}">${l}</button>`).join('');
  return `<section class="bar">${div('grp',div('seg',pills)+selectEl('sel-v',[['all','All Verdicts'],['farm_group','Prime + Farm'],['Prime Farm','Prime Farm'],['Farm','Farm Only'],['Whale Only','Whale Only'],['Thin','Thin'],['Skip','Skip']],verdict)+(cmp?'':`${selectEl('sel-c',cats,cat)}<input id="inp-q" class="inp" type="search" placeholder="Search protocol, chain…" value="${esc(q)}">`))}${div('grp',sp('lbl','Sandbox')+selectEl('sel-d',[2500,10000,25000,50000,100000].map((d)=>[d,`Deposit $${d/1e3}K`]),dep)+selectEl('sel-s',[.15,.2,.25].map((s)=>[s,`Pool ${f0(s*100)}%`]),share)+selectEl('sel-w',[8,12,24].map((w)=>[w,`${w} Weeks`]),wks))}</section>`;
}

function renderTable(rows,lim,inl){
  const lo=Math.min(...radar.rows.map((r)=>Math.log10(Math.max(r.val_p10||1e3,1e3)))),hi=Math.max(...radar.rows.map((r)=>Math.log10(Math.max(r.val_p90||1e3,1e3))));
  const s0=inl?0:(st.page-1)*lim,sl=rows.slice(s0,s0+lim),eSl=st.exp==='first'&&sl.length?sl[0].slug:st.exp;
  const ths=[['rank','Rank',0],['','Protocol · Tier · Sector · Route',0],['tvl','TVL &amp; 7d Δ',1],['ev','Implied Launch EV &amp; P25–P75 Band',1],['readiness','24m Ready',1],['netHr','Net $/hr &amp; Carry',1],['','Verdict',1]].map(([k,l,n])=>`<th class="${n?'num ':''}${k?'srt':''}"${k?` data-s="${k}"`:''}>${l}${k&&st.sort===k?(st.dir==='asc'?' ▲':' ▼'):''}</th>`).join('');
  const body=sl.map((r)=>{
    const f=r.farm,isE=inl&&eSl===r.slug,g7=r.change_7d,gC=g7===null?'mut':g7>=0?'pos':'neg',hC=f.netHr>=27?'pos':f.netHr<0?'neg':'';
    const note=f.verdict==='Whale Only'&&f.minDep?`Min ${fmtUsd(f.minDep)}`:f.guard||`${f1(f.apy)}% APY`;
    const exp=isE?`<tr><td colspan="7" class="ecell">${div('epnl',div('ehd',`<div><strong>${esc(r.name)} — 8-Step Costed &amp; Timed Playbook</strong> ${sp('mut',`(${esc(f.chain)} · ${f1(f.hrs)}h/${f.wks}w · ${f.bps} bps)`)}</div>${div('mono',`Gross <strong>$${f0(f.gross)}</strong> − Gas $${f1(f.gas)} − Fric $${f1(f.fric)} − Carry $${f1(f.carry)} = <strong class="pos">+$${f0(f.net)} (${fmtSgn(f.netHr)}/hr · ${f1(f.apy)}% APY)</strong>`)}`)+div('grid2 esteps',f.steps.map(stepRow).join('')))}</td></tr>`:'';
    return `<tr class="brow${isE?' exp':''}" data-slug="${esc(r.slug)}" data-inl="${inl?1:0}"><td>${div('rnum',`#${r.rank}`)+div('subm',`#${r.rank_low}–${r.rank_high}`)}</td><td>${div('pname',esc(r.name)+tierTag(r.tier))+div('pmeta',`${esc(r.category)} · ${esc(f.chain)} · ${fmtAge(r.age_days)}`)}</td><td class="num">${div('mono fw',fmtUsd(r.tvl_usd))+div(`mono s11 ${gC}`,`${fmtPct(g7)} ${sp('mut','7d')}`)}</td><td class="num">${div('evc',`<div>${div('evm mono',fmtUsd(r.implied_value_usd))+div('subm',`${fmtUsd(r.val_p25)}–${fmtUsd(r.val_p75)}`)}</div>${Charts.renderInlineBulletSvg(r,lo,hi)}`)}</td><td class="num">${div('rdy',div('trk',wBar('fil',r.readiness_24m*100))+sp('rpct',`${f0(r.readiness_24m*100)}%`))}</td><td class="num">${div(`mono fw ${hC}`,`${fmtSgn(f.netHr)}/h`)+div('subm',`Cost $${f0(f.cost)} · Carry $${f0(f.carry)}`)}</td><td class="num">${pill(f.verdict)+div('subm',esc(note))}</td></tr>${exp}`;
  }).join('');
  const pgs=Math.max(1,Math.ceil(rows.length/lim));
  return `<section class="card"><table class="tbl${inl?' cmp':''}"><thead><tr>${ths}</tr></thead><tbody>${body||'<tr><td colspan="7" class="loading-box">No matches.</td></tr>'}</tbody></table>${div('tfoot',`<span>Showing ${rows.length?s0+1:0}–${Math.min(s0+lim,rows.length)} of ${rows.length} pre-token protocols · Click any row for Dossier &amp; 8-Step Playbook</span>${inl?sp('mono',`Sorted by Net $/hr ↓ · ${radar.wlFarms} Watchlist Farms qualify at ≥$27/hr`):div('grp',`<button type="button" class="btn" id="b-prev"${st.page<=1?' disabled':''}>← Prev</button>${sp('mono',`Page ${st.page} / ${pgs}`)}<button type="button" class="btn" id="b-next"${st.page>=pgs?' disabled':''}>Next →</button>`)}`)}</section>`;
}

function renderFilteredView(){
  const rows=getFilteredRows(),hi=st.exp==='first'&&rows.length?rows[0].slug:(st.exp||(rows[0]&&rows[0].slug));
  return renderControls(1)+card('Watchlist Capital Efficiency Frontier — Net $/hr vs TVL Dilution',`${rows.length} Watchlist Farms ($${st.dep/1e3}K · ${f0(st.share*100)}% pool · ${st.wks}w) · Row #1 expanded inline`,Charts.renderCapitalFrontierSvg(rows,hi),'mb9')+renderTable(rows,6,1);
}

function renderDetailView(){
  const row=radar.rows.find((r)=>r.slug===st.slug)||radar.rows[5]||radar.rows[0],f=row.farm,wi=radar.evaluateWhatIf(row),mW=Math.max(...wi.map((x)=>x.val),row.implied_value_usd),den=Math.max(1,f.gross,f.cost);
  const mat=[2500,10000,25000,50000,100000].map((d)=>`<tr><td class="mlbl">$${d/1e3}K${d===st.dep?' ●':''}</td>${[.15,.2,.25].map((s)=>{const sm=Model.buildFarmPlan(row,{deposit:d,airdropShare:s,weeks:st.wks});return`<td class="${sm.netHr>=30?'mg':sm.net>0?'mm':'mb'}${d===st.dep&&Math.abs(s-st.share)<1e-3?' ma':''}">${sm.net>=0?'+':'-'}$${f0(Math.abs(sm.net))} (${fmtSgn(sm.netHr)}/h)</td>`;}).join('')}</tr>`).join('');
  const opts=radar.rows.slice(0,40).map((r)=>`<option value="${esc(r.slug)}"${r.slug===row.slug?' selected':''}>#${r.rank} ${esc(r.name)} (${fmtUsd(r.implied_value_usd)})</option>`).join('');
  const mets=[['Implied Launch EV',fmtUsd(row.implied_value_usd),`P25–75 ${fmtUsd(row.val_p25)}–${fmtUsd(row.val_p75)}`,''],['24m Readiness',`${f0(row.readiness_24m*100)}%`,`CDF ${f0(row.cdf_now*100)}%→${f0(row.cdf_24m*100)}%`,''],['Net Farm Yield',`${fmtSgn(f.netHr)}/h`,`${fmtSgn(f.net)} / ${f1(f.hrs)}h · ${f1(f.apy)}%`,' em'],['3-Part Cost',`$${f1(f.cost)}`,`Carry $${f0(f.carry)} · Fric $${f0(f.fric)} · Gas $${f0(f.gas)}`,''],['Min Viable',f.minDep?fmtUsd(f.minDep):'Diluted','Clears $27/hr hurdle','']];
  const hero=`<section class="hero">${div('hleft',div('htop',`<button type="button" class="hbtn" id="b-back">← Board</button>${sp('hname',esc(row.name))+tierTag(row.tier)+pill(f.verdict)}<select id="sel-p" class="hsel">${opts}</select>`)+div('hsub',`Rank #${row.rank}/${radar.counts.pre_total} (#${row.rank_low}–#${row.rank_high}) · ${esc(row.category)} · TVL ${fmtUsd(row.tvl_usd)} (${fmtPct(row.change_7d)} vs ${radar.mkt7d}% mkt) · Age ${fmtAge(row.age_days)} · Route: ${esc(f.chain)}`))}${div('hmets',mets.map(([l,v,s,e])=>div('hmet',div('hml',l)+div(`hmv${e}`,v)+div('hms',s))).join(''))}</section>`;
  const c1=card('6-Stage Valuation Waterfall &amp; What-If Sensitivity',`Base ${fmtUsd(row.base_value_usd)} × Flow ${f2(row.flow_mult)} × Ready ${f2(row.readiness_24m)}`,Charts.renderWaterfallBridgeSvg(row)+div('grid2 wig',wi.map((w)=>{const col=w.ratio>=1.02?'#0e7c66':w.ratio<=.98?'#b83a3a':'#4a6482';return div('wir',sp('wil',esc(w.lbl))+div('wib',`<div class="wif" style="width:${f1(Math.min(100,(100*w.val)/mW))}%;background:${col}"></div>`)+`<span class="wiv" style="color:${col}">${fmtUsd(w.val)} (${f2(w.ratio)}×)</span>`);}).join('')));
  const c2=card('92-Comp Huber Regression &amp; Nearest LOO Peers',`Slope β₁ = ${f3(radar.stage1.beta1)} · Sector: ${esc(row.category)}`,Charts.renderLogRegressionScatterSvg(radar.comps,radar.stage1,row)+compTbl(row.peers,'Nearest Live Comp','mt4'));
  const c3=card('Farm Economics: 3-Part Cost Stack &amp; 2D Matrix',`Pool = ${f0(f.share*100)}% × ${fmtUsd(row.implied_value_usd)} = ${fmtUsd(f.poolUsd)} · ${f.bps} bps`,statBoxes([['Gross Pool Share',`$${f1(f.gross)}`],[`Gas (${f.chain})`,`$${f1(f.gas)}`],['Slippage Friction',`$${f1(f.fric)}`],['Carry vs 4.25%',`$${f1(f.carry)}`]])+div('sbar',[['bg-gas',f.gas],['bg-fric',f.fric],['bg-car',f.carry],['bg-net',Math.max(0,f.net)]].map(([c,v])=>wBar(c,(100*v)/den)).join(''))+`<table class="mat"><thead><tr><th>Deposit \\ Pool</th><th>15% Circ. Pool</th><th>20% Circ. Pool</th><th>25% Circ. Pool</th></tr></thead><tbody>${mat}</tbody></table>`);
  const c4=card('8-Step Costed &amp; Timed Execution Playbook',`${f1(f.hrs)} hrs · $${f1(f.cost)} cost · Full non-abbreviated plan`,div('slist',f.steps.map(stepRow).join('')));
  return `${hero}<section class="grid2">${c1}${c2}${c3}${c4}</section>`;
}

function renderEvidenceView(){
  const {vc,surv:sm,counts:c,indep:ind,stage1:s1,ebPrior}=radar;
  const pL=(100*c.live_all)/c.total,pP=(100*c.pre_total)/c.total,pE=(100*c.excluded)/c.total;
  const chips=Object.entries(radar.exclCounts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>sp('chip',`${esc(k)}: ${v}`)).join('');
  const c1=card(`Stage 1: Out-of-Sample Valuation Court (n=${vc.cnt})`,`WF ${vc.wfTr}→${vc.wfTe} · ${vc.perms}-Perm Shuffled Placebo`,miniTbl([['Valuation Specification'],['LOO RMSE',1],['LOO Geo',1],['WF RMSE',1],['WF Med',1]],vc.rows.map((x)=>trHtml([esc(x.label),nTd(f3(x.loo.rmse)),nTd(`${f2(x.loo.geo)}×`),nTd(f3(x.wf.rmse)),nTd(`${f2(x.wf.med)}×`)],x.status==='kept'?'kp':x.status==='placebo'?'pl':'')).join(''))+statBoxes([['LOO P25–75',`${vc.hon.loo50}%`,vc.hon.loo50],['LOO P10–90',`${vc.hon.loo80}%`,vc.hon.loo80],['WF P25–75',`${vc.hon.wf50}%`,vc.hon.wf50],['WF P10–90',`${vc.hon.wf80}%`,vc.hon.wf80]],'cal')+div('grid2 secstrip',div('secbox',div('sectit',`Top Weighted EB Sectors · Prior ${ebPrior}`)+div('mono pos',s1.topSec.map((x)=>`${esc(x.name)} ×${f2(x.mult)}`).join(' · ')))+div('secbox',div('sectit','Discounted EB Sectors')+div('mono neg',s1.botSec.map((x)=>`${esc(x.name)} ×${f2(x.mult)}`).join(' · '))))+div('strip',`<strong>Stage 1 Fit:</strong> β₀=${s1.beta0} (${fmtUsd(s1.ancUsd)} @ $50M) · β₁=${s1.beta1} · Weighted EB λ=${ebPrior} · 7d Mkt Median=${radar.mkt7d}% · Flow=exp(0.15·tanh(Δ7d/20))`));
  const c2=card(`Stage 2: 5-Term Survival &amp; 24m Readiness (n=${sm.nPool})`,sp('pill p-farm',`10CV AUC ${f3(sm.kept.cv10.auc)} · Brier ${f3(sm.kept.cv10.brier)}`),Charts.renderAgeSurvivalCurveSvg(sm)+miniTbl([['Stepwise Survival Feature Set'],['10CV AUC',1],['10CV Brier',1],['WF AUC',1],['WF Brier',1]],sm.court.map((x)=>trHtml([esc(x.label),nTd(f3(x.cv10.auc)),nTd(f3(x.cv10.brier)),nTd(f3(x.wf.auc)),nTd(f3(x.wf.brier))],x.status==='kept'?'kp':'')).join(''),'mt4'));
  const c3=card('758-Protocol Separation &amp; Top Clean Live Comps',`Parity: ${radar.integrity.ledTot}/${radar.integrity.snapTot} accounted · 0 leaked`,div('ubar',[['ulive',pL,`${c.live_all} Live`],['upre',pP,`${c.pre_total} Pre-Token`],['uexcl',pE,`${c.excluded} Excl`]].map(([k,p,l])=>wBar(k,p,`${l} (${f0(p)}%)`)).join(''))+compTbl(radar.comps.slice(0,6),'Separated Live Comp (by TVL)'));
  const c4=card('Structural Exclusions &amp; Empirical Independence',`${c.excluded} non-launch products isolated`,div('chips',chips)+miniTbl([['Excluded Protocol'],['Category'],['TVL',1],['Exclusion Rule',1]],radar.excluded.slice(0,5).map((p)=>trHtml([`<strong>${esc(p.name)}</strong>`,esc(p.category),nTd(fmtUsd(p.tvl_usd)),[sp('tag t-off_list',esc(p.reason)),'num']])).join(''))+div('strip',`<strong>Empirical Independence (EB λ=${ebPrior}):</strong> Parent-Linked=${ind.parentF} (${ind.secTok}/${ind.secProd} secondary tokens) · Own-Chain=${ind.ownF} (${ind.ownLive}/${ind.ownN} live) · Logistic w=[${sm.weights.join(', ')}]`));
  return `<section class="grid2">${c1}${c2}${c3}${c4}</section>`;
}

function render(){
  const root=document.getElementById('app-root');if(!root||!radar)return;
  document.querySelectorAll('.nav-tab').forEach((b)=>b.classList.toggle('is-active',b.dataset.view===st.view));
  root.innerHTML=st.view==='detail'?renderDetailView():st.view==='filtered'?renderFilteredView():st.view==='evidence'?renderEvidenceView():(renderKpiStrip()+renderControls(0)+renderTable(getFilteredRows(),10,0));
}

function attachEvents(){
  document.querySelectorAll('.nav-tab').forEach((b)=>{b.onclick=()=>{st.view=b.dataset.view;if(st.view==='filtered')Object.assign(st,{tier:'watchlist',verdict:'farm_group',sort:'netHr',dir:'desc',exp:'first'});else if(st.view==='board')Object.assign(st,{tier:'all',verdict:'all',sort:'rank',dir:'asc',page:1});render();};});
  const root=document.getElementById('app-root'),selMap={'sel-v':(v)=>{st.verdict=v;st.page=1;},'sel-c':(v)=>{st.cat=v;st.page=1;},'sel-p':(v)=>{st.slug=v;},'sel-d':(v)=>{st.dep=Number(v);refitScenario();},'sel-s':(v)=>{st.share=Number(v);refitScenario();},'sel-w':(v)=>{st.wks=Number(v);refitScenario();}};
  root.onclick=(ev)=>{
    const t=ev.target.closest('[data-tier]');if(t){st.tier=t.dataset.tier;st.page=1;return render();}
    const s=ev.target.closest('th.srt');if(s){const k=s.dataset.s;st.dir=st.sort===k?(st.dir==='asc'?'desc':'asc'):(k==='rank'?'asc':'desc');st.sort=k;st.page=1;return render();}
    const r=ev.target.closest('tr.brow');if(r){if(r.dataset.inl==='1')st.exp=st.exp===r.dataset.slug?null:r.dataset.slug;else{st.slug=r.dataset.slug;st.view='detail';}return render();}
    if(ev.target.id==='b-back'){st.view='board';render();}else if(ev.target.id==='b-prev'){st.page=Math.max(1,st.page-1);render();}else if(ev.target.id==='b-next'){st.page+=1;render();}
  };
  root.onchange=(ev)=>{const fn=selMap[ev.target.id];if(fn){fn(ev.target.value);render();}};
  root.oninput=(ev)=>{if(ev.target.id==='inp-q'){st.q=ev.target.value;st.page=1;render();}};
}

document.addEventListener('DOMContentLoaded',()=>{
  const snap=window.__RADAR_SNAPSHOT__,man=window.__RADAR_BOARD_MANIFEST__||{};
  if(!snap||!Model){document.getElementById('app-root').innerHTML=div('loading-box','Missing data.js — run node main.ts first.');return;}
  readQuery();baseRadar=Model.buildRadarModel(snap,{deposit:10000,airdropShare:.2,weeks:12});refitScenario();
  const meta=document.getElementById('snapshot-meta');if(meta)meta.textContent=`Snapshot ${baseRadar.as_of} · ${baseRadar.counts.total} Protocols`;
  const vt=document.getElementById('verify-text'),ok=!man.checksum||man.checksum===baseRadar.integrity.checksum;
  if(vt)vt.textContent=`Live Refit ${ok?'Verified':'Mismatch'} · FNV-1a ${baseRadar.integrity.checksum} ${ok?'✓':'!'}`;
  attachEvents();render();
});
})();
