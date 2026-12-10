// MERIDIAN v7 — Four Bespoke Zero-Dependency Inline SVG Charts + Board Bullet Bars
(function(root){
'use strict';
const {max,min,log10,exp,log,abs}=Math;
const cl=(v)=>(v<0?0:v>1?1:v),f1=(v)=>v.toFixed(1),esc=(s)=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const line=(x1,y1,x2,y2,st,sw=1,da='')=>`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="${st}"${sw!==1?` stroke-width="${sw}"`:''}${da?` stroke-dasharray="${da}"`:''}/>`;
const text=(x,y,s,an='middle',sz=10.5,fl='#526072',wt=500)=>`<text x="${f1(x)}" y="${f1(y)}" text-anchor="${an}" font-size="${sz}"${wt!==500?` font-weight="${wt}"`:''} fill="${fl}">${esc(s)}</text>`;
const rect=(x,y,w,h,fl,op=1,st='',rx=3)=>`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"${rx?` rx="${rx}"`:''} fill="${fl}"${op!==1?` fill-opacity="${op}"`:''}${st?` stroke="${st}"`:''}/>`;
const dot=(cx,cy,r,fl,op=1,st='',sw=1)=>`<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="${fl}"${op!==1?` fill-opacity="${op}"`:''}${st?` stroke="${st}"${sw!==1?` stroke-width="${sw}"`:''}`:''}/>`;
const svg=(w,h,lbl,b)=>`<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${lbl}">${b}</svg>`;
const axisY=(x,y,s)=>`<text x="${x}" y="${f1(y)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#24344c" transform="rotate(-90 ${x} ${f1(y)})">${esc(s)}</text>`;
const leg=(its,y,sz=10)=>its.map(([k,x,c,lbl,da])=>(k==='l'?line(x,y,x+18,y,c,2,da||''):k==='r'?rect(x,y-4,11,8,c,.22,c,1):dot(x+4,y,3.3,c))+text(x+(k==='l'?22:k==='r'?15:11),y+3.5,lbl,'start',sz,'#24344c')).join('');

function formatCompactUsd(v){
  if(v==null||!Number.isFinite(v))return '—';
  const s=v<0?'-':'',a=abs(v);
  return a>=1e9?`${s}$${(a/1e9).toFixed(a>=10e9?1:2)}B`:a>=1e6?`${s}$${(a/1e6).toFixed(a>=100e6?0:1)}M`:a>=1e3?`${s}$${(a/1e3).toFixed(a>=100e3?0:1)}K`:`${s}$${a.toFixed(0)}`;
}

function renderInlineBulletSvg(row,lo,hi){
  const mx=(u)=>6+cl((log10(max(u||1e3,1e3))-lo)/max(.5,hi-lo))*92,x25=mx(row.val_p25),x75=mx(row.val_p75),tn=row.farm.verdict==='Prime Farm'||row.farm.verdict==='Farm'?'#0e7c66':'#335275';
  return `<svg class="inline-bullet" viewBox="0 0 104 18" width="104" height="18">${line(6,9,98,9,'#e2ddd3',1.5)}${line(mx(row.val_p10),9,mx(row.val_p90),9,'#b4bfcc',2)}${rect(x25,5.5,max(3,x75-x25),7,tn,.34,tn,2)}${dot(mx(row.implied_value_usd),9,3.1,'#0f1e36',1,'#f7f5f0')}</svg>`;
}

function renderWaterfallBridgeSvg(row){
  const s1=row.anchor_usd*row.size_mult,s2=s1*row.sector_mult,s3=s2*row.flow_mult,s4=s3*row.readiness_24m,ev=row.implied_value_usd;
  const steps=[['$50M Anchor',row.anchor_usd,0,formatCompactUsd(row.anchor_usd),'#4a6482'],['Size Curve',s1,row.anchor_usd,`×${row.size_mult.toFixed(2)}`,row.size_mult>=1?'#0e7c66':'#b83a3a'],['Sector EB',s2,s1,`×${row.sector_mult.toFixed(2)}`,row.sector_mult>=1?'#0e7c66':'#b83a3a'],['7d Flow',s3,s2,`×${row.flow_mult.toFixed(2)}`,row.flow_mult>=1?'#0e7c66':'#b83a3a'],['24m Ready',s4,s3,`×${row.readiness_24m.toFixed(2)}`,'#b7791f'],[row.independence_factor<1?'Indep. EV':'Implied EV',ev,0,row.independence_factor<1?`×${row.independence_factor.toFixed(2)}→${formatCompactUsd(ev)}`:formatCompactUsd(ev),'#0f1e36']];
  const peak=max(...steps.map((s)=>s[1]),ev)*1.18,my=(v)=>22+94*(1-cl(v/max(peak,1))),cw=562/6;
  let b='';
  for(let k=0;k<=3;k++)b+=line(14,22+(94*k)/3,576,22+(94*k)/3,'#e6e1d6',1,k===3?'':'3,3');
  steps.forEach(([lbl,val,prev,tag,fl],i)=>{
    const cx=14+cw*i+cw/2,x=cx-29,yE=my(val),yB=i===0||i===5?my(0):my(prev),yT=min(yE,yB),rH=max(5,abs(yB-yE));
    if(i>0)b+=line(14+cw*(i-1)+cw/2+29,my(i===5?s4:prev),x,my(i===5?s4:prev),'#9ca6b2',1,'2,2');
    b+=rect(x,yT,58,rH,fl,i===5?.95:.85)+text(cx,max(13,yT-5),tag,'middle',11,fl,700)+text(cx,134,lbl,'middle',11,'#24344c',i===5?700:600);
    if(i>0&&i<5)b+=text(cx,rH>=16?yT+rH/2+3.5:min(114,yT+rH+11),formatCompactUsd(val),'middle',9.5,rH>=16?'#fff':'#526072',600);
  });
  return svg(590,140,'Valuation waterfall',b);
}

function renderLogRegressionScatterSvg(comps,s1,row){
  const mx=(t)=>52+cl((log10(max(t,1e6))-6.55)/3.7)*522,my=(m)=>20+(1-cl((log10(max(m,1e5))-5.4)/4.8))*116;
  const pr=(t)=>exp(s1.beta0+s1.beta1*log(max(t,1)/50e6)),x0=10**6.55,x1=10**10.25,y0=pr(x0),y1=pr(x1);
  const poly=[[x0,y0*exp(s1.q75)],[x1,y1*exp(s1.q75)],[x1,y1*exp(s1.q25)],[x0,y0*exp(s1.q25)]].map(([a,b])=>`${f1(mx(a))},${f1(my(b))}`).join(' ');
  let b='';
  [1e7,5e7,2.5e8,1e9,5e9].forEach((t)=>{b+=line(mx(t),20,mx(t),136,'#ebe6dc')+text(mx(t),148,formatCompactUsd(t),'middle',10);});
  [1e6,1e7,1e8,1e9,1e10].forEach((m)=>{b+=line(52,my(m),574,my(m),'#ebe6dc')+text(46,my(m)+3.5,formatCompactUsd(m),'end',10);});
  b+=`<polygon points="${poly}" fill="#0e7c66" fill-opacity=".11"/>${line(mx(x0),my(.25*x0),mx(x1),my(.25*x1),'#b83a3a',1.2,'4,3')}${line(mx(x0),my(y0),mx(x1),my(y1),'#0f1e36',2)}`;
  const same=[];
  comps.forEach((c)=>{if(row&&c.category===row.category)same.push(c);else b+=dot(mx(c.tvl_usd),my(c.mcap_usd),2.8,'#7c8b9c',.48);});
  same.forEach((c)=>{b+=dot(mx(c.tvl_usd),my(c.mcap_usd),4,'#0e7c66',1,'#fff');});
  if(row){
    const sx=mx(row.tvl_usd),syB=my(row.base_value_usd),syE=my(row.implied_value_usd),rt=sx<391;
    b+=line(sx,syB,sx,syE,'#b7791f',1.5,'2,2')+dot(sx,syB,4,'none',1,'#b7791f',1.6)+dot(sx,syE,5.4,'#b83a3a',1,'#fff',1.6)+text(rt?sx+9:sx-9,syE+4,`${row.name} (${formatCompactUsd(row.implied_value_usd)})`,rt?'start':'end',10.5,'#b83a3a',700);
  }
  return svg(590,166,'Huber log-log regression',b+text(313,163,'Protocol TVL (log scale, USD)','middle',10.5,'#24344c',600)+axisY(12,78,'Market Cap')+leg([['l',54,'#0f1e36',`Huber TVL^${s1.beta1.toFixed(2)}`],['r',162,'#0e7c66','P25–P75'],['d',232,'#0e7c66',`${row?row.category:'Sector'} Comps`],['l',344,'#b83a3a','Flat 0.25× TVL','3,2']],10));
}

function renderCapitalFrontierSvg(rows,hiSlug){
  const tvls=rows.map((r)=>log10(max(r.tvl_usd,5e6))),hrs=rows.map((r)=>r.farm.netHr);
  const loX=min(7.6,...(tvls.length?tvls:[7.6]))-.08,hiX=max(8.64,...(tvls.length?tvls:[8.64]))+.08,loY=min(21,...(hrs.length?hrs:[21]))-4,hiY=max(67,...(hrs.length?hrs:[67]))+8;
  const mx=(t)=>54+cl((log10(max(t,5e6))-loX)/max(.3,hiX-loX))*1284,my=(v)=>18+(1-cl((v-loY)/max(10,hiY-loY)))*106,yH=my(27),xS=mx(min(360e6,10**hiX));
  let b=rect(54,18,max(0,xS-54),max(0,yH-18),'#0e7c66',.07)+text(64,31,'SWEET SPOT FRONTIER (High Net $/hr · Low TVL Dilution)','start',10.5,'#0e7c66',700);
  [20,35,50,65].filter((v)=>v>=loY&&v<=hiY).forEach((v)=>{b+=line(54,my(v),1338,my(v),'#ebe6dc')+text(46,my(v)+3.5,`$${v}/h`,'end');});
  [5e7,7.5e7,1e8,1.5e8,2.5e8,4e8].filter((v)=>log10(v)>=loX&&log10(v)<=hiX).forEach((v)=>{b+=line(mx(v),18,mx(v),124,'#ebe6dc')+text(mx(v),137,formatCompactUsd(v));});
  if(27>=loY&&27<=hiY)b+=line(54,yH,1338,yH,'#0e7c66',1.2,'4,3')+text(1334,yH+11,'$27/hr Institutional Hurdle','end',10,'#0e7c66',600);
  const pts=rows.slice().sort((a,c)=>c.farm.netHr-a.farm.netHr).map((row)=>({row,cx:mx(row.tvl_usd),cy:my(row.farm.netHr),r:max(5.5,min(12.5,3.6+log10(max(row.implied_value_usd,1e6)/1e6)*6.2))}));
  const placed=[{l:60,r:389,t:20,b:36}].concat(pts.map((p)=>({l:p.cx-p.r-3,r:p.cx+p.r+3,t:p.cy-p.r-2,b:p.cy+p.r+2})));
  pts.forEach(({row,cx,cy,r})=>{const pr=row.farm.verdict==='Prime Farm',hi=row.slug===hiSlug;b+=dot(cx,cy,r,pr?'#0e7c66':row.farm.verdict==='Farm'?'#2c698d':'#b7791f',hi?.94:.78,hi?'#0f1e36':'#fff',hi?2.2:1.4);});
  pts.forEach(({row,cx,cy,r})=>{
    const pr=row.farm.verdict==='Prime Farm',hi=row.slug===hiSlug,lbl=`${row.name} ($${row.farm.netHr.toFixed(0)}/h)`,tw=lbl.length*6;
    for(const[dx,dy,an]of[[r+7,3.5,'start'],[-(r+7),3.5,'end'],[0,-(r+6),'middle'],[0,r+13,'middle'],[r+7,-10,'start'],[-(r+7),-10,'end'],[r+7,14,'start'],[-(r+7),14,'end']]){
      const lx=cx+dx,ly=cy+dy,l=an==='start'?lx:an==='end'?lx-tw:lx-tw/2,rt=l+tw;
      if(l<56||rt>1336||ly-10<19||ly+2>123)continue;
      if(!placed.some((o)=>!(rt<o.l-3||l>o.r+3||ly+2<o.t-2||ly-10>o.b+2))){placed.push({l,r:rt,t:ly-10,b:ly+2});b+=text(lx,ly,lbl,an,10.5,hi?'#0f1e36':'#24344c',hi||pr?700:600);break;}
    }
  });
  return svg(1360,152,'Capital efficiency frontier',b+text(696,149,'Protocol TVL Dilution Axis (log scale, USD) · Bubble Area = Implied Launch Value','middle',10.5,'#24344c',600)+axisY(14,71,'Net $/hr'));
}

function renderAgeSurvivalCurveSvg(surv){
  const ch=surv.ageCohorts||[],cw=550/max(1,ch.length),bw=min(46,cw*.54),my=(v)=>24+(1-cl(v))*124;
  let b='';
  [0,.25,.5,.75,1].forEach((t)=>{b+=line(44,my(t),594,my(t),'#ebe6dc')+text(38,my(t)+3.5,`${(t*100).toFixed(0)}%`,'end',10);});
  const cdf=[],rdy=[];
  ch.forEach((c,i)=>{
    const cx=44+cw*i+cw/2,yB=my(c.empiricalRate);
    b+=rect(cx-bw/2,yB,bw,max(2,148-yB),'#335275',.22,'#335275')+text(cx,142,`${(c.empiricalRate*100).toFixed(0)}%`,'middle',10,'#24344c',700)+text(cx,161,c.label,'middle',10.5,'#24344c',600)+text(cx,173,`n=${c.count}`,'middle',9.5,'#637083');
    cdf.push(`${f1(cx)},${f1(my(c.fittedNow))}`);rdy.push(`${f1(cx)},${f1(my(c.curveReadiness))}`);
  });
  if(cdf.length>1)b+=`<polyline points="${cdf.join(' ')}" fill="none" stroke="#0f1e36" stroke-width="2.2"/><polyline points="${rdy.join(' ')}" fill="none" stroke="#0e7c66" stroke-width="2.4" stroke-dasharray="6,3"/>`;
  ch.forEach((c,i)=>{const cx=44+cw*i+cw/2;b+=dot(cx,my(c.fittedNow),3.4,'#0f1e36')+dot(cx,my(c.curveReadiness),3.8,'#0e7c66',1,'#fff',1.2);});
  return svg(610,180,'Age cohort token rate and 24m readiness',b+leg([['r',44,'#335275','Empirical Token Rate'],['l',190,'#0f1e36','Fitted CDF F(age)'],['l',334,'#0e7c66','24m Launch Readiness','5,2']],9.5,10.5));
}

root.RadarCharts={formatCompactUsd,renderInlineBulletSvg,renderWaterfallBridgeSvg,renderLogRegressionScatterSvg,renderCapitalFrontierSvg,renderAgeSurvivalCurveSvg};
})(typeof globalThis!=='undefined'?globalThis:this);
