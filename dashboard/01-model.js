// MERIDIAN v7 — Two-Stage Orthogonal Valuation, Survival & Farm Efficiency Engine (deterministic, zero hardcoded names)
(function(root){
'use strict';
const {max,min,abs,log,exp,round,floor,sqrt,tanh}=Math;
const EB_PRIOR=8,RIDGE_LAMBDA=2.5,RISK_FREE_APR=4.25;
const EXCL_CATS=new Set(['Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX']);
const EXCH_PRE=['binance','coinbase','bybit','kraken','bitget','okx','bitfinex','gemini'];
const VER_RE=/\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i,WRAP_RE=/\b(?:wrapped|staked|staking)\b/i;
const STOPWORDS=new Set('defi meta open prime super hyper multi omni chain crypto token vault yield stake swap lend cash coin ether bitcoin liquid global digital capital finance protocol network market usdc usdt the dao'.split(' '));
const FAST_CHAINS=new Set('Sonic Noble Pharos Hyperliquid L1 Plasma Arc Katana Mantle Hemi Ink CORE Berachain Unichain Robinhood Chain Mezo BSquared TAC'.split(' '));
const CHAIN_COSTS={Ethereum:[5.5,9.5],Bitcoin:[3,5.5],Tron:[.4,1.6],Bittensor:[.3,2.2],Arbitrum:[.18,1.5],Avalanche:[.16,1.6],Binance:[.14,1.3],Optimism:[.12,1.5],Linea:[.12,1.5],Scroll:[.12,1.5],Starknet:[.1,1.6],Base:[.09,1.3],Polygon:[.05,1.1],'Plume Mainnet':[.06,1.3],Solana:[.02,.9],Sui:[.02,1],Stellar:[.01,.9],Algorand:[.01,.9],Ripple:[.02,1],Monad:[.03,1.2],Flare:[.03,1.1]};
const PLAYBOOK=Object.fromEntries([
  'Risk Curators|3|3|30|6|Supply USDC vault|Audit caps|Exit on pause',
  'Lending|3|3.1|30|6|Supply stables <40% LTV|Keep HF >1.90|Exit >92% usage',
  'Dexs|8|2.2|40|11|Wide LP + 2 swaps/week|Rebalance monthly|Check fees > IL',
  'Derivatives|10|1.3|45|14|Hedged <1.5x perps|Rebalance 2x weekly|Stop >12% funding',
  'RWA|3|3.5|35|5|Mint treasury vault|Hold snapshots|Check T+1/T+3 exit',
  'Onchain Capital Allocator|3|2.9|30|6|Deposit allocator vault|Audit venues|Check exit depth',
  'CDP|4|2.4|35|8|Mint stable <45% LTV|Hold >195% peg|Unwind >1.5% off',
  'Basis Trading|4|3.6|30|7|Stake basis vault|Check 14d funding|Budget 7d exit',
  'Restaking|4|2.7|30|7|Delegate LST|Check slash risk|Budget 7-14d exit',
  'Collateral Markets|4|2.6|30|7|Supply LST vault||Budget exit queue',
  'Prediction Market|12|.5|45|15|Quote 2-sided USDC|Refresh 3x weekly|Skip >2% spreads',
  'Chain|6|1.4|40|10|Bridge to 3 dApps|Weekly swap & lend|Check bridge depth',
  'Payments|4|.8|35|8|Fund route pool|Rebalance bi-weekly|Track vs T-bill',
  'Yield Aggregator|3|2.9|30|6|Deposit auto vault||Check exit depth',
  'Yield|4|3|30|7|Supply points vault|Track APY & terms|Exit on term cut',
  'CeDeFi|3|3.3|35|7|Deposit CeDeFi vault||Check exit SLA',
  'Staking Pool|3|3.4|30|5|Delegate native stake||Plan unbond epochs',
  'Insurance|5|2.5|35|8|Supply cover pool||Note lockup notice',
  'Governance Incentives|5|2.4|35|9|Supply LP & vote|Claim bribes|Watch decay',
  'Stablecoin Wrapper|3|3.1|30|5|Mint wrapped stable|Hold snapshots|Check 1:1 reserves',
].map((row)=>{const p=row.split('|');return[p[0],[+p[1],+p[2],+p[3],+p[4],p[5],p[6]||'Audit weekly',p[7]]];}));

const clamp=(v,a,b)=>(v<a?a:v>b?b:v),sig=(z)=>1/(1+exp(-clamp(z,-25,25))),logTvl=(p)=>log(max(p.tvl_usd,1)/50e6);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sum=(a)=>a.reduce((s,v)=>s+v,0),hasTok=(p)=>p.gecko_id!==null||p.symbol!==null;
const ageD=(p)=>(p.age_days===null?1850:p.age_days),ageSig=(d)=>sig((d-850)/200),bump=(m,k,d=1)=>m.set(k,(m.get(k)||0)+d);
const bySlug=(a,b)=>(a.slug<b.slug?-1:a.slug>b.slug?1:0),r2=(v)=>+v.toFixed(2),r3=(v)=>+v.toFixed(3),f2=(v)=>v.toFixed(2);
const readyOf=(f0,f24)=>clamp((f24-f0)/max(.08,1-f0),.22,.9);
const ebRatio=(pos,tot,base,lo,hi)=>r3(clamp(((pos+EB_PRIOR*base)/(tot+EB_PRIOR))/max(.05,base),lo,hi));
const med=(a)=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:.5*(s[m-1]+s[m]);};
const quant=(s,q)=>{if(!s.length)return 0;const p=clamp(q,0,1)*(s.length-1),l=floor(p);return s[l]+(p-l)*(s[min(s.length-1,l+1)]-s[l]);};
const prng=(s)=>{s>>>=0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};
const fnv1a=(s)=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193)>>>0;return h;};
const byDate=(a)=>a.map((p,i)=>({i,d:p.listed_at||'2020-01-01',s:p.slug})).sort((x,y)=>(x.d<y.d?-1:x.d>y.d?1:x.s<y.s?-1:1)).map((o)=>o.i);
const exclReason=(p)=>{const c=p.category||'',n=p.name||'';return EXCL_CATS.has(c)?c:WRAP_RE.test(n)?'Wrapped/Staked':VER_RE.test(n)?'Versioned':EXCH_PRE.some((x)=>n.toLowerCase().startsWith(x))?'Exchange':null;};
const brandKey=(p)=>{const t=String(p.slug||'').toLowerCase().split(/[-_\s]+/).filter(Boolean);return!t.length?'':t[0].length>=3&&!STOPWORDS.has(t[0])?t[0]:t[1]?`${t[0]}-${t[1]}`:t[0];};

function solveLinear(A,b){
  const n=b.length,M=A.map((r,i)=>r.concat([b[i]]));
  for(let c=0;c<n;c++){
    let pv=c;for(let r=c+1;r<n;r++)if(abs(M[r][c])>abs(M[pv][c]))pv=r;
    if(pv!==c)[M[c],M[pv]]=[M[pv],M[c]];
    const d=abs(M[c][c])<1e-12?1e-12:M[c][c];
    for(let r=c+1;r<n;r++){const f=M[r][c]/d;for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k];}
  }
  const x=new Array(n).fill(0);
  for(let r=n-1;r>=0;r--){let s=M[r][n];for(let k=r+1;k<n;k++)s-=M[r][k]*x[k];x[r]=s/(abs(M[r][r])<1e-12?1e-12:M[r][r]);}
  return x;
}

function classifyUniverse(snap){
  const asMs=Date.parse(`${snap.as_of||'2026-11-14'}T00:00:00Z`),wl=new Set(snap.watchlist),bT=new Map(),bL=new Map(),fams=new Map();
  for(const r of snap.protocols){const k=brandKey(r);if(!k)continue;bump(bT,k);if(hasTok(r))bump(bL,k);(fams.get(k)||fams.set(k,[]).get(k)).push(r);}
  let soloN=0,soloL=0,secP=0,secT=0,ownN=0,ownL=0,nonN=0,nonL=0;
  for(const f of fams.values()){
    if(f.length===1){soloN++;if(hasTok(f[0]))soloL++;}
    else{secP+=f.length-1;secT+=max(0,new Set(f.map((m)=>m.gecko_id||m.symbol).filter(Boolean)).size-1);}
  }
  const liveAll=[],liveClean=[],comps=[],excl=[],pre=[],exclCounts={},tiers={watchlist:0,off_list:0,early:0},g7s=[];
  for(const raw of snap.protocols){
    if(raw.change_7d!==null)g7s.push(raw.change_7d);
    const k=brandKey(raw),ms=raw.listed_at?Date.parse(`${raw.listed_at}T00:00:00Z`):NaN,live=hasTok(raw),sib=k?(bL.get(k)||0)-(live?1:0):0;
    const sole=raw.chains.length===1?raw.chains[0].toLowerCase().split(/\s+/)[0]:'',ownCh=sole.length>=4&&`${raw.slug} ${raw.name||''}`.toLowerCase().includes(sole);
    const p={...raw,category:raw.category||'Other',age_days:Number.isFinite(ms)?max(0,round((asMs-ms)/864e5)):null,brandCount:k?bT.get(k)||1:1,has_live_sibling:sib>0,own_chain:ownCh};
    const onWl=wl.has(p.slug),bx=exclReason(p),rsn=bx||(!live&&!onWl&&sib>0?'Live Sibling':null);
    if(!bx){if(ownCh){ownN++;if(live)ownL++;}else{nonN++;if(live)nonL++;}}
    if(live){liveAll.push(p);if(!bx){liveClean.push(p);if(p.mcap_usd>0)comps.push(p);}}
    else if(rsn&&!onWl){excl.push({slug:p.slug,name:p.name,category:p.category,tvl_usd:p.tvl_usd,reason:rsn});exclCounts[rsn]=(exclCounts[rsn]||0)+1;}
    else{const tier=onWl?'watchlist':p.tvl_usd>=snap.floor_usd?'off_list':'early';tiers[tier]++;pre.push({...p,tier,on_watchlist:onWl});}
  }
  excl.sort((a,b)=>b.tvl_usd-a.tvl_usd||bySlug(a,b));
  return{liveAll,liveClean,comps,excl,exclCounts,pre,mkt7d:r2(med(g7s)),indep:{parentF:ebRatio(secT,secP,soloL/max(1,soloN),.15,.55),ownF:ebRatio(ownL,ownN,nonL/max(1,nonN),.4,.8),secTok:secT,secProd:secP,ownLive:ownL,ownN},counts:{total:snap.protocols.length,live_all:liveAll.length,comps:comps.length,excluded:excl.length,pre_total:pre.length,...tiers}};
}

function fitHuberWeightedCurve(comps,lam=EB_PRIOR){
  const n=comps.length,X=comps.map((p)=>[1,logTvl(p)]),y=comps.map((p)=>log(p.mcap_usd)),w=new Array(n).fill(1);
  let beta=[0,0];
  for(let it=0;it<30;it++){
    const A=[[0,0],[0,.01]],rhs=[0,0];
    for(let i=0;i<n;i++)for(let a=0;a<2;a++){rhs[a]+=w[i]*X[i][a]*y[i];for(let b=0;b<2;b++)A[a][b]+=w[i]*X[i][a]*X[i][b];}
    beta=solveLinear(A,rhs);
    const res=X.map((r,i)=>y[i]-dot(r,beta)),sc=1.25*(med(res.map(abs))*1.4826+1e-6);
    for(let i=0;i<n;i++){const u=abs(res[i])/sc;w[i]=u<=1?1:1/u;}
  }
  const wrS=new Map(),wS=new Map(),secEff=new Map();
  comps.forEach((p,i)=>{bump(wrS,p.category,w[i]*(y[i]-dot(X[i],beta)));bump(wS,p.category,w[i]);});
  for(const[sec,wr]of wrS)secEff.set(sec,lam>0?wr/(wS.get(sec)+lam):0);
  const res=comps.map((p,i)=>y[i]-(dot(X[i],beta)+(secEff.get(p.category)||0))).sort((a,b)=>a-b);
  return{beta,secEff,q10:quant(res,.1),q25:quant(res,.25),q75:quant(res,.75),q90:quant(res,.9)};
}

function predictStage1BaseValue(p,fit,noSec=false){
  const sL=noSec?0:(fit.secEff.get(p.category)||0),zL=fit.beta[1]*logTvl(p),lv=fit.beta[0]+zL+sL;
  return{base:max(1e3,round(exp(lv))),lv,sM:exp(zL),cM:exp(sL)};
}
const computeCrossSectionalFlow=(g7,mkt)=>(g7===null||!Number.isFinite(g7)?1:r3(exp(.15*tanh(clamp(g7-mkt,-60,60)/20))));

function evaluateValuationCourt(comps){
  const n=comps.length,ord=byDate(comps),cut=floor(n*.6),trI=ord.slice(0,cut),teI=ord.slice(cut),looPreds=new Map();
  const st=(e)=>({rmse:r3(sqrt(sum(e.map((v)=>v*v))/e.length)),geo:r2(exp(sum(e.map(abs))/e.length)),med:r2(exp(med(e.map(abs))))});
  const runFold=(pool,lam,trk)=>{
    const h=[0,0,0,0],cnt=(er,ft,o)=>{if(er>=ft.q25&&er<=ft.q75)h[o]++;if(er>=ft.q10&&er<=ft.q90)h[o+1]++;};
    const loo=pool.map((p,i)=>{const ft=fitHuberWeightedCurve(pool.filter((_,j)=>j!==i),lam),pr=predictStage1BaseValue(p,ft),er=log(p.mcap_usd)-pr.lv;if(trk){looPreds.set(p.slug,{usd:pr.base,miss:r2(exp(abs(er)))});cnt(er,ft,0);}return er;});
    const wfF=fitHuberWeightedCurve(trI.map((i)=>pool[i]),lam),wf=teI.map((i)=>{const er=log(pool[i].mcap_usd)-predictStage1BaseValue(pool[i],wfF).lv;if(trk)cnt(er,wfF,2);return er;});
    return{loo:st(loo),wf:st(wf),hon:{loo50:round(100*h[0]/n),loo80:round(100*h[1]/n),wf50:round(100*h[2]/teI.length),wf80:round(100*h[3]/teI.length)}};
  };
  const flat=comps.map((p)=>log(p.mcap_usd)-log(max(1,.25*p.tvl_usd))),sizeOnly=runFold(comps,0,false),kept=runFold(comps,EB_PRIOR,true);
  const rnd=prng(0x20261114),cats=comps.map((p)=>p.category),perms=100,acc=[0,0,0,0];
  for(let k=0;k<perms;k++){
    const sh=cats.slice();for(let i=sh.length-1;i>0;i--){const j=floor(rnd()*(i+1));[sh[i],sh[j]]=[sh[j],sh[i]];}
    const r=runFold(comps.map((p,i)=>({...p,category:sh[i]})),EB_PRIOR,false);
    acc[0]+=r.loo.rmse;acc[1]+=r.loo.geo;acc[2]+=r.wf.rmse;acc[3]+=r.wf.med;
  }
  const rows=[
    {label:'Flat 0.25× TVL Baseline',status:'baseline',loo:st(flat),wf:st(teI.map((i)=>flat[i]))},
    {label:'Huber Size Curve: ln(TVL)',status:'step',loo:sizeOnly.loo,wf:sizeOnly.wf},
    {label:'Huber + Weighted EB Sector (λ=8)',status:'kept',loo:kept.loo,wf:kept.wf},
    {label:'100-Perm Shuffled Sector Placebo',status:'placebo',loo:{rmse:r3(acc[0]/perms),geo:r2(acc[1]/perms)},wf:{rmse:r3(acc[2]/perms),med:r2(acc[3]/perms)}},
  ];
  return{cnt:n,wfTr:cut,wfTe:n-cut,perms,base:rows[0],kept:rows[2],rows,looPreds,hon:kept.hon};
}

const SURV_COLS=['age','tvl','sec','ch','br'];
function buildSurvivalMatrix(rows,trR,trY,cols,isLoo,sh=0){
  const bs=sum(trY)/trY.length,bL=log(bs/(1-bs)),cN=new Map(),cP=new Map(),hN=new Map(),hP=new Map();
  trR.forEach((r,i)=>{bump(cN,r.category);bump(cP,r.category,trY[i]);for(const c of(r.chains.length?r.chains:['Other'])){bump(hN,c);bump(hP,c,trY[i]);}});
  const slo=(nM,pM,k,sP,sN)=>{const rt=((pM.get(k)||0)-sP+EB_PRIOR*bs)/((nM.get(k)||0)-sN+EB_PRIOR);return log(rt/(1-rt))-bL;};
  return rows.map((p,i)=>{
    const sP=isLoo?trY[i]:0,sN=isLoo?1:0,chL=(p.chains.length?p.chains:['Other']).map((c)=>slo(hN,hP,c,sP,sN));
    const f={age:ageSig(ageD(p)+sh),tvl:logTvl(p),sec:slo(cN,cP,p.category,sP,sN),ch:.5*(min(...chL)+max(...chL)),br:log(max(1,p.brandCount||1))};
    return[1].concat(cols.map((k)=>f[k]));
  });
}

function fitSurvivalModel(X,y,ridge=RIDGE_LAMBDA){
  const d=X[0].length,w=new Array(d).fill(0);
  for(let it=0;it<30;it++){
    const g=new Array(d).fill(0),H=Array.from({length:d},(_,r)=>Array.from({length:d},(_,c)=>(r===c&&r>0?ridge:0)));
    for(let i=0;i<X.length;i++){const pr=sig(dot(X[i],w)),df=pr-y[i],wt=pr*(1-pr)+1e-6;for(let a=0;a<d;a++){g[a]+=X[i][a]*df;for(let b=0;b<d;b++)H[a][b]+=wt*X[i][a]*X[i][b];}}
    for(let a=1;a<d;a++)g[a]+=ridge*w[a];
    const st=solveLinear(H,g);for(let a=0;a<d;a++)w[a]-=st[a];
    if(max(...st.map(abs))<1e-6)break;
  }
  return w;
}

function scoreBinary(y,ps){
  let br=0,wn=0;const po=[],ne=[];
  for(let i=0;i<y.length;i++){br+=(y[i]-ps[i])**2;(y[i]?po:ne).push(ps[i]);}
  for(const a of po)for(const b of ne)wn+=a>b?1:a===b?.5:0;
  return{brier:r3(br/y.length),auc:r3(po.length&&ne.length?wn/(po.length*ne.length):.5)};
}

function evaluateSurvivalCourt(liveClean,preTok){
  const pool=liveClean.concat(preTok).sort(bySlug),tot=pool.length,y=pool.map((p)=>(hasTok(p)?1:0)),ord=byDate(pool),cut=floor(tot*.6),pick=(a,ix)=>ix.map((i)=>a[i]),trW=ord.slice(0,cut),teW=ord.slice(cut),ey=pick(y,teW);
  const fitP=(trI,teI,cs)=>{const tr=pick(pool,trI),ty=pick(y,trI),w=fitSurvivalModel(buildSurvivalMatrix(tr,tr,ty,cs,true),ty);return buildSurvivalMatrix(pick(pool,teI),tr,ty,cs,false).map((r)=>sig(dot(r,w)));};
  const ev=(label,status,cs)=>{const cv=new Array(tot).fill(0);for(let f=0;f<10;f++){const tr=[],te=[];for(let i=0;i<tot;i++)(i%10===f?te:tr).push(i);fitP(tr,te,cs).forEach((pr,k)=>{cv[te[k]]=pr;});}return{label,status,cv10:scoreBinary(y,cv),wf:scoreBinary(ey,fitP(trW,teW,cs))};};
  const bs=sum(y)/tot,wb=sum(pick(y,trW))/trW.length;
  const court=[{label:'Unconditional Base Rate',status:'baseline',cv10:{brier:r3(bs*(1-bs)),auc:.5},wf:scoreBinary(ey,ey.map(()=>wb))},...[['+ Age S-curve',1],['+ Size: ln(TVL)',2],['+ Sector LOO Log-Odds',3],['+ Chain LOO Log-Odds',4],['+ Brand Suite (5-Term Kept)',5]].map(([l,k])=>ev(l,k===5?'kept':'step',SURV_COLS.slice(0,k)))];
  const fw=fitSurvivalModel(buildSurvivalMatrix(pool,pool,y,SURV_COLS,true),y),mAt=(it,sh)=>buildSurvivalMatrix(it,pool,y,SURV_COLS,false,sh);
  const pred=(it)=>{const m0=mAt(it,0),m24=mAt(it,730);return it.map((_,i)=>{const f0=sig(dot(m0[i],fw)),f24=sig(dot(m24[i],fw));return{cdfNow:r3(f0),cdf24m:r3(f24),rd:+readyOf(f0,f24).toFixed(4)};});};
  const preRd=new Map();pred(preTok).forEach((o,i)=>preRd.set(preTok[i].slug,o));
  const ageF=(d)=>r3(sig(fw[0]+fw[1]*ageSig(d)));
  const ageCohorts=[[0,180,'0–0.5y',90],[180,365,'0.5–1y',270],[365,730,'1–2y',540],[730,1095,'2–3y',910],[1095,1460,'3–4y',1275],[1460,9999,'4y+',1650]].map(([lo,hi,label,mid])=>{
    const sub=pool.filter((p)=>p.age_days!==null&&p.age_days>=lo&&p.age_days<hi),f0=ageF(mid);
    return{label,count:sub.length,empiricalRate:sub.length?r3(sub.filter(hasTok).length/sub.length):0,fittedNow:f0,curveReadiness:r3(readyOf(f0,ageF(mid+730)))};
  });
  return{nPool:tot,weights:fw.map(r3),kept:court[5],court,preRd,ageCohorts,predictReadiness:(p)=>pred([p])[0].rd};
}

const computeIndependenceFactor=(p,ind)=>r3((p.tier==='off_list'?ind.parentF:1)*(p.own_chain?ind.ownF:1)*(p.has_live_sibling?ind.parentF:1));

function runBootstrapUncertainty(comps,pre,preRd,mkt,s1,ind,draws=120){
  const rnd=prng(0x517cc1b7),nC=comps.length,nP=pre.length,rks=Array.from({length:nP},()=>new Array(draws));
  const mults=pre.map((p)=>computeCrossSectionalFlow(p.change_7d,mkt)*((preRd.get(p.slug)||{}).rd||.45)*computeIndependenceFactor(p,ind));
  for(let d=0;d<draws;d++){
    const bf=fitHuberWeightedCurve(Array.from({length:nC},()=>comps[floor(rnd()*nC)]),EB_PRIOR);
    pre.map((p,i)=>({i,slug:p.slug,ev:max(1e3,round(predictStage1BaseValue(p,bf).base*mults[i]))})).sort((a,b)=>b.ev-a.ev||bySlug(a,b)).forEach((o,r)=>{rks[o.i][d]=r+1;});
  }
  const out=new Map();
  pre.forEach((p,i)=>{const base=predictStage1BaseValue(p,s1),sr=rks[i].sort((a,b)=>a-b),bv=(q)=>max(1e3,round(exp(base.lv+q)*mults[i]));out.set(p.slug,{val_p10:bv(s1.q10),val_p25:bv(s1.q25),val_p75:bv(s1.q75),val_p90:bv(s1.q90),rank_low:max(1,round(quant(sr,.1))),rank_high:min(nP,round(quant(sr,.9)))});});
  return out;
}

function findNearestPeers(p,comps,loo){
  const lt=log(max(p.tvl_usd,1));
  return comps.map((c)=>({c,d:(c.category===p.category?0:1.65)+abs(log(max(c.tvl_usd,1))-lt)})).sort((a,b)=>a.d-b.d||bySlug(a.c,b.c)).slice(0,4).map(({c})=>({name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd,...(loo&&loo.get(c.slug)?{looUsd:loo.get(c.slug).usd,looMiss:loo.get(c.slug).miss}:{})}));
}

function selectOptimalChain(chains){
  const ls=chains&&chains.length?chains:['Ethereum'],cf=(c)=>CHAIN_COSTS[c]||(FAST_CHAINS.has(c)?[.06,1.3]:[.15,1.5]);
  let best=ls[0],info=cf(best),alt=ls[1]||null;
  for(const ch of ls){const c=cf(ch);if(c[0]<info[0]){alt=best;best=ch;info=c;}}
  return{chain:best,alt:alt!==best?alt:null,tx:info[0],br:info[1]};
}

function buildFarmPlan(row,cfg={}){
  const dep=cfg.deposit||10000,sh=cfg.airdropShare||.2,wks=cfg.weeks||12,rt=selectOptimalChain(row.chains),{tx,br}=rt,{tvl_usd:tvl,change_7d:g7,category:cat,tier,name,slug}=row;
  const[slip,apr,setM,wkM,depAct,cadAct,rskAct]=PLAYBOOK[cat]||[5,2.6,35,8,`Supply USDC in ${cat} vault`,'Review weekly','Exit if TVL shrinks'];
  const fG=r2(br+2*tx),eG=r2(2*tx),wG=r2(wks*tx),xG=r2(2*tx+br*.5),gas=r2(fG+eG+wG+xG),fric=r2((dep*slip*2)/1e4),cRt=max(0,RISK_FREE_APR-apr)/100,carry=r2((dep*cRt*wks)/52),cost=r2(gas+fric+carry);
  const audM=tvl<50e6?40:15,cadM=wks*wkM,hrs=r2((audM+45+setM+cadM)/60),poolUsd=round(row.implied_value_usd*sh),dSh=dep/max(tvl+dep,1),bps=r3(dSh*1e4),gross=r2(poolUsd*dSh),net=r2(gross-cost),netHr=r2(net/max(hrs,.5)),apy=r2((net/max(dep,1))*(52/wks)*100);
  const mg=poolUsd/max(tvl,1)-((slip*2)/1e4+(cRt*wks)/52),minDep=mg>0?max(1e3,round((gas+27*hrs)/mg)):null,sev=g7!==null&&g7<=-20,eOut=tvl<50e6&&g7!==null&&g7<=-10,thinD=tvl<18e6;
  const guard=row.has_live_sibling?'Live sibling token':sev?`7d outflow (${g7.toFixed(1)}%)`:tier==='off_list'?'Parent-linked':row.own_chain?'Own-chain risk':thinD?'Sub-$18M depth':null;
  const verdict=sev||row.has_live_sibling?'Skip':tier==='off_list'||row.own_chain?(netHr>=15&&net>0?'Thin':'Skip'):minDep!==null&&minDep>dep&&minDep<=5e5&&tvl>=250e6&&netHr<27?'Whale Only':net<=0?'Skip':thinD||eOut?(netHr>=20?'Thin':'Skip'):netHr>=52&&apy>=5.2?'Prime Farm':netHr>=27&&apy>=2.8?'Farm':netHr>=6?'Thin':'Skip';
  const dL=dep>=1e3?`$${(dep/1e3).toFixed(dep%1e3?1:0)}K`:`$${dep}`,stM=((tvl*.78)/1e6).toFixed(1),fN=g7!==null&&g7<=-10?`Outflow ${g7.toFixed(1)}%: split 50/50.`:g7!==null&&g7>=5?`Inflow +${g7.toFixed(1)}%: lock ${bps} bps.`:`Share ${bps} bps of $${(tvl/1e6).toFixed(1)}M TVL.`;
  const steps=[
    ['Day 0',0,audM,'Audit Check',`Verify ${name} (${slug}) docs, audits, and confirm no token trades.`],
    ['Day 0',0,10,'Fresh Wallet',`Create dedicated ${rt.chain} wallet for ${name} to isolate approvals.`],
    ['Day 1',fG,15,`Bridge (${rt.chain})`,`Bridge ${dL} + $${(gas+5).toFixed(0)} gas to ${rt.chain}${rt.alt?` vs ${rt.alt}`:''} ($${f2(tx)}/tx).`],
    ['Day 1',r2(eG+fric),setM,`Deploy ${cat}`,`${depAct} with ${dL} (friction $${f2(fric)}). ${fN}`],
    [`Weeks 1–${wks}`,wG,cadM,'Weekly Cadence',`${cadAct} (${wkM} min/week, ${cadM} min total) from one address.`],
    ['Every 2 Weeks',carry,0,'Carry Review',`${rskAct}. ${wks}-week carry vs ${RISK_FREE_APR}% Treasury is $${f2(carry)} (${apr.toFixed(1)}% APR).`],
    ['Continuous',0,0,'Stop-Loss Rule',`Exit if TVL falls below $${stM}M (-22%), 7-day outflow hits -20%, or terms shift.`],
    [`Week ${wks}`,xG,20,'Unwind & Revoke',`Exit and revoke approvals. ${(sh*100).toFixed(0)}% pool $${f2(gross)} - $${f2(cost)} = ${net>=0?'+':'-'}$${f2(abs(net))} (${netHr>=0?'+':'-'}$${f2(abs(netHr))}/hr).`],
  ].map(([stage,cVal,mins,title,detail])=>({stage,cost:cVal,mins,title,detail}));
  return{chain:rt.chain,dep,share:sh,wks,poolUsd,bps,gas,fric,carry,cost,hrs,gross,net,netHr,apy,minDep,guard,verdict,steps,farm_steps:steps.map((s)=>`${s.stage} (${s.mins>0?`${s.mins} min`:'included'}, ${s.cost>0?`~$${f2(s.cost)}`:'$0.00'}): ${s.title} — ${s.detail}`)};
}

const computeBoardChecksum=(rows)=>fnv1a(rows.map((r)=>`${r.rank}:${r.slug}:${r.implied_value_usd};`).join('')).toString(16).padStart(8,'0');

function buildRadarModel(snap,farmCfg){
  const cfg=farmCfg||{deposit:10000,airdropShare:.2,weeks:12},uni=classifyUniverse(snap),s1=fitHuberWeightedCurve(uni.comps,EB_PRIOR),vc=evaluateValuationCourt(uni.comps);
  const surv=evaluateSurvivalCourt(uni.liveClean,uni.pre),boot=runBootstrapUncertainty(uni.comps,uni.pre,surv.preRd,uni.mkt7d,s1,uni.indep,120),ancUsd=round(exp(s1.beta[0]));
  const rows=uni.pre.map((p)=>{
    const b=predictStage1BaseValue(p,s1),fl=computeCrossSectionalFlow(p.change_7d,uni.mkt7d),rd=surv.preRd.get(p.slug)||{cdfNow:.4,cdf24m:.7,rd:.5},ind=computeIndependenceFactor(p,uni.indep);
    const row={...p,anchor_usd:ancUsd,size_mult:r3(b.sM),sector_mult:r3(b.cM),base_value_usd:b.base,flow_mult:fl,cdf_now:rd.cdfNow,cdf_24m:rd.cdf24m,readiness_24m:rd.rd,independence_factor:ind,implied_value_usd:max(1e3,round(b.base*fl*rd.rd*ind)),...boot.get(p.slug),peers:findNearestPeers(p,uni.comps,vc.looPreds)};
    row.farm=buildFarmPlan(row,cfg);row.farm_steps=row.farm.farm_steps;return row;
  }).sort((a,b)=>b.implied_value_usd-a.implied_value_usd||bySlug(a,b));
  rows.forEach((r,i)=>{r.rank=i+1;});
  const evaluateWhatIf=(row)=>{
    const g7=row.change_7d===null?uni.mkt7d:row.change_7d;
    return[['TVL Doubles (+100%)',{tvl_usd:round(row.tvl_usd*2)},0],['TVL Halves (-50%)',{tvl_usd:round(row.tvl_usd*.5)},0],['7d Flow +20% Alpha',{change_7d:g7+20},0],['7d Flow -20% Outflow',{change_7d:g7-20},0],['+1 Year Tokenless',{age_days:ageD(row)+365},0],['Sector-Neutral Prior',{},1]].map(([lbl,p,ns])=>{
      const alt={...row,...p},val=max(1e3,round(predictStage1BaseValue(alt,s1,!!ns).base*computeCrossSectionalFlow(alt.change_7d,uni.mkt7d)*surv.predictReadiness(alt)*row.independence_factor));
      return{lbl,val,ratio:r2(val/max(row.implied_value_usd,1))};
    });
  };
  const vCounts={'Prime Farm':0,Farm:0,Thin:0,'Whale Only':0,Skip:0};let wlFarms=0;
  for(const r of rows){vCounts[r.farm.verdict]=(vCounts[r.farm.verdict]||0)+1;if(r.on_watchlist&&(r.farm.verdict==='Prime Farm'||r.farm.verdict==='Farm'))wlFarms++;}
  const secList=[...s1.secEff.entries()].map(([name,val])=>({name,mult:r2(exp(val))})).sort((a,b)=>b.mult-a.mult);
  const comps=uni.comps.map((c)=>({name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd,...(vc.looPreds.get(c.slug)?{looUsd:vc.looPreds.get(c.slug).usd,looMiss:vc.looPreds.get(c.slug).miss}:{})})).sort((a,b)=>b.tvl_usd-a.tvl_usd||bySlug(a,b));
  return{as_of:snap.as_of,ebPrior:EB_PRIOR,mkt7d:uni.mkt7d,indep:uni.indep,counts:uni.counts,vCounts,wlFarms,exclCounts:uni.exclCounts,excluded:uni.excl,comps,stage1:{beta0:+s1.beta[0].toFixed(4),beta1:+s1.beta[1].toFixed(4),ancUsd,q25:r3(s1.q25),q75:r3(s1.q75),topSec:secList.slice(0,3),botSec:secList.slice(-3).reverse()},vc,surv,rows,evaluateWhatIf,integrity:{checksum:computeBoardChecksum(rows),rows:rows.length,totalImplied:sum(rows.map((r)=>r.implied_value_usd)),wlCov:rows.filter((r)=>r.on_watchlist).length,wlTot:snap.watchlist.length,ledTot:uni.counts.pre_total+uni.counts.live_all+uni.counts.excluded,snapTot:snap.protocols.length}};
}

root.RadarModel={EB_PRIOR,RISK_FREE_APR,classifyUniverse,fitHuberWeightedCurve,evaluateValuationCourt,evaluateSurvivalCourt,buildFarmPlan,computeBoardChecksum,buildRadarModel};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RadarModel;
})(typeof globalThis!=='undefined'?globalThis:this);
