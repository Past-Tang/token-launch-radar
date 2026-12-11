(function(root){
'use strict';
const {max,min,log10,exp,log,abs,ceil}=Math,N='#0f1e36',E='#0e7c66',R='#b83a3a',I='#24344c',G='#ebe6dc',A='#b7791f',W='#fff',M='#526072',S='#335275';
const cl=v=>v<0?0:v>1?1:v,f0=v=>v.toFixed(0),f1=v=>v.toFixed(1),f2=v=>v.toFixed(2),lg=(v,f=1)=>log10(max(v||f,f)),mp=(a,fn)=>a.map(fn).join(''),pt=(x,y)=>`${f1(x)},${f1(y)}`;
const esc=s=>String(s??'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const sA=(s,w=1,d)=>s?` stroke="${s}"${w!==1?` stroke-width="${w}"`:''}${d?` stroke-dasharray="${d}"`:''}`:'';
const ln=(x1,y1,x2,y2,s,w=1,d)=>`<line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}"${sA(s,w,d)}/>`;
const tx=(x,y,s,a,z=10.5,f=M,w=500)=>`<text x="${f1(x)}" y="${f1(y)}" text-anchor="${a==='s'?'start':a==='e'?'end':'middle'}" font-size="${z}"${w!==500?` font-weight="${w}"`:''} fill="${f}">${esc(s)}</text>`;
const rc=(x,y,w,h,f,o=1,s,r=3,sw=1)=>`<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"${r?` rx="${r}"`:''} fill="${f}"${o!==1?` fill-opacity="${o}"`:''}${sA(s,sw)}/>`;
const dt=(x,y,r,f,o=1,s,sw=1)=>`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${f}"${o!==1?` fill-opacity="${o}"`:''}${sA(s,sw)}/>`;
const pln=(p,s,w,d)=>`<polyline points="${p.join(' ')}" fill="none"${sA(s,w,d)}/>`,svg=(w,h,b)=>`<svg class="cv" viewBox="0 0 ${w} ${h}" role="img">${b}</svg>`;
const ay=(x,y,s)=>`<text x="${x}" y="${f1(y)}" text-anchor="middle" font-size="10.5" font-weight="600" fill="${I}" transform="rotate(-90 ${x} ${f1(y)})">${s}</text>`;
const leg=(its,y,z=9.8)=>mp(its,([k,x,c,l,d])=>(k==='l'?ln(x,y,x+14,y,c,2,d):k==='r'?rc(x,y-4,10,8,c,.22,c,1):k==='o'?dt(x+4,y,3.3,'none',1,c,1.6):dt(x+4,y,3.3,c))+tx(x+(k==='l'?18:k==='r'?14:11),y+3.3,l,'s',z,I));
function formatCompactUsd(v){
if(v==null||!Number.isFinite(v))return '—';
const s=v<0?'-':'',a=abs(v);
return a>=1e9?`${s}$${(a/1e9).toFixed(a>=1e10?1:2)}B`:a>=1e6?`${s}$${(a/1e6).toFixed(a>=1e8?0:1)}M`:a>=1e3?`${s}$${(a/1e3).toFixed(a>=1e5?0:1)}K`:`${s}$${f0(a)}`;
}
const u=formatCompactUsd;
function renderInlineBulletSvg(r,lo,hi){
const mx=v=>5+cl((lg(v,1e3)-lo)/max(.5,hi-lo))*74,x25=mx(r.val_p25),tn=r.farm.verdict==='Prime Farm'||r.farm.verdict==='Farm'?E:S;
return `<svg class="ib" viewBox="0 0 84 16" width="84" height="16">${ln(5,8,79,8,'#e2ddd3',1.5)+ln(mx(r.val_p10),8,mx(r.val_p90),8,'#b4bfcc',2)+rc(x25,4.5,max(3,mx(r.val_p75)-x25),7,tn,.34,tn,2)+dt(mx(r.implied_value_usd),8,2.9,N,1,'#f7f5f0')}</svg>`;
}
function renderWaterfallBridgeSvg(r){
const {anchor_usd:a,size_mult:sm,sector_mult:cm,flow_mult:fm,readiness_24m:rm,implied_value_usd:ev,independence_factor:ind}=r;
const s1=a*sm,s2=s1*cm,s3=s2*fm,s4=s3*rm,col=m=>m>=1?E:R;
const st=[['$50M Anchor',a,0,u(a),'#4a6482'],['Size Curve',s1,a,`×${f2(sm)}`,col(sm)],['Sector EB',s2,s1,`×${f2(cm)}`,col(cm)],['7d Flow',s3,s2,`×${f2(fm)}`,col(fm)],['24m Ready',s4,s3,`×${f2(rm)}`,A],[ind<1?'Indep. EV':'Implied EV',ev,0,ind<1?`×${f2(ind)}→${u(ev)}`:u(ev),N]];
const pk=max(...st.map(x=>x[1]),ev)*1.18,my=v=>22+106*(1-cl(v/max(pk,1))),cw=562/6;
return svg(590,154,mp([0,1,2,3],k=>{const y=22+(106*k)/3;return ln(14,y,576,y,'#e6e1d6',1,k<3&&'3,3');})+mp(st,([l,v,pr,t,fl],i)=>{
const cx=14+cw*i+cw/2,x=cx-29,yE=my(v),yB=i===0||i===5?my(0):my(pr),yp=my(i===5?s4:pr),yT=min(yE,yB),h=max(5,abs(yB-yE));
return(i?ln(cx-cw+29,yp,x,yp,'#9ca6b2',1,'2,2'):'')+rc(x,yT,58,h,fl,i===5?.95:.85)+tx(cx,max(13,yT-5),t,0,11,fl,700)+tx(cx,146,l,0,11,I,i===5?700:600)+(i>0&&i<5?tx(cx,h>=16?yT+h/2+3.5:min(126,yT+h+11),u(v),0,9.5,h>=16?W:M,600):'');
}));
}
function renderLogRegressionScatterSvg(comps,s1,r){
const mx=t=>52+cl((lg(t,1e6)-6.55)/3.7)*522,my=m=>22+(1-cl((lg(m,1e5)-5.4)/4.8))*128,pr=t=>exp(s1.beta0+s1.beta1*log(max(t,1)/50e6));
const x0=10**6.55,x1=10**10.25,X0=mx(x0),X1=mx(x1),y0=pr(x0),y1=pr(x1),poly=[[X0,y0*exp(s1.q75)],[X1,y1*exp(s1.q75)],[X1,y1*exp(s1.q25)],[X0,y0*exp(s1.q25)]].map(([a,b])=>pt(a,my(b))).join(' ');
let b=mp([1e7,5e7,2.5e8,1e9,5e9],t=>{const x=mx(t);return ln(x,22,x,150,G)+tx(x,162,u(t),0,10);})+mp([1e6,1e7,1e8,1e9,1e10],m=>{const y=my(m);return ln(52,y,574,y,G)+tx(46,y+3.5,u(m),'e',10);})+`<polygon points="${poly}" fill="${E}" fill-opacity=".11"/>${ln(X0,my(.25*x0),X1,my(.25*x1),R,1.2,'4,3')+ln(X0,my(y0),X1,my(y1),N,2)}`;
let same='';comps.forEach(c=>{const x=mx(c.tvl_usd),y=my(c.mcap_usd);if(r&&c.category===r.category)same+=dt(x,y,4,E,1,W);else b+=dt(x,y,2.8,'#7c8b9c',.48);});b+=same;
if(r){
const sx=mx(r.tvl_usd),syB=my(r.base_value_usd),syE=my(r.implied_value_usd),rt=sx<390,lb=`${r.name} (${u(r.implied_value_usd)})`,bw=lb.length*5.8+12,bx=rt?sx+10:sx-10-bw,by=min(132,max(26,syE+6));
b+=ln(sx,syB,sx,syE,A,1.5,'2,2')+dt(sx,syB,4,'none',1,A,1.6)+dt(sx,syE,5.4,R,1,W,1.6)+ln(sx+(rt?4:-4),syE+3,rt?bx:bx+bw,by+7.5,R,.8)+rc(bx,by,bw,15,'#fffdf9',.94,R,3,.8)+tx(bx+bw/2,by+11,lb,0,10,R,700);
}
return svg(590,180,b+tx(313,176,'Protocol TVL (log scale, USD)',0,10.5,I,600)+ay(12,86,'Market Cap')+leg([['l',48,N,`Huber TVL^${f2(s1.beta1)}`],['r',142,E,'P25–P75'],['d',202,E,`${r?r.category:'Sector'} Comps`],['l',288,R,'0.25× TVL','3,2'],['o',366,A,'Base (Pre-Ready)'],['d',472,R,'Implied EV']],11,9.6));
}
function renderCapitalFrontierSvg(rows,hiSlug){
const tvls=rows.map(r=>lg(r.tvl_usd,5e6)),hrs=rows.map(r=>r.farm.netHr);
const loX=min(7.62,...tvls)-.07,hiX=max(8.56,...tvls)+.07,loY=min(5,...hrs)-2,hiY=max(29,...hrs)+4;
const mx=t=>54+cl((lg(t,5e6)-loX)/max(.3,hiX-loX))*1284,my=v=>18+(1-cl((v-loY)/max(10,hiY-loY)))*122,yF=my(10),yH=my(27),xS=mx(min(360e6,10**hiX));
let b=rc(54,18,max(0,xS-54),max(0,yF-18),E,.06)+tx(54,12,'SWEET SPOT FRONTIER (High Net $/hr · Low Breakeven Pool & TVL Dilution)','s',10.2,E,700),dB='',tB='';
const step=hiY-loY>35?15:5;
for(let v=ceil(loY/step)*step;v<=hiY;v+=step){const y=my(v);b+=ln(54,y,1338,y,G)+tx(46,y+3.5,`$${v}/h`,'e');}
b+=mp([5e7,7.5e7,1e8,1.5e8,2.5e8,4e8].filter(v=>log10(v)>=loX&&log10(v)<=hiX),v=>{const x=mx(v);return ln(x,18,x,140,G)+tx(x,153,u(v));});
if(10>=loY&&10<=hiY)b+=ln(54,yF,1338,yF,E,1.3,'4,3')+tx(1334,yF+11,'$10/hr Farm Threshold (10% Pool)','e',9.8,E,600);
if(27>=loY&&27<=hiY)b+=ln(54,yH,1338,yH,A,1.2,'3,3')+tx(1334,yH-4,'$27/hr Institutional Hurdle','e',9.8,A,600);
const pts=rows.slice().sort((a,c)=>c.farm.netHr-a.farm.netHr).map(row=>({row,cx:mx(row.tvl_usd),cy:my(row.farm.netHr),r:max(5.5,min(12.5,3.6+lg(row.implied_value_usd/1e6)*6.2))}));
const pl=[[54,1338,yF-6,yF+6],[1130,1338,yF,yF+16],[54,1338,yH-6,yH+6],[1165,1338,yH-15,yH+2],...pts.map(p=>[p.cx-p.r-3,p.cx+p.r+3,p.cy-p.r-2,p.cy+p.r+2])];
pts.forEach(({row,cx,cy,r})=>{
const f=row.farm,v=f.verdict,pr=v==='Prime Farm',hi=row.slug===hiSlug,lb=`${row.name} ($${f0(f.netHr)}/h · ${f1(f.bePoolPct)}%)`,tw=lb.length*5.4;
dB+=dt(cx,cy,r,pr?E:v==='Farm'?'#2c698d':A,hi?.94:.78,hi?N:W,hi?2.2:1.4);
const os=[[r+8,3.5,'s'],[-r-8,3.5,'e'],[0,-r-7],[0,r+14],[0,-r-24],[0,r+27],[0,-r-36],[0,r+38],...[[10,-12],[10,16],[22,-22],[22,25],[34,-28],[34,30],[48,-32],[48,34],[66,-16],[66,22],[28,42]].flatMap(([x,y])=>[[r+x,y,'s'],[-r-x,y,'e']])];
for(const[dx,dy,an]of os){
const lx=cx+dx,ly=cy+dy,l=an==='s'?lx:an==='e'?lx-tw:lx-tw/2,rt=l+tw;
if(l<56||rt>1336||ly<25||ly>139||pl.some(o=>!(rt<o[0]-3||l>o[1]+3||ly+2<o[2]-2||ly-10>o[3]+2)))continue;
pl.push([l,rt,ly-10,ly+2]);
if(abs(dx)>r+13||abs(dy)>r+15)tB+=ln(cx,cy,an==='s'?l-2:an==='e'?rt+2:lx,ly-3,'#94a3b8',.9);
tB+=tx(lx,ly,lb,an,10,hi?N:I,hi||pr?700:600);break;
}
});
return svg(1360,168,b+dB+tB+tx(696,164,'Protocol TVL Dilution Axis (log scale, USD) · Bubble Area = Implied EV · Label = Net $/hr · Breakeven Pool %',0,10.2,I,600)+ay(14,78,'Net $/hr'));
}
function renderAgeSurvivalCurveSvg(surv){
const ch=surv.ageCohorts||[],cw=550/max(1,ch.length),bw=min(44,cw*.56),my=v=>24+(1-cl(v))*124,cdf=[],rdy=[];
let dB='',b=mp([0,.25,.5,.75,1],t=>{const y=my(t);return ln(44,y,594,y,G)+tx(38,y+3.5,`${f0(t*100)}%`,'e',10);})+mp(ch,(c,i)=>{
const cx=44+cw*i+cw/2,yB=my(c.empiricalRate),yF=my(c.fittedNow),yR=my(c.curveReadiness);
cdf.push(pt(cx,yF));rdy.push(pt(cx,yR));dB+=dt(cx,yF,3.4,N)+dt(cx,yR,3.8,E,1,W,1.2);
return rc(cx-bw/2,yB,bw,max(2,148-yB),S,.22,S)+tx(cx,142,`${f0(c.empiricalRate*100)}%`,0,10,I,700)+tx(cx,161,c.label,0,10.2,I,600)+tx(cx,173,`n=${c.count}`,0,9.5,'#637083');
});
return svg(610,180,b+(cdf.length>1?pln(cdf,N,2.2)+pln(rdy,E,2.4,'6,3'):'')+dB+leg([['r',44,S,'Empirical Token Rate'],['l',190,N,'Fitted CDF F(age)'],['l',334,E,'24m Launch Readiness','5,2']],9.5,10.5));
}
root.RadarCharts={esc,formatCompactUsd,renderInlineBulletSvg,renderWaterfallBridgeSvg,renderLogRegressionScatterSvg,renderCapitalFrontierSvg,renderAgeSurvivalCurveSvg};
})(typeof globalThis!=='undefined'?globalThis:this);
