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
'Onchain Capital Allocator|3|2.9|30|6|Deposit allocator vault|Audit venues|',
'CDP|4|2.4|35|8|Mint stable <45% LTV|Hold >195% peg|Unwind >1.5% off',
'Basis Trading|4|3.6|30|7|Stake basis vault|Check 14d funding|Budget 7d exit',
'Restaking|4|2.7|30|7|Delegate LST|Check slash risk|Budget 7-14d exit',
'Collateral Markets|4|2.6|30|7|Supply LST vault||Budget exit queue',
'Prediction Market|12|.5|45|15|Quote 2-sided USDC|Refresh 3x weekly|Skip >2% spreads',
'Chain|6|1.4|40|10|Bridge to 3 dApps|Weekly swap & lend|Check bridge depth',
'Payments|4|.8|35|8|Fund route pool|Rebalance bi-weekly|Track vs T-bill',
'Yield Aggregator|3|2.9|30|6|Deposit auto vault||',
'Yield|4|3|30|7|Supply points vault|Track APY & terms|Exit on term cut',
'CeDeFi|3|3.3|35|7|Deposit CeDeFi vault||Check exit SLA',
'Staking Pool|3|3.4|30|5|Delegate native stake||Plan unbond epochs',
'Insurance|5|2.5|35|8|Supply cover pool||Note lockup notice',
'Governance Incentives|5|2.4|35|9|Supply LP & vote|Claim bribes|Watch decay',
'Stablecoin Wrapper|3|3.1|30|5|Mint wrapped stable|Hold snapshots|Check 1:1 reserves',
].map(r=>{const p=r.split('|');return[p[0],[+p[1],+p[2],+p[3],+p[4],p[5],p[6]||'Audit weekly',p[7]||'Check exit depth']];}));

const clamp=(v,a,b)=>v<a?a:v>b?b:v,sig=z=>1/(1+exp(-clamp(z,-25,25))),logTvl=p=>log(max(p.tvl_usd,1)/50e6);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sum=a=>a.reduce((s,v)=>s+v,0),hasTok=p=>p.gecko_id!==null||p.symbol!==null;
const ageD=p=>p.age_days===null?1850:p.age_days,ageSig=d=>sig((d-850)/200),bump=(m,k,d=1)=>m.set(k,(m.get(k)||0)+d);
const bySlug=(a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:0,rnd2=v=>+v.toFixed(2),rnd3=v=>+v.toFixed(3),fmt2=v=>v.toFixed(2);
const readyOf=(f0,f24)=>clamp((f24-f0)/max(.08,1-f0),.22,.9);
const ebRatio=(pos,tot,base,lo,hi)=>rnd3(clamp(((pos+EB_PRIOR*base)/(tot+EB_PRIOR))/max(.05,base),lo,hi));
const med=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:.5*(s[m-1]+s[m]);};
const quant=(s,q)=>{if(!s.length)return 0;const p=clamp(q,0,1)*(s.length-1),l=floor(p);return s[l]+(p-l)*(s[min(s.length-1,l+1)]-s[l]);};
const prng=s=>{s>>>=0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};
const fnv1a=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193)>>>0;return h;};
const byDate=a=>a.map((p,i)=>({i,d:p.listed_at||'2020-01-01',s:p.slug})).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:x.s<y.s?-1:1).map(o=>o.i);
const exclReason=p=>{const c=p.category||'',n=p.name||'';return EXCL_CATS.has(c)?c:WRAP_RE.test(n)?'Wrapped/Staked':VER_RE.test(n)?'Versioned':EXCH_PRE.some(x=>n.toLowerCase().startsWith(x))?'Exchange':null;};
const brandKey=p=>{const t=String(p.slug||'').toLowerCase().split(/[-_\s]+/).filter(Boolean);return!t.length?'':t[0].length>=3&&!STOPWORDS.has(t[0])?t[0]:t[1]?`${t[0]}-${t[1]}`:t[0];};

function solveLinear(A,b){
  const n=b.length,M=A.map((r,i)=>[...r,b[i]]),x=new Array(n).fill(0);
  for(let c=0;c<n;c++){
    let pv=c;for(let r=c+1;r<n;r++)if(abs(M[r][c])>abs(M[pv][c]))pv=r;
    if(pv!==c)[M[c],M[pv]]=[M[pv],M[c]];
    const d=abs(M[c][c])<1e-12?1e-12:M[c][c];
    for(let r=c+1;r<n;r++){const f=M[r][c]/d;for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k];}
  }
  for(let r=n-1;r>=0;r--){let s=M[r][n];for(let k=r+1;k<n;k++)s-=M[r][k]*x[k];x[r]=s/(abs(M[r][r])<1e-12?1e-12:M[r][r]);}
  return x;
}

function classifyUniverse(snap){
  const asMs=Date.parse(`${snap.as_of||'2026-11-14'}T00:00:00Z`),wl=new Set(snap.watchlist),bT=new Map(),bL=new Map(),cleanFams=new Map();
  for(const r of snap.protocols){const k=brandKey(r);if(!k)continue;bump(bT,k);if(hasTok(r))bump(bL,k);if(!exclReason(r))(cleanFams.get(k)||cleanFams.set(k,[]).get(k)).push(r);}
  let soloN=0,soloL=0,secP=0,secT=0,ownN=0,ownL=0,nonN=0,nonL=0;
  for(const f of cleanFams.values())if(f.length===1){soloN++;if(hasTok(f[0]))soloL++;}else{secP+=f.length-1;secT+=max(0,new Set(f.map(m=>m.gecko_id||m.symbol).filter(Boolean)).size-1);}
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
  return{liveAll,liveClean,comps,excl,exclCounts,pre,mkt7d:rnd2(med(g7s)),indep:{parentF:ebRatio(secT,secP,soloL/max(1,soloN),.15,.55),ownF:ebRatio(ownL,ownN,nonL/max(1,nonN),.4,.8),secTok:secT,secProd:secP,ownLive:ownL,ownN},counts:{total:snap.protocols.length,live_all:liveAll.length,comps:comps.length,excluded:excl.length,pre_total:pre.length,...tiers}};
}

// Stage 1: Huber IRLS size curve + Huber-weighted Empirical Bayes sector shrinkage
function fitHuberWeightedCurve(comps, ebLambda = EB_PRIOR) {
  const count = comps.length, designX = comps.map((p) => [1, logTvl(p)]), logMcap = comps.map((p) => log(p.mcap_usd));
  const huberWeights = new Array(count).fill(1);
  let beta = [0, 0];
  for (let iter = 0; iter < 30; iter++) {
    const normalMat = [[0, 0], [0, 0.01]], rhs = [0, 0];
    for (let i = 0; i < count; i++) for (let a = 0; a < 2; a++) {
      rhs[a] += huberWeights[i] * designX[i][a] * logMcap[i];
      for (let b = 0; b < 2; b++) normalMat[a][b] += huberWeights[i] * designX[i][a] * designX[i][b];
    }
    beta = solveLinear(normalMat, rhs);
    const resid = designX.map((row, i) => logMcap[i] - dot(row, beta)), huberScale = 1.25 * (med(resid.map(abs)) * 1.4826 + 1e-6);
    for (let i = 0; i < count; i++) { const u = abs(resid[i]) / huberScale; huberWeights[i] = u <= 1 ? 1 : 1 / u; }
  }
  const weightedResid = new Map(), weightSum = new Map(), sectorEffects = new Map();
  comps.forEach((p, i) => { bump(weightedResid, p.category, huberWeights[i] * (logMcap[i] - dot(designX[i], beta))); bump(weightSum, p.category, huberWeights[i]); });
  for (const [sector, sumWR] of weightedResid) sectorEffects.set(sector, ebLambda > 0 ? sumWR / (weightSum.get(sector) + ebLambda) : 0);
  const finalResid = comps.map((p, i) => logMcap[i] - (dot(designX[i], beta) + (sectorEffects.get(p.category) || 0))).sort((a, b) => a - b);
  return { beta, secEff: sectorEffects, q10: quant(finalResid, 0.1), q25: quant(finalResid, 0.25), q75: quant(finalResid, 0.75), q90: quant(finalResid, 0.9) };
}

const predictBase=(p,fit,noSec=false)=>{const sL=noSec?0:fit.secEff.get(p.category)||0,zL=fit.beta[1]*logTvl(p),lv=fit.beta[0]+zL+sL;return{base:max(1e3,round(exp(lv))),lv,sM:exp(zL),cM:exp(sL)};};
const flowMult=(g7,mkt)=>g7===null||!Number.isFinite(g7)?1:rnd3(exp(.15*tanh(clamp(g7-mkt,-60,60)/20)));

function evaluateValuationCourt(comps){
  const n=comps.length,ord=byDate(comps),cut=floor(n*.6),trI=ord.slice(0,cut),teI=ord.slice(cut),looPreds=new Map();
  const st=e=>({rmse:rnd3(sqrt(sum(e.map(v=>v*v))/e.length)),geo:rnd2(exp(sum(e.map(abs))/e.length)),med:rnd2(exp(med(e.map(abs))))});
  const runFold=(pool,lam,trk)=>{
    const h=[0,0,0,0],cnt=(er,ft,o)=>{if(er>=ft.q25&&er<=ft.q75)h[o]++;if(er>=ft.q10&&er<=ft.q90)h[o+1]++;};
    const loo=pool.map((p,i)=>{const ft=fitHuberWeightedCurve(pool.filter((_,j)=>j!==i),lam),pr=predictBase(p,ft),er=log(p.mcap_usd)-pr.lv;if(trk){looPreds.set(p.slug,{usd:pr.base,miss:rnd2(exp(abs(er)))});cnt(er,ft,0);}return er;});
    const wfF=fitHuberWeightedCurve(trI.map(i=>pool[i]),lam),wf=teI.map(i=>{const er=log(pool[i].mcap_usd)-predictBase(pool[i],wfF).lv;if(trk)cnt(er,wfF,2);return er;});
    return{loo:st(loo),wf:st(wf),hon:{loo50:round(100*h[0]/n),loo80:round(100*h[1]/n),wf50:round(100*h[2]/teI.length),wf80:round(100*h[3]/teI.length)}};
  };
  const flat=comps.map(p=>log(p.mcap_usd)-log(max(1,.25*p.tvl_usd))),sizeOnly=runFold(comps,0,false),kept=runFold(comps,EB_PRIOR,true);
  const rnd=prng(0x20261114),cats=comps.map(p=>p.category),perms=100,acc=[0,0,0,0];
  for(let k=0;k<perms;k++){
    const sh=cats.slice();for(let i=sh.length-1;i>0;i--){const j=floor(rnd()*(i+1));[sh[i],sh[j]]=[sh[j],sh[i]];}
    const r=runFold(comps.map((p,i)=>({...p,category:sh[i]})),EB_PRIOR,false);
    acc[0]+=r.loo.rmse;acc[1]+=r.loo.geo;acc[2]+=r.wf.rmse;acc[3]+=r.wf.med;
  }
  const rows=[
    {label:'Flat 0.25× TVL Baseline',status:'baseline',loo:st(flat),wf:st(teI.map(i=>flat[i]))},
    {label:'Huber Size Curve: ln(TVL)',status:'step',loo:sizeOnly.loo,wf:sizeOnly.wf},
    {label:'Huber + Weighted EB Sector (λ=8)',status:'kept',loo:kept.loo,wf:kept.wf},
    {label:'100-Perm Shuffled Sector Placebo',status:'placebo',loo:{rmse:rnd3(acc[0]/perms),geo:rnd2(acc[1]/perms)},wf:{rmse:rnd3(acc[2]/perms),med:rnd2(acc[3]/perms)}},
  ];
  return{cnt:n,wfTr:cut,wfTe:n-cut,perms,base:rows[0],kept:rows[2],rows,looPreds,hon:kept.hon};
}

const SURV_COLS=['age','tvl','sec','ch','br'];
function buildSurvivalMatrix(rows,trR,trY,cols,isLoo,sh=0){
  const bs=sum(trY)/trY.length,bL=log(bs/(1-bs)),cN=new Map(),cP=new Map(),hN=new Map(),hP=new Map();
  trR.forEach((r,i)=>{bump(cN,r.category);bump(cP,r.category,trY[i]);for(const c of r.chains.length?r.chains:['Other']){bump(hN,c);bump(hP,c,trY[i]);}});
  const slo=(nM,pM,k,sP,sN)=>{const rt=((pM.get(k)||0)-sP+EB_PRIOR*bs)/((nM.get(k)||0)-sN+EB_PRIOR);return log(rt/(1-rt))-bL;};
  return rows.map((p,i)=>{
    const sP=isLoo?trY[i]:0,sN=isLoo?1:0,chL=(p.chains.length?p.chains:['Other']).map(c=>slo(hN,hP,c,sP,sN));
    const f={age:ageSig(ageD(p)+sh),tvl:logTvl(p),sec:slo(cN,cP,p.category,sP,sN),ch:.5*(min(...chL)+max(...chL)),br:log(max(1,p.brandCount||1))};
    return[1,...cols.map(k=>f[k])];
  });
}

function fitSurvivalModel(X,y,ridge=RIDGE_LAMBDA){
  const d=X[0].length,w=new Array(d).fill(0);
  for(let it=0;it<30;it++){
    const g=new Array(d).fill(0),H=Array.from({length:d},(_,r)=>Array.from({length:d},(_,c)=>r===c&&r>0?ridge:0));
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
  return{brier:rnd3(br/y.length),auc:rnd3(po.length&&ne.length?wn/(po.length*ne.length):.5)};
}

// Stage 2: 5-Term L2 Logistic Survival & 24-Month Launch Readiness (includes Pre-2021 cohort)
function evaluateSurvivalCourt(liveClean, preToken) {
  const pool = liveClean.concat(preToken).sort(bySlug), total = pool.length, labels = pool.map((p) => (hasTok(p) ? 1 : 0));
  const chronoOrder = byDate(pool), splitIdx = floor(total * 0.6), pick = (arr, ix) => ix.map((i) => arr[i]);
  const trainWf = chronoOrder.slice(0, splitIdx), testWf = chronoOrder.slice(splitIdx), testWfY = pick(labels, testWf);
  const fitPredict = (trIdx, teIdx, cols) => {
    const trRows = pick(pool, trIdx), trY = pick(labels, trIdx), weights = fitSurvivalModel(buildSurvivalMatrix(trRows, trRows, trY, cols, true), trY);
    return buildSurvivalMatrix(pick(pool, teIdx), trRows, trY, cols, false).map((row) => sig(dot(row, weights)));
  };
  const evalFold = (label, status, cols) => {
    const cvProbs = new Array(total).fill(0);
    for (let fold = 0; fold < 10; fold++) { const tr = [], te = []; for (let i = 0; i < total; i++) (i % 10 === fold ? te : tr).push(i); fitPredict(tr, te, cols).forEach((prob, k) => { cvProbs[te[k]] = prob; }); }
    return { label, status, cv10: scoreBinary(labels, cvProbs), wf: scoreBinary(testWfY, fitPredict(trainWf, testWf, cols)) };
  };
  const baseRate = sum(labels) / total, wfBaseRate = sum(pick(labels, trainWf)) / trainWf.length;
  const court = [
    { label: 'Unconditional Base Rate', status: 'baseline', cv10: { brier: rnd3(baseRate * (1 - baseRate)), auc: 0.5 }, wf: scoreBinary(testWfY, testWfY.map(() => wfBaseRate)) },
    ...[['+ Age S-curve', 1], ['+ Size: ln(TVL)', 2], ['+ Sector LOO Log-Odds', 3], ['+ Chain LOO Log-Odds', 4], ['+ Brand Suite (5-Term Kept)', 5]].map(([lbl, k]) => evalFold(lbl, k === 5 ? 'kept' : 'step', SURV_COLS.slice(0, k))),
  ];
  const fullWeights = fitSurvivalModel(buildSurvivalMatrix(pool, pool, labels, SURV_COLS, true), labels);
  const predictBatch = (items) => {
    const mat0 = buildSurvivalMatrix(items, pool, labels, SURV_COLS, false, 0), mat24 = buildSurvivalMatrix(items, pool, labels, SURV_COLS, false, 730);
    return items.map((_, i) => { const cdfNow = sig(dot(mat0[i], fullWeights)), cdf24m = sig(dot(mat24[i], fullWeights)); return { cdfNow: rnd3(cdfNow), cdf24m: rnd3(cdf24m), rd: +readyOf(cdfNow, cdf24m).toFixed(4) }; });
  };
  const preReadiness = new Map(); predictBatch(preToken).forEach((res, i) => preReadiness.set(preToken[i].slug, res));
  const ageCdf = (days) => rnd3(sig(fullWeights[0] + fullWeights[1] * ageSig(days)));
  const ageCohorts = [[0, 180, '0–0.5y', 90], [180, 365, '0.5–1y', 270], [365, 730, '1–2y', 540], [730, 1095, '2–3y', 910], [1095, 1460, '3–4y', 1275], [1460, 9999, '4y+', 1650], [null, null, 'Pre-2021', 1850]].map(([lo, hi, label, mid]) => {
    const bucket = lo === null ? pool.filter((p) => p.age_days === null) : pool.filter((p) => p.age_days !== null && p.age_days >= lo && p.age_days < hi), fittedNow = ageCdf(mid);
    return { label, count: bucket.length, empiricalRate: bucket.length ? rnd3(bucket.filter(hasTok).length / bucket.length) : 0, fittedNow, curveReadiness: rnd3(readyOf(fittedNow, ageCdf(mid + 730))) };
  });
  return { nPool: total, weights: fullWeights.map(rnd3), kept: court[5], court, preRd: preReadiness, ageCohorts, predictReadiness: (p) => predictBatch([p])[0].rd };
}

const indepFactor=(p,ind)=>rnd3((p.tier==='off_list'?ind.parentF:1)*(p.own_chain?ind.ownF:1)*(p.has_live_sibling?ind.parentF:1));

function runBootstrap(comps,pre,preRd,mkt,s1,ind,draws=120){
  const rnd=prng(0x517cc1b7),nC=comps.length,nP=pre.length,rks=Array.from({length:nP},()=>new Array(draws));
  const mults=pre.map(p=>flowMult(p.change_7d,mkt)*((preRd.get(p.slug)||{}).rd||.45)*indepFactor(p,ind));
  for(let d=0;d<draws;d++){
    const bf=fitHuberWeightedCurve(Array.from({length:nC},()=>comps[floor(rnd()*nC)]),EB_PRIOR);
    pre.map((p,i)=>({i,slug:p.slug,ev:max(1e3,round(predictBase(p,bf).base*mults[i]))})).sort((a,b)=>b.ev-a.ev||bySlug(a,b)).forEach((o,r)=>{rks[o.i][d]=r+1;});
  }
  const out=new Map();
  pre.forEach((p,i)=>{const base=predictBase(p,s1),sr=rks[i].sort((a,b)=>a-b),bv=q=>max(1e3,round(exp(base.lv+q)*mults[i]));out.set(p.slug,{val_p10:bv(s1.q10),val_p25:bv(s1.q25),val_p75:bv(s1.q75),val_p90:bv(s1.q90),rank_low:max(1,round(quant(sr,.1))),rank_high:min(nP,round(quant(sr,.9)))});});
  return out;
}

function findNearestPeers(p,comps,loo){
  const lt=log(max(p.tvl_usd,1));
  return comps.map(c=>({c,d:(c.category===p.category?0:1.65)+abs(log(max(c.tvl_usd,1))-lt)})).sort((a,b)=>a.d-b.d||bySlug(a.c,b.c)).slice(0,4).map(({c})=>({name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd,...(loo&&loo.get(c.slug)?{looUsd:loo.get(c.slug).usd,looMiss:loo.get(c.slug).miss}:{})}));
}

function selectOptimalChain(chains){
  const ls=chains&&chains.length?chains:['Ethereum'],cf=c=>CHAIN_COSTS[c]||(FAST_CHAINS.has(c)?[.06,1.3]:[.15,1.5]);
  let best=ls[0],info=cf(best),alt=ls[1]||null;
  for(const ch of ls){const c=cf(ch);if(c[0]<info[0]){alt=best;best=ch;info=c;}}
  return{chain:best,alt:alt!==best?alt:null,tx:info[0],br:info[1]};
}

// Honest Capital-Efficiency Farm Engine (zero hidden divisor; 3-part Gas + Friction + Treasury Carry)
function buildFarmPlan(row, config = {}) {
  const deposit = config.deposit || 10000, share = config.airdropShare || 0.2, weeks = config.weeks || 12;
  const route = selectOptimalChain(row.chains), txGas = route.tx, bridgeFee = route.br;
  const { tvl_usd: tvl, change_7d: flow7d, category: sector, tier, name, slug } = row;
  const [slipBps, baseApr, setupMin, weeklyMin, deployAct, cadenceAct, riskAct] = PLAYBOOK[sector] || [5, 2.6, 35, 8, `Supply USDC in ${sector} vault`, 'Audit weekly', 'Exit if TVL shrinks'];
  const fundingGas = rnd2(bridgeFee + 2 * txGas), entryGas = rnd2(2 * txGas), weeklyGas = rnd2(weeks * txGas), exitGas = rnd2(2 * txGas + bridgeFee * 0.5);
  const gasCost = rnd2(fundingGas + entryGas + weeklyGas + exitGas), frictionCost = rnd2((deposit * slipBps * 2) / 1e4);
  const carryRate = max(0, RISK_FREE_APR - baseApr) / 100, carryCost = rnd2((deposit * carryRate * weeks) / 52), totalCost = rnd2(gasCost + frictionCost + carryCost);
  const auditMin = tvl < 50e6 ? 40 : 15, cadenceMin = weeks * weeklyMin, hours = rnd2((auditMin + 45 + setupMin + cadenceMin) / 60);
  const poolUsd = round(row.implied_value_usd * share), depositShare = deposit / max(tvl + deposit, 1), bps = rnd3(depositShare * 1e4);
  const grossUsd = rnd2(poolUsd * depositShare), netUsd = rnd2(grossUsd - totalCost), netPerHour = rnd2(netUsd / max(hours, 0.5)), netApy = rnd2((netUsd / max(deposit, 1)) * (52 / weeks) * 100);
  const unitMargin = poolUsd / max(tvl, 1) - ((slipBps * 2) / 1e4 + (carryRate * weeks) / 52), minDeposit = unitMargin > 0 ? max(1e3, round((gasCost + 27 * hours) / unitMargin)) : null;
  const severeOutflow = flow7d !== null && flow7d <= -20, earlyOutflow = tvl < 50e6 && flow7d !== null && flow7d <= -10, thinDepth = tvl < 18e6;
  const riskGuard = row.has_live_sibling ? 'Live sibling token' : severeOutflow ? `7d outflow (${flow7d.toFixed(1)}%)` : tier === 'off_list' ? 'Parent-linked' : row.own_chain ? 'Own-chain risk' : thinDepth ? 'Sub-$18M depth' : null;
  const verdict = severeOutflow || row.has_live_sibling ? 'Skip' : tier === 'off_list' || row.own_chain ? (netPerHour >= 15 && netUsd > 0 ? 'Thin' : 'Skip') : minDeposit !== null && minDeposit > deposit && minDeposit <= 5e5 && tvl >= 250e6 && netPerHour < 27 ? 'Whale Only' : netUsd <= 0 ? 'Skip' : thinDepth || earlyOutflow ? (netPerHour >= 20 ? 'Thin' : 'Skip') : netPerHour >= 52 && netApy >= 5.2 ? 'Prime Farm' : netPerHour >= 27 && netApy >= 2.8 ? 'Farm' : netPerHour >= 6 ? 'Thin' : 'Skip';
  const depLbl = deposit >= 1e3 ? `$${(deposit / 1e3).toFixed(deposit % 1e3 ? 1 : 0)}K` : `$${deposit}`, stopM = ((tvl * 0.78) / 1e6).toFixed(1);
  const flowNote = flow7d !== null && flow7d <= -10 ? `Outflow ${flow7d.toFixed(1)}%: split 50/50.` : flow7d !== null && flow7d >= 5 ? `Inflow +${flow7d.toFixed(1)}%: lock ${bps} bps.` : `Share ${bps} bps of $${(tvl / 1e6).toFixed(1)}M TVL.`;
  const steps = [
    ['Day 0', 0, auditMin, 'Audit Check', `Verify ${name} (${slug}) docs, audits, and confirm no token trades.`],
    ['Day 0', 0, 10, 'Fresh Wallet', `Create dedicated ${route.chain} wallet for ${name} to isolate approvals.`],
    ['Day 1', fundingGas, 15, `Bridge (${route.chain})`, `Bridge ${depLbl} + $${(gasCost + 5).toFixed(0)} gas to ${route.chain}${route.alt ? ` (alt: ${route.alt})` : ''} ($${fmt2(txGas)}/tx).`],
    ['Day 1', rnd2(entryGas + frictionCost), setupMin, `Deploy ${sector}`, `${deployAct} with ${depLbl} (friction $${fmt2(frictionCost)}). ${flowNote}`],
    [`Weeks 1–${weeks}`, weeklyGas, cadenceMin, 'Weekly Cadence', `${cadenceAct} (${weeklyMin} min/week, ${cadenceMin} min total) from one address.`],
    ['Every 2 Weeks', carryCost, 0, 'Carry Review', `${riskAct}. ${weeks}-week carry vs ${RISK_FREE_APR}% Treasury is $${fmt2(carryCost)} (${baseApr.toFixed(1)}% APR).`],
    ['Continuous', 0, 0, 'Stop-Loss Rule', `Exit if TVL falls below $${stopM}M (-22%), 7-day outflow hits -20%, or terms shift.`],
    [`Week ${weeks}`, exitGas, 20, 'Unwind & Revoke', `Exit & revoke. ${(share * 100).toFixed(0)}% pool $${fmt2(grossUsd)} − $${fmt2(totalCost)} = ${netUsd >= 0 ? '+' : '-'}$${fmt2(abs(netUsd))} (${netPerHour >= 0 ? '+' : '-'}$${fmt2(abs(netPerHour))}/h).`],
  ].map(([stage, stepCost, mins, title, detail]) => ({ stage, cost: stepCost, mins, title, detail }));
  return { chain: route.chain, dep: deposit, share, wks: weeks, poolUsd, bps, gas: gasCost, fric: frictionCost, carry: carryCost, cost: totalCost, hrs: hours, gross: grossUsd, net: netUsd, netHr: netPerHour, apy: netApy, minDep: minDeposit, guard: riskGuard, verdict, steps, farm_steps: steps.map((s) => `${s.stage} (${s.mins > 0 ? `${s.mins} min` : 'included'}, ${s.cost > 0 ? `~$${fmt2(s.cost)}` : '$0.00'}): ${s.title} — ${s.detail}`) };
}

const computeBoardChecksum=rows=>fnv1a(rows.map(r=>`${r.rank}:${r.slug}:${r.implied_value_usd};`).join('')).toString(16).padStart(8,'0');

function buildRadarModel(snap,farmCfg){
  const cfg=farmCfg||{deposit:10000,airdropShare:.2,weeks:12},uni=classifyUniverse(snap),s1=fitHuberWeightedCurve(uni.comps,EB_PRIOR),vc=evaluateValuationCourt(uni.comps);
  const surv=evaluateSurvivalCourt(uni.liveClean,uni.pre),boot=runBootstrap(uni.comps,uni.pre,surv.preRd,uni.mkt7d,s1,uni.indep,120),ancUsd=round(exp(s1.beta[0]));
  const rows=uni.pre.map(p=>{
    const b=predictBase(p,s1),fl=flowMult(p.change_7d,uni.mkt7d),rd=surv.preRd.get(p.slug)||{cdfNow:.4,cdf24m:.7,rd:.5},ind=indepFactor(p,uni.indep);
    const row={...p,anchor_usd:ancUsd,size_mult:rnd3(b.sM),sector_mult:rnd3(b.cM),base_value_usd:b.base,flow_mult:fl,cdf_now:rd.cdfNow,cdf_24m:rd.cdf24m,readiness_24m:rd.rd,independence_factor:ind,implied_value_usd:max(1e3,round(b.base*fl*rd.rd*ind)),...boot.get(p.slug),peers:findNearestPeers(p,uni.comps,vc.looPreds)};
    row.farm=buildFarmPlan(row,cfg);row.farm_steps=row.farm.farm_steps;return row;
  }).sort((a,b)=>b.implied_value_usd-a.implied_value_usd||bySlug(a,b));
  rows.forEach((r,i)=>{r.rank=i+1;});
  const evaluateWhatIf=row=>{
    const g7=row.change_7d===null?uni.mkt7d:row.change_7d;
    return[['TVL Doubles (+100%)',2,0,0,0],['TVL Halves (-50%)',.5,0,0,0],['7d Flow +20% Alpha',1,20,0,0],['7d Flow -20% Outflow',1,-20,0,0],['+1 Year Tokenless',1,0,365,0],['Sector-Neutral Prior',1,0,0,1]].map(([lbl,tm,df,da,ns])=>{
      const alt={...row,tvl_usd:round(row.tvl_usd*tm),change_7d:df?g7+df:row.change_7d,age_days:da?ageD(row)+da:row.age_days};
      const val=max(1e3,round(predictBase(alt,s1,!!ns).base*flowMult(alt.change_7d,uni.mkt7d)*surv.predictReadiness(alt)*row.independence_factor));
      return{lbl,val,ratio:rnd2(val/max(row.implied_value_usd,1))};
    });
  };
  const vCounts={'Prime Farm':0,Farm:0,Thin:0,'Whale Only':0,Skip:0};let wlFarms=0;
  for(const r of rows){const vd=r.farm.verdict;vCounts[vd]=(vCounts[vd]||0)+1;if(r.on_watchlist&&(vd==='Prime Farm'||vd==='Farm'))wlFarms++;}
  const preCats=new Set(uni.pre.map(p=>p.category)),secList=[...s1.secEff.entries()].filter(([n])=>preCats.has(n)).map(([name,val])=>({name,mult:rnd2(exp(val))})).sort((a,b)=>b.mult-a.mult);
  const slim=c=>({name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd});
  const comps=uni.comps.map(slim).sort((a,b)=>b.tvl_usd-a.tvl_usd||bySlug(a,b)),topLive=uni.liveAll.filter(c=>c.mcap_usd>0).sort((a,b)=>b.tvl_usd-a.tvl_usd||bySlug(a,b)).slice(0,6).map(slim);
  return{as_of:snap.as_of,ebPrior:EB_PRIOR,mkt7d:uni.mkt7d,indep:uni.indep,counts:uni.counts,vCounts,wlFarms,exclCounts:uni.exclCounts,excluded:uni.excl,comps,topLive,stage1:{beta0:+s1.beta[0].toFixed(4),beta1:+s1.beta[1].toFixed(4),ancUsd,q25:rnd3(s1.q25),q75:rnd3(s1.q75),topSec:secList.slice(0,3),botSec:secList.slice(-3).reverse()},vc,surv,rows,evaluateWhatIf,integrity:{checksum:computeBoardChecksum(rows),rows:rows.length,totalImplied:sum(rows.map(r=>r.implied_value_usd)),wlCov:rows.filter(r=>r.on_watchlist).length,wlTot:snap.watchlist.length,ledTot:uni.counts.pre_total+uni.counts.live_all+uni.counts.excluded,snapTot:snap.protocols.length}};
}

root.RadarModel={EB_PRIOR,RISK_FREE_APR,classifyUniverse,fitHuberWeightedCurve,evaluateValuationCourt,evaluateSurvivalCourt,buildFarmPlan,computeBoardChecksum,buildRadarModel};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RadarModel;
})(typeof globalThis!=='undefined'?globalThis:this);
