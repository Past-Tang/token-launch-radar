// MERIDIAN v9 — Workbench UI
(()=>{
'use strict';
const M=window.RadarModel,snap=window.__RADAR_SNAPSHOT__,mf=window.__RADAR_BOARD_MANIFEST__||{},app=document.getElementById('app');
if(!M||!snap||!app)return;
const D={t:'all',v:'all',c:'all',ch:'all',f:'all',s:'val',q:'',p:1,e:''};
const S={tab:'board',...D,sl:'opentrade',b:'all',lp:1,g:{deposit:1e4,airdropShare:.075,targetHourly:25,weeks:12}};
let R=M.buildRadarModel(snap,S.g);
const {min,max,abs,ceil}=Math,F=(v,d=1)=>v.toFixed(d),E=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const U=v=>{const a=abs(v);return (v<0?'-':'')+'$'+(a>=1e9?F(a/1e9,2)+'B':a>=1e6?F(a/1e6)+'M':a>=1e3?F(a/1e3)+'K':F(a,0));};
const P=v=>v==null?'n/a':(v>0?'+':'')+F(v)+'%',TR=r=>r.listed_at?`${r.listed_at} (${r.tracked_days}d)`:'Unknown';
const VC={'Prime Farm':'pf',Farm:'ok',Thin:'wn','Whale Only':'in',Skip:'bd'},TM={watchlist:['WL','in'],early:['<$50M','ok'],off_list:['Off','of']};
const hr=v=>`<b class=${v>=0?'pos':'neg'}>${v>=0?'+':'-'}$${F(abs(v))}/h</b>`,em=(c,t)=>`<em class=${c}>${E(t)}</em>`;
const td=(a,b='',r=0)=>`<td${r?' class=r':''}><b>${a}</b>${b?`<small>${b}</small>`:''}</td>`;
const kv=(a,b,c='',k='')=>`<div${k?` class=${k}`:''}><small>${a}</small><b>${b}</b>${c?`<small>${c}</small>`:''}</div>`;
const B=(h,c='c sb')=>`<div class="${c}">${h}</div>`,G=h=>`<span class=f>${h}</span>`,pairs=s=>typeof s==='string'?s.split('|').map(x=>x.split('=')):s;
const sel=(k,s,c)=>`<select data-s=${k}>${pairs(s).map(([v,l])=>`<option value="${E(v)}"${v==c?' selected':''}>${E(l??v)}</option>`).join('')}</select>`;
const btn=(k,s,c)=>pairs(s).map(([v,l])=>`<button${c===v?' class=on':''} data-a=${k}:${v}>${l??v}</button>`).join('');
const cfg=()=>sel('g.deposit','2500=$2.5K|10000=$10K|25000=$25K|50000=$50K',S.g.deposit)+sel('g.airdropShare','0.05=5%|0.075=7.5%|0.1=10%',S.g.airdropShare)+sel('g.targetHourly','15=$15/h|25=$25/h|50=$50/h',S.g.targetHourly);
const pg=(p,ps,n,k,x='')=>{const N=max(1,ceil(n/ps));return G(`<button data-a=${k}:${p-1}${p<=1?' disabled':''}>←</button><b>${p}/${N}</b><button data-a=${k}:${p+1}${p>=N?' disabled':''}>→</button>${x}`);};
const tbl=(hd,bd)=>`<table><thead><tr>${hd.split('|').map(h=>`<th${h[0]==='>'?' class=r':''}>${h.slice(h[0]==='>')}</th>`).join('')}</tr></thead><tbody>${bd||'<tr><td colspan=6>No matches.</td></tr>'}</tbody></table>`;
const dl=(n,t)=>Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([t],{type:'text/plain'})),download:n}).click();
  const uq=(k,a)=>[['all',k],...[...new Set(a)].sort().map(x=>[x,x])],cats=uq('Sector',R.rows.map(r=>r.category)),chs=uq('Chain',R.rows.flatMap(r=>r.chains||[]));
  const cmp={val:(a,b)=>a.rank-b.rank,prio:(a,b)=>a.farm_priority-b.farm_priority,be:(a,b)=>a.farm.bePoolPct-b.farm.bePoolPct,hr:(a,b)=>b.farm.netHr-a.farm.netHr,tvl:(a,b)=>b.tvl_usd-a.tvl_usd,g7:(a,b)=>(b.change_7d??-999)-(a.change_7d??-999)};
const rowsOf=()=>{const q=S.q.trim().toLowerCase();return R.rows.filter(r=>{const g=r.change_7d,v=r.farm.verdict;return (S.t==='all'||r.tier===S.t)&&(S.v==='all'||(S.v==='farm'?/Farm/.test(v):v===S.v))&&(S.c==='all'||r.category===S.c)&&(S.ch==='all'||(r.chains||[]).includes(S.ch))&&(S.f==='all'||(S.f==='pos'?g>0:g<=(S.f==='dip'?-5:-20)))&&(!q||`${r.name} ${r.slug} ${r.category} ${r.chains}`.toLowerCase().includes(q));}).sort(cmp[S.s]);};
const steps=r=>`<ol${r.farm.verdict==='Skip'?' class=sk':''}>${r.farm.steps.map(([sg,m,c,tx,ti,d],i)=>`<li><div class=sb><b>${i+1}. ${ti} (${sg})</b><span>${m}m·${tx}tx·${c?'$'+F(c,2):'$0'}</span></div>${E(d)}</li>`).join('')}</ol>`;

function board(){
  const rows=rowsOf(),ps=14,C=R.counts,v=R.val,sh=+F(S.g.airdropShare*100),tv=R.rows[0],ear=R.rows.filter(r=>r.tier==='early');
  const te=ear.filter(r=>/Farm/.test(r.farm.verdict)).sort((a,b)=>a.farm_priority-b.farm_priority)[0],rx=ear.filter(r=>r.change_7d<=-20).sort((a,b)=>b.farm.netHr-a.farm.netHr)[0];
  S.p=min(S.p,max(1,ceil(rows.length/ps)));
  const sl=rows.slice((S.p-1)*ps,S.p*ps),def=!S.q&&S.s==='val'&&[S.t,S.v,S.c,S.ch,S.f].every(x=>x==='all');
  const sp=(c,k,r,m,w)=>`<div class="c sp ${c}" data-a=open:${r.slug}><small>${k}</small><div class=sb><h3>${E(r.name)}</h3><b>${m}</b></div><small>${w}</small></div>`;
  return (def?`<div class=g2>${sp('',`#1 VALUE · ${tv.category}`,tv,`${U(tv.implied_value_usd)} · BE ${F(tv.farm.bePoolPct)}% (${tv.farm.verdict})`,`${U(tv.tvl_usd)} TVL · $${S.g.deposit/1e3}K diluted · off-list`)}${sp('em',`TOP EARLY (<$50M) · FP#${te.farm_priority} · ${te.category}`,te,`${U(te.implied_value_usd)} · BE ${F(te.farm.bePoolPct,2)}% (+$${F(te.farm.netHr,0)}/h)`,`${U(te.tvl_usd)} TVL (${P(te.change_7d)} 7d) · ${te.farm.chain} →`)}</div>`+B(`<span><b>758:</b> ${C.pre_total} Pre (<b>${C.watchlist}/40 WL</b> · ${C.off_list} Off · <b>${C.early} &lt;$50M</b>) · ${C.live} Live (${C.comps} Comps) · ${C.excluded} Excl</span><span><b>Holdout ${v.tr}→${v.ho}:</b> ${v.adj}× vs ${F(v.flat,2)}× flat · LOO ${v.cov50}%/${v.cov80}%</span>`):'')
    +(S.t==='early'&&rx?`<aside class=sb><span><b>Risk Skip: ${E(rx.name)}</b> (${rx.category}, ${U(rx.tvl_usd)}) raw +$${F(rx.farm.netHr)}/h, <b>${P(rx.change_7d)} 7d</b> → <b>Skip ($0)</b></span><button data-a=open:${rx.slug}>Inspect</button></aside>`:'')
    +B(btn('t',`all=All (${C.pre_total})|watchlist=WL (${C.watchlist})|early=Below $50M (${C.early})|off_list=Off (${C.off_list})`,S.t)+sel('v','all=Verdict|farm=Prime+Farm|Prime Farm|Farm|Thin|Whale Only|Skip',S.v)+sel('c',cats,S.c)+sel('ch',chs,S.ch)+sel('f','all=7d|pos=>0%|dip=<=-5%|drop=<=-20%',S.f)+sel('s','val=Value|prio=Efficiency|be=BE|hr=$/h|tvl=TVL|g7=7d',S.s)+`<input type=search id=q value="${E(S.q)}" placeholder=Search>`+cfg()+`<button data-a=act:reset>Reset</button>`,'c f')
    +B(`<span><b>${rows.length?(S.p-1)*ps+1:0}-${min(rows.length,S.p*ps)}</b> of <b>${rows.length}</b> (${C.pre_total})</span>`+pg(S.p,ps,rows.length,'p','<button data-a=act:csv>CSV</button><button data-a=act:json>JSON</button>'),'sb')
    +tbl(`>Rank|Protocol · Sector · Chain|>TVL · 7d · Tracked|>Conditional Value|>BE / 0%|>Action @${sh}%`,sl.map(r=>{
      const f=r.farm,[tl,tc]=TM[r.tier],gc=r.change_7d>0?'pos':r.change_7d<=-20?'neg':'';
      return `<tr data-a=e:${r.slug}>${td('#'+r.rank,'FP#'+r.farm_priority,1)}<td><b class=pn data-a=open:${r.slug}>${E(r.name)}</b> ${em(tc,tl)}${f.guard?' '+em('wn',f.guard):''}<small>${r.category} · ${f.chain}</small></td>${td(U(r.tvl_usd),`<span class=${gc}>${P(r.change_7d)}</span> · ${(r.listed_at||'Unknown').slice(0,7)}`,1)}${td(U(r.implied_value_usd),`${U(r.val_p25)}–${U(r.val_p75)}`,1)}${td(F(f.bePoolPct,f.bePoolPct<10?2:1)+'%',`-$${F(f.cost,0)}`,1)}<td class=r>${em(VC[f.verdict],f.verdict)}<small>${hr(f.netHr)}</small></td></tr>`
        +(S.e===r.slug?`<tr class=er><td colspan=6><div class=sb><b>${E(r.name)} (${r.category} · ${f.chain}) — ${f.summary}</b><button class=p data-a=open:${r.slug}>Detail →</button></div>${steps(r)}</td></tr>`:'');
    }).join(''));
}

function detail(){
  const r=R.rows.find(x=>x.slug===S.sl)||R.rows[0],f=r.farm,p=r.peer,ce=R.val.worst,v=R.val,g=S.g,sh=+F(g.airdropShare*100);
  const scn=`<div class=scn><div class=sc><b>0% Pool</b><br><b class=neg>-$${F(f.cost,2)}</b></div>${[.05,.075,.1].map(s=>{const x=M.buildFarmPlan(r,{...g,airdropShare:s});return `<div class="sc${abs(s-g.airdropShare)<1e-4?' on':''}"><b>${+F(s*100)}% Pool</b><br>${hr(x.netHr)} · ${x.verdict}</div>`;}).join('')}</div>`;
  const ev=[`Peer: ${p?`${E(p.name)} (${p.symbol}) <b>${U(p.mcap_usd)}</b> @ ${U(p.tvl_usd)}`:'—'}`,`Counterexample: ${E(ce.name)} (${ce.symbol}) <b>${U(ce.mcap_usd)}</b> vs ${U(ce.loo_pred_usd)} LOO (<b>${ce.miss}×</b>)`,`Counterfactuals: ${R.cf(r).map(([l,u,x])=>`${l}→<b>${U(u)}</b>(${x}×)`).join(' · ')}`,`Holdout ${v.tr}→${v.ho}: <b>${v.adj}×</b> vs <b>${F(v.flat,2)}×</b> flat · LOO ${v.cov50}%/${v.cov80}%`];
  return B(G(`<button data-a=tab:board>← Board</button>`+sel('sl',R.rows.map(x=>[x.slug,`#${x.rank} ${x.name}`]),r.slug))+G(cfg()))
    +`<section class=hr><div><div class=dt>${E(r.name)} ${em(VC[f.verdict],f.verdict)}</div><p>#${r.rank} · FP#${r.farm_priority} · ${r.category} · ${f.chain} · ${TM[r.tier][0]}${r.off_list_note?' · '+r.off_list_note:''}</p></div>${G(kv('Conditional Value',U(r.implied_value_usd),`${U(r.val_p25)}–${U(r.val_p75)}`,'dk')+kv(`BE / $${g.targetHourly}h`,F(f.bePoolPct,2)+'%',`>${F(f.hurdlePoolPct)}%`,'dk')+kv(`@${sh}% / 0%`,`${f.netHr>=0?'+':'-'}$${F(abs(f.netHr))}/h`,`-$${F(f.cost,2)} (${f.hrs}h)`,'dk'))}</section>`
    +`<div class=g2><article><h2>Valuation & Evidence</h2><dl>${kv('TVL',U(r.tvl_usd))}${kv('7d Change',P(r.change_7d))}${kv('Tracked on DefiLlama',TR(r))}</dl><div class=c><b>${U(R.anchor)} × ${r.size_mult} Size × ${r.sector_mult} Sec = ${U(r.base_value_usd)} × ${r.peer_mult} Peer(${r.same_cat_peers}) = <u>${U(r.implied_value_usd)}</u></b></div><ol>${ev.map((x,i)=>`<li><b>${i+1}.</b> ${x}</li>`).join('')}</ol></article>`
    +`<article><h2>${r.category} Plan — ${f.verdict==='Skip'?`$0 (${f.watchHrs}h)`:`${g.weeks}w · $${F(f.cost,2)} · ${f.hrs}h`}</h2><div class=c><b>$${g.deposit/1e3}K (${f.bps} bps):</b> Gas $${f.gas} + Slip $${f.slip} + Carry $${f.carry} = <b>$${f.cost}</b> · BE >${F(f.bePoolPct)}%</div>${scn}${steps(r)}</article></div>`;
}

function ledger(){
  const C=R.counts,v=R.val,isC=S.b==='comps',q=S.q.trim().toLowerCase(),ps=15;
  const xs=(isC?v.compAudit:R.ledger).filter(p=>(isC||S.b==='all'||p.bucket===S.b)&&(!q||`${p.name} ${p.slug} ${p.symbol||''} ${p.category}`.toLowerCase().includes(q)));
  S.lp=min(S.lp,max(1,ceil(xs.length/ps)));
  return B(G(btn('b',`all=All(${C.total})|pre=Pre(${C.pre_total})|live=Live(${C.live})|comps=Comps(${C.comps})|excluded=Excl(${C.excluded})`,S.b))+G(`<input type=search id=q value="${E(S.q)}" placeholder=Search><button data-a=act:lcsv>CSV</button>`))
    +B(`<span><b>${xs.length}</b>/${isC?C.comps:C.total}${isC?`·Holdout ${v.adj}×/${F(v.flat,2)}×·LOO ${v.loo}×·Worst ${E(v.worst.name)}(${v.worst.miss}×)`:''}</span>`+pg(S.lp,ps,xs.length,'lp'),'sb')
    +tbl(`Protocol|Sector|${isC?'Miss':'Status'}|>TVL|>MCap|>Tracked`,xs.slice((S.lp-1)*ps,S.lp*ps).map(x=>`<tr>${td(E(x.name),isC?x.symbol:x.slug)}<td>${x.category}</td><td>${isC?`<b>${x.miss}×</b>`:x.reason||x.tier||(x.is_comp?'Comp':'Live')}</td>${td(U(x.tvl_usd),'',1)}${td(x.mcap_usd?U(x.mcap_usd):'—',isC?'LOO '+U(x.loo_pred_usd):'',1)}${td(TR(x),'',1)}</tr>`).join(''));
}

const render=()=>{
  const ae=document.activeElement,fq=ae&&ae.id==='q',c=fq?ae.selectionStart:null,ok=!mf.checksum||mf.checksum===R.checksum;
  app.innerHTML=`<main><header><div><h1>MERIDIAN · Launch Radar</h1><p>Conditional mcap if launched today (${R.as_of}) — Valuation vs Efficiency.</p></div><nav>${btn('tab',`board=1. Board (${R.counts.pre_total})|detail=2. Detail|ledger=3. Ledger (${R.counts.total})`,S.tab)}${em('pl',`${ok?'Verified':'Refit'}·${R.checksum}`)}</nav></header>${S.tab==='board'?board():S.tab==='detail'?detail():ledger()}</main>`;
  if(fq){const q=document.getElementById('q');if(q){q.focus();if(c!==null)q.setSelectionRange(c,c);}}
};

app.onclick=e=>{
  const t=e.target.closest('[data-a]');if(!t)return;const [k,v]=t.dataset.a.split(':');
  if(k==='open'){S.sl=v;S.tab='detail';}else if(k==='e')S.e=S.e===v?'':v;
  else if(k==='act'){
    if(v==='reset')Object.assign(S,D);
    else{const xs=v==='lcsv'?R.ledger:rowsOf(),cs=(v==='lcsv'?'slug,name,bucket,category,tvl_usd,mcap_usd,listed_at':'rank,farm_priority,slug,name,tier,category,tvl_usd,change_7d,listed_at,implied_value_usd').split(',');return dl(v==='json'?'board.json':v+'.csv',v==='json'?JSON.stringify(xs):[cs,...xs.map(x=>cs.map(c=>JSON.stringify(x[c]??'')))].join('\n'));}
  }else{S[k]=/p|lp/.test(k)?+v:v;if(k==='t'||k==='p')S.e='';if(k==='t')S.p=1;if(k==='b')S.lp=1;}
  render();
};
app.onchange=e=>{const k=e.target.dataset.s;if(!k)return;if(k.startsWith('g.')){S.g[k.slice(2)]=+e.target.value;R=M.buildRadarModel(snap,S.g);}else{S[k]=e.target.value;if(k!=='sl'){S.p=1;S.e='';}}render();};
app.oninput=e=>{if(e.target.id==='q'){S.q=e.target.value;S.p=S.lp=1;render();}};
render();
})();
