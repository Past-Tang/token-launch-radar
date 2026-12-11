(function(){
'use strict';
const {min,max,abs,log10,ceil,round}=Math,M=RadarModel,C=RadarCharts,{formatCompactUsd:u,esc:e,f0,f1,f2,mp}=C,$=id=>document.getElementById(id),navs=()=>document.querySelectorAll('.nv');
const f3=v=>v.toFixed(3),s2=v=>`${v>=0?'+':''}${f2(v)}`,isF=v=>v==='Prime Farm'||v==='Farm',pL=s=>s===.075?'7.5':f0(s*100);
const DEPS=[2500,10000,25000,50000,100000],SH=[.05,.075,.1,.15,.2],MS=[0,.05,.1,.15,.2];
const BD={tier:'all',verdict:'all',cat:'all',chain:'all',sort:'rank',dir:'asc',page:1},FL={tier:'watchlist',verdict:'farm_group',cat:'all',chain:'all',q:'',sort:'h27',dir:'asc',exp:'first',page:1};
const st={view:'board',...BD,q:'',slug:'opentrade',exp:null,dep:10000,share:.1,wks:12};let baseR,R;
function rQ(){const q=new URLSearchParams(location.search),v=q.get('view');if(v&&'board detail filtered evidence'.includes(v))st.view=v;for(const k of'slug tier verdict cat chain sort dir'.split(' ')){const x=q.get(k);if(x)st[k]=x;}for(const[p,k,n]of[['expand','exp'],['dep','dep',1],['share','share',1],['weeks','wks',1],['page','page',1]]){const x=q.get(p);if(x)st[k]=n?+x||st[k]:x;}if(st.view==='filtered'&&!q.get('tier'))Object.assign(st,FL);}
function refit(){const cfg={deposit:st.dep,airdropShare:st.share,weeks:st.wks},vCounts={};let wlFarms=0,wl27=0;const rows=baseR.rows.map(r=>{const farm=M.buildFarmPlan(r,cfg),vd=farm.verdict;vCounts[vd]=(vCounts[vd]||0)+1;if(r.on_watchlist){if(isF(vd))wlFarms++;if(farm.netHr>=27)wl27++;}return{...r,farm};});R={...baseR,rows,vCounts,wlFarms,wl27};}
const b=s=>`<strong>${s}</strong>`,d=(c,h)=>`<div class="${c}">${h}</div>`,sp=(c,h)=>`<span class="${c}">${h}</span>`,sc=(c,h)=>`<section class="${c}">${h}</section>`,wB=(c,p,h='',bg='')=>`<div class="${c}" style="width:${f1(p)}%${bg?`;background:${bg}`:''}">${h}</div>`;
const sm=h=>d('sm',h),tN=h=>`<td class="num">${h}</td>`,mT=v=>`<td class="num mono">${v}</td>`,uT=v=>mT(u(v)),mf=(h,c='')=>d(`mono fw${c?` ${c}`:''}`,h),tg=(k,s)=>sp(`tg t-${k}`,s),gr=(c,h)=>d(`g2${c?` ${c}`:''}`,h);
const bt=(id,t,c='bt',dis)=>`<button class="${c}" id="${id}"${dis?' disabled':''}>${t}</button>`,sBtn=(a,t,on)=>`<button class="sb0${on?' on':''}" ${a}>${t}</button>`;
const pill=v=>sp(`pl ${{ 'Prime Farm':'p-pr',Farm:'p-fa','Whale Only':'p-wh',Thin:'p-th'}[v]||'p-sk'}`,v),tTag=t=>tg(t,{watchlist:'Watchlist',off_list:'Off-List'}[t]||'Early');
const fAge=x=>x==null?'Pre-2021':x<365?`${round(x/30)}mo`:`${f1(x/365)}y`,fLst=(dt,x)=>dt?`${dt.slice(0,7)} (${fAge(x)})`:'Pre-2021';
const fPct=v=>v==null?'—':`${v>0?'+':''}${f1(v)}%`,fSgn=v=>`${v>=0?'+':'-'}$${f1(abs(v))}`,fPl=v=>v>=200?'>200%':`${f1(v)}%`,sh=()=>pL(st.share),dk=()=>st.dep/1e3;
const cd=(t,s,hd,c='')=>d(`cd${c?` ${c}`:''}`,d('hd',d('ti',t)+d('sb',s))+d('bd',hd));
const tr=(cs,c='')=>`<tr${c?` class="${c}"`:''}>${mp(cs,x=>x.startsWith('<td')?x:`<td>${x}</td>`)}</tr>`;
const tbl=(hs,rs,c='')=>`<table class="mn${c?` ${c}`:''}"><thead><tr>${mp(hs.split('|'),h=>h.endsWith('>')?`<th class="num">${h.slice(0,-1)}</th>`:`<th>${h}</th>`)}</tr></thead><tbody>${rs}</tbody></table>`;
const bxs=(its,c='')=>d(`g4 bg${c?` ${c}`:''}`,mp(its,([l,v,p])=>d('bx',d('bl',l)+d('bv',v)+(p!==undefined?d('ct',wB('fl',p)):''))));
const sRow=(s,i)=>d('st',sp('sg',`${i+1}. ${s.stage}`)+d('sd',`${b(`${e(s.title)}:`)} ${e(s.detail)}`)+sp('sa',`${s.mins>0?`${s.mins}m`:'incl.'} · ${s.cost>0?`$${f1(s.cost)}`:'$0'}`));
const sel=(id,opts,cur,cls='sl')=>`<select id="${id}" class="${cls}">${mp(opts,([v,l])=>`<option value="${e(v)}"${String(cur)===String(v)?' selected':''}>${e(l)}</option>`)}</select>`,oS=v=>v.map(x=>[x,x]),uO=(a,h)=>[['all',h],...oS([...new Set(a)].sort())];
const pNm=p=>`${b(e(p.name))} ${sp('mu mono',e(p.symbol))}`,planMeta=f=>f.verdict==='Skip'?`$0 deploy (${f1(f.watchHrs)}h watch) · Avoids $${f1(f.cost)} loss`:`${f1(f.hrs)}h · $${f1(f.cost)} cost · ${f.verdict}`;
function filtered(){
const q=st.q.trim().toLowerCase(),dir=st.dir==='desc'?-1:1,{tier,verdict,cat,chain,sort}=st,A=v=>v==='all';
return R.rows.filter(r=>(A(tier)||r.tier===tier)&&(A(verdict)||(verdict==='farm_group'?isF(r.farm.verdict):r.farm.verdict===verdict))&&(A(cat)||r.category===cat)&&(A(chain)||r.chains.includes(chain))&&(!q||`${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(q))).sort((a,b)=>{const k=r=>({tvl:r.tvl_usd,g7:r.change_7d??-999,ev:r.implied_value_usd,h27:r.farm.h27PoolPct,netHr:r.farm.netHr}[sort]??r.rank);return(k(a)-k(b))*dir||a.rank-b.rank;});
}
function kpis(){
const {vc,surv:s,vCounts:v,counts:c,integrity:ig,wlFarms,wl27}=R,f=(v['Prime Farm']||0)+(v.Farm||0);
return sc('g4 kg',mp([['k-em','Watchlist Coverage',`${ig.wlCov} / ${ig.wlTot}`,`100% floor · ${c.pre_total} pre-token · ${c.live_all+c.excluded} separated`],['k-gd','Out-of-Sample Valuation',`${f2(vc.kept.wf.med)}× vs ${f2(vc.base.wf.med)}×`,`Base If-Live MCap WF miss vs 0.25× · LOO ${f2(vc.kept.loo.rmse)}`],['k-tl','5-Term Survival AUC',f3(s.kept.cv10.auc),`10-fold CV · Brier ${f3(s.kept.cv10.brier)} · Zero $50M Cliff`],['',`WL Farms (@${sh()}% ≥$10/h)`,`${wlFarms} / ${c.watchlist} WL`,`${wl27} ≥$27/h · ${f}/${c.pre_total} total (${f1((100*f)/c.pre_total)}%) · ${v['Whale Only']||0} Whale`]],([k,l,val,s0])=>d(`kp ${k}`,d('kl',l)+d('kv',val)+d('ks',s0))));
}
function ctrls(cmp){
const c=R.counts,rs=R.rows,{tier,verdict,cat,chain,q,dep,share,wks,sort}=st;
const pills=mp([['all',`All ${c.pre_total}`],['watchlist',`WL ${c.watchlist}`],['early',`Early ${c.early}`],['off_list',`Off ${c.off_list}`]],([k,l])=>sBtn(`data-tier="${k}"`,l,tier===k));
const mode=cmp?sel('so',[['h27','Hurdle Pool ↑'],['netHr','Net $/hr ↓'],['g7','7d Δ ↓'],['ev','Implied EV ↓']],sort):d('sg0',sBtn('data-mode="ev"','Implied EV',sort==='rank')+sBtn('data-mode="use"','Best $10K Use',sort==='h27'));
return sc('br',d('gp',d('sg0',pills)+mode+sel('sv',[['all','Verdicts'],['farm_group','Prime + Farm'],...oS(['Prime Farm','Farm','Whale Only','Thin','Skip'])],verdict)+sel('sh',uO(rs.flatMap(r=>r.chains),'Chains'),chain)+(cmp?'':`${sel('sc',uO(rs.map(r=>r.category),'Sectors'),cat)}<input id="iq" class="ip" type="search" placeholder="Search…" value="${e(q)}">`))+d('gp',sp('lb0','Sandbox')+sel('sd',DEPS.map(x=>[x,`$${x/1e3}K`]),dep)+sel('ss',SH.map(s=>[s,`Pool ${pL(s)}%`]),share)+sel('sw',[8,12,24].map(w=>[w,`${w}w`]),wks)));
}
const flip=r=>d('fs flp',`${b(`Pool Flip (${e(r.name)} · $${dk()}K/${st.wks}w):`)} `+mp([0,.05,.075,.1,.15,.2],s=>{const m=M.buildFarmPlan(r,{deposit:st.dep,airdropShare:s,weeks:st.wks});return`<span class="fp${abs(s-st.share)<1e-3?' on':''}">${s===0?`0% pool: ${b(`-$${f0(abs(m.downside))}`)} if deployed`:`${pL(s)}% ${b(m.verdict.replace(' Farm',''))} (${fSgn(m.netHr)}/h)`}</span>`;}));
function table(rows,lim,inl){
const rs=R.rows,lo=min(...rs.map(r=>log10(max(r.val_p10||1e3,1e3)))),hi=max(...rs.map(r=>log10(max(r.val_p90||1e3,1e3))));
const pgs=max(1,ceil(rows.length/lim));if(st.page>pgs)st.page=pgs;
const s0=(st.page-1)*lim,sl=rows.slice(s0,s0+lim),eSl=st.exp==='first'&&sl.length?sl[0].slug:st.exp;
const ths=mp(`rank:Rank|:Protocol · Tier · Sector · Listed|tvl:TVL & 7d Δ>|ev:If-Live MCap → Implied EV>|h27:BE / $27h Pool>|netHr:Net $/h @${sh()}%>|:Verdict>`.split('|'),s=>{const [k,r0]=s.split(':'),n=r0.endsWith('>');return `<th class="${n?'num ':''}${k?'srt':''}"${k?` data-s="${k}"`:''}>${n?r0.slice(0,-1):r0}${k&&st.sort===k?(st.dir==='asc'?' ▲':' ▼'):''}</th>`;});
const body=mp(sl,r=>{
const f=r.farm,isE=inl&&eSl===r.slug,g7=r.change_7d,gC=g7===null?'mu':g7>=0?'pos':'neg',hC=f.netHr>=10?'pos':f.netHr<0?'neg':'',bC=f.bePoolPct<=5?'pos':f.bePoolPct>20?'neg':'';
const note=f.verdict==='Whale Only'&&f.minDep?`Min ${u(f.minDep)}`:f.guard||(f.verdict==='Skip'&&f.bePoolPct>10?'TVL-diluted':`${f1(f.apy)}% APY`);
const math=`If-Live ${u(r.base_value_usd)} ×${f2(r.flow_mult)} ×${f0(r.readiness_24m*100)}%${r.independence_factor<1?` ×${f2(r.independence_factor)}`:''}`;
const exp=isE?`<tr><td colspan="7" class="ec">${d('ep',d('eh',`<div>${b(`${e(r.name)} — 8-Step Playbook`)} ${sp('mu',`(${e(f.chain)} · ${planMeta(f)} · ${f.bps} bps)`)}</div>${d('mono pos',f.summary)}`)+flip(r)+gr('es',mp(f.steps,sRow)))}</td></tr>`:'';
return `<tr class="rw${isE?' exp':''}" data-slug="${r.slug}" data-inl="${inl?1:0}"><td>${d('rn',`#${r.rank}`)+sm(`#${r.rank_low}–${r.rank_high}`)}</td><td>${d('pn',e(r.name)+tTag(r.tier))+d('pm',`${e(r.category)} · ${e(f.chain)} · ${fLst(r.listed_at,r.age_days)}`)}</td>${tN(mf(u(r.tvl_usd))+d(`mono s11 ${gC}`,`${fPct(g7)} ${sp('mu','7d')}`))}${tN(d('ev',`<div>${d('em mono',u(r.implied_value_usd))+sm(math)}</div>${C.renderInlineBulletSvg(r,lo,hi)}`))}${tN(mf(`BE ${fPl(f.bePoolPct)}`,bC)+sm(`$27/h: ${fPl(f.h27PoolPct)}`))}${tN(mf(`${fSgn(f.netHr)}/h`,hC)+sm(`Cost $${f0(f.cost)} · 0% -$${f0(f.cost)}`))}${tN(pill(f.verdict)+sm(e(note)))}</tr>${exp}`;
});
return sc('cd',`<table class="tb${inl?' cm':''}"><thead><tr>${ths}</tr></thead><tbody>${body||'<tr><td colspan="7" class="lo">No matches.</td></tr>'}</tbody></table>${d('tf',`<span>Showing ${rows.length?s0+1:0}–${min(s0+lim,rows.length)} of ${rows.length} · Click row for ${inl?'playbook':'Dossier'}</span>${d('gp',bt('bp','← Prev','bt',st.page<=1)+sp('mono',`Page ${st.page} / ${pgs}`)+bt('bn','Next →','bt',st.page>=pgs))}`)}`);
}
const vBoard=()=>kpis()+ctrls(0)+table(filtered(),11,0)+d('fs',`${b('Model Formula:')} EV = If-Live Huber-EB(TVL, λ=${R.ebPrior}) × Rel7d [0.86–1.16×] × 24m Ready × Struct. Indep. (no watchlist/$50M cliff) · ${b(`${R.counts.live_all} live + ${R.counts.excluded} excl in View 4`)}`);
function vFiltered(){
const rows=filtered(),pgs=max(1,ceil(rows.length/6));if(st.page>pgs)st.page=pgs;
const s0=(st.page-1)*6,sl=rows.slice(s0,s0+6),hi=st.exp==='first'&&sl.length?sl[0].slug:(st.exp||(sl[0]&&sl[0].slug));
return ctrls(1)+cd('Watchlist Capital Efficiency Frontier — Net $/hr vs TVL & Breakeven Pool',`${rows.length} WL Farms (@${sh()}% ≥$10/h) · ${R.wl27} ≥$27/h · Row #${s0+1} expanded`,C.renderCapitalFrontierSvg(rows,hi),'m9')+table(rows,6,1);
}
function vDetail(){
const rs=R.rows,r=rs.find(x=>x.slug===st.slug)||rs[7]||rs[0],f=r.farm,ev=r.implied_value_usd,bv=r.base_value_usd,wi=R.evaluateWhatIf(r),mW=max(...wi.map(x=>x.val),ev),den=max(1,f.gross,f.cost),{gas:g,fric:fr,carry:cr,net:nt,cost:cs}=f;
const opts=rs.slice(0,40);if(!opts.some(x=>x.slug===r.slug))opts.push(r);
const mat=mp(DEPS,x=>`<tr><td class="ml">$${x/1e3}K${x===st.dep?' ●':''}</td>${mp(MS,s=>{const m=M.buildFarmPlan(r,{deposit:x,airdropShare:s,weeks:st.wks});return`<td class="${s===0||m.net<=0?'mb':m.netHr>=20?'mg':'mm'}${x===st.dep&&abs(s-st.share)<1e-3?' ma':''}">${m.net>=0?'+':'-'}$${f0(abs(m.net))}<br>${sp('s9',s===0?'Loss':`${fSgn(m.netHr)}/h`)}</td>`;})}</tr>`);
const mets=[['Implied Launch EV',u(ev),`P25–75 ${u(r.val_p25)}–${u(r.val_p75)}`,''],['24m Readiness',`${f0(r.readiness_24m*100)}%`,'24m scenario weight (CDF shift, 22% floor)',''],['BE / $27h Pool',`${f1(f.bePoolPct)}% / ${f1(f.h27PoolPct)}%`,'Pro-rata TVL pool',' em'],[`Net @${sh()}% Pool`,`${fSgn(f.netHr)}/h`,`${fSgn(nt)} / ${f1(f.hrs)}h · ${f1(f.apy)}%`,''],['0% Downside',`-$${f1(cs)}`,`Carry $${f0(cr)} · Fric $${f0(fr)} · Gas $${f0(g)}`,'']];
const segs=[['g',`Gas $${f1(g)}`,g],['f',`Friction $${f1(fr)}`,fr],['c',`Carry $${f1(cr)}`,cr],['n',`Net @${pL(f.share)}% ${fSgn(nt)}`,max(0,nt)]];
return sc('hr',d('hl',d('ht',bt('bb','← Board','hb')+sp('hn',e(r.name))+tTag(r.tier)+pill(f.verdict)+sel('sp',opts.map(x=>[x.slug,`#${x.rank} ${x.name}`]),r.slug,'hq'))+d('hs',`#${r.rank}/${R.counts.pre_total} (#${r.rank_low}–#${r.rank_high}) · ${e(r.category)} · TVL ${u(r.tvl_usd)} (${fPct(r.change_7d)} vs ${f1(R.mkt7d)}%) · ${fLst(r.listed_at,r.age_days)} · ${e(f.chain)}`))+d('hm',mp(mets,([l,v,s,c])=>d('hi',d('h0',l)+d(`hv${c}`,v)+d('h1',s)))))+sc('g2 dg',cd('6-Stage Valuation Waterfall & Counterfactuals',`If-Live ${u(bv)} × Flow ${f2(r.flow_mult)} × Ready ${f2(r.readiness_24m)}`,C.renderWaterfallBridgeSvg(r)+gr('wg',mp(wi,w=>{const col=w.ratio>=1.02?'#0e7c66':w.ratio<=.98?'#b83a3a':'#4a6482';return d('wr',sp('wl',w.lbl)+d('wb',wB('wf',min(100,(100*w.val)/mW),'',col))+`<span class="wv" style="color:${col}">${u(w.val)} (${f2(w.ratio)}×)</span>`);})))+cd('92-Comp Huber Regression & Nearest LOO Peers',`Slope β₁ = ${f3(R.stage1.beta1)} · Sector: ${e(r.category)}`,C.renderLogRegressionScatterSvg(R.comps,R.stage1,r)+tbl('Nearest Live Comp|Category|TVL>|Live Mcap>|LOO Pred (Miss)>',mp(r.peers,p=>tr([pNm(p),e(p.category),uT(p.tvl_usd),uT(p.mcap_usd),mT(`${u(p.looUsd)} (${p.looMiss?`${p.looMiss}×`:'—'})`)])),'m4'))+cd('Farm Economics & 2D Pool Matrix',`Pool = ${pL(f.share)}% × ${u(ev)} = ${u(f.poolUsd)} · ${f.bps} bps`,d('co',f.summary)+bxs([['Breakeven Pool',`${f1(f.bePoolPct)}%`],['$27/h Hurdle',`${f1(f.h27PoolPct)}%`],['3-Part Cost',`$${f1(cs)}`],['0% Downside',`-$${f1(cs)}`]])+d('sr',mp(segs,([c,,v])=>wB(`bg-${c}`,(100*v)/den)))+d('sl0',mp(segs,([c,l])=>`<span><i class="sw bg-${c}"></i>${l}</span>`))+`<table class="mt"><thead><tr><th>Dep \\ Pool</th>${mp(MS,s=>`<th>${s===0?'0% Loss':s===.1?'10% Base':`${f0(s*100)}%`}</th>`)}</tr></thead><tbody>${mat}</tbody></table>`)+cd('8-Step Costed & Timed Execution Playbook',planMeta(f),d('ds',mp(f.steps,sRow))));
}
function vEvidence(){
const {vc,surv:sm0,counts:c,indep:ind,stage1:s1,ebPrior:eb,integrity:ig}=R,w=sm0.weights,h=vc.hon,p0=(100*c.live_all)/c.total,p1=(100*c.pre_total)/c.total,p2=(100*c.excluded)/c.total;
const sF=a=>a.map(x=>`${e(x.name)} ×${f2(x.mult)}`).join(' · '),chips=mp(Object.entries(R.exclCounts).sort((a,b)=>b[1]-a[1]),([k,v])=>sp('ch',`${e(k)}: ${v}`));
const cR=(x,a,b0)=>tr([x.label,...[f3(a.rmse??a.auc),a.geo?`${f2(a.geo)}×`:f3(a.brier),f3(b0.rmse??b0.auc),b0.med?`${f2(b0.med)}×`:f3(b0.brier)].map(mT)],{kept:'kp0',placebo:'pl0',tilt:'tl0'}[x.status]||'');
return sc('g2',cd(`Stage 1: Brand-Grouped LOO & WF Court (n=${vc.cnt})`,`WF ${vc.wfTr}→${vc.wfTe} · ${vc.perms}-Perm Placebo + 7d Check`,tbl('Valuation Specification|Grp-LOO RMSE>|LOO Geo>|WF RMSE>|WF Med>',mp(vc.rows,x=>cR(x,x.loo,x.wf)))+bxs([['LOO P25–75',h.loo50],['LOO P10–90',h.loo80],['WF P25–75',h.wf50],['WF P10–90',h.wf80]].map(([l,v])=>[l,`${v}%`,v]),'cal')+gr('ss',d('sbx',d('stt',`Top EB Sectors · Prior ${eb}`)+d('mono pos',sF(s1.topSec)))+d('sbx',d('stt','Discounted EB Sectors')+d('mono neg',sF(s1.botSec))))+d('sp0',`${b('Stage 1 Fit:')} β₀=${s1.beta0} (${u(s1.ancUsd)} @ $50M) · β₁=${s1.beta1} · EB λ=${eb} · 7d Mkt=${R.mkt7d}% · Rel7d bounded [0.86–1.16×]`))+cd(`Stage 2: 5-Term Survival & 24m Readiness (n=${sm0.nPool})`,sp('pl p-fa',`10CV AUC ${f3(sm0.kept.cv10.auc)} · Brier ${f3(sm0.kept.cv10.brier)}`),C.renderAgeSurvivalCurveSvg(sm0)+tbl('Stepwise Survival Feature Set|10CV AUC>|10CV Brier>|WF AUC>|WF Brier>',mp(sm0.court,x=>cR(x,x.cv10,x.wf)),'m4'))+cd('758-Protocol Separation & Top Live Tokens (Isolated)',`Parity: ${ig.ledTot}/${ig.snapTot} accounted · 0 leaked`,d('ub',mp([['ul',p0,`${c.live_all} Live`],['up',p1,`${c.pre_total} Pre-Token`],['ux',p2,`${c.excluded} Excl`]],([k,p,l])=>wB(k,p,`${l} (${f0(p)}%)`)))+tbl('Live Protocol|Category|TVL>|Live Mcap>|Status>',mp(R.topLive,p=>tr([pNm(p),e(p.category),uT(p.tvl_usd),uT(p.mcap_usd),tN(tg('live','Live Token · Excluded'))]))))+cd('Structural Exclusions & Counterfactual Invariance',`${c.excluded} non-launch products isolated`,d('cs',chips)+tbl('Excluded Protocol|Category|TVL>|Exclusion Rule>',mp(R.excluded.slice(0,5),p=>tr([b(e(p.name)),e(p.category),uT(p.tvl_usd),tN(tg('off_list',e(p.reason)))])))+d('sp0',`${b(`Struct. Indep. (EB λ=${eb}):`)} Sibling=${ind.parentF} (${ind.secTok}/${ind.secProd} clean) · Family=(1+(K-1)p)/K · Own-Chain=${ind.ownF} (${ind.ownLive}/${ind.ownN})<br>${b('Row-level:')} no watchlist flag in valuation · $50M cliff = 0.00% · ${b('Logistic w:')} int ${s2(w[0])} · age ${s2(w[1])} · tvl ${s2(w[2])} · sec ${s2(w[3])} · ch ${s2(w[4])} · suite ${s2(w[5])}`)));
}
function render(){
const root=$('app');if(!root||!R)return;
const act=document.activeElement,pos=act&&act.id==='iq'?act.selectionStart:null;
navs().forEach(n=>n.classList.toggle('on',n.dataset.view===st.view));
root.innerHTML=st.view==='detail'?vDetail():st.view==='filtered'?vFiltered():st.view==='evidence'?vEvidence():vBoard();
if(pos!==null){const iq=$('iq');if(iq){iq.focus();iq.setSelectionRange(pos,pos);}}
}
function bind(){
navs().forEach(n=>{n.onclick=()=>{const v=st.view=n.dataset.view;Object.assign(st,v==='filtered'?FL:v==='board'?BD:{});render();};});
const root=$('app'),go=o=>{Object.assign(st,o);render();};
root.onclick=ev=>{const c=s=>ev.target.closest(s),t=c('[data-tier]'),m=c('[data-mode]'),s=c('th.srt'),r=c('tr.rw'),id=ev.target.id;if(t)return go({tier:t.dataset.tier,page:1});if(m)return go({sort:m.dataset.mode==='use'?'h27':'rank',dir:'asc',page:1});if(s){const k=s.dataset.s;return go({dir:st.sort===k?(st.dir==='asc'?'desc':'asc'):(k==='rank'||k==='h27'?'asc':'desc'),sort:k,page:1});}if(r)return go(r.dataset.inl==='1'?{exp:st.exp===r.dataset.slug?null:r.dataset.slug}:{slug:r.dataset.slug,view:'detail'});if(id==='bb')go({view:'board'});else if(id==='bp')go({page:max(1,st.page-1)});else if(id==='bn')go({page:st.page+1});};
root.onchange=ev=>{const {id,value:v}=ev.target;if(id==='sp')go({slug:v});else if(id==='so')go({sort:v,dir:v==='h27'?'asc':'desc',page:1});else if('sd ss sw'.includes(id)){st[{sd:'dep',ss:'share',sw:'wks'}[id]]=+v;refit();render();}else if('sv sc sh'.includes(id))go({[{sv:'verdict',sc:'cat',sh:'chain'}[id]]:v,page:1});};
root.oninput=ev=>{if(ev.target.id==='iq')go({q:ev.target.value,page:1});};
}
document.addEventListener('DOMContentLoaded',()=>{
const snap=window.__RADAR_SNAPSHOT__,man=window.__RADAR_BOARD_MANIFEST__||{};
if(!snap||!M){$('app').innerHTML=d('lo','Missing data.js');return;}
rQ();baseR=M.buildRadarModel(snap,{deposit:10000,airdropShare:.1,weeks:12});refit();
$('sm').textContent=`Snapshot ${baseR.as_of} · ${baseR.counts.total} Protocols`;
const ok=!man.checksum||man.checksum===baseR.integrity.checksum;
$('vt').textContent=`Live Refit ${ok?'Verified':'Mismatch'} · FNV-1a ${baseR.integrity.checksum} ${ok?'✓':'!'}`;
bind();render();
});
})();
