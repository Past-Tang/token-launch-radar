// EPOCH v4 — Valuation, Dual Held-Out Courts, 12m Survival Hazard & Costed Farm Engine
(function (root) {
  'use strict';
  const EXCL = new Set(['Bridge','Canonical Bridge','Liquid Staking','Liquid Restaking','Restaked BTC','CEX']);
  const EXCH = ['binance','coinbase','bybit','kraken','bitget','okx','bitfinex','gemini'];
  const VER = /\s+(?:v\d+(?:\.\d+)*|\d+\.\d+)$/i, WRP = /\b(?:wrapped|staked|staking)\b/i;
  const STOP = new Set('defi meta open prime super hyper multi omni chain crypto token vault yield stake swap lend cash coin ether bitcoin liquid global digital capital finance protocol network market usdc usdt the dao'.split(' '));
  const GAS = Object.fromEntries('Ethereum:6.5:10,Bitcoin:3.2:6,Arbitrum:.25:1.8,Base:.14:1.5,Optimism:.18:1.8,Unichain:.12:1.5,Linea:.28:2,Polygon:.08:1.2,Avalanche:.22:1.8,Binance:.2:1.4,Mantle:.14:1.6,Berachain:.18:2,Plume Mainnet:.16:1.8,Plasma:.16:1.8,Robinhood Chain:.14:1.6,Katana:.15:1.6,Hemi:.2:2,Solana:.03:1,Sui:.04:1.2,Sonic:.04:1.2,Hyperliquid L1:.05:1.3,Monad:.06:1.4,Stellar:.02:1,Flare:.05:1.2,Arc:.08:1.4,Noble:.05:1.2,Algorand:.02:1,BSquared:.18:1.8,Ronin:.04:1.2,Starknet:.12:1.6,Ink:.14:1.5,Tron:.45:1.8,Bittensor:.35:2.5,zkSync Era:.14:1.5,Manta:.15:1.6'.split(',').map((s)=>{const[k,a,b]=s.split(':');return[k,[+a,+b]];}));
  const PLAN={
    'Risk Curators':[1,4.6,35,8,'Deposit USDC in curated vault','Audit caps; rotate if APR <3%','Exit if market pauses'],
    Lending:[1,4.2,35,8,'Supply blue-chip & borrow 35-45% LTV','Keep HF >1.85 across legs','Hold >45% buffer vs 25% wick'],
    Dexs:[5,4.5,40,12,'Wide-range LP + 2 organic swaps/wk','Rebalance <=1x/mo to cap IL','Verify fee APR beats IL'],
    Derivatives:[6,2.5,45,15,'Post USDC margin & hedged maker perps','Keep net delta <1.5x OI','Abort if spread+funding >0.25%/wk'],
    RWA:[1,4.5,45,6,'Pass allowlist & mint RWA receipt','Hold receipt, zero churn','Verify T+1/T+3 & yield >4%'],
    'Onchain Capital Allocator':[1,4.4,35,8,'Deposit in allocator vault for points','Hold receipt & audit weights wkly','Verify venues stay liquid'],
    CDP:[2,3.5,40,10,'Open <45% LTV CDP & stake stable','Keep ratio >190% & watch peg','Exit if >1.5% off peg'],
    'Basis Trading':[2,5.0,35,8,'Stake delta-neutral basis vault','Audit 14d funding; redeem if neg','Budget 7d unstaking queue'],
    Restaking:[2,3.6,35,8,'Deposit ETH/LST to top operator','Check slashing & points bi-wkly','Budget 7-14d unbonding'],
    'Prediction Market':[8,1.0,45,15,'Post two-sided USDC quotes near 50/50','Refresh 2-3x/wk flat delta','Skip thin books (>2% spread)'],
    Chain:[4,3.0,40,10,'Bridge gas, supply DEX/lending','Weekly txs on 3 native dApps','Verify canonical bridge depth'],
    Payments:[2,1.2,40,8,'Open balanced payment channel','Rebalance bi-wkly, log uptime','Require fee APR >4% T-bill'],
    'Yield Aggregator':[2,4.5,35,8,'Deposit stable/LST in auto vault','Audit yield & caps wkly','Check withdrawal depth'],
    Yield:[2,4.4,35,8,'Supply flagship yield vault','Check net APY vs 4% T-bill','Exit if terms shift'],
  };
  const clamp=(v,a,b)=>(v<a?a:v>b?b:v), sig=(z)=>1/(1+Math.exp(-clamp(z,-25,25))), lnT=(p)=>Math.log(Math.max(p.tvl_usd,1)/50e6), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), hasTok=(p)=>p.gecko_id!==null||p.symbol!==null;
  const med=(a)=>{if(!a.length)return 0;const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:.5*(s[m-1]+s[m]);};
  const qtl=(s,q)=>{if(!s.length)return 0;const p=clamp(q,0,1)*(s.length-1),l=Math.floor(p),h=Math.min(s.length-1,l+1);return s[l]+(p-l)*(s[h]-s[l]);};
  const rng32=(sd)=>{let a=sd>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};};
  const slugNoise=(slug)=>{let h=0x811c9dc5;for(let i=0;i<slug.length;i++){h^=slug.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return(h/4294967295)*2-1;};
  const dayMs=(s)=>{const t=s?Date.parse(`${s}T00:00:00Z`):NaN;return Number.isFinite(t)?t:null;};
  const ordDate=(a)=>a.map((p,i)=>({i,k:p.listed_at||'2020-01-01',s:p.slug})).sort((x,y)=>x.k<y.k?-1:x.k>y.k?1:x.s<y.s?-1:1).map((o)=>o.i);
  const exclOf=(p)=>{const c=p.category||'',n=p.name||'';if(EXCL.has(c))return c;if(WRP.test(n))return'Wrapped/Staked';if(VER.test(n))return'Versioned';const l=n.toLowerCase();for(const x of EXCH)if(l.startsWith(x))return'Exchange';return null;};
  const brandOf=(p)=>{const t=String(p.slug||'').toLowerCase().split(/[-_\s]+/).filter(Boolean);return!t.length?'':t[0].length>=3&&!STOP.has(t[0])?t[0]:t.length>1?`${t[0]}-${t[1]}`:t[0];};

  function solveLinear(A,b){
    const d=b.length,M=A.map((r,i)=>r.concat([b[i]]));
    for(let c=0;c<d;c++){let pv=c;for(let r=c+1;r<d;r++)if(Math.abs(M[r][c])>Math.abs(M[pv][c]))pv=r;if(pv!==c)[M[c],M[pv]]=[M[pv],M[c]];const dg=Math.abs(M[c][c])<1e-12?1e-12:M[c][c];for(let r=c+1;r<d;r++){const f=M[r][c]/dg;for(let k=c;k<=d;k++)M[r][k]-=f*M[c][k];}}
    const x=new Array(d).fill(0);for(let r=d-1;r>=0;r--){let s=M[r][d];for(let k=r+1;k<d;k++)s-=M[r][k]*x[k];x[r]=s/(Math.abs(M[r][r])<1e-12?1e-12:M[r][r]);}return x;
  }

  function classifyUniverse(snapshot){
    const ms=dayMs(snapshot.as_of)||Date.parse('2026-11-14T00:00:00Z'),fl=snapshot.floor_usd,wl=new Set(snapshot.watchlist),bTot=new Map(),bLive=new Map();
    for(const r of snapshot.protocols){const k=brandOf(r);if(!k)continue;bTot.set(k,(bTot.get(k)||0)+1);if(hasTok(r))bLive.set(k,(bLive.get(k)||0)+1);}
    const liveAll=[],liveClean=[],comparables=[],excluded=[],preToken=[],exclCounts={};
    for(const raw of snapshot.protocols){
      const k=brandOf(raw),dm=dayMs(raw.listed_at),isL=hasTok(raw),oL=k?(bLive.get(k)||0)-(isL?1:0):0;
      const sole=raw.chains.length===1?raw.chains[0].toLowerCase().split(/\s+/)[0]:'';
      const ownCh=sole.length>=4&&(raw.slug.toLowerCase().includes(sole)||(raw.name||'').toLowerCase().includes(sole));
      const p={...raw,category:raw.category||'Other',age_days:dm===null?null:Math.max(0,Math.round((ms-dm)/864e5)),brand_cnt:k?bTot.get(k)||1:1,has_live_sibling:oL>0,own_chain:ownCh,placebo:slugNoise(raw.slug)},ex=exclOf(p);
      if(isL){liveAll.push(p);if(ex===null){liveClean.push(p);if(p.mcap_usd>0)comparables.push(p);}}
      else if(ex!==null&&!wl.has(p.slug)){excluded.push({slug:p.slug,name:p.name,category:p.category,tvl_usd:p.tvl_usd,reason:ex});exclCounts[ex]=(exclCounts[ex]||0)+1;}
      else{const isW=wl.has(p.slug);preToken.push({...p,tier:isW?'watchlist':p.tvl_usd>=fl?'off_list':'early',on_watchlist:isW});}
    }
    excluded.sort((a,b)=>b.tvl_usd-a.tvl_usd||(a.slug<b.slug?-1:1));
    const cnt=(t)=>preToken.filter((p)=>p.tier===t).length;
    return{liveAll,liveClean,comparables,excluded,exclCounts,preToken,counts:{total:snapshot.protocols.length,live_all:liveAll.length,live_other:liveAll.length-comparables.length,comparables:comparables.length,excluded:excluded.length,pre_total:preToken.length,watchlist:cnt('watchlist'),off_list:cnt('off_list'),early:cnt('early'),live_siblings:preToken.filter((p)=>p.has_live_sibling).length,own_chains:preToken.filter((p)=>p.own_chain).length}};
  }

  function fitHuberLinear(rows,fn,lams){
    const n=rows.length,d=lams.length,X=rows.map(fn),y=rows.map((p)=>Math.log(p.mcap_usd)),w=new Array(n).fill(1);let b=new Array(d).fill(0);
    for(let it=0;it<30;it++){
      const A=Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>i===j?lams[i]:0)),rhs=new Array(d).fill(0);
      for(let i=0;i<n;i++)for(let a=0;a<d;a++){rhs[a]+=w[i]*X[i][a]*y[i];for(let k=0;k<d;k++)A[a][k]+=w[i]*X[i][a]*X[i][k];}
      b=solveLinear(A,rhs);const res=X.map((xi,i)=>y[i]-dot(xi,b)),sc=1.25*(med(res.map(Math.abs))*1.4826+1e-6);
      for(let i=0;i<n;i++){const u=Math.abs(res[i])/sc;w[i]=u<=1?1:1/u;}
    }return b;
  }

  function fitHuberSizeCurve(comps,catLam){
    const lam=catLam===undefined?20:catLam,beta=fitHuberLinear(comps,(p)=>[1,lnT(p)],[0,.01]),cS=new Map(),cN=new Map();
    for(const p of comps){const r=Math.log(p.mcap_usd)-(beta[0]+beta[1]*lnT(p));cS.set(p.category,(cS.get(p.category)||0)+r);cN.set(p.category,(cN.get(p.category)||0)+1);}
    const catEff=new Map();for(const[c,sum]of cS.entries())catEff.set(c,lam>0?sum/((cN.get(c)||0)+lam):0);
    const res=comps.map((p)=>Math.log(p.mcap_usd)-(beta[0]+beta[1]*lnT(p)+(catEff.get(p.category)||0))).sort((a,b)=>a-b);
    return{beta,catEff,n:comps.length,q10:qtl(res,.1),q25:qtl(res,.25),q75:qtl(res,.75),q90:qtl(res,.9)};
  }

  function predictConditionalValue(p,m,noSec){
    const lt=lnT(p),cL=noSec?0:(m.catEff.get(p.category)||0),lv=m.beta[0]+m.beta[1]*lt+cL;
    return{cond_value_usd:Math.max(1000,Math.round(Math.exp(lv))),log_val:lv,anchor_usd:Math.round(Math.exp(m.beta[0])),tvl_mult:Math.exp(m.beta[1]*lt),cat_mult:Math.exp(cL)};
  }

  function runValueEvidenceCourt(comps){
    const n=comps.length,ord=ordDate(comps),cut=Math.floor(n*.6),trW=ord.slice(0,cut).map((i)=>comps[i]),teW=ord.slice(cut).map((i)=>comps[i]);
    const st=(e)=>({rmse:+Math.sqrt(e.reduce((s,v)=>s+v*v,0)/e.length).toFixed(3),med:+Math.exp(med(e.map(Math.abs))).toFixed(2)});
    const fE=comps.map((p)=>Math.log(p.mcap_usd)-Math.log(Math.max(1,.25*p.tvl_usd)));
    const evL=(label,status,fn,lams)=>{const eL=comps.map((p,i)=>Math.log(p.mcap_usd)-dot(fn(p),fitHuberLinear(comps.filter((_,j)=>j!==i),fn,lams))),bW=fitHuberLinear(trW,fn,lams);return{label,status,loo:st(eL),wf:st(teW.map((p)=>Math.log(p.mcap_usd)-dot(fn(p),bW)))};};
    const looPreds=new Map(),eKL=[];let i5L=0,i8L=0,i5W=0,i8W=0;
    for(let i=0;i<n;i++){const m=fitHuberSizeCurve(comps.filter((_,j)=>j!==i),20),pr=predictConditionalValue(comps[i],m),err=Math.log(comps[i].mcap_usd)-pr.log_val;eKL.push(err);looPreds.set(comps[i].slug,{pred_usd:pr.cond_value_usd,miss:+Math.exp(Math.abs(err)).toFixed(2),dir:err>=0?'under':'over'});if(err>=m.q25&&err<=m.q75)i5L++;if(err>=m.q10&&err<=m.q90)i8L++;}
    const mW=fitHuberSizeCurve(trW,20),eKW=teW.map((p)=>Math.log(p.mcap_usd)-predictConditionalValue(p,mW).log_val);
    for(const e of eKW){if(e>=mW.q25&&e<=mW.q75)i5W++;if(e>=mW.q10&&e<=mW.q90)i8W++;}
    const rows=[
      {label:'Flat 0.25x TVL',status:'baseline',loo:st(fE),wf:st(ord.slice(cut).map((i)=>fE[i]))},
      evL('+ Size curve: ln(TVL)','kept',(p)=>[1,lnT(p)],[0,.01]),
      {label:'+ Sector (L2 shrunk)',status:'kept',loo:st(eKL),wf:st(eKW)},
      evL('+ Chain count: ln(ch)','not_kept',(p)=>[1,lnT(p),Math.log(Math.max(1,p.chains.length))],[0,.01,10]),
      evL('+ 7d TVL growth','not_kept',(p)=>[1,lnT(p),Math.tanh(clamp(p.change_7d||0,-60,120)/40)],[0,.01,10]),
      evL('+ No-token age','not_kept',(p)=>[1,lnT(p),Math.log(((p.age_days===null?1850:p.age_days)+90)/455)],[0,.01,10]),
      evL('+ Placebo: slug hash','rejected',(p)=>[1,lnT(p),p.placebo],[0,.01,2]),
    ];
    return{n_comps:n,wf_train:trW.length,wf_test:teW.length,kept:rows[2],baseline:rows[0],rows,looPreds,rangeHonesty:{loo50:Math.round(100*i5L/n),loo80:Math.round(100*i8L/n),wf50:Math.round(100*i5W/teW.length),wf80:Math.round(100*i8W/teW.length)}};
  }

  const ODDS_COLS=['s_age','ln_tvl','g7','cat','ch_min','ch_max','brand_n'];
  function buildOddsMatrix(rows,trR,trY,cols,loo,sh){
    const br=trY.reduce((s,v)=>s+v,0)/trY.length,bl=Math.log(br/(1-br)),cN=new Map(),cP=new Map(),hN=new Map(),hP=new Map();
    trR.forEach((r,i)=>{cN.set(r.category,(cN.get(r.category)||0)+1);cP.set(r.category,(cP.get(r.category)||0)+trY[i]);for(const ch of(r.chains.length?r.chains:['Other'])){hN.set(ch,(hN.get(ch)||0)+1);hP.set(ch,(hP.get(ch)||0)+trY[i]);}});
    return rows.map((p,i)=>{
      let cn=cN.get(p.category)||0,cp=cP.get(p.category)||0;if(loo){cn--;cp-=trY[i];}
      const cr=(cp+8*br)/(cn+8),catL=Math.log(cr/(1-cr))-bl,chs=p.chains.length?p.chains:['Other'];
      const chL=chs.map((ch)=>{let hn=hN.get(ch)||0,hp=hP.get(ch)||0;if(loo){hn--;hp-=trY[i];}const hr=(hp+8*br)/(hn+8);return Math.log(hr/(1-hr))-bl;});
      const ad=(p.age_days===null?1850:p.age_days)+(sh||0),fm={s_age:sig((ad-850)/200),ln_tvl:lnT(p),g7:Math.tanh(clamp(p.change_7d||0,-60,120)/25),cat:catL,ch_min:Math.min(...chL),ch_max:Math.max(...chL),brand_n:Math.log(Math.max(1,p.brand_cnt||1)),ln_ch:Math.log(Math.max(1,chs.length)),pl:p.placebo||0};
      return[1].concat(cols.map((k)=>fm[k]));
    });
  }
  function fitLogistic(X,yA,lam){
    const d=X[0].length,w=new Array(d).fill(0);
    for(let it=0;it<30;it++){
      const g=new Array(d).fill(0),H=Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>i===j&&i>0?lam:0));
      for(let i=0;i<X.length;i++){const pr=sig(dot(X[i],w)),df=pr-yA[i],wt=pr*(1-pr)+1e-6;for(let a=0;a<d;a++){g[a]+=X[i][a]*df;for(let b=0;b<d;b++)H[a][b]+=wt*X[i][a]*X[i][b];}}
      for(let a=1;a<d;a++)g[a]+=lam*w[a];const st=solveLinear(H,g);let mS=0;for(let a=0;a<d;a++){w[a]-=st[a];mS=Math.max(mS,Math.abs(st[a]));}if(mS<1e-6)break;
    }return w;
  }
  function scoreClassifier(yA,ps){let br=0,wn=0;const po=[],ng=[];for(let i=0;i<yA.length;i++){br+=(yA[i]-ps[i])**2;(yA[i]?po:ng).push(ps[i]);}for(const a of po)for(const b of ng)wn+=a>b?1:a===b?.5:0;return{brier:+(br/yA.length).toFixed(3),auc:+(po.length&&ng.length?wn/(po.length*ng.length):.5).toFixed(3)};}
  function structuralMultiplier(p){let m=1;if(p.tier==='off_list')m*=.65;if(p.has_live_sibling)m*=.5;if(p.own_chain)m*=.8;return+m.toFixed(3);}

  function fitLaunchHazardModel(liveClean,preToken){
    const pool=liveClean.concat(preToken).sort((a,b)=>a.slug<b.slug?-1:1),n=pool.length,y=pool.map((p)=>hasTok(p)?1:0),ord=ordDate(pool),cut=Math.floor(n*.6);
    const trW=ord.slice(0,cut).map((i)=>pool[i]),trWY=ord.slice(0,cut).map((i)=>y[i]),teW=ord.slice(cut).map((i)=>pool[i]),teWY=ord.slice(cut).map((i)=>y[i]);
    const ev=(label,status,cols)=>{
      const p10=new Array(n).fill(0);
      for(let f=0;f<10;f++){const trI=[],teI=[];for(let i=0;i<n;i++)(i%10===f?teI:trI).push(i);const trR=trI.map((i)=>pool[i]),trY=trI.map((i)=>y[i]),wF=fitLogistic(buildOddsMatrix(trR,trR,trY,cols,true,0),trY,2.5);buildOddsMatrix(teI.map((i)=>pool[i]),trR,trY,cols,false,0).forEach((xi,k)=>{p10[teI[k]]=sig(dot(xi,wF));});}
      const wW=fitLogistic(buildOddsMatrix(trW,trW,trWY,cols,true,0),trWY,2.5);
      return{label,status,cv10:scoreClassifier(y,p10),wf:scoreClassifier(teWY,buildOddsMatrix(teW,trW,trWY,cols,false,0).map((xi)=>sig(dot(xi,wW))))};
    };
    const br=y.reduce((s,v)=>s+v,0)/n,wfBr=trWY.reduce((s,v)=>s+v,0)/trWY.length;
    const court=[
      {label:'Base rate',status:'baseline',cv10:{brier:+(br*(1-br)).toFixed(3),auc:.5},wf:scoreClassifier(teWY,teWY.map(()=>wfBr))},
      ev('+ Age S-curve','kept',['s_age']),ev('+ Size: ln(TVL)','kept',['s_age','ln_tvl']),ev('+ 7d TVL flow','kept',['s_age','ln_tvl','g7']),
      ev('+ Sector share','kept',['s_age','ln_tvl','g7','cat']),ev('+ Chain share','kept',['s_age','ln_tvl','g7','cat','ch_min','ch_max']),
      ev('+ Brand suite count','kept',ODDS_COLS),ev('+ Chain count','not_kept',ODDS_COLS.concat(['ln_ch'])),ev('+ Placebo: slug hash','rejected',ODDS_COLS.concat(['pl'])),
    ];
    const wFull=fitLogistic(buildOddsMatrix(pool,pool,y,ODDS_COLS,true,0),y,2.5),X0=buildOddsMatrix(preToken,pool,y,ODDS_COLS,false,0),X1=buildOddsMatrix(preToken,pool,y,ODDS_COLS,false,365),preOdds=new Map();
    preToken.forEach((p,i)=>{const f0=sig(dot(X0[i],wFull)),f1=sig(dot(X1[i],wFull)),rH=clamp((f1-f0)/Math.max(.05,1-f0),.03,.85),sM=structuralMultiplier(p);preOdds.set(p.slug,{f0:+f0.toFixed(3),f1:+f1.toFixed(3),struct_mult:sM,prob:+clamp(rH*sM,.02,.85).toFixed(4)});});
    const ageCohorts=[[0,180,'0-0.5y'],[180,365,'0.5-1y'],[365,730,'1-2y'],[730,1095,'2-3y'],[1095,1460,'3-4y'],[1460,9999,'4y+'],[null,null,'Pre-2021']].map(([lo,hi,label])=>{const sub=pool.filter((p)=>lo===null?p.age_days===null:p.age_days!==null&&p.age_days>=lo&&p.age_days<hi),live=sub.filter(hasTok).length;return{label,n:sub.length,live,rate:sub.length?+(live/sub.length).toFixed(3):0};});
    const cM=new Map();pool.forEach((p,i)=>{const e=cM.get(p.category)||{category:p.category,total:0,live:0};e.total++;if(y[i])e.live++;cM.set(p.category,e);});
    const categoryRates=Array.from(cM.values()).map((e)=>({...e,rate:e.total?e.live/e.total:0})).sort((a,b)=>b.total-a.total||(a.category<b.category?-1:1));
    const predictHazard=(p)=>{const f0=sig(dot(buildOddsMatrix([p],pool,y,ODDS_COLS,false,0)[0],wFull)),f1=sig(dot(buildOddsMatrix([p],pool,y,ODDS_COLS,false,365)[0],wFull));return clamp(clamp((f1-f0)/Math.max(.05,1-f0),.03,.85)*structuralMultiplier(p),.02,.85);};
    return{n_pool:n,base_brier:court[0].cv10.brier,kept:court[6],court,weights:wFull.map((v)=>+v.toFixed(3)),preOdds,ageCohorts,categoryRates,predictHazard};
  }

  function bootstrapIntervals(comps,preToken,preOdds,bm,draws){
    const B=draws||200,rng=rng32(0x517cc1b7),nC=comps.length,nP=preToken.length,rD=Array.from({length:nP},()=>new Array(B));
    for(let b=0;b<B;b++){const m=fitHuberSizeCurve(Array.from({length:nC},()=>comps[Math.floor(rng()*nC)]),20);preToken.map((p,j)=>({j,v:Math.max(1000,Math.round(predictConditionalValue(p,m).cond_value_usd*((preOdds.get(p.slug)||{}).prob||.25))),s:p.slug})).sort((a,c)=>c.v-a.v||(a.s<c.s?-1:1)).forEach((x,r)=>{rD[x.j][b]=r+1;});}
    const out=new Map();
    preToken.forEach((p,j)=>{const h=(preOdds.get(p.slug)||{}).prob||.25,c=predictConditionalValue(p,bm),rs=rD[j].sort((a,b)=>a-b);out.set(p.slug,{val_p10:Math.max(1000,Math.round(Math.exp(c.log_val+bm.q10)*h)),val_p25:Math.max(1000,Math.round(Math.exp(c.log_val+bm.q25)*h)),val_p75:Math.max(1000,Math.round(Math.exp(c.log_val+bm.q75)*h)),val_p90:Math.max(1000,Math.round(Math.exp(c.log_val+bm.q90)*h)),rank_low:Math.max(1,Math.round(qtl(rs,.1))),rank_high:Math.min(nP,Math.round(qtl(rs,.9)))});});
    return out;
  }

  function findNearestComparables(p,comps,looPreds){
    const lt=Math.log(Math.max(p.tvl_usd,1));
    return comps.map((c)=>({c,d:(c.category===p.category?0:1.65)+Math.abs(Math.log(Math.max(c.tvl_usd,1))-lt)})).sort((a,b)=>a.d-b.d||(a.c.slug<b.c.slug?-1:1)).slice(0,5)
      .map(({c})=>{const l=looPreds?looPreds.get(c.slug):null;return{slug:c.slug,name:c.name,symbol:c.symbol||'LIVE',category:c.category,tvl_usd:c.tvl_usd,mcap_usd:c.mcap_usd,loo_pred_usd:l?l.pred_usd:null,loo_miss:l?l.miss:null,loo_dir:l?l.dir:null};});
  }

  function pickCheapestChain(chains){const ls=chains&&chains.length?chains:['Ethereum'];let best=ls[0],inf=GAS[best]||[.35,1.8];for(const ch of ls){const cur=GAS[ch]||[.35,1.8];if(cur[0]<inf[0]){best=ch;inf=cur;}}return{chain:best,tx:inf[0],bridge:inf[1]};}
  function detectRiskGuard(r){if(r.has_live_sibling)return'Sibling token live';if(r.change_7d!==null&&r.change_7d<=-20)return`7d outflow (${r.change_7d.toFixed(0)}%)`;if(r.tier==='off_list')return'Parent protocol';if(r.own_chain)return'Chain-native name';return null;}

  function buildCostedFarmPlan(row,cfg){
    const dep=(cfg&&cfg.deposit)||10000,ds=(cfg&&cfg.dropShare)||.075,wks=(cfg&&cfg.weeks)||12,ch=pickCheapestChain(row.chains);
    const[sb,apr,sMin,wMin,dAct,wAct,rAct]=PLAN[row.category]||[3,3.5,35,8,`Supply capital in flagship ${row.category} vault`,'Run weekly checks & compound','Verify audits; exit if TVL shrinks'];
    const fGas=+(ch.bridge+2*ch.tx).toFixed(2),eGas=+(2*ch.tx).toFixed(2),slip=+(dep*sb/1e4).toFixed(2),wGas=+(wks*ch.tx).toFixed(2),xGas=+(2*ch.tx+ch.bridge*.5).toFixed(2);
    const fees=+(fGas+eGas+slip+wGas+xGas).toFixed(2),cRate=Math.max(0,4-apr)/100,carry=+(dep*cRate*wks/52).toFixed(2),cost=+(fees+carry).toFixed(2);
    const hrs=+((sMin+45+wks*wMin)/60).toFixed(2),shr=dep/Math.max(row.tvl_usd+dep,1),gross=+(row.implied_value_usd*ds*shr).toFixed(2),net=+(gross-cost).toFixed(2),hr=+(net/Math.max(hrs,.5)).toFixed(2);
    const mR=(row.implied_value_usd*ds)/Math.max(row.tvl_usd,1)-(sb/1e4+cRate*wks/52),be=mR>0?Math.max(250,Math.round((fGas+eGas+wGas+xGas+15*hrs)/mR)):null;
    const guard=detectRiskGuard(row),verdict=net<=0?'Skip':guard?'Caution':(hr>=15&&row.tvl_usd<=500e6)?'Farm':'Thin';
    const stopM=(row.tvl_usd*.72/1e6).toFixed(1),dL=dep>=1000?`$${(dep/1000).toFixed(dep%1000?1:0)}K`:`$${dep}`;
    const steps=[
      ['Day 0',0,10,'Verify',`Day 0 (10m,$0): Open ${row.name} via DefiLlama "${row.slug}" (no DMs); confirm no token & save docs.`],
      ['Day 0',0,10,'Wallet',`Day 0 (10m,$0): Use fresh hardware/burner wallet for ${row.name} on ${ch.chain} to isolate approvals.`],
      ['Day 1',fGas,15,`Fund (${ch.chain})`,`Day 1 (15m,~$${fGas.toFixed(2)}): Fund ${dL} + $${(fees+5).toFixed(0)} gas on ${ch.chain} ($${ch.tx.toFixed(2)}/tx).`],
      ['Day 1',+(eGas+slip).toFixed(2),sMin,`Deploy ${row.category}`,`Day 1 (${sMin}m,~$${(eGas+slip).toFixed(2)}): ${dAct} with ${dL} (${(shr*1e4).toFixed(3)} bps of $${(row.tvl_usd/1e6).toFixed(1)}M TVL).`],
      [`Wks 1-${wks}`,wGas,wks*wMin,'Cadence',`Wks 1-${wks} (${wMin}m/wk,~$${wGas.toFixed(2)}): ${wAct} organically from one address.`],
      ['Bi-wkly',0,0,'Risk',`Bi-weekly ($0): ${rAct}; carry vs 4% T-bill is $${carry.toFixed(2)} at ~${apr.toFixed(1)}% APR.`],
      ['Any wk',0,0,'Exit',`Any week ($0): Unwind if TVL drops under $${stopM}M (-28%), rules shift, or token launches.`],
      [`Wk ${wks}`,xGas,20,'Unwind',`Week ${wks} (20m,~$${xGas.toFixed(2)}): Unwind, revoke approvals, log hashes; drop $${gross.toFixed(2)} vs $${cost.toFixed(2)} -> ${net>=0?'+':'-'}$${Math.abs(net).toFixed(2)} (${hr>=0?'+':'-'}$${Math.abs(hr).toFixed(2)}/hr).`],
    ].map(([when,c,mins,title,text])=>({when,cost:c,mins,title,text}));
    return{chain:ch.chain,chain_tx:ch.tx,deposit:dep,dropShare:ds,weeks:wks,baseApr:apr,share_bps:+(shr*1e4).toFixed(3),fees_usd:fees,carry_usd:carry,total_hrs:hrs,gross_drop_usd:gross,net_profit_usd:net,net_per_hr:hr,break_even_usd:be,risk_guard:guard,verdict,steps,farm_steps:steps.map((s)=>s.text)};
  }

  function computeBoardChecksum(rows){let h=0x811c9dc5;for(const r of rows){const s=`${r.rank}:${r.slug}:${r.implied_value_usd};`;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}}return h.toString(16).padStart(8,'0');}

  function buildFullRadar(snapshot,farmCfg){
    const uni=classifyUniverse(snapshot),vm=fitHuberSizeCurve(uni.comparables,20),vc=runValueEvidenceCourt(uni.comparables),om=fitLaunchHazardModel(uni.liveClean,uni.preToken),bt=bootstrapIntervals(uni.comparables,uni.preToken,om.preOdds,vm,200);
    const rows=uni.preToken.map((p)=>{const c=predictConditionalValue(p,vm),od=om.preOdds.get(p.slug)||{f0:.4,f1:.6,struct_mult:1,prob:.25},iv=bt.get(p.slug),r={...p,cond_value_usd:c.cond_value_usd,anchor_usd:c.anchor_usd,tvl_mult:+c.tvl_mult.toFixed(3),cat_mult:+c.cat_mult.toFixed(3),f0_peer:od.f0,f1_peer:od.f1,struct_mult:od.struct_mult,hazard_12m:od.prob,implied_value_usd:Math.max(1000,Math.round(c.cond_value_usd*od.prob)),...iv,peers:findNearestComparables(p,uni.comparables,vc.looPreds)};r.farm=buildCostedFarmPlan(r,farmCfg||{deposit:10000,dropShare:.075,weeks:12});r.farm_steps=r.farm.farm_steps;return r;}).sort((a,b)=>b.implied_value_usd-a.implied_value_usd||(a.slug<b.slug?-1:1));
    rows.forEach((r,i)=>{r.rank=i+1;});
    const checksum=computeBoardChecksum(rows),totalImplied=rows.reduce((s,r)=>s+r.implied_value_usd,0);
    const evaluateWhatIf=(row)=>{const sim=(pt,ns,nt)=>{const alt={...row,...pt},v=Math.max(1000,Math.round(predictConditionalValue(alt,vm,ns).cond_value_usd*om.predictHazard(alt)));return{val:v,mult:+(v/row.implied_value_usd).toFixed(2),note:nt||''};};return[['TVL halves (-50%)',{tvl_usd:Math.round(row.tvl_usd*.5)},false,''],['TVL doubles (+100%)',{tvl_usd:Math.round(row.tvl_usd*2)},false,''],['+1 more year tokenless',{age_days:(row.age_days===null?1850:row.age_days)+365},false,'Survival decay'],['Sector neutral (×1.00)',{},true,'Drops sector tilt'],['Sibling token live',{has_live_sibling:true},false,'×0.5 cap · Caution']].map(([label,pt,ns,nt])=>({label,...sim(pt,ns,nt)}));};
    return{as_of:snapshot.as_of,counts:uni.counts,exclCounts:uni.exclCounts,topExcluded:uni.excluded.slice(0,6),excluded:uni.excluded,liveAll:uni.liveAll,comparables:uni.comparables.map((c)=>{const l=vc.looPreds.get(c.slug)||{};return{...c,loo_pred_usd:l.pred_usd,loo_miss:l.miss,loo_dir:l.dir};}).sort((a,b)=>b.mcap_usd-a.mcap_usd),valModel:{beta:vm.beta.map((v)=>+v.toFixed(4)),mult_at_100m:+(Math.exp(vm.beta[0]+vm.beta[1]*Math.log(2))/100e6).toFixed(3),q25:vm.q25,q75:vm.q75},valCourt:vc,oddsModel:om,rows,integrity:{checksum,rows:rows.length,totalImplied,wlCovered:rows.filter((r)=>r.on_watchlist).length,wlTotal:snapshot.watchlist.length,ledgerTotal:uni.counts.pre_total+uni.counts.live_all+uni.counts.excluded,snapshotTotal:snapshot.protocols.length},evaluateWhatIf};
  }

  const api={classifyUniverse,fitHuberSizeCurve,predictConditionalValue,runValueEvidenceCourt,fitLaunchHazardModel,bootstrapIntervals,findNearestComparables,pickCheapestChain,detectRiskGuard,buildCostedFarmPlan,computeBoardChecksum,buildFullRadar};
  root.EPOCHModel=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
