// MERIDIAN v9 — Conditional Launch Valuation & Actionable Farm Engine
(function(root){
'use strict';
const {max,min,abs,log,exp,round,floor}=Math,PRIOR=8,RF_APR=4.25;
const EX_CAT=/^(Bridge|Canonical Bridge|Liquid Staking|Liquid Restaking|Restaked BTC|CEX)$/;
const EX_EX=/^(binance|coinbase|bybit|kraken|bitget|okx|bitfinex|gemini)/i,EX_V=/\s+(v\d+(\.\d+)*|\d+\.\d+)$/i,EX_W=/\b(wrapped|staked|staking)\b/i;
const STOP=new Set('chain crypto defi liquid meta prime stake the vault yield'.split(' '));
const FEE={Ethereum:[5.5,9.5],Bitcoin:[3,5.5],Tron:[.4,1.6],Bittensor:[.3,2.2],Arbitrum:[.18,1.5],Avalanche:[.16,1.6],Binance:[.14,1.3],Optimism:[.12,1.5],Base:[.09,1.3],Solana:[.02,.9]};
const PROF={
rwa:[3,3.5,5,'KYC & SLA','KYC/reserves/T+1','mint RWA','audit reserves','Redeem','queue>T+5'],
basis:[4,3.6,6,'Venue & Funding','perp venue/lock/cap','enter basis vault','track 8h fund/peg','Unwind','fund<0 or peg>1%'],
credit:[3,3,5,'Caps & Oracles','caps/LTV/oracles','supply USDC','HF>1.9, util<90%','Withdraw','util>92%/bad debt'],
trade:[9,1.5,11,'Pool & Fees','fees/points/IL','LP/<1.5x perp','rebal fees>IL','Close','IL>fees/fund>12%'],
yield:[4,2.8,6,'Strategy & Lock','venues/fee/queue','deposit vault','track TVL/APY','Unbond','depeg>1%/cut'],
};
const f=(v,d=2)=>v.toFixed(d),r2=v=>+f(v),cl=(v,a,b)=>min(b,max(a,v));
const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:.5*(s[m-1]+s[m]);};
const qtl=(s,q)=>{const p=q*(s.length-1),i=floor(p);return s[i]+(p-i)*(s[min(s.length-1,i+1)]-s[i]);};
const byS=(a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:0,byT=(a,b)=>b.tvl_usd-a.tvl_usd||byS(a,b);
const bKey=p=>{const t=String(p.slug||'').toLowerCase().split(/[-_\s]+/).filter(Boolean);return !t.length?'':t[0].length>=3&&!STOP.has(t[0])?t[0]:t[1]?`${t[0]}-${t[1]}`:t[0];};
const exOf=p=>EX_CAT.test(p.category||'')?p.category:EX_W.test(p.name||'')?'Wrapped/Staked':EX_V.test(p.name||'')?'Versioned':EX_EX.test(p.name||'')?'Exchange':null;

// 1. Triage 758 protocols: live tokens, exclusions, pre-token candidates
function classifyUniverse(snap){
  const asMs=Date.parse(`${snap.as_of||'2026-11-14'}T00:00:00Z`),wl=new Set(snap.watchlist),br=new Map();
  for(const p of snap.protocols){const k=bKey(p);if(k&&(p.gecko_id!=null||p.symbol!=null))br.set(k,(br.get(k)||0)+1);}
  const ledger=[],comps=[],pre=[],c={total:0,live:0,comps:0,excluded:0,pre_total:0,watchlist:0,off_list:0,early:0};
  for(const r of snap.protocols){
    const ms=r.listed_at?Date.parse(`${r.listed_at}T00:00:00Z`):NaN,tok=r.gecko_id!=null||r.symbol!=null,onW=wl.has(r.slug),bk=bKey(r);
    const sib=bk?(br.get(bk)||0)-(tok?1:0):0,ex=exOf(r),rsn=ex||(!tok&&!onW&&sib>0?'Live Sibling':null);
    const it={...r,category:r.category||'Other',tracked_days:Number.isFinite(ms)?max(0,round((asMs-ms)/864e5)):null,on_watchlist:onW,has_live_sibling:sib>0};
    if(tok){it.bucket='live';it.is_comp=!ex&&r.mcap_usd>0;c.live++;if(it.is_comp)comps.push(it);}
    else if(rsn&&!onW){it.bucket='excluded';it.reason=rsn;c.excluded++;}
    else{it.bucket='pre';it.tier=onW?'watchlist':r.tvl_usd>=snap.floor_usd?'off_list':'early';c[it.tier]++;c.pre_total++;it.off_list_note=it.tier==='off_list'?'Omitted from watchlist; verify indep.':null;pre.push(it);}
    ledger.push(it);
  }
  ledger.sort(byT);comps.sort(byT);pre.sort(byT);c.total=ledger.length;c.comps=comps.length;
  return {comps,pre,ledger,counts:c};
}

function fitHuberCurve(comps){
  const n=comps.length,X=comps.map(p=>log(max(p.tvl_usd,1)/50e6)),Y=comps.map(p=>log(p.mcap_usd)),W=Array(n).fill(1);
  let b0=0,b1=0;
  for(let it=0;it<30;it++){
    let s0=0,s1=0,s2=.01,r0=0,r1=0;
    for(let i=0;i<n;i++){const w=W[i],x=X[i],y=Y[i];s0+=w;s1+=w*x;s2+=w*x*x;r0+=w*y;r1+=w*x*y;}
    const d=s0*s2-s1*s1;b0=(r0*s2-r1*s1)/d;b1=(s0*r1-s1*r0)/d;
    const res=X.map((x,i)=>Y[i]-(b0+b1*x)),sc=1.25*(med(res.map(abs))*1.4826+1e-6);
    for(let i=0;i<n;i++){const u=abs(res[i])/sc;W[i]=u<=1?1:1/u;}
  }
  const wR=new Map(),wS=new Map(),sec=new Map();
  comps.forEach((p,i)=>{const r=Y[i]-(b0+b1*X[i]);wR.set(p.category,(wR.get(p.category)||0)+W[i]*r);wS.set(p.category,(wS.get(p.category)||0)+W[i]);});
  for(const [k,sr] of wR)sec.set(k,sr/(wS.get(k)+PRIOR));
  const cr=comps.map((p,i)=>Y[i]-(b0+b1*X[i]+(sec.get(p.category)||0))),sr=cr.slice().sort((a,b)=>a-b);
  return {b0,b1,anchor:round(exp(b0)),sec,cr,W,comps,q10:qtl(sr,.1),q25:qtl(sr,.25),q75:qtl(sr,.75),q90:qtl(sr,.9)};
}

// 2. Conditional circulating market cap if launched today (no probability multiplier)
function estimateLaunchValue(p,fit){
  const sL=fit.b1*log(max(p.tvl_usd,1)/50e6),cL=fit.sec.get(p.category)||0,bL=fit.b0+sL+cL;
  let num=0,den=0,nP=0,peer=null,best=-1;
  for(let i=0;i<fit.comps.length;i++){
    const c=fit.comps[i];if(c.slug===p.slug)continue;
    const same=c.category===p.category,dT=abs(log(max(c.tvl_usd,1)/max(p.tvl_usd,1)));
    const d7=p.change_7d!=null&&c.change_7d!=null?abs(cl(c.change_7d,-60,60)-cl(p.change_7d,-60,60))/25:0;
    const dA=p.tracked_days!=null&&c.tracked_days!=null?abs(log((c.tracked_days+90)/(p.tracked_days+90))):0;
    const w=exp(-(.8*dT+.5*d7+.6*dA))*fit.W[i];
    if(same){nP++;num+=w*fit.cr[i];den+=w;}
    if((same?1:.15)*w>best){best=(same?1:.15)*w;peer=c;}
  }
  const pL=cl(num/(den+PRIOR),-.3,.3),fL=bL+pL,bd=q=>max(1e3,round(exp(fL+q)));
  return {size_mult:+f(exp(sL),3),sector_mult:+f(exp(cL),3),base_value_usd:max(1e3,round(exp(bL))),peer_mult:+f(exp(pL),3),same_cat_peers:nP,implied_value_usd:max(1e3,round(exp(fL))),val_p25:bd(fit.q25),val_p75:bd(fit.q75),peer};
}

// 3. Breakeven/hurdle pool inversion + sector-specific 4-step action plan
function buildFarmPlan(r,cfg={}){
  const dep=cfg.deposit||1e4,sh=cfg.airdropShare??.075,tHr=cfg.targetHourly||25,wks=cfg.weeks||12;
  let chain=r.chains?.[0]||'Ethereum',fee=FEE[chain]||[.04,1.2];
  for(const c of r.chains||[]){const x=FEE[c]||[.04,1.2];if(x[0]<fee[0]){chain=c;fee=x;}}
  const tvl=r.tvl_usd,g7=r.change_7d,V=r.implied_value_usd;
  const [slipB,apr,wkM,vT,chk,act,mon,xV,stop]=PROF[/RWA|Wrapper/.test(r.category)?'rwa':/Basis/.test(r.category)?'basis':/Curator|Lend|CDP|Collateral/.test(r.category)?'credit':/Dex|Deriv|Predict|Govern|Chain/.test(r.category)?'trade':'yield'];
  const sp=g7!=null&&g7<=-5,dTx=sp?5:4,aM=round(15+20*cl((50e6-tvl)/40e6,0,1)),dM=45+(sp?10:0);
  const hrs=r2((aM+dM+wks*wkM+20)/60),eG=r2(fee[1]+dTx*fee[0]),mG=r2(wks*fee[0]),xG=r2(2*fee[0]+fee[1]*.5);
  const gas=r2(eG+mG+xG),slip=r2(dep*slipB*2/1e4),cR=max(0,RF_APR-apr)/100,carry=r2(dep*cR*wks/52),cost=r2(gas+slip+carry);
  const shr=dep/max(tvl+dep,1),bps=+f(shr*1e4,3),fV=V*shr;
  const bePoolPct=fV>0?r2(min(999,100*cost/fV)):999,hurdlePoolPct=fV>0?r2(min(999,100*(cost+tHr*hrs)/fV)):999;
  const pool=round(V*sh),net=r2(pool*shr-cost),netHr=r2(net/max(hrs,.5));
  const uM=pool/max(tvl,1)-(slipB*2/1e4+cR*wks/52),minDep=uM>0?max(1e3,round((gas+10*hrs)/uM)):null;
  const drop=g7!=null&&g7<=-20,shal=tvl<18e6,dip=tvl<25e6&&g7!=null&&g7<=-10;
  const guard=r.has_live_sibling?'Live sibling':drop?`7d ${f(g7,1)}%`:shal?'<$18M TVL':dip?`Dip ${f(g7,1)}%`:r.tier==='off_list'?'Verify indep.':null;
  const verdict=drop||r.has_live_sibling?'Skip':minDep&&minDep>dep&&minDep<=5e5&&tvl>=2e8&&netHr<10?'Whale Only':net<=0?'Skip':shal||dip?(netHr>=15?'Thin':'Skip'):bePoolPct<=2.5&&netHr>=tHr?'Prime Farm':bePoolPct<=5&&netHr>=10?'Farm':netHr>=3?'Thin':'Skip';
  const dL=`$${dep>=1e3?dep/1e3+'K':dep}`,f7=g7==null?'n/a':`${g7>0?'+':''}${f(g7,1)}%`,summary=`${wks}w,$${f(cost)}; BE>${f(bePoolPct,1)}%, $${tHr}/h>${f(hurdlePoolPct,1)}%.`;
  const steps=verdict==='Skip'?[
    ['Day 0',10,0,0,'Hold $0',`Skip ${dL}: ${drop?`${f7} drop`:r.has_live_sibling?'live sibling':`BE>${f(bePoolPct,1)}%`}; hyp $${f(cost)}/${f(hrs,1)}h.`],
    [`Wks 1-${wks}`,wks,0,0,'Watch',`1m/wk: $${f(tvl/1e6,1)}M TVL (${f7}) on ${chain}.`],
    ['Bi-Wkly',round(wks/2),0,0,'Re-Entry',drop?'2 calm wks (>-5%).':minDep?`>=$${f(minDep/1e3,0)}K or 3x boost.`:'Neg yield; wait TVL drop.'],
    [`Wk ${wks}`,5,0,0,'Rotate',`Check <3% BE (@${+(sh*100).toFixed(1)}%: ${net>=0?'+':'-'}$${f(abs(net),0)}).`],
  ]:[
    ['Day 0',aM,0,0,`Verify ${vT}`,`Check ${chk} on ${r.name} (${chain}).`],
    ['Day 1',dM,r2(eG+slip),dTx,'Deploy',`${verdict==='Whale Only'?`Skip retail (<$${f(minDep/1e3,0)}K). `:''}Bridge ${dL} to ${chain}, ${act}, ${sp?`50/50 (${f7})`:`${bps} bps`}.`],
    [`Wks 1-${wks}`,wks*wkM,r2(mG+carry),wks,'Maintain',`${wkM}m/wk (${wks}tx): ${mon}; carry $${f(carry)}.`],
    [`Wk ${wks}`,20,xG,2,`${xV} & Stop`,`2tx ($${f(xG)}): exit if ${stop} or TVL<$${f(tvl*.78/1e6,1)}M. ${summary}`],
  ];
  return {chain,bps,gas,slip,carry,cost,hrs,watchHrs:verdict==='Skip'?r2(steps.reduce((s,x)=>s+x[1],0)/60):0,net,netHr,downside:r2(-cost),bePoolPct,hurdlePoolPct,minDep,guard,verdict,summary,steps,farm_steps:steps.map(([s,m,c0,tx,t,d])=>`${s} (${m}m,${tx}tx,${c0?'$'+f(c0):'$0'}): ${t} — ${d}`)};
}

function buildRadarModel(snap,farmCfg={}){
  const cfg={deposit:1e4,airdropShare:.075,targetHourly:25,weeks:12,...farmCfg},uni=classifyUniverse(snap),comps=uni.comps,fit=fitHuberCurve(comps),n=comps.length;
  const mm=e=>r2(exp(med(e.map(abs)))),ord=comps.slice().sort((a,b)=>(a.listed_at||'0').localeCompare(b.listed_at||'0')||byS(a,b));
  const cut=floor(n*.6),hf=fitHuberCurve(ord.slice(0,cut)),ho=ord.slice(cut),flE=[],aE=[],lE=[],compAudit=[];let c5=0,c8=0;
  for(const p of ho){const lm=log(p.mcap_usd);flE.push(lm-log(max(1,.25*p.tvl_usd)));aE.push(lm-log(estimateLaunchValue(p,hf).implied_value_usd));}
  comps.forEach((p,i)=>{const kf=fitHuberCurve(comps.filter((_,j)=>j!==i)),est=estimateLaunchValue(p,kf),e=log(p.mcap_usd)-log(est.implied_value_usd);lE.push(e);if(e>=kf.q25&&e<=kf.q75)c5++;if(e>=kf.q10&&e<=kf.q90)c8++;compAudit.push({...p,loo_pred_usd:est.implied_value_usd,miss:r2(exp(abs(e)))});});
  const val={tr:cut,ho:ho.length,flat:mm(flE),adj:mm(aE),loo:mm(lE),cov50:round(100*c5/n),cov80:round(100*c8/n),worst:compAudit.slice().sort((a,b)=>b.miss-a.miss)[0],compAudit:compAudit.sort(byT)};
  const rows=uni.pre.map(p=>{const r={...p,...estimateLaunchValue(p,fit)};r.farm=buildFarmPlan(r,cfg);r.farm_steps=r.farm.farm_steps;return r;}).sort((a,b)=>b.implied_value_usd-a.implied_value_usd||byS(a,b));
  rows.forEach((r,i)=>r.rank=i+1);
  const vO={'Prime Farm':0,Farm:1,Thin:2,'Whale Only':3,Skip:4};
  rows.slice().sort((a,b)=>vO[a.farm.verdict]-vO[b.farm.verdict]||a.farm.bePoolPct-b.farm.bePoolPct||a.rank-b.rank).forEach((r,i)=>r.farm_priority=i+1);
  const cf=r=>[['TVL×2','tvl_usd',round(r.tvl_usd*2)],['TVL÷2','tvl_usd',max(1e5,round(r.tvl_usd/2))],['7d+20','change_7d',(r.change_7d??0)+20],['+1y','tracked_days',(r.tracked_days??0)+365],['WL','on_watchlist',!r.on_watchlist]].map(([l,k,v])=>{const u=estimateLaunchValue({...r,[k]:v},fit).implied_value_usd;return [l,u,r2(u/max(r.implied_value_usd,1))];});
  let h=0x811c9dc5;for(const ch of rows.map(r=>`${r.rank}:${r.slug}:${r.implied_value_usd};`).join(''))h=Math.imul(h^ch.charCodeAt(0),0x01000193)>>>0;
  return {as_of:snap.as_of,counts:uni.counts,ledger:uni.ledger,anchor:fit.anchor,val,rows,cf,checksum:h.toString(16).padStart(8,'0')};
}

root.RadarModel={PRIOR,RF_APR,classifyUniverse,fitHuberCurve,estimateLaunchValue,buildFarmPlan,buildRadarModel};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RadarModel;
})(typeof globalThis!=='undefined'?globalThis:this);
