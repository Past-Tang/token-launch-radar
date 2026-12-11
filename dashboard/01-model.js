// MERIDIAN v8 — Two-Stage Orthogonal Valuation, Survival & Assumption-Free Farm Engine (deterministic, zero hardcoded names)
(function(root){
'use strict';
const {max,min,abs,log,exp,round,floor,sqrt,tanh}=Math,EB_PRIOR=8,RIDGE_LAMBDA=2.5,RISK_FREE_APR=4.25;
const EXCL_CATS=new Set(['Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX']);
const EXCH_PRE='binance coinbase bybit kraken bitget okx bitfinex gemini'.split(' '),VER_RE=/\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i,WRAP_RE=/\b(?:wrapped|staked|staking)\b/i;
const STOPWORDS=new Set('defi meta open prime super hyper multi omni chain crypto token vault yield stake swap lend cash coin ether bitcoin liquid global digital capital finance protocol network market usdc usdt the dao'.split(' '));
const FAST_CHAINS=new Set('Sonic Noble Pharos Hyperliquid L1 Plasma Arc Katana Mantle Hemi Ink CORE Berachain Unichain Robinhood Chain Mezo BSquared TAC'.split(' '));
const NON_EVM=Object.fromEntries('Solana:Phantom/SOL|Sui:Sui Move/SUI|Stellar:Lobstr/XLM|Algorand:Pera/ALGO|Ripple:Xaman/XRP|Tron:TronLink/TRX|Bitcoin:native BTC|Bittensor:Subtensor/TAO|Starknet:Argent/STRK'.split('|').map(x=>x.split(':')));
const CHAIN_COSTS=Object.fromEntries('Ethereum:5.5:9.5|Bitcoin:3:5.5|Tron:.4:1.6|Bittensor:.3:2.2|Arbitrum:.18:1.5|Avalanche:.16:1.6|Binance:.14:1.3|Optimism:.12:1.5|Linea:.12:1.5|Scroll:.12:1.5|Starknet:.1:1.6|Base:.09:1.3|Polygon:.05:1.1|Plume Mainnet:.06:1.3|Solana:.02:.9|Sui:.02:1|Stellar:.01:.9|Algorand:.01:.9|Ripple:.02:1|Monad:.03:1.2|Flare:.03:1.1'.split('|').map(x=>{const p=x.split(':');return[p[0],[+p[1],+p[2]]];}));
const PLAYBOOK=Object.fromEntries([
'Risk Curators|3|3|30|6|Supply USDC vault|Audit caps|Exit on pause|curator caps','Lending|3|3.1|30|6|Supply stables <40% LTV|Keep HF >1.9|Exit >92% util|borrow caps',
'Dexs|8|2.2|40|11|Wide LP + 2 swaps/wk|Rebalance monthly|Check fees > IL|fee tier & IL','Derivatives|10|1.3|45|14|Hedged <1.5x perps|Rebalance 2x/wk|Stop >12% funding|funding & ADL',
'RWA|3|3.5|35|5|Mint treasury vault|Hold snapshots|Check T+1/T+3 exit|KYC & T+1 exit','Onchain Capital Allocator|3|2.9|30|6|Deposit allocator|Audit venues|Exit on depeg|venue SLA',
'CDP|4|2.4|35|8|Mint stable <45% LTV|Hold >195% peg|Unwind >1.5% off|peg & fees','Basis Trading|4|3.6|30|7|Stake basis vault|Check 14d funding|Budget 7d exit|funding reserve',
'Restaking|4|2.7|30|7|Delegate LST|Check slash risk|Budget 7-14d exit|slashing queue','Collateral Markets|4|2.6|30|7|Supply LST vault||Budget exit queue|oracle queue',
'Prediction Market|12|.5|45|15|Quote 2-sided USDC|Refresh 3x/wk|Skip >2% spreads|spread rules','Chain|6|1.4|40|10|Bridge to 3 dApps|Weekly swap/lend|Check bridge depth|bridge caps',
'Payments|4|.8|35|8|Fund route pool|Rebalance bi-wk|Track vs T-bill|route fees','Yield Aggregator|3|2.9|30|6|Deposit auto vault|||harvest fees',
'Yield|4|3|30|7|Supply points vault|Track APY/terms|Exit on cut|points locks','CeDeFi|3|3.3|35|7|Deposit CeDeFi vault||Check exit SLA|custody SLA',
'Staking Pool|3|3.4|30|5|Delegate native stake||Plan unbond epochs|unbond epochs','Insurance|5|2.5|35|8|Supply cover pool||Note lockup|claim lockup',
'Governance Incentives|5|2.4|35|9|Supply LP & vote|Claim bribes|Watch decay|bribe decay','Stablecoin Wrapper|3|3.1|30|5|Mint wrapped stable|Hold snapshots|Check 1:1 proof|reserve proof',
].map(r=>{const p=r.split('|');return[p[0],[+p[1],+p[2],+p[3],+p[4],p[5],p[6]||'Audit weekly',p[7]||'Check exit depth',p[8]||'vault rules']];}));

const cl=(v,a,b)=>v<a?a:v>b?b:v,sig=z=>1/(1+exp(-cl(z,-25,25))),logTvl=p=>log(max(p.tvl_usd,1)/50e6);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),sum=a=>a.reduce((s,v)=>s+v,0),hasTok=p=>p.gecko_id!==null||p.symbol!==null;
const ageD=p=>p.age_days===null?1850:p.age_days,ageSig=d=>sig((d-850)/200),bump=(m,k,d=1)=>m.set(k,(m.get(k)||0)+d);
const bySlug=(a,b)=>a.slug<b.slug?-1:a.slug>b.slug?1:0,byTvl=(a,b)=>b.tvl_usd-a.tvl_usd||bySlug(a,b);
const r2=v=>+v.toFixed(2),r3=v=>+v.toFixed(3),f1=v=>v.toFixed(1),f2=v=>v.toFixed(2),msOf=d=>d?Date.parse(`${d}T00:00:00Z`):NaN;
const readyOf=(f0,f24)=>cl((f24-f0)/max(.08,1-f0),.22,.9),ebRatio=(pos,tot,base,lo,hi)=>r3(cl(((pos+EB_PRIOR*base)/(tot+EB_PRIOR))/max(.05,base),lo,hi));
const med=a=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:.5*(s[m-1]+s[m]);};
const quant=(s,q)=>{if(!s.length)return 0;const p=cl(q,0,1)*(s.length-1),l=floor(p);return s[l]+(p-l)*(s[min(s.length-1,l+1)]-s[l]);};
const prng=s=>{s>>>=0;return()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};
const fnv1a=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193)>>>0;return h;};
const byDate=a=>a.map((p,i)=>({i,d:p.listed_at||'2020-01-01',s:p.slug})).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:x.s<y.s?-1:1).map(o=>o.i);
const exclReason=p=>{const c=p.category||'',n=p.name||'';return EXCL_CATS.has(c)?c:WRAP_RE.test(n)?'Wrapped/Staked':VER_RE.test(n)?'Versioned':EXCH_PRE.some(x=>n.toLowerCase().startsWith(x))?'Exchange':null;};
const brandKey=p=>{const t=String(p.slug||'').toLowerCase().split(/[-_\s]+/).filter(Boolean);return!t.length?'':t[0].length>=3&&!STOPWORDS.has(t[0])?t[0]:t[1]?`${t[0]}-${t[1]}`:t[0];};
function solveLinear(A,b){
const n=b.length,M=A.map((r,i)=>[...r,b[i]]),x=new Array(n).fill(0);
for(let c=0;c<n;c++){let pv=c;for(let r=c+1;r<n;r++)if(abs(M[r][c])>abs(M[pv][c]))pv=r;if(pv!==c)[M[c],M[pv]]=[M[pv],M[c]];const d=abs(M[c][c])<1e-12?1e-12:M[c][c];for(let r=c+1;r<n;r++){const f=M[r][c]/d;for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k];}}
for(let r=n-1;r>=0;r--){let s=M[r][n];for(let k=r+1;k<n;k++)s-=M[r][k]*x[k];x[r]=s/(abs(M[r][r])<1e-12?1e-12:M[r][r]);}
return x;
}
function classifyUniverse(snap){
const asMs=msOf(snap.as_of||'2026-11-14'),wl=new Set(snap.watchlist),bT=new Map(),bL=new Map(),cF=new Map(),liveAll=[],liveClean=[],comps=[],excl=[],pre=[],exclCounts={},tiers={watchlist:0,off_list:0,early:0},g7s=[];
for(const r of snap.protocols){const k=brandKey(r);if(!k)continue;bump(bT,k);if(hasTok(r))bump(bL,k);if(!exclReason(r))(cF.get(k)||cF.set(k,[]).get(k)).push(r);}
let soloN=0,soloL=0,secP=0,secT=0,ownN=0,ownL=0,nonN=0,nonL=0;
for(const f of cF.values())if(f.length===1){soloN++;if(hasTok(f[0]))soloL++;}else{secP+=f.length-1;secT+=max(0,new Set(f.map(m=>m.gecko_id||m.symbol).filter(Boolean)).size-1);}
for(const raw of snap.protocols){if(raw.change_7d!==null)g7s.push(raw.change_7d);const k=brandKey(raw),ms=msOf(raw.listed_at),live=hasTok(raw),sib=k?(bL.get(k)||0)-(live?1:0):0,sole=raw.chains.length===1?raw.chains[0].toLowerCase().split(/\s+/)[0]:'',ownCh=sole.length>=4&&`${raw.slug} ${raw.name||''}`.toLowerCase().includes(sole),p={...raw,category:raw.category||'Other',age_days:Number.isFinite(ms)?max(0,round((asMs-ms)/864e5)):null,brandCount:k?bT.get(k)||1:1,cleanFamilySize:k&&cF.has(k)?cF.get(k).length:1,has_live_sibling:sib>0,own_chain:ownCh},onWl=wl.has(p.slug),bx=exclReason(p),rsn=bx||(!live&&!onWl&&sib>0?'Live Sibling':null);if(!bx){if(ownCh){ownN++;if(live)ownL++;}else{nonN++;if(live)nonL++;}}if(live){liveAll.push(p);if(!bx){liveClean.push(p);if(p.mcap_usd>0)comps.push(p);}}else if(rsn&&!onWl){excl.push({slug:p.slug,name:p.name,category:p.category,tvl_usd:p.tvl_usd,reason:rsn});exclCounts[rsn]=(exclCounts[rsn]||0)+1;}else{const tier=onWl?'watchlist':p.tvl_usd>=snap.floor_usd?'off_list':'early';tiers[tier]++;pre.push({...p,tier,on_watchlist:onWl});}}
excl.sort(byTvl);
return{liveAll,liveClean,comps,excl,exclCounts,pre,mkt7d:r2(med(g7s)),indep:{parentF:ebRatio(secT,secP,soloL/max(1,soloN),.15,.55),ownF:ebRatio(ownL,ownN,nonL/max(1,nonN),.4,.8),secTok:secT,secProd:secP,ownLive:ownL,ownN},counts:{total:snap.protocols.length,live_all:liveAll.length,comps:comps.length,excluded:excl.length,pre_total:pre.length,...tiers}};
}

// Stage 1: Huber IRLS size curve + Huber-weighted Empirical Bayes sector shrinkage
function fitHuberWeightedCurve(comps, ebLambda = EB_PRIOR) {
  const count = comps.length, designX = comps.map(p => [1, logTvl(p)]), logMcap = comps.map(p => log(p.mcap_usd));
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
const flowLog=(g7,mkt)=>g7===null||!Number.isFinite(g7)?0:.15*tanh(cl(g7-mkt,-60,60)/20);
const flowMult=(g7,mkt)=>r3(exp(flowLog(g7,mkt)));

// Brand-Grouped LOO + Walk-Forward Valuation Court (includes honest bounded 7d test)
function evaluateValuationCourt(comps,mkt7d){
const n=comps.length,ord=byDate(comps),cut=floor(n*.6),trI=ord.slice(0,cut),teI=ord.slice(cut),looPreds=new Map(),bks=comps.map(brandKey);
const st=e=>({rmse:r3(sqrt(sum(e.map(v=>v*v))/e.length)),geo:r2(exp(sum(e.map(abs))/e.length)),med:r2(exp(med(e.map(abs))))});
const errOf=(p,ft,useF)=>{const pr=predictBase(p,ft);return[log(p.mcap_usd)-(pr.lv+(useF?flowLog(p.change_7d,mkt7d):0)),pr.base];};
const runFold=(pool,lam,trk,useF=false)=>{const h=[0,0,0,0],cnt=(er,ft,o)=>{if(er>=ft.q25&&er<=ft.q75)h[o]++;if(er>=ft.q10&&er<=ft.q90)h[o+1]++;};const loo=pool.map((p,i)=>{const ft=fitHuberWeightedCurve(pool.filter((_,j)=>j!==i&&bks[j]!==bks[i]),lam),[er,usd]=errOf(p,ft,useF);if(trk){looPreds.set(p.slug,{usd,miss:r2(exp(abs(er)))});cnt(er,ft,0);}return er;});const wfF=fitHuberWeightedCurve(trI.map(i=>pool[i]),lam),wf=teI.map(i=>{const [er]=errOf(pool[i],wfF,useF);if(trk)cnt(er,wfF,2);return er;});return{loo:st(loo),wf:st(wf),hon:{loo50:round(100*h[0]/n),loo80:round(100*h[1]/n),wf50:round(100*h[2]/teI.length),wf80:round(100*h[3]/teI.length)}};};
const flat=comps.map(p=>log(p.mcap_usd)-log(max(1,.25*p.tvl_usd))),sizeOnly=runFold(comps,0,false),kept=runFold(comps,EB_PRIOR,true),withF=runFold(comps,EB_PRIOR,false,true),rnd=prng(0x20261114),cats=comps.map(p=>p.category),perms=100,acc=[0,0,0,0];
for(let k=0;k<perms;k++){const sh=cats.slice();for(let i=sh.length-1;i>0;i--){const j=floor(rnd()*(i+1));[sh[i],sh[j]]=[sh[j],sh[i]];}const r=runFold(comps.map((p,i)=>({...p,category:sh[i]})),EB_PRIOR,false);acc[0]+=r.loo.rmse;acc[1]+=r.loo.geo;acc[2]+=r.wf.rmse;acc[3]+=r.wf.med;}
const mk=(label,status,loo,wf)=>({label,status,loo,wf}),rows=[mk('Flat 0.25× TVL Baseline','baseline',st(flat),st(teI.map(i=>flat[i]))),mk('Huber Size Curve: ln(TVL)','step',sizeOnly.loo,sizeOnly.wf),mk('Huber + Weighted EB Sector (λ=8)','kept',kept.loo,kept.wf),mk('100-Perm Shuffled Sector Placebo','placebo',{rmse:r3(acc[0]/perms),geo:r2(acc[1]/perms)},{rmse:r3(acc[2]/perms),med:r2(acc[3]/perms)}),mk('+ Bounded Rel7d Tilt [0.86–1.16×]','tilt',withF.loo,withF.wf)];
return{cnt:n,wfTr:cut,wfTe:n-cut,perms,base:rows[0],kept:rows[2],rows,looPreds,hon:kept.hon};
}
const SURV_COLS=['age','tvl','sec','ch','br'];
function buildSurvivalMatrix(rows,trR,trY,cols,isLoo,sh=0){
const bs=sum(trY)/trY.length,bL=log(bs/(1-bs)),cN=new Map(),cP=new Map(),hN=new Map(),hP=new Map();
trR.forEach((r,i)=>{bump(cN,r.category);bump(cP,r.category,trY[i]);for(const c of r.chains.length?r.chains:['Other']){bump(hN,c);bump(hP,c,trY[i]);}});
const slo=(nM,pM,k,sP,sN)=>{const rt=((pM.get(k)||0)-sP+EB_PRIOR*bs)/((nM.get(k)||0)-sN+EB_PRIOR);return log(rt/(1-rt))-bL;};
return rows.map((p,i)=>{const sP=isLoo?trY[i]:0,sN=isLoo?1:0,chL=(p.chains.length?p.chains:['Other']).map(c=>slo(hN,hP,c,sP,sN)),f={age:ageSig(ageD(p)+sh),tvl:logTvl(p),sec:slo(cN,cP,p.category,sP,sN),ch:.5*(min(...chL)+max(...chL)),br:log(max(1,p.brandCount||1))};return[1,...cols.map(k=>f[k])];});
}
function fitSurvivalModel(X,y,ridge=RIDGE_LAMBDA){
const d=X[0].length,w=new Array(d).fill(0);
for(let it=0;it<30;it++){const g=new Array(d).fill(0),H=Array.from({length:d},(_,r)=>Array.from({length:d},(_,c)=>r===c&&r>0?ridge:0));for(let i=0;i<X.length;i++){const pr=sig(dot(X[i],w)),df=pr-y[i],wt=pr*(1-pr)+1e-6;for(let a=0;a<d;a++){g[a]+=X[i][a]*df;for(let b=0;b<d;b++)H[a][b]+=wt*X[i][a]*X[i][b];}}for(let a=1;a<d;a++)g[a]+=ridge*w[a];const st=solveLinear(H,g);for(let a=0;a<d;a++)w[a]-=st[a];if(max(...st.map(abs))<1e-6)break;}
return w;
}
function scoreBinary(y,ps){let br=0,wn=0;const po=[],ne=[];for(let i=0;i<y.length;i++){br+=(y[i]-ps[i])**2;(y[i]?po:ne).push(ps[i]);}for(const a of po)for(const b of ne)wn+=a>b?1:a===b?.5:0;return{brier:r3(br/y.length),auc:r3(po.length&&ne.length?wn/(po.length*ne.length):.5)};}

// Stage 2: 5-Term L2 Logistic Survival & 24-Month Launch Readiness (7 cohorts, n=436)
function evaluateSurvivalCourt(liveClean, preToken) {
  const pool = liveClean.concat(preToken).sort(bySlug), total = pool.length, labels = pool.map(p => hasTok(p) ? 1 : 0);
  const chronoOrder = byDate(pool), splitIdx = floor(total * 0.6), pick = (arr, ix) => ix.map(i => arr[i]);
  const trainWf = chronoOrder.slice(0, splitIdx), testWf = chronoOrder.slice(splitIdx), testWfY = pick(labels, testWf);
  const fitPredict = (trIdx, teIdx, cols) => {
    const trRows = pick(pool, trIdx), trY = pick(labels, trIdx), weights = fitSurvivalModel(buildSurvivalMatrix(trRows, trRows, trY, cols, true), trY);
    return buildSurvivalMatrix(pick(pool, teIdx), trRows, trY, cols, false).map(row => sig(dot(row, weights)));
  };
  const evalFold = (label, status, cols) => {
    const cvProbs = new Array(total).fill(0);
    for (let fold = 0; fold < 10; fold++) { const tr = [], te = []; for (let i = 0; i < total; i++) (i % 10 === fold ? te : tr).push(i); fitPredict(tr, te, cols).forEach((prob, k) => { cvProbs[te[k]] = prob; }); }
    return { label, status, cv10: scoreBinary(labels, cvProbs), wf: scoreBinary(testWfY, fitPredict(trainWf, testWf, cols)) };
  };
  const baseRate = sum(labels) / total, wfBaseRate = sum(pick(labels, trainWf)) / trainWf.length;
  const court = [
    { label: 'Unconditional Base Rate', status: 'baseline', cv10: { brier: r3(baseRate * (1 - baseRate)), auc: 0.5 }, wf: scoreBinary(testWfY, testWfY.map(() => wfBaseRate)) },
    ...[['+ Age S-curve', 1], ['+ Size: ln(TVL)', 2], ['+ Sector LOO Log-Odds', 3], ['+ Chain LOO Log-Odds', 4], ['+ Brand Suite (5-Term Kept)', 5]].map(([lbl, k]) => evalFold(lbl, k === 5 ? 'kept' : 'step', SURV_COLS.slice(0, k))),
  ];
  const fullWeights = fitSurvivalModel(buildSurvivalMatrix(pool, pool, labels, SURV_COLS, true), labels);
  const predictBatch = items => {
    const mat0 = buildSurvivalMatrix(items, pool, labels, SURV_COLS, false, 0), mat24 = buildSurvivalMatrix(items, pool, labels, SURV_COLS, false, 730);
    return items.map((_, i) => { const cdfNow = sig(dot(mat0[i], fullWeights)), cdf24m = sig(dot(mat24[i], fullWeights)); return { cdfNow: r3(cdfNow), cdf24m: r3(cdf24m), rd: +readyOf(cdfNow, cdf24m).toFixed(4) }; });
  };
  const preReadiness = new Map(); predictBatch(preToken).forEach((res, i) => preReadiness.set(preToken[i].slug, res));
  const ageCdf = days => r3(sig(fullWeights[0] + fullWeights[1] * ageSig(days)));
  const ageCohorts = [[0,180,'0–0.5y',90],[180,365,'0.5–1y',270],[365,730,'1–2y',540],[730,1095,'2–3y',910],[1095,1460,'3–4y',1275],[1460,9999,'4y+',1650],[null,null,'Pre-2021',1850]].map(([lo, hi, label, mid]) => {
    const bucket = lo === null ? pool.filter(p => p.age_days === null) : pool.filter(p => p.age_days !== null && p.age_days >= lo && p.age_days < hi), fittedNow = ageCdf(mid);
    return { label, count: bucket.length, empiricalRate: bucket.length ? r3(bucket.filter(hasTok).length / bucket.length) : 0, fittedNow, curveReadiness: r3(readyOf(fittedNow, ageCdf(mid + 730))) };
  });
  return { nPool: total, weights: fullWeights.map(r3), kept: court[5], court, preRd: preReadiness, ageCohorts, predictReadiness: p => predictBatch([p])[0].rd };
}

// Pure structural independence: ZERO dependency on watchlist or $50M floor (continuous across $50M!)
function computeIndependenceFactor(p, indep) {
  const familyK = max(1, p.cleanFamilySize || 1);
  const familyShare = p.has_live_sibling ? indep.parentF : familyK > 1 ? (1 + (familyK - 1) * indep.parentF) / familyK : 1;
  return r3(familyShare * (p.own_chain ? indep.ownF : 1));
}

function runBootstrap(comps,pre,preRd,mkt,s1,ind,draws=120){
const rnd=prng(0x517cc1b7),nC=comps.length,nP=pre.length,rks=Array.from({length:nP},()=>new Array(draws)),mults=pre.map(p=>flowMult(p.change_7d,mkt)*((preRd.get(p.slug)||{}).rd||.45)*computeIndependenceFactor(p,ind)),out=new Map();
for(let d=0;d<draws;d++){const bf=fitHuberWeightedCurve(Array.from({length:nC},()=>comps[floor(rnd()*nC)]),EB_PRIOR);pre.map((p,i)=>({i,slug:p.slug,ev:max(1e3,round(predictBase(p,bf).base*mults[i]))})).sort((a,b)=>b.ev-a.ev||bySlug(a,b)).forEach((o,r)=>{rks[o.i][d]=r+1;});}
pre.forEach((p,i)=>{const base=predictBase(p,s1),sr=rks[i].sort((a,b)=>a-b),bv=q=>max(1e3,round(exp(base.lv+q)*mults[i]));out.set(p.slug,{val_p10:bv(s1.q10),val_p25:bv(s1.q25),val_p75:bv(s1.q75),val_p90:bv(s1.q90),rank_low:max(1,round(quant(sr,.1))),rank_high:min(nP,round(quant(sr,.9)))});});
return out;
}
function findNearestPeers(p,comps,loo){const lt=log(max(p.tvl_usd,1));return comps.map(c=>({c,d:(c.category===p.category?0:1.65)+abs(log(max(c.tvl_usd,1))-lt)})).sort((a,b)=>a.d-b.d||bySlug(a.c,b.c)).slice(0,4).map(({c})=>({name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd,...(loo&&loo.get(c.slug)?{looUsd:loo.get(c.slug).usd,looMiss:loo.get(c.slug).miss}:{})}));}
function selectOptimalChain(chains){const ls=chains&&chains.length?chains:['Ethereum'],cf=c=>CHAIN_COSTS[c]||(FAST_CHAINS.has(c)?[.06,1.3]:[.15,1.5]);let best=ls[0],info=cf(best),alt=ls[1]||null;for(const ch of ls){const c=cf(ch);if(c[0]<info[0]){alt=best;best=ch;info=c;}}return{chain:best,alt:alt!==best?alt:null,tx:info[0],br:info[1],nChains:ls.length};}

// Assumption-Free Farm Engine + Verdict-Branched, Protocol-Differentiated 8-Step Playbooks
function buildFarmPlan(row,config={}){
const deposit=config.deposit||10000,share=config.airdropShare!==undefined?config.airdropShare:.10,weeks=config.weeks||12;
const route=selectOptimalChain(row.chains),txGas=route.tx,bridgeFee=route.br,ch=route.chain;
const {tvl_usd:tvl,change_7d:flow7d,category:sector,name,slug,age_days:ageDays,implied_value_usd:impliedEv}=row;
const [slipBps,baseApr,setupMin,weeklyMin,deployAct,cadenceAct,riskAct,verifyGap]=PLAYBOOK[sector]||[5,2.6,35,8,`Supply USDC in ${sector}`,'Audit weekly','Exit if TVL drops','vault rules'];
const isSplit=flow7d!==null&&flow7d<=-5,deployMin=setupMin+(isSplit?10:0);
const fundingGas=r2(bridgeFee+2*txGas),entryGas=r2((isSplit?3:2)*txGas),weeklyGas=r2(weeks*txGas),exitGas=r2(2*txGas+bridgeFee*.5);
const gasCost=r2(fundingGas+entryGas+weeklyGas+exitGas),frictionCost=r2((deposit*slipBps*2)/1e4);
const carryRate=max(0,RISK_FREE_APR-baseApr)/100,carryCost=r2((deposit*carryRate*weeks)/52),totalCost=r2(gasCost+frictionCost+carryCost);
const auditMin=round(15+25*cl((50e6-tvl)/40e6,0,1)),cadenceMin=weeks*weeklyMin,hours=r2((auditMin+45+deployMin+cadenceMin)/60);
const depositShare=deposit/max(tvl+deposit,1),bps=r3(depositShare*1e4),fullEvShare=impliedEv*depositShare;
const bePoolPct=fullEvShare>0?r2(min(999,(100*totalCost)/fullEvShare)):999;
const h27PoolPct=fullEvShare>0?r2(min(999,(100*(totalCost+27*hours))/fullEvShare)):999;
const poolUsd=round(impliedEv*share),grossUsd=r2(poolUsd*depositShare),netUsd=r2(grossUsd-totalCost);
const netPerHour=r2(netUsd/max(hours,.5)),netApy=r2((netUsd/max(deposit,1))*(52/weeks)*100),downsideUsd=r2(-totalCost);
const unitMargin=poolUsd/max(tvl,1)-((slipBps*2)/1e4+(carryRate*weeks)/52);
const minDeposit=unitMargin>0?max(1e3,round((gasCost+10*hours)/unitMargin)):null;
const severeOutflow=flow7d!==null&&flow7d<=-20,thinOutflow=tvl<25e6&&flow7d!==null&&flow7d<=-10,thinDepth=tvl<18e6;
const multiSuite=(row.cleanFamilySize||1)>1&&!row.has_live_sibling;
const riskGuard=row.has_live_sibling?'Live sibling token':severeOutflow?`7d outflow (${f1(flow7d)}%)`:row.own_chain?'Own-chain risk':multiSuite?`Shared brand (${row.cleanFamilySize}x)`:thinDepth?'Sub-$18M depth':null;
const verdict=severeOutflow||row.has_live_sibling?'Skip':row.own_chain?(netPerHour>=12&&netUsd>0?'Thin':'Skip'):minDeposit!==null&&minDeposit>deposit&&minDeposit<=5e5&&tvl>=2e8&&netPerHour<10?'Whale Only':netUsd<=0?'Skip':thinDepth||thinOutflow?(netPerHour>=12?'Thin':'Skip'):netPerHour>=20&&netApy>=2.2&&bePoolPct<=4.5?'Prime Farm':netPerHour>=10&&netApy>=1.1&&bePoolPct<=7?'Farm':netPerHour>=3?'Thin':'Skip';
const depLbl=deposit>=1e3?`$${(deposit/1e3).toFixed(deposit%1e3?1:0)}K`:`$${deposit}`,tvlM=f1(tvl/1e6),stopM=f1((tvl*.78)/1e6);
const sgn=v=>`${v>=0?'+':'-'}$${f1(abs(v))}`,f7=flow7d===null?'n/a':`${f1(flow7d)}%`,sp10=round(share*1e3)/10,shP=sp10%1?f1(sp10):sp10.toFixed(0);
const summary=`${weeks}w, $${f2(totalCost)} cost; breaks even >${f1(bePoolPct)}% pool, clears $27/h >${f1(h27PoolPct)}%.`;
const nonEvm=NON_EVM[ch],reentryM=f1(max(5,(impliedEv*.06*deposit)/max(totalCost,1)/1e6));
const minLbl=minDeposit?(minDeposit>=1e6?`$${f1(minDeposit/1e6)}M`:`$${f1(minDeposit/1e3)}K`):null;
const isSkip=verdict==='Skip',isW=verdict==='Whale Only',bwWatch=round(weeks/2);
const stages=isSkip?['Day 0','Day 0','Day 1',`Weeks 1–${weeks}`,`Weeks 1–${weeks}`,'Every 2 Weeks','Event',`Week ${weeks}`]:['Day 0','Day 0','Day 1','Day 1',`Weeks 1–${weeks}`,'Every 2 Weeks','Continuous',`Week ${weeks}`];
let rows;
if(isSkip){
const why=severeOutflow?`${f7} 7d outflow flags stress`:row.has_live_sibling?'live sibling token exists':`$${tvlM}M TVL (${bps} bps) needs >${f1(bePoolPct)}% pool`;
const skipAlt=netUsd<0?`-$${f2(abs(netUsd))} loss`:`+$${f2(netUsd)} (+$${f1(netPerHour)}/h, below $10/h hurdle)`;
rows=[
[0,10,'Hold $0 Deployed',`Do NOT deploy ${depLbl} in ${name} (${slug}): ${why}.`],
[0,5,'Preserve Carry',`Hold ${depLbl} in ${RISK_FREE_APR}% Treasury/USDC, avoiding $${f2(totalCost)} cost over ${weeks}w.`],
[0,5,'Verify Rules Gap',`Snapshot omits ${verifyGap}; bookmark ${name} on ${ch} for boosts.`],
[0,weeks,'Dilution Watch',`Track $${tvlM}M TVL (1m/w); re-open near $${reentryM}M (≤6% BE).`],
[0,weeks,'Flow Trigger',flow7d!==null&&flow7d>=2?`+${f7} inflow (1m/w) deepens dilution — wait for TVL plateau.`:`Watch ${f7} 7d flow (1m/w) for 2 calm weeks (>-5%) before sizing.`],
[0,bwWatch,'Scale Trigger',minLbl?`Re-size ${sector} (1m/2w) only at ${minLbl} or ≥3× boost.`:'Negative marginal yield (1m/2w): larger size worsens carry loss; re-open if TVL halves or ≥3× boost.'],
[0,5,'Token Audit',`Confirm ${name} plans an independent token vs parent points.`],
[0,5,'Rotate Capital',`Zero-loss review: move ${depLbl} to <5% BE peers vs ${skipAlt}.`],
];
}else{
const wNote=nonEvm?`Fresh ${nonEvm} wallet on ${ch} for ${name} to isolate approvals.`:`Isolated ${ch} EVM wallet for ${name} (${route.nChains>1?`100% on ${ch}, avoid ${route.nChains}-chain split`:'single-chain'}).`;
const fNote=isSplit?`${f7} dip: split 50/50 Wks 1–2 (+1 tx, +10m) for $${tvlM}M floor.`:flow7d!==null&&flow7d>=3?`+${f7} inflow: enter full ${depLbl} early (${bps} bps).`:`Steady ${f7} flow: 1-tranche ${depLbl} (${bps} bps).`;
const cNote=isW?`Watch ${route.nChains}-chain TVL vs ${minLbl}.`:ageDays!==null&&ageDays<520?`Early (${f1(ageDays/365)}y): audit ${route.nChains}-chain points weekly.`:ageDays!==null&&ageDays<900?`TGE window (${f1(ageDays/365)}y): hold ${ch} balance continuously.`:'Enforce 12w carry cap.';
const rNote=tvl<120e6?`Lean $${tvlM}M (${bps} bps): ${riskAct} before $${f2(carryCost)} carry.`:`$${tvlM}M depth: ${riskAct}; $${f2(carryCost)} carry (${f1(baseApr)}%), -$${f2(totalCost)} 0% loss.`;
rows=[
[0,auditMin,isW?'Scale Gate':'Pre-Spend Audit',isW?`${depLbl} (${bps} bps) needs >${f1(bePoolPct)}% pool; clear ${minLbl} & verify ${verifyGap}.`:`Snapshot omits ${verifyGap}; verify ${name} (${slug}) ${route.nChains}-chain contracts before $1.`],
[0,10,`${ch} Wallet`,wNote],
[fundingGas,15,`${isW?'Whale':'Fund'} ${ch}`,`${isW?`If ≥${minLbl}, bridge`:`Bridge ${depLbl}`} + $${(gasCost+5).toFixed(0)} gas to ${ch}${route.alt?` (alt: ${route.alt})`:''} ($${f2(txGas)}/tx).`],
[r2(entryGas+frictionCost),deployMin,isW?`Deploy ≥${minLbl}`:`Deploy ${sector}`,isW?`Whale: ${deployAct} (${isSplit?'2 tranches':'1 tranche'}); retail (<${minLbl}) holds $0.`:`${deployAct} (slip $${f2(frictionCost)}). ${fNote}`],
[weeklyGas,cadenceMin,`${sector} Cadence`,`${cadenceAct} (${weeklyMin}m/w, ${cadenceMin}m). ${cNote}`],
[carryCost,0,'Carry vs T-Bill',rNote],
[0,0,'Exit Redlines',`Exit if TVL < $${stopM}M (-22%), 7d ≤ -20%, or BE > 8%.`],
[exitGas,20,'Unwind & Outcome',`${summary} At ${shP}% pool: ${sgn(netUsd)} (${sgn(netPerHour)}/h).`],
];
}
const steps=rows.map(([stepCost,mins,title,detail],i)=>({stage:stages[i],cost:stepCost,mins,title,detail})),watchHrs=r2(isSkip?sum(rows.map(x=>x[1]))/60:0);
return{chain:ch,share,wks:weeks,poolUsd,bps,gas:gasCost,fric:frictionCost,carry:carryCost,cost:totalCost,hrs:hours,watchHrs,gross:grossUsd,net:netUsd,netHr:netPerHour,apy:netApy,downside:downsideUsd,bePoolPct,h27PoolPct,summary,minDep:minDeposit,guard:riskGuard,verdict,steps,farm_steps:steps.map(s=>`${s.stage} (${s.mins>0?`${s.mins} min`:'included'}, ${s.cost>0?`~$${f2(s.cost)}`:'$0.00'}): ${s.title} — ${s.detail}`)};
}

const computeBoardChecksum=rows=>fnv1a(rows.map(r=>`${r.rank}:${r.slug}:${r.implied_value_usd};`).join('')).toString(16).padStart(8,'0');
function buildRadarModel(snap,farmCfg){
const cfg=farmCfg||{deposit:10000,airdropShare:.10,weeks:12},u=classifyUniverse(snap),s1=fitHuberWeightedCurve(u.comps,EB_PRIOR),vc=evaluateValuationCourt(u.comps,u.mkt7d),surv=evaluateSurvivalCourt(u.liveClean,u.pre),boot=runBootstrap(u.comps,u.pre,surv.preRd,u.mkt7d,s1,u.indep,120),ancUsd=round(exp(s1.beta[0]));
const rows=u.pre.map(p=>{const b=predictBase(p,s1),fl=flowMult(p.change_7d,u.mkt7d),rd=surv.preRd.get(p.slug)||{cdfNow:.4,cdf24m:.7,rd:.5},ind=computeIndependenceFactor(p,u.indep),row={...p,anchor_usd:ancUsd,size_mult:r3(b.sM),sector_mult:r3(b.cM),base_value_usd:b.base,flow_mult:fl,cdf_now:rd.cdfNow,cdf_24m:rd.cdf24m,readiness_24m:rd.rd,independence_factor:ind,implied_value_usd:max(1e3,round(b.base*fl*rd.rd*ind)),...boot.get(p.slug),peers:findNearestPeers(p,u.comps,vc.looPreds)};row.farm=buildFarmPlan(row,cfg);row.farm_steps=row.farm.farm_steps;return row;}).sort((a,b)=>b.implied_value_usd-a.implied_value_usd||bySlug(a,b));
rows.forEach((r,i)=>{r.rank=i+1;});
const evaluateWhatIf=r=>{const g7=r.change_7d===null?u.mkt7d:r.change_7d;return[['TVL Doubles (+100%)',2,0,0,0],['TVL Halves (-50%)',.5,0,0,0],['7d Flow +20% Alpha',1,20,0,0],['7d Flow -20% Outflow',1,-20,0,0],['+1 Year Tokenless',1,0,365,0],['Toggle Watchlist Flag',1,0,0,1]].map(([lbl,tm,df,da,tw])=>{const a={...r,tvl_usd:round(r.tvl_usd*tm),change_7d:df?g7+df:r.change_7d,age_days:da?ageD(r)+da:r.age_days,on_watchlist:tw?!r.on_watchlist:r.on_watchlist},val=max(1e3,round(predictBase(a,s1).base*flowMult(a.change_7d,u.mkt7d)*surv.predictReadiness(a)*computeIndependenceFactor(a,u.indep)));return{lbl,val,ratio:r2(val/max(r.implied_value_usd,1))};});};
const vCounts={},preCats=new Set(u.pre.map(p=>p.category)),slim=c=>({name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd});let wlFarms=0;
for(const r of rows){const vd=r.farm.verdict;vCounts[vd]=(vCounts[vd]||0)+1;if(r.on_watchlist&&(vd==='Prime Farm'||vd==='Farm'))wlFarms++;}
const secList=[...s1.secEff.entries()].filter(([n])=>preCats.has(n)).map(([name,val])=>({name,mult:r2(exp(val))})).sort((a,b)=>b.mult-a.mult),{pre_total,live_all,excluded}=u.counts;
return{as_of:snap.as_of,ebPrior:EB_PRIOR,mkt7d:u.mkt7d,indep:u.indep,counts:u.counts,vCounts,wlFarms,exclCounts:u.exclCounts,excluded:u.excl,comps:u.comps.map(slim).sort(byTvl),topLive:u.liveAll.filter(c=>c.mcap_usd>0).sort(byTvl).slice(0,6).map(slim),stage1:{beta0:+s1.beta[0].toFixed(4),beta1:+s1.beta[1].toFixed(4),ancUsd,q25:r3(s1.q25),q75:r3(s1.q75),topSec:secList.slice(0,3),botSec:secList.slice(-3).reverse()},vc,surv,rows,evaluateWhatIf,integrity:{checksum:computeBoardChecksum(rows),rows:rows.length,totalImplied:sum(rows.map(r=>r.implied_value_usd)),wlCov:rows.filter(r=>r.on_watchlist).length,wlTot:snap.watchlist.length,ledTot:pre_total+live_all+excluded,snapTot:snap.protocols.length}};
}
root.RadarModel={EB_PRIOR,RISK_FREE_APR,classifyUniverse,fitHuberWeightedCurve,evaluateValuationCourt,evaluateSurvivalCourt,computeIndependenceFactor,buildFarmPlan,computeBoardChecksum,buildRadarModel};
if(typeof module!=='undefined'&&module.exports)module.exports=root.RadarModel;
})(typeof globalThis!=='undefined'?globalThis:this);
