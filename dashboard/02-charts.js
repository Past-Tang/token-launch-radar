// MERIDIAN v7 — Four Bespoke Zero-Dependency Inline SVG Charts + Board Bullet Bars
(function(root){
'use strict';
const {max,min,log10,exp,log,abs}=Math,N='#0f1e36',E='#0e7c66',R='#b83a3a',I='#24344c',G='#ebe6dc',A='#b7791f',W='#fff',M='#526072',S='#335275';
const cl=v=>v<0?0:v>1?1:v,f0=v=>v.toFixed(0),f1=v=>v.toFixed(1),f2=v=>v.toFixed(2),lg=(v,f=1)=>log10(max(v||f,f));
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const stA=(s,w=1,d)=>s?` stroke="${s}"${w!==1?` stroke-width="${w}"`:''}${d?` stroke-dasharray="${d}"`:''}`:'';
const line=(x1,y1,x2,y2,s,w=1,d)=>`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"${stA(s,w,d)}/>`;
const text=(x,y,s,a,z=10.5,f=M,w=500)=>`<text x="${f1(x)}" y="${f1(y)}" text-anchor="${a==='s'?'start':a==='e'?'end':'middle'}" font-size="${z}"${w!==500?` font-weight="${w}"`:''} fill="${f}">${esc(s)}</text>`;
const rect=(x,y,w,h,f,o=1,s,r=3,sw=1)=>`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"${r?` rx="${r}"`:''} fill="${f}"${o!==1?` fill-opacity="${o}"`:''}${stA(s,sw)}/>`;
const dot=(x,y,r,f,o=1,s,sw=1)=>`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${f}"${o!==1?` fill-opacity="${o}"`:''}${stA(s,sw)}/>`;
const svg=(w,h,l,b)=>`<svg class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${l}">${b}</svg>`;
const axisY=(x,y,s)=>`<text x="${x}" y="${f1(y)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${I}" transform="rotate(-90 ${x} ${f1(y)})">${esc(s)}</text>`;
const leg=(its,y,z=9.8)=>its.map(([k,x,c,l,d])=>(k==='l'?line(x,y,x+14,y,c,2,d):k==='r'?rect(x,y-4,10,8,c,.22,c,1):k==='o'?dot(x+4,y,3.3,'none',1,c,1.6):dot(x+4,y,3.3,c))+text(x+(k==='l'?18:k==='r'?14:11),y+3.3,l,'s',z,I)).join('');

function formatCompactUsd(v){
  if(v==null||!Number.isFinite(v))return '—';
  const s=v<0?'-':'',a=abs(v);
  return a>=1e9?`${s}$${(a/1e9).toFixed(a>=1e10?1:2)}B`:a>=1e6?`${s}$${(a/1e6).toFixed(a>=1e8?0:1)}M`:a>=1e3?`${s}$${(a/1e3).toFixed(a>=1e5?0:1)}K`:`${s}$${f0(a)}`;
}
const u=formatCompactUsd;

function renderInlineBulletSvg(r,lo,hi){
  const mx=v=>6+cl((lg(v,1e3)-lo)/max(.5,hi-lo))*92,x25=mx(r.val_p25),tn=r.farm.verdict==='Prime Farm'||r.farm.verdict==='Farm'?E:S;
  return `<svg class="inline-bullet" viewBox="0 0 104 18" width="104" height="18">${line(6,9,98,9,'#e2ddd3',1.5)+line(mx(r.val_p10),9,mx(r.val_p90),9,'#b4bfcc',2)+rect(x25,5.5,max(3,mx(r.val_p75)-x25),7,tn,.34,tn,2)+dot(mx(r.implied_value_usd),9,3.1,N,1,'#f7f5f0')}</svg>`;
}

function renderWaterfallBridgeSvg(r){
  const a=r.anchor_usd,s1=a*r.size_mult,s2=s1*r.sector_mult,s3=s2*r.flow_mult,s4=s3*r.readiness_24m,ev=r.implied_value_usd,ind=r.independence_factor,col=m=>m>=1?E:R;
  const st=[['$50M Anchor',a,0,u(a),'#4a6482'],['Size Curve',s1,a,`×${f2(r.size_mult)}`,col(r.size_mult)],['Sector EB',s2,s1,`×${f2(r.sector_mult)}`,col(r.sector_mult)],['7d Flow',s3,s2,`×${f2(r.flow_mult)}`,col(r.flow_mult)],['24m Ready',s4,s3,`×${f2(r.readiness_24m)}`,A],[ind<1?'Indep. EV':'Implied EV',ev,0,ind<1?`×${f2(ind)}→${u(ev)}`:u(ev),N]];
  const pk=max(...st.map(x=>x[1]),ev)*1.18,my=v=>22+106*(1-cl(v/max(pk,1))),cw=562/6;
  let b='';
  for(let k=0;k<=3;k++)b+=line(14,22+(106*k)/3,576,22+(106*k)/3,'#e6e1d6',1,k<3&&'3,3');
  st.forEach(([l,v,pr,t,fl],i)=>{
    const cx=14+cw*i+cw/2,x=cx-29,yE=my(v),yB=i===0||i===5?my(0):my(pr),yT=min(yE,yB),h=max(5,abs(yB-yE));
    if(i>0)b+=line(cx-cw+29,my(i===5?s4:pr),x,my(i===5?s4:pr),'#9ca6b2',1,'2,2');
    b+=rect(x,yT,58,h,fl,i===5?.95:.85)+text(cx,max(13,yT-5),t,0,11,fl,700)+text(cx,146,l,0,11,I,i===5?700:600);
    if(i>0&&i<5)b+=text(cx,h>=16?yT+h/2+3.5:min(126,yT+h+11),u(v),0,9.5,h>=16?W:M,600);
  });
  return svg(590,154,'Valuation waterfall',b);
}

function renderLogRegressionScatterSvg(comps,s1,r){
  const mx=t=>52+cl((lg(t,1e6)-6.55)/3.7)*522,my=m=>22+(1-cl((lg(m,1e5)-5.4)/4.8))*128;
  const pr=t=>exp(s1.beta0+s1.beta1*log(max(t,1)/50e6)),x0=10**6.55,x1=10**10.25,y0=pr(x0),y1=pr(x1);
  const poly=[[x0,y0*exp(s1.q75)],[x1,y1*exp(s1.q75)],[x1,y1*exp(s1.q25)],[x0,y0*exp(s1.q25)]].map(([a,b])=>`${f1(mx(a))},${f1(my(b))}`).join(' ');
  let b='',same=[];
  [1e7,5e7,2.5e8,1e9,5e9].forEach(t=>{b+=line(mx(t),22,mx(t),150,G)+text(mx(t),162,u(t),0,10);});
  [1e6,1e7,1e8,1e9,1e10].forEach(m=>{b+=line(52,my(m),574,my(m),G)+text(46,my(m)+3.5,u(m),'e',10);});
  b+=`<polygon points="${poly}" fill="${E}" fill-opacity=".11"/>${line(mx(x0),my(.25*x0),mx(x1),my(.25*x1),R,1.2,'4,3')+line(mx(x0),my(y0),mx(x1),my(y1),N,2)}`;
  comps.forEach(c=>{if(r&&c.category===r.category)same.push(c);else b+=dot(mx(c.tvl_usd),my(c.mcap_usd),2.8,'#7c8b9c',.48);});
  same.forEach(c=>{b+=dot(mx(c.tvl_usd),my(c.mcap_usd),4,E,1,W);});
  if(r){
    const sx=mx(r.tvl_usd),syB=my(r.base_value_usd),syE=my(r.implied_value_usd),rt=sx<390;
    const lb=`${r.name} (${u(r.implied_value_usd)})`,bw=lb.length*5.8+12,bx=rt?sx+10:sx-10-bw,by=min(132,max(26,syE+6));
    b+=line(sx,syB,sx,syE,A,1.5,'2,2')+dot(sx,syB,4,'none',1,A,1.6)+dot(sx,syE,5.4,R,1,W,1.6)+line(sx+(rt?4:-4),syE+3,rt?bx:bx+bw,by+7.5,R,.8)+rect(bx,by,bw,15,'#fffdf9',.94,R,3,.8)+text(bx+bw/2,by+11,lb,0,10,R,700);
  }
  return svg(590,180,'Huber log-log regression',b+text(313,176,'Protocol TVL (log scale, USD)',0,10.5,I,600)+axisY(12,86,'Market Cap')+leg([['l',48,N,`Huber TVL^${f2(s1.beta1)}`],['r',142,E,'P25–P75'],['d',202,E,`${r?r.category:'Sector'} Comps`],['l',288,R,'0.25× TVL','3,2'],['o',366,A,'Base (Pre-Ready)'],['d',472,R,'Implied EV']],11,9.6));
}

function renderCapitalFrontierSvg(rows,hiSlug){
  const tvls=rows.map(r=>lg(r.tvl_usd,5e6)),hrs=rows.map(r=>r.farm.netHr);
  const loX=min(7.6,...tvls)-.08,hiX=max(8.64,...tvls)+.08,loY=min(16,...hrs)-2,hiY=max(67,...hrs)+8;
  const mx=t=>54+cl((lg(t,5e6)-loX)/max(.3,hiX-loX))*1284,my=v=>18+(1-cl((v-loY)/max(10,hiY-loY)))*140,yH=my(27),xS=mx(min(360e6,10**hiX));
  let b=rect(54,18,max(0,xS-54),max(0,yH-18),E,.07)+text(64,31,'SWEET SPOT FRONTIER (High Net $/hr · Low TVL Dilution)','s',10.5,E,700);
  [20,35,50,65].filter(v=>v>=loY&&v<=hiY).forEach(v=>{b+=line(54,my(v),1338,my(v),G)+text(46,my(v)+3.5,`$${v}/h`,'e');});
  [5e7,7.5e7,1e8,1.5e8,2.5e8,4e8].filter(v=>log10(v)>=loX&&log10(v)<=hiX).forEach(v=>{b+=line(mx(v),18,mx(v),158,G)+text(mx(v),171,u(v));});
  if(27>=loY&&27<=hiY)b+=line(54,yH,1338,yH,E,1.3,'4,3')+text(1334,yH+12,'$27/hr Institutional Hurdle','e',10,E,600);
  const pts=rows.slice().sort((a,c)=>c.farm.netHr-a.farm.netHr).map(row=>({row,cx:mx(row.tvl_usd),cy:my(row.farm.netHr),r:max(5.5,min(12.5,3.6+lg(row.implied_value_usd/1e6)*6.2))}));
  const pl=[{l:60,r:395,t:19,b:36},{l:54,r:1338,t:yH-7,b:yH+7},{l:1175,r:1338,t:yH,b:yH+18},...pts.map(p=>({l:p.cx-p.r-3,r:p.cx+p.r+3,t:p.cy-p.r-2,b:p.cy+p.r+2}))];
  pts.forEach(({row,cx,cy,r})=>{const v=row.farm.verdict,hi=row.slug===hiSlug;b+=dot(cx,cy,r,v==='Prime Farm'?E:v==='Farm'?'#2c698d':A,hi?.94:.78,hi?N:W,hi?2.2:1.4);});
  pts.forEach(({row,cx,cy,r})=>{
    const pr=row.farm.verdict==='Prime Farm',hi=row.slug===hiSlug,lb=`${row.name} ($${f0(row.farm.netHr)}/h)`,tw=lb.length*5.9;
    const os=[[r+8,3.5,'s'],[-r-8,3.5,'e'],[0,-r-7],[0,r+14],...[[10,-12],[10,16],[24,-22],[24,25]].flatMap(([x,y])=>[[r+x,y,'s'],[-r-x,y,'e']])];
    os.splice(8,0,[0,-r-24],[0,r+27]);
    for(const[dx,dy,an]of os){
      const lx=cx+dx,ly=cy+dy,l=an==='s'?lx:an==='e'?lx-tw:lx-tw/2,rt=l+tw;
      if(l<56||rt>1336||ly<29||ly>154||pl.some(o=>!(rt<o.l-3||l>o.r+3||ly+2<o.t-2||ly-10>o.b+2)))continue;
      pl.push({l,r:rt,t:ly-10,b:ly+2});
      if(abs(dx)>r+14||abs(dy)>r+16)b+=line(cx,cy,an==='s'?l-2:an==='e'?rt+2:lx,ly-3,'#94a3b8',.9);
      b+=text(lx,ly,lb,an,10.5,hi?N:I,hi||pr?700:600);break;
    }
  });
  return svg(1360,188,'Capital efficiency frontier',b+text(696,184,'Protocol TVL Dilution Axis (log scale, USD) · Bubble Area = Implied Launch Value',0,10.5,I,600)+axisY(14,88,'Net $/hr'));
}

function renderAgeSurvivalCurveSvg(surv){
  const ch=surv.ageCohorts||[],cw=550/max(1,ch.length),bw=min(44,cw*.56),my=v=>24+(1-cl(v))*124;
  let b='',cdf=[],rdy=[];
  [0,.25,.5,.75,1].forEach(t=>{b+=line(44,my(t),594,my(t),G)+text(38,my(t)+3.5,`${f0(t*100)}%`,'e',10);});
  ch.forEach((c,i)=>{
    const cx=44+cw*i+cw/2,yB=my(c.empiricalRate);
    b+=rect(cx-bw/2,yB,bw,max(2,148-yB),S,.22,S)+text(cx,142,`${f0(c.empiricalRate*100)}%`,0,10,I,700)+text(cx,161,c.label,0,10.2,I,600)+text(cx,173,`n=${c.count}`,0,9.5,'#637083');
    cdf.push(`${f1(cx)},${f1(my(c.fittedNow))}`);rdy.push(`${f1(cx)},${f1(my(c.curveReadiness))}`);
  });
  if(cdf.length>1)b+=`<polyline points="${cdf.join(' ')}" fill="none" stroke="${N}" stroke-width="2.2"/><polyline points="${rdy.join(' ')}" fill="none" stroke="${E}" stroke-width="2.4" stroke-dasharray="6,3"/>`;
  ch.forEach((c,i)=>{const cx=44+cw*i+cw/2;b+=dot(cx,my(c.fittedNow),3.4,N)+dot(cx,my(c.curveReadiness),3.8,E,1,W,1.2);});
  return svg(610,180,'Age cohort token rate and 24m readiness',b+leg([['r',44,S,'Empirical Token Rate'],['l',190,N,'Fitted CDF F(age)'],['l',334,E,'24m Launch Readiness','5,2']],9.5,10.5));
}

root.RadarCharts={formatCompactUsd,renderInlineBulletSvg,renderWaterfallBridgeSvg,renderLogRegressionScatterSvg,renderCapitalFrontierSvg,renderAgeSurvivalCurveSvg};
})(typeof globalThis!=='undefined'?globalThis:this);
