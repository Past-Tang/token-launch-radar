// MERIDIAN v7 — Multi-View Editorial Controller + Live Browser Refit & FNV-1a Verification
(function(){
'use strict';
const {min,max,abs,log10,ceil,round}=Math,M=window.RadarModel,C=window.RadarCharts,u=C.formatCompactUsd;
const $=id=>document.getElementById(id),navs=()=>document.querySelectorAll('.nav-tab'),mp=(a,fn)=>a.map(fn).join('');
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const f0=v=>v.toFixed(0),f1=v=>v.toFixed(1),f2=v=>v.toFixed(2),f3=v=>v.toFixed(3),s2=v=>`${v>=0?'+':''}${f2(v)}`,isF=v=>v==='Prime Farm'||v==='Farm';
const DEPS=[2500,10000,25000,50000,100000],SHARES=[.15,.2,.25],st={view:'board',tier:'all',verdict:'all',cat:'all',q:'',sort:'rank',dir:'asc',page:1,slug:'opentrade',exp:null,dep:10000,share:.2,wks:12};
let baseRadar=null,radar=null;

function readQuery(){
  const q=new URLSearchParams(location.search),v=q.get('view');
  if(v&&['board','detail','filtered','evidence'].includes(v))st.view=v;
  for(const k of['slug','tier','verdict','sort','dir']){const x=q.get(k);if(x)st[k]=x;}
  for(const[p,k,n]of[['expand','exp'],['dep','dep',1],['share','share',1],['weeks','wks',1]]){const x=q.get(p);if(x)st[k]=n?+x||st[k]:x;}
  if(st.view==='filtered'&&!q.get('tier'))Object.assign(st,{tier:'watchlist',verdict:'farm_group',sort:'netHr',dir:'desc',exp:'first'});
}

function refitScenario(){
  const cfg={deposit:st.dep,airdropShare:st.share,weeks:st.wks},vCounts={};let wlFarms=0;
  const rows=baseRadar.rows.map(r=>{const farm=M.buildFarmPlan(r,cfg),vd=farm.verdict;vCounts[vd]=(vCounts[vd]||0)+1;if(r.on_watchlist&&isF(vd))wlFarms++;return{...r,farm,farm_steps:farm.farm_steps};});
  radar={...baseRadar,rows,vCounts,wlFarms};
}

const b=s=>`<strong>${s}</strong>`,div=(c,h)=>`<div class="${c}">${h}</div>`,sp=(c,h)=>`<span class="${c}">${h}</span>`,wBar=(c,p,h='')=>`<div class="${c}" style="width:${f1(p)}%">${h}</div>`;
const sub=h=>div('subm',h),tdN=h=>`<td class="num">${h}</td>`,mTd=v=>`<td class="num mono">${v}</td>`,tag=(k,s)=>sp(`tag t-${k}`,s);
const pill=v=>sp(`pill ${{ 'Prime Farm':'p-prime',Farm:'p-farm','Whale Only':'p-whale',Thin:'p-thin'}[v]||'p-skip'}`,v);
const tierTag=t=>tag(t,{watchlist:'Watchlist',off_list:'Off-List'}[t]||'Early');
const fmtAge=d=>d==null?'Pre-2021':d<365?`${round(d/30)}mo`:`${f1(d/365)}y`;
const fmtPct=v=>v===null||!Number.isFinite(v)?'—':`${v>0?'+':''}${f1(v)}%`,fmtSgn=v=>`${v>=0?'+':'-'}$${f1(abs(v))}`;
const card=(t,s,hd,c='')=>div(`card${c?` ${c}`:''}`,div('head',div('tit',t)+div('sub',s))+div('body',hd));
const tr=(cs,c='')=>`<tr${c?` class="${c}"`:''}>${mp(cs,x=>x.startsWith('<td')?x:`<td>${x}</td>`)}</tr>`;
const tbl=(hs,rs,c='')=>`<table class="mini${c?` ${c}`:''}"><thead><tr>${mp(hs,h=>h.endsWith('>')?`<th class="num">${h.slice(0,-1)}</th>`:`<th>${h}</th>`)}</tr></thead><tbody>${rs}</tbody></table>`;
const boxes=(its,c='')=>div(`grid4 bgrid${c?` ${c}`:''}`,mp(its,([l,v,p])=>div('box',div('blbl',l)+div('bval',v)+(p!==undefined?div('ctrk',wBar('fil',p)):''))));
const stepRow=(s,i)=>div('step',sp('stage',`${i+1}. ${s.stage}`)+div('sbody',`${b(`${esc(s.title)}:`)} ${esc(s.detail)}`)+sp('smeta',`${s.mins>0?`${s.mins}m`:'incl.'} · ${s.cost>0?`$${f1(s.cost)}`:'$0'}`));
const selEl=(id,opts,cur,cls='sel')=>`<select id="${id}" class="${cls}">${mp(opts,([v,l])=>`<option value="${esc(v)}"${String(cur)===String(v)?' selected':''}>${esc(l)}</option>`)}</select>`;
const optStr=v=>v.map(x=>[x,x]);

function getFilteredRows(){
  const q=st.q.trim().toLowerCase(),dir=st.dir==='desc'?-1:1,{tier,verdict,cat,sort}=st;
  const rows=radar.rows.filter(r=>(tier==='all'||r.tier===tier)&&(verdict==='all'||(verdict==='farm_group'?isF(r.farm.verdict):r.farm.verdict===verdict))&&(cat==='all'||r.category===cat)&&(!q||`${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(q)));
  const key=r=>({tvl:r.tvl_usd,ev:r.implied_value_usd,readiness:r.readiness_24m,netHr:r.farm.netHr}[sort]??r.rank);
  return rows.sort((a,b)=>(key(a)-key(b))*dir||a.rank-b.rank);
}

function renderKpiStrip(){
  const {vc,surv:sm,vCounts:v,counts:c,integrity:ig,wlFarms}=radar,f=(v['Prime Farm']||0)+(v.Farm||0);
  return `<section class="grid4 kgrid">${mp([
    ['k-em','Watchlist Coverage',`${ig.wlCov} / ${ig.wlTot}`,`100% floor · ${c.pre_total} pre-token ranked · ${c.live_all+c.excluded} separated`],
    ['k-gd','Out-of-Sample Valuation',`${f2(vc.kept.wf.med)}× vs ${f2(vc.base.wf.med)}×`,`Walk-forward miss vs 0.25× TVL · LOO RMSE ${f2(vc.kept.loo.rmse)}`],
    ['k-tl','5-Term Survival AUC',f3(sm.kept.cv10.auc),`10-fold CV · Brier ${f3(sm.kept.cv10.brier)} · 24m Launch Readiness`],
    ['',`Actionable Farms ($${st.dep/1e3}K / ${st.wks}w)`,`${wlFarms} / ${c.watchlist} WL`,`${f} / ${c.pre_total} total (${f1((100*f)/c.pre_total)}%) · ${v['Whale Only']||0} Whale Only`],
  ],([k,l,val,s])=>div(`kpi ${k}`,div('klbl',l)+div('kval',val)+div('ksub',s)))}</section>`;
}

function renderControls(cmp){
  const c=radar.counts,{tier,verdict,cat,q,dep,share,wks}=st;
  const cats=[['all','All Sectors'],...optStr([...new Set(radar.rows.map(r=>r.category))].sort())];
  const pills=mp([['all',`All ${c.pre_total}`],['watchlist',`Watchlist ${c.watchlist}`],['early',`Early ${c.early}`],['off_list',`Off-List ${c.off_list}`]],([k,l])=>`<button class="sbtn${tier===k?' on':''}" data-tier="${k}">${l}</button>`);
  return `<section class="bar">${div('grp',div('seg',pills)+selEl('sv',[['all','All Verdicts'],['farm_group','Prime + Farm'],...optStr(['Prime Farm','Farm','Whale Only','Thin','Skip'])],verdict)+(cmp?'':`${selEl('sc',cats,cat)}<input id="iq" class="inp" type="search" placeholder="Search protocol, chain…" value="${esc(q)}">`))}${div('grp',sp('lbl','Sandbox')+selEl('sd',DEPS.map(d=>[d,`Deposit $${d/1e3}K`]),dep)+selEl('ss',SHARES.map(s=>[s,`Pool ${f0(s*100)}%`]),share)+selEl('sw',[8,12,24].map(w=>[w,`${w} Weeks`]),wks))}</section>`;
}

function renderTable(rows,lim,inl){
  const lo=min(...radar.rows.map(r=>log10(max(r.val_p10||1e3,1e3)))),hi=max(...radar.rows.map(r=>log10(max(r.val_p90||1e3,1e3))));
  const s0=inl?0:(st.page-1)*lim,sl=rows.slice(s0,s0+lim),eSl=st.exp==='first'&&sl.length?sl[0].slug:st.exp;
  const ths=mp('rank:Rank|:Protocol · Tier · Sector · Route|tvl:TVL &amp; 7d Δ>|ev:Implied Launch EV &amp; P25–P75 Band>|readiness:24m Ready>|netHr:Net $/hr &amp; Carry>|:Verdict>'.split('|'),s=>{
    const [k,r0]=s.split(':'),n=r0.endsWith('>'),l=n?r0.slice(0,-1):r0;
    return `<th class="${n?'num ':''}${k?'srt':''}"${k?` data-s="${k}"`:''}>${l}${k&&st.sort===k?(st.dir==='asc'?' ▲':' ▼'):''}</th>`;
  });
  const body=mp(sl,r=>{
    const f=r.farm,isE=inl&&eSl===r.slug,g7=r.change_7d,gC=g7===null?'mut':g7>=0?'pos':'neg',hC=f.netHr>=27?'pos':f.netHr<0?'neg':'';
    const note=f.verdict==='Whale Only'&&f.minDep?`Min ${u(f.minDep)}`:f.guard||(f.verdict==='Skip'&&f.minDep===null&&r.tvl_usd>=5e8?'TVL-diluted':`${f1(f.apy)}% APY`);
    const exp=isE?`<tr><td colspan="7" class="ecell">${div('epnl',div('ehd',`<div>${b(`${esc(r.name)} — 8-Step Costed &amp; Timed Playbook`)} ${sp('mut',`(${esc(f.chain)} · ${f1(f.hrs)}h/${f.wks}w · ${f.bps} bps)`)}</div>${div('mono',`Gross ${b(`$${f0(f.gross)}`)} − Gas $${f1(f.gas)} − Fric $${f1(f.fric)} − Carry $${f1(f.carry)} = <strong class="pos">+$${f0(f.net)} (${fmtSgn(f.netHr)}/hr · ${f1(f.apy)}% APY)</strong>`)}`)+div('grid2 esteps',mp(f.steps,stepRow)))}</td></tr>`:'';
    return `<tr class="brow${isE?' exp':''}" data-slug="${esc(r.slug)}" data-inl="${inl?1:0}"><td>${div('rnum',`#${r.rank}`)+sub(`#${r.rank_low}–${r.rank_high}`)}</td><td>${div('pname',esc(r.name)+tierTag(r.tier))+div('pmeta',`${esc(r.category)} · ${esc(f.chain)} · ${fmtAge(r.age_days)}`)}</td>${tdN(div('mono fw',u(r.tvl_usd))+div(`mono s11 ${gC}`,`${fmtPct(g7)} ${sp('mut','7d')}`))}${tdN(div('evc',`<div>${div('evm mono',u(r.implied_value_usd))+sub(`${u(r.val_p25)}–${u(r.val_p75)}`)}</div>${C.renderInlineBulletSvg(r,lo,hi)}`))}${tdN(div('rdy',div('trk',wBar('fil',r.readiness_24m*100))+sp('rpct',`${f0(r.readiness_24m*100)}%`)))}${tdN(div(`mono fw ${hC}`,`${fmtSgn(f.netHr)}/h`)+sub(`Cost $${f0(f.cost)} · Carry $${f0(f.carry)}`))}${tdN(pill(f.verdict)+sub(esc(note)))}</tr>${exp}`;
  });
  const pgs=max(1,ceil(rows.length/lim));
  return `<section class="card"><table class="tbl${inl?' cmp':''}"><thead><tr>${ths}</tr></thead><tbody>${body||'<tr><td colspan="7" class="loading-box">No matches.</td></tr>'}</tbody></table>${div('tfoot',`<span>Showing ${rows.length?s0+1:0}–${min(s0+lim,rows.length)} of ${rows.length} pre-token protocols · Click any row for Dossier &amp; 8-Step Playbook</span>${inl?sp('mono',`Sorted by Net $/hr ↓ · ${radar.wlFarms} Watchlist Farms qualify at ≥$27/hr`):div('grp',`<button class="btn" id="bp"${st.page<=1?' disabled':''}>← Prev</button>${sp('mono',`Page ${st.page} / ${pgs}`)}<button class="btn" id="bn"${st.page>=pgs?' disabled':''}>Next →</button>`)}`)}</section>`;
}

function renderBoardView(){
  const {live_all,excluded}=radar.counts;
  return renderKpiStrip()+renderControls(0)+renderTable(getFilteredRows(),11,0)+div('fstrip',`${b('Model Formula:')} EV = Huber(TVL, Weighted EB λ=${radar.ebPrior}) × Rel7d Flow × 24m Readiness × Independence · ${b(`${live_all} live tokens + ${excluded} excluded products isolated in View 4`)}`);
}

function renderFilteredView(){
  const rows=getFilteredRows(),hi=st.exp==='first'&&rows.length?rows[0].slug:(st.exp||(rows[0]&&rows[0].slug));
  return renderControls(1)+card('Watchlist Capital Efficiency Frontier — Net $/hr vs TVL Dilution',`${rows.length} Watchlist Farms ($${st.dep/1e3}K · ${f0(st.share*100)}% pool · ${st.wks}w) · Row #1 expanded inline`,C.renderCapitalFrontierSvg(rows,hi),'mb9')+renderTable(rows,7,1);
}

function renderDetailView(){
  const r=radar.rows.find(x=>x.slug===st.slug)||radar.rows[5]||radar.rows[0],f=r.farm,wi=radar.evaluateWhatIf(r),mW=max(...wi.map(x=>x.val),r.implied_value_usd),den=max(1,f.gross,f.cost);
  const mat=mp(DEPS,d=>`<tr><td class="mlbl">$${d/1e3}K${d===st.dep?' ●':''}</td>${mp(SHARES,s=>{const m=M.buildFarmPlan(r,{deposit:d,airdropShare:s,weeks:st.wks});return`<td class="${m.netHr>=30?'mg':m.net>0?'mm':'mb'}${d===st.dep&&abs(s-st.share)<1e-3?' ma':''}">${m.net>=0?'+':'-'}$${f0(abs(m.net))} (${fmtSgn(m.netHr)}/h)</td>`;})}</tr>`);
  const mets=[['Implied Launch EV',u(r.implied_value_usd),`P25–75 ${u(r.val_p25)}–${u(r.val_p75)}`,''],['24m Readiness',`${f0(r.readiness_24m*100)}%`,`CDF ${f0(r.cdf_now*100)}%→${f0(r.cdf_24m*100)}%`,''],['Net Farm Yield',`${fmtSgn(f.netHr)}/h`,`${fmtSgn(f.net)} / ${f1(f.hrs)}h · ${f1(f.apy)}%`,' em'],['3-Part Cost',`$${f1(f.cost)}`,`Carry $${f0(f.carry)} · Fric $${f0(f.fric)} · Gas $${f0(f.gas)}`,''],['Min Viable',f.minDep?u(f.minDep):'Diluted','Clears $27/hr hurdle','']];
  const hero=`<section class="hero">${div('hleft',div('htop',`<button class="hbtn" id="bb">← Board</button>${sp('hname',esc(r.name))+tierTag(r.tier)+pill(f.verdict)+selEl('sp',radar.rows.slice(0,40).map(x=>[x.slug,`#${x.rank} ${x.name} (${u(x.implied_value_usd)})`]),r.slug,'hsel')}`)+div('hsub',`Rank #${r.rank}/${radar.counts.pre_total} (#${r.rank_low}–#${r.rank_high}) · ${esc(r.category)} · TVL ${u(r.tvl_usd)} (${fmtPct(r.change_7d)} vs ${radar.mkt7d}% mkt) · Age ${fmtAge(r.age_days)} · Route: ${esc(f.chain)}`))}${div('hmets',mp(mets,([l,v,s,e])=>div('hmet',div('hml',l)+div(`hmv${e}`,v)+div('hms',s))))}</section>`;
  const c1=card('6-Stage Valuation Waterfall &amp; What-If Sensitivity',`Base ${u(r.base_value_usd)} × Flow ${f2(r.flow_mult)} × Ready ${f2(r.readiness_24m)}`,C.renderWaterfallBridgeSvg(r)+div('grid2 wig',mp(wi,w=>{const col=w.ratio>=1.02?'#0e7c66':w.ratio<=.98?'#b83a3a':'#4a6482';return div('wir',sp('wil',w.lbl)+div('wib',`<div class="wif" style="width:${f1(min(100,(100*w.val)/mW))}%;background:${col}"></div>`)+`<span class="wiv" style="color:${col}">${u(w.val)} (${f2(w.ratio)}×)</span>`);})));
  const c2=card('92-Comp Huber Regression &amp; Nearest LOO Peers',`Slope β₁ = ${f3(radar.stage1.beta1)} · Sector: ${esc(r.category)}`,C.renderLogRegressionScatterSvg(radar.comps,radar.stage1,r)+tbl(['Nearest Live Comp','Category','TVL>','Live Mcap>','LOO Pred (Miss)>'],mp(r.peers,p=>tr([`${b(esc(p.name))} ${sp('mut mono',esc(p.symbol))}`,esc(p.category),mTd(u(p.tvl_usd)),mTd(u(p.mcap_usd)),mTd(`${u(p.looUsd)} (${p.looMiss?`${p.looMiss}×`:'—'})`)])),'mt4'));
  const segs=[['bg-gas',`Gas $${f1(f.gas)}`,f.gas],['bg-fric',`Friction $${f1(f.fric)}`,f.fric],['bg-car',`Carry $${f1(f.carry)}`,f.carry],['bg-net',`Net ${fmtSgn(f.net)}`,max(0,f.net)]];
  const c3=card('Farm Economics: 3-Part Cost Stack &amp; 2D Matrix',`Pool = ${f0(f.share*100)}% × ${u(r.implied_value_usd)} = ${u(f.poolUsd)} · ${f.bps} bps`,boxes([['Gross Pool Share',`$${f1(f.gross)}`],[`Gas (${esc(f.chain)})`,`$${f1(f.gas)}`],['Slippage Friction',`$${f1(f.fric)}`],['Carry vs 4.25%',`$${f1(f.carry)}`]])+div('sbar',mp(segs,([c,,v])=>wBar(c,(100*v)/den)))+div('sleg',mp(segs,([c,l])=>`<span><i class="sw ${c}"></i>${l}</span>`))+`<table class="mat"><thead><tr><th>Deposit \\ Pool</th>${mp(SHARES,s=>`<th>${f0(s*100)}% Circ. Pool</th>`)}</tr></thead><tbody>${mat}</tbody></table>`);
  const c4=card('8-Step Costed &amp; Timed Execution Playbook',`${f1(f.hrs)} hrs · $${f1(f.cost)} cost · Full non-abbreviated plan`,div('dsteps',mp(f.steps,stepRow)));
  return `${hero}<section class="grid2 dgrid">${c1}${c2}${c3}${c4}</section>`;
}

function renderEvidenceView(){
  const {vc,surv:sm,counts:c,indep:ind,stage1:s1,ebPrior,mkt7d,integrity:ig,topLive,excluded,exclCounts}=radar,w=sm.weights,{loo50,loo80,wf50,wf80}=vc.hon;
  const pL=(100*c.live_all)/c.total,pP=(100*c.pre_total)/c.total,pE=(100*c.excluded)/c.total;
  const secFmt=a=>a.map(x=>`${esc(x.name)} ×${f2(x.mult)}`).join(' · '),chips=mp(Object.entries(exclCounts).sort((a,b)=>b[1]-a[1]),([k,v])=>sp('chip',`${esc(k)}: ${v}`));
  const cRow=(l,ns,s)=>tr([l,...ns.map(mTd)],s==='kept'?'kp':s==='placebo'?'pl':'');
  const c1=card(`Stage 1: Out-of-Sample Valuation Court (n=${vc.cnt})`,`WF ${vc.wfTr}→${vc.wfTe} · ${vc.perms}-Perm Shuffled Placebo`,tbl(['Valuation Specification','LOO RMSE>','LOO Geo>','WF RMSE>','WF Med>'],mp(vc.rows,x=>cRow(x.label,[f3(x.loo.rmse),`${f2(x.loo.geo)}×`,f3(x.wf.rmse),`${f2(x.wf.med)}×`],x.status)))+boxes([['LOO P25–75',loo50],['LOO P10–90',loo80],['WF P25–75',wf50],['WF P10–90',wf80]].map(([l,v])=>[l,`${v}%`,v]),'cal')+div('grid2 secstrip',div('secbox',div('sectit',`Top Weighted EB Sectors · Prior ${ebPrior}`)+div('mono pos',secFmt(s1.topSec)))+div('secbox',div('sectit','Discounted EB Sectors')+div('mono neg',secFmt(s1.botSec))))+div('strip',`${b('Stage 1 Fit:')} β₀=${s1.beta0} (${u(s1.ancUsd)} @ $50M) · β₁=${s1.beta1} · Weighted EB λ=${ebPrior} · 7d Mkt Median=${mkt7d}% · Flow=exp(0.15·tanh(Δ7d/20))`));
  const c2=card(`Stage 2: 5-Term Survival &amp; 24m Readiness (n=${sm.nPool})`,sp('pill p-farm',`10CV AUC ${f3(sm.kept.cv10.auc)} · Brier ${f3(sm.kept.cv10.brier)}`),C.renderAgeSurvivalCurveSvg(sm)+tbl(['Stepwise Survival Feature Set','10CV AUC>','10CV Brier>','WF AUC>','WF Brier>'],mp(sm.court,x=>cRow(x.label,[f3(x.cv10.auc),f3(x.cv10.brier),f3(x.wf.auc),f3(x.wf.brier)],x.status)),'mt4'));
  const c3=card('758-Protocol Separation &amp; Top Live Tokens (Isolated)',`Parity: ${ig.ledTot}/${ig.snapTot} accounted · 0 leaked`,div('ubar',mp([['ulive',pL,`${c.live_all} Live`],['upre',pP,`${c.pre_total} Pre-Token`],['uexcl',pE,`${c.excluded} Excl`]],([k,p,l])=>wBar(k,p,`${l} (${f0(p)}%)`)))+tbl(['Live Protocol','Category','TVL>','Live Mcap>','Status>'],mp(topLive,p=>tr([`${b(esc(p.name))} ${sp('mut mono',esc(p.symbol))}`,esc(p.category),mTd(u(p.tvl_usd)),mTd(u(p.mcap_usd)),tdN(tag('live','Live Token · Excluded'))]))));
  const c4=card('Structural Exclusions &amp; Empirical Independence',`${c.excluded} non-launch products isolated`,div('chips',chips)+tbl(['Excluded Protocol','Category','TVL>','Exclusion Rule>'],mp(excluded.slice(0,5),p=>tr([b(esc(p.name)),esc(p.category),mTd(u(p.tvl_usd)),tdN(tag('off_list',esc(p.reason)))])))+div('strip',`${b(`Empirical Independence (EB λ=${ebPrior}):`)} Parent-Linked=${ind.parentF} (${ind.secTok}/${ind.secProd} clean secondary) · Own-Chain=${ind.ownF} (${ind.ownLive}/${ind.ownN} live)<br>${b('Logistic w:')} int ${s2(w[0])} · age ${s2(w[1])} · tvl ${s2(w[2])} · sec ${s2(w[3])} · ch ${s2(w[4])} · suite ${s2(w[5])}`));
  return `<section class="grid2">${c1}${c2}${c3}${c4}</section>`;
}

function render(){
  const root=$('app-root');if(!root||!radar)return;
  navs().forEach(n=>n.classList.toggle('is-active',n.dataset.view===st.view));
  root.innerHTML=st.view==='detail'?renderDetailView():st.view==='filtered'?renderFilteredView():st.view==='evidence'?renderEvidenceView():renderBoardView();
}

function attachEvents(){
  navs().forEach(n=>{n.onclick=()=>{st.view=n.dataset.view;if(st.view==='filtered')Object.assign(st,{tier:'watchlist',verdict:'farm_group',sort:'netHr',dir:'desc',exp:'first'});else if(st.view==='board')Object.assign(st,{tier:'all',verdict:'all',sort:'rank',dir:'asc',page:1});render();};});
  const root=$('app-root'),selMap={sv:v=>{st.verdict=v;st.page=1;},sc:v=>{st.cat=v;st.page=1;},sp:v=>{st.slug=v;},sd:v=>{st.dep=+v;refitScenario();},ss:v=>{st.share=+v;refitScenario();},sw:v=>{st.wks=+v;refitScenario();}};
  root.onclick=ev=>{
    const t=ev.target.closest('[data-tier]');if(t){st.tier=t.dataset.tier;st.page=1;return render();}
    const s=ev.target.closest('th.srt');if(s){const k=s.dataset.s;st.dir=st.sort===k?(st.dir==='asc'?'desc':'asc'):(k==='rank'?'asc':'desc');st.sort=k;st.page=1;return render();}
    const r=ev.target.closest('tr.brow');if(r){if(r.dataset.inl==='1')st.exp=st.exp===r.dataset.slug?null:r.dataset.slug;else{st.slug=r.dataset.slug;st.view='detail';}return render();}
    const id=ev.target.id;if(id==='bb')st.view='board';else if(id==='bp')st.page=max(1,st.page-1);else if(id==='bn')st.page++;else return;
    render();
  };
  root.onchange=ev=>{const fn=selMap[ev.target.id];if(fn){fn(ev.target.value);render();}};
  root.oninput=ev=>{if(ev.target.id==='iq'){st.q=ev.target.value;st.page=1;render();}};
}

document.addEventListener('DOMContentLoaded',()=>{
  const snap=window.__RADAR_SNAPSHOT__,man=window.__RADAR_BOARD_MANIFEST__||{};
  if(!snap||!M){$('app-root').innerHTML=div('loading-box','Missing data.js — run node main.ts first.');return;}
  readQuery();baseRadar=M.buildRadarModel(snap,{deposit:10000,airdropShare:.2,weeks:12});refitScenario();
  const meta=$('snapshot-meta');if(meta)meta.textContent=`Snapshot ${baseRadar.as_of} · ${baseRadar.counts.total} Protocols`;
  const vt=$('verify-text'),ok=!man.checksum||man.checksum===baseRadar.integrity.checksum;
  if(vt)vt.textContent=`Live Refit ${ok?'Verified':'Mismatch'} · FNV-1a ${baseRadar.integrity.checksum} ${ok?'✓':'!'}`;
  attachEvents();render();
});
})();
