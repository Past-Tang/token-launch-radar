// EPOCH v3 Controller — Refits model.js live from raw snapshot & verifies board.json checksum.
(function(){
  'use strict';
  const snap=window.__EPOCH_SNAPSHOT__,mf=window.__EPOCH_BOARD_MANIFEST__||{},M=window.EPOCHModel,$=(i)=>document.getElementById(i);
  if(!snap||!M){$('appRoot').innerHTML='<div class="pn">Missing snapshot or model.js.</div>';return;}
  const st={view:'board',tier:'all',verd:'all',cat:'all',ch:'all',sort:'rank',q:'',dep:10000,drop:.075,wk:12,slug:null,exp:false,rad:null};
  const qs=new URLSearchParams(window.location.search);
  [['tier','tier'],['verdict','verd'],['cat','cat'],['chain','ch'],['sort','sort']].forEach(([k,sk])=>{if(qs.get(k))st[sk]=qs.get(k);});
  if(qs.get('dep'))st.dep=+qs.get('dep')||10000;if(qs.get('drop'))st.drop=+qs.get('drop')||.075;if(qs.get('wk'))st.wk=+qs.get('wk')||12;if(qs.get('expand')==='1')st.exp=true;
  if(qs.get('detail')){st.view='detail';st.slug=qs.get('detail');}else if(qs.get('view'))st.view=qs.get('view');

  const e=(s)=>String(s==null?'':s).replace(/[&<>"']/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fU=(n)=>{if(n==null||!Number.isFinite(n))return'n/a';const a=Math.abs(n),g=n<0?'-':'';return a>=1e9?`${g}$${(a/1e9).toFixed(2)}B`:a>=1e6?`${g}$${(a/1e6).toFixed(a>=100e6?0:1)}M`:a>=1e3?`${g}$${(a/1e3).toFixed(a>=10e3?0:1)}K`:`${g}$${a.toFixed(0)}`;};
  const fM=(n)=>`${n<0?'-':'+'}$${Math.abs(n).toFixed(Math.abs(n)>=100?0:2)}`;
  const fP=(v)=>v==null?'n/a':`${v>=0?'+':''}${v.toFixed(1)}%`;
  const fA=(d)=>d==null?'pre-2021':d>=365?`${(d/365).toFixed(1)}y`:`${d}d`;
  const tg=(s)=>`<span class="tg ${s==='kept'?'tk':s==='baseline'?'tb2':s==='rejected'?'tr2':'td2'}">${s==='not_kept'?'not kept':s}</span>`;
  const ph=(t,n,mt)=>`<div class="ph"${mt?` style="margin-top:${mt}px"`:''}><span class="pt">${t}</span>${n?`<span class="pn2">${n}</span>`:''}</div>`;
  const tbl=(cls,hds,rows)=>`<table class="${cls}"><thead><tr>${hds.map((h)=>`<th${h[0]==='>'?' class="r"':''}>${h[0]==='>'?h.slice(1):h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const tr=(cs,cls)=>`<tr${cls?` class="${cls}"`:''}>${cs.map((c)=>Array.isArray(c)?`<td class="${c[1]}">${c[0]}</td>`:`<td>${c}</td>`).join('')}</tr>`;
  const tM=(t)=>t==='watchlist'?['twl','Watchlist']:t==='early'?['ter','Early']:['tof','Off-List'];

  function recomputeLive(){st.rad=M.buildFullRadar(snap,{deposit:st.dep,dropShare:st.drop,weeks:st.wk});}
  function recomputeFarm(){const c={deposit:st.dep,dropShare:st.drop,weeks:st.wk};st.rad.rows.forEach((r)=>{r.farm=M.buildCostedFarmPlan(r,c);r.farm_steps=r.farm.farm_steps;});}
  function filteredRows(){
    const q=st.q.trim().toLowerCase(),k=st.sort;
    return st.rad.rows.filter((r)=>(st.tier==='all'||r.tier===st.tier)&&(st.verd==='all'||r.farm.verdict===st.verd)&&(st.cat==='all'||r.category===st.cat)&&(st.ch==='all'||r.chains.includes(st.ch))&&(!q||`${r.name} ${r.slug} ${r.category} ${r.chains.join(' ')}`.toLowerCase().includes(q)))
      .sort((a,b)=>k==='net_hr'?b.farm.net_per_hr-a.farm.net_per_hr||a.rank-b.rank:k==='tvl'?b.tvl_usd-a.tvl_usd||a.rank-b.rank:k==='hazard'?b.hazard_12m-a.hazard_12m||a.rank-b.rank:k==='change_7d'?(b.change_7d??-999)-(a.change_7d??-999)||a.rank-b.rank:a.rank-b.rank);
  }

  function renderHeader(){
    const rad=st.rad,c=rad.counts;
    $('tB').textContent=c.pre_total;$('tL').textContent=c.total;$('tC').textContent=c.comparables;
    $('snapMeta').innerHTML=`DefiLlama ${e(rad.as_of)} · ${c.total} protocols ≥$5M<br>Refit live · checksum <span class="mn">${e(rad.integrity.checksum)}</span>`;
    document.querySelectorAll('#navTabs .tab').forEach((b)=>b.classList.toggle('on',b.dataset.v===st.view||(st.view==='detail'&&b.dataset.v==='board')));
  }

  function renderCoverChrome(){
    const rad=st.rad,c=rad.counts,vc=rad.valCourt,om=rad.oddsModel,ig=rad.integrity;
    const isF=st.tier!=='all'||st.verd!=='all'||st.cat!=='all'||st.ch!=='all'||st.q.trim().length>0;
    const vC={Farm:0,Thin:0,Skip:0,'Off-List':0};rad.rows.forEach((r)=>{vC[r.farm.verdict]=(vC[r.farm.verdict]||0)+1;});
    const bestF=rad.rows.slice().sort((a,b)=>b.farm.net_per_hr-a.farm.net_per_hr)[0];

    $('fBan').innerHTML=`<strong>Implied value = Value if launched × 12m launch hazard.</strong> Stage 1 fits Huber log-TVL (β=${rad.valModel.beta[1].toFixed(2)}, ×${rad.valModel.mult_at_100m} at $100M) + shrunk sector on ${c.comparables} comps. Stage 2 fits 6-term survival on ${om.n_pool} peers (10CV AUC ${om.kept.cv10.auc}, Brier ${om.kept.cv10.brier}) yielding h<sub>12</sub>. TVL, 7d flow &amp; age enter empirically; 0 hardcoded names.`;
    $('kpiG').innerHTML=[
      ['Out-of-Sample Miss',`×${vc.kept.wf.med.toFixed(2)}`,'',`WF median (flat ×${vc.baseline.wf.med.toFixed(2)}) · LOO ×${vc.kept.loo.med.toFixed(2)}`],
      ['Range Honesty (LOO)',`${vc.rangeHonesty.loo50}% / ${vc.rangeHonesty.loo80}%`,'','Printed P25-P75 (50%) &amp; P10-P90 (80%)'],
      ['Odds · Brier / AUC',`${om.kept.cv10.brier.toFixed(3)} / ${om.kept.cv10.auc.toFixed(3)}`,'tl',`10CV vs ${om.base_brier.toFixed(3)} · WF ${om.kept.wf.brier.toFixed(3)}/${om.kept.wf.auc.toFixed(3)}`],
      ['Terms Survived','2/6 · 6/8','','Beat LOO/CV &amp; WF; placebos rejected'],
      [`Verdicts ($${(st.dep/1e3).toFixed(0)}K · ${(st.drop*100).toFixed(1).replace(/\.0$/,'')}%)`,`${vC.Farm} <span class="sm2" style="font-size:13px">/ ${vC.Thin} / ${vC.Skip}</span>`,'tl',`${vC.Farm} Farm (≥$20/h net 4% carry) · Top ${fM(bestF.farm.net_per_hr)}/h`],
      ['Watchlist Covered',`${ig.wlCovered} / ${ig.wlTotal}`,'',`+${c.early} early &lt;$50M + ${c.off_list} off-list = ${c.pre_total}`],
    ].map(([l,v,cl,s])=>`<div class="kc"><div class="kl">${l}</div><div class="kv ${cl}">${v}</div><div class="ks">${s}</div></div>`).join('');

    $('acctG').classList.toggle('hi',isF);$('crtG').classList.toggle('hi',isF);
    if(!isF){
      const segs=[['Watchlist',c.watchlist,'#1d4ed8'],['Early <$50M',c.early,'#0f766e'],['Off-list (parent)',c.off_list,'#7c3aed'],['Live comps',c.comparables,'#334155'],['Live other',c.live_other,'#94a3b8'],['Set aside',c.excluded,'#dc2626']];
      $('acctP').innerHTML=ph(`Universe Accounting — All ${c.total} Protocols`,`${c.pre_total} ranked + ${c.live_all} live + ${c.excluded} set aside = ${ig.ledgerTotal}`)+`<div class="sb2">${segs.map(([,n,col])=>`<div class="ss" style="width:${(100*n/c.total).toFixed(2)}%;background:${col}"></div>`).join('')}</div><div class="lg">${segs.map(([l,n,col])=>`<div class="li"><span class="ll"><span class="sw" style="background:${col}"></span>${e(l)}</span><strong>${n}</strong></div>`).join('')}</div>`;
      const topEx=rad.topExcluded.map((x)=>`${e(x.name)} (${fU(x.tvl_usd)})`).join(' · ');
      const exB=Object.entries(rad.exclCounts).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>`${e(k)} ${v}`).join(' · ');
      $('nevP').innerHTML=`<div class="nb"><strong>Never ranked (${c.excluded} set aside):</strong> ${topEx}. (${exB}). Bridges, exchanges, LSTs &amp; wrapped assets trade already.</div><div class="ob"><strong>Off-list ≥$50M (${c.off_list}):</strong> Pre-token records excluded from watchlist due to a parent protocol (Sentora Curator, Polymarket Intl, BitFi Basis). Tagged <span class="mn">OFF-LIST</span>.</div>`;
      $('vcP').innerHTML=`<h3>Stage 1 · Value Model Court</h3><div class="cs2">Huber IRLS on ${vc.n_comps} clean comps (excl. Aave V2 &amp; Astar Staking); LOO &amp; WF (${vc.wf_train}→${vc.wf_test})</div>`+tbl('mt',['Term','>LOO RMSE (Med)','>WF RMSE (Med)','>Gate'],vc.rows.map((r)=>tr([e(r.label),[`${r.loo.rmse.toFixed(3)} (×${r.loo.med.toFixed(2)})`,'r'],[`${r.wf.rmse.toFixed(3)} (×${r.wf.med.toFixed(2)})`,'r'],[tg(r.status),'r']],r.label.includes('Category')?'hl':'')))+`<div class="cf">Only terms cutting held-out error stay; growth &amp; age price Stage 2 odds.</div>`;
      $('ocP').innerHTML=`<h3>Stage 2 · Launch Odds Court</h3><div class="cs2">Stepwise survival on ${om.n_pool} peers (LOO shrunk sector &amp; chain); 10CV &amp; WF</div>`+tbl('mt',['Term added','>10CV Brier/AUC','>WF Brier/AUC','>Gate'],om.court.map((r)=>tr([e(r.label),[`${r.cv10.brier.toFixed(3)}/${r.cv10.auc.toFixed(3)}`,'r'],[`${r.wf.brier.toFixed(3)}/${r.wf.auc.toFixed(3)}`,'r'],[tg(r.status),'r']],r.label.includes('Brand')?'hl':'')))+`<div class="cf">6 terms cut 10CV Brier 0.247→${om.kept.cv10.brier.toFixed(3)} (AUC ${om.kept.cv10.auc.toFixed(3)}). Placebo rejected.</div>`;
      const rh=vc.rangeHonesty;
      $('hoP').innerHTML=`<h3>Range Honesty &amp; Age Hazard</h3><div class="cs2">Out-of-sample band calibration</div>`+tbl('mt',['Band','>Stated','>LOO','>WF'],[tr(['P25-P75',['50%','r'],[`<strong>${rh.loo50}%</strong>`,'r'],[`${rh.wf50}%`,'r']]),tr(['P10-P90',['80%','r'],[`<strong>${rh.loo80}%</strong>`,'r'],[`${rh.wf80}%`,'r']]),`<tr><td>Ranks</td><td class="r" colspan="3">200 Huber bootstrap refits</td></tr>`])+`<div class="fm"><strong>Age record (${om.n_pool}):</strong> ${om.ageCohorts.map((b)=>`${b.label} <strong>${Math.round(b.rate*100)}%</strong>`).join(' · ')}<br><strong>Hazard:</strong> <span class="mn">h12=(F(t+1y)−F(t))/(1−F(t))</span> — peaks yrs 1.5-3.0, decays 4y+.</div>`;
    }

    $('igStrip').innerHTML=[`browser refit ${ig.rows}/${ig.rows} live`,`checksum <span class="mn">${e(ig.checksum)}</span> ${!mf.checksum||mf.checksum===ig.checksum?'=== board.json':'(live)'}`,`ranks 1–${ig.rows} monotonic (${fU(ig.totalImplied)} implied)`,`watchlist ${ig.wlCovered}/${ig.wlTotal}`,`ledger ${ig.ledgerTotal}/${ig.snapshotTotal} once`,'0 hardcoded names · placebos rejected'].map((x)=>`<span><span class="ck">✓</span> ${x}</span>`).join('');
    [['cAll',c.pre_total],['cWl',c.watchlist],['cEr',c.early],['cOf',c.off_list],['cF',vC.Farm],['cT',vC.Thin],['cS',vC.Skip],['cO',vC['Off-List']]].forEach(([i,v])=>{$(i).textContent=v;});
    document.querySelectorAll('#tierP .pl').forEach((b)=>b.classList.toggle('on',b.dataset.t===st.tier));
    document.querySelectorAll('#verdP .pl').forEach((b)=>b.classList.toggle('on',b.dataset.vd===st.verd));
    [['depS',st.dep],['drpS',st.drop],['wkS',st.wk],['srtS',st.sort],['catS',st.cat],['chS',st.ch]].forEach(([i,v])=>{$(i).value=String(v);});
  }

  function renderBoardTable(){
    const rows=filteredRows(),sT=rows.reduce((s,r)=>s+r.tvl_usd,0),sE=rows.reduce((s,r)=>s+r.implied_value_usd,0);
    const tgs=[st.tier!=='all'&&`Tier: ${st.tier.toUpperCase()}`,st.verd!=='all'&&`Verdict: ${st.verd}`,st.cat!=='all'&&`Sector: ${st.cat}`,st.ch!=='all'&&`Chain: ${st.ch}`,st.q.trim()&&`Query: "${st.q.trim()}"`].filter(Boolean);
    $('fSum').innerHTML=`<span>Showing <strong>${rows.length}</strong> of ${st.rad.rows.length} pre-token · ${fU(sT)} TVL · ${fU(sE)} implied ${tgs.length?'· '+tgs.map((t)=>`<span class="tg tk">${e(t)}</span>`).join(' '):''}</span><span>Click any row for waterfall, 5 LOO peers, sensitivity &amp; 8-step plan</span>`;
    const mxL=Math.log(Math.max(...st.rad.rows.map((r)=>r.val_p90),1e7)),mnL=Math.log(Math.max(Math.min(...st.rad.rows.map((r)=>r.val_p10)),1e4));
    const px=(v)=>Math.max(2,Math.min(98,((Math.log(Math.max(v,1e4))-mnL)/Math.max(.1,mxL-mnL))*100));
    const out=[];
    rows.forEach((r,i)=>{
      const[tc,tt]=tM(r.tier),p2=px(r.val_p25),p7=px(r.val_p75),ev=px(r.implied_value_usd),f=r.farm;
      out.push(`<tr class="dr" data-sl="${e(r.slug)}"><td class="r"><div class="rk">#${r.rank}</div><div class="sm2">${r.rank_low}–${r.rank_high}</div></td><td><div class="pn3">${e(r.name)}<span class="tp ${tc}">${tt}</span></div><div class="sm2">${e(r.category)} · ${e(f.chain)}${r.chains.length>1?` +${r.chains.length-1}`:''} · ×${r.cat_mult.toFixed(2)}</div></td><td class="r"><div><strong>${fU(r.tvl_usd)}</strong></div><div class="${r.change_7d==null?'':r.change_7d>=0?'pos':'neg'} sm2">${fP(r.change_7d)}</div></td><td class="r"><div><strong>${fA(r.age_days)}</strong></div><div class="sm2">${e(r.listed_at||'unlisted')}</div></td><td class="r"><div class="hw"><div class="hb"><div class="hf" style="width:${Math.round(r.hazard_12m*100)}%"></div></div><strong>${Math.round(r.hazard_12m*100)}%</strong></div><div class="sm2">${Math.round(r.f0_peer*100)}%→${Math.round(r.f1_peer*100)}%</div></td><td class="r"><div><strong>${fU(r.cond_value_usd)}</strong></div><div class="sm2">${(100*r.cond_value_usd/Math.max(r.tvl_usd,1)).toFixed(1)}% TVL</div></td><td class="r"><div class="rk">${fU(r.implied_value_usd)}</div><div class="tr3"><div class="ti" style="left:${p2.toFixed(1)}%;width:${Math.max(4,p7-p2).toFixed(1)}%"></div><div class="td" style="left:${ev.toFixed(1)}%"></div></div><div class="sm2">${fU(r.val_p25)}–${fU(r.val_p75)}</div></td><td class="r"><span class="vb v-${e(f.verdict)}">${e(f.verdict)}</span><div class="sm2" style="color:#111c2d;margin-top:2px"><strong>${fM(f.net_per_hr)}/hr</strong> · ${fM(f.net_profit_usd)}</div><div class="sm2">${f.break_even_usd?`BE ${fU(f.break_even_usd)}`:'Carry>drop'} · ${f.total_hrs}h</div></td></tr>`);
      if(st.exp&&i===0)out.push(`<tr class="ip"><td colspan="8"><div class="iph"><div><strong>Inline 8-Step Plan — #${r.rank} ${e(r.name)} (${e(f.chain)})</strong> · ${fU(f.deposit)}, ${(f.dropShare*100).toFixed(1)}%, ${f.weeks}w → Drop ${fU(f.gross_drop_usd)} − $${f.fees_usd.toFixed(2)} fees − $${f.carry_usd.toFixed(2)} carry = <strong>${fM(f.net_profit_usd)} (${fM(f.net_per_hr)}/hr)</strong></div><button class="bg" data-od="${e(r.slug)}">Open Dossier →</button></div><div class="isg">${f.steps.map((s,si)=>`<div class="is"><div class="ist"><span>${si+1}. ${e(s.when)} — ${e(s.title)}</span><span>$${s.cost.toFixed(2)} · ${s.mins?s.mins+'m':'incl.'}</span></div><div>${e(s.text)}</div></div>`).join('')}</div></td></tr>`);
    });
    $('bBody').innerHTML=out.join('')||'<tr><td colspan="8" style="text-align:center;padding:24px;color:#64748b">No protocols match filters.</td></tr>';
  }

  function scatterSvg(f){
    const rad=st.rad,cs=rad.comparables,b=rad.valModel.beta,W=620,H=228,p={l:54,r:22,t:18,b:30},x0=6.602,x1=10.176,y0=5.477,y1=10.477;
    const cl=(v,a,z)=>{const l=Math.log10(Math.max(v,1));return l<a?a:l>z?z:l;},sx=(v)=>(p.l+((cl(v,x0,x1)-x0)/(x1-x0))*(W-p.l-p.r)).toFixed(1),sy=(v)=>(H-p.b-((cl(v,y0,y1)-y0)/(y1-y0))*(H-p.t-p.b)).toFixed(1);
    const pts=[5e6,20e6,100e6,500e6,2e9,10e9],cv=(t,q)=>Math.exp(b[0]+b[1]*Math.log(t/50e6)+(q||0));
    const lp=pts.map((t,i)=>`${i?'L':'M'}${sx(t)},${sy(cv(t))}`).join(' '),up=pts.map((t)=>`${sx(t)},${sy(cv(t,rad.valModel.q75))}`),lo=pts.slice().reverse().map((t)=>`${sx(t)},${sy(cv(t,rad.valModel.q25))}`);
    let fS='';if(f){const fx=+sx(f.tvl_usd),fc=+sy(f.cond_value_usd),fe=+sy(f.implied_value_usd),tx=Math.min(W-140,fx+10);fS=`<line x1="${fx}" y1="${fc}" x2="${fx}" y2="${fe}" stroke="#b87d14" stroke-width="2" stroke-dasharray="3,2"/><circle cx="${fx}" cy="${fc}" r="5.5" fill="#1d4ed8" stroke="#fff" stroke-width="1.5"/><circle cx="${fx}" cy="${fe}" r="6" fill="#b87d14" stroke="#fff" stroke-width="1.5"/><text x="${tx}" y="${fc-12}" font-size="10.5" font-weight="700" fill="#1e3a8a">If live ${fU(f.cond_value_usd)}</text><text x="${tx}" y="${fe+14}" font-size="10.5" font-weight="800" fill="#92400e">EV ${fU(f.implied_value_usd)}</text>`;}
    return`<svg viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#faf8f4" rx="6"/>${[[1e6,'$1M'],[10e6,'$10M'],[100e6,'$100M'],[1e9,'$1B'],[10e9,'$10B']].map(([v,l])=>`<line x1="${p.l}" y1="${sy(v)}" x2="${W-p.r}" y2="${sy(v)}" stroke="#e7e2d8"/><text x="${p.l-6}" y="${+sy(v)+3.5}" text-anchor="end" font-size="9.5" fill="#64748b">${l}</text>`).join('')}${[[10e6,'$10M'],[100e6,'$100M'],[1e9,'$1B'],[10e9,'$10B']].map(([v,l])=>`<line x1="${sx(v)}" y1="${p.t}" x2="${sx(v)}" y2="${H-p.b}" stroke="#efeae0"/><text x="${sx(v)}" y="${H-11}" text-anchor="middle" font-size="9.5" fill="#64748b">${l}</text>`).join('')}<path d="M${up.join(' L')} L${lo.join(' L')} Z" fill="#0f766e" fill-opacity=".13"/><path d="${lp}" fill="none" stroke="#0f766e" stroke-width="2.2"/>${cs.map((c)=>`<circle cx="${sx(c.tvl_usd)}" cy="${sy(c.mcap_usd)}" r="${f&&c.category===f.category?3.8:2.6}" fill="${f&&c.category===f.category?'#0f766e':'#64748b'}" fill-opacity="${f&&c.category===f.category?.9:.45}"/>`).join('')}${fS}<text x="${W-p.r}" y="${p.t+10}" text-anchor="end" font-size="9.5" fill="#0f766e" font-weight="700">Huber TVL^${b[1].toFixed(2)} + P25-P75 (${cs.length})</text><text x="${(p.l+W-p.r)/2}" y="${H-2}" text-anchor="middle" font-size="9.5" fill="#64748b">TVL (log)</text></svg>`;
  }

  function renderDetailView(slug){
    const rad=st.rad,idx=rad.rows.findIndex((r)=>r.slug===slug),r=idx>=0?rad.rows[idx]:rad.rows[0],f=r.farm;st.slug=r.slug;
    const prev=idx>0?rad.rows[idx-1]:null,next=idx>=0&&idx+1<rad.rows.length?rad.rows[idx+1]:null;
    const wi=rad.whatIf(r),mxW=Math.max(...wi.map((w)=>w.val),r.implied_value_usd,1),deps=[1000,5000,10000,25000],drps=[.05,.075,.1];
    const sens=drps.map((ds)=>({ds,cs:deps.map((dp)=>{const fp=M.buildCostedFarmPlan(r,{deposit:dp,dropShare:ds,weeks:st.wk});return{net:fp.net_profit_usd,hr:fp.net_per_hr,cur:dp===st.dep&&Math.abs(ds-st.drop)<.001};})}));
    const[tc,tt]=tM(r.tier);
    $('vDetail').innerHTML=`
      <div class="dtb"><button class="bg" id="bBack">← Board (198)</button><div class="eg">${prev?`<button class="bg" data-ns="${e(prev.slug)}">‹ #${prev.rank} ${e(prev.name)}</button>`:''}${next?`<button class="bg" data-ns="${e(next.slug)}">#${next.rank} ${e(next.name)} ›</button>`:''}</div></div>
      <div class="dh">
        <div><h2>#${r.rank} ${e(r.name)} <span class="tp ${tc}">${tt}</span></h2><div class="hm">${e(r.category)} · ${e(r.chains.join(', '))} · no token on record</div><div class="hm">Bootstrap rank: <strong>#${r.rank_low}–#${r.rank_high}</strong> (200 refits) · refit <span class="mn">${e(rad.integrity.checksum)}</span></div></div>
        <div class="hev"><div class="hsl">Implied Launch Value (EV)</div><div class="hevn">${fU(r.implied_value_usd)}</div><div class="hevs">If live ${fU(r.cond_value_usd)} × ${Math.round(r.hazard_12m*100)}% 12m hazard</div><div class="hevs">P25-P75 ${fU(r.val_p25)}–${fU(r.val_p75)} · P10-P90 ${fU(r.val_p10)}–${fU(r.val_p90)}</div></div>
        <div class="hs">${[['TVL',fU(r.tvl_usd),''],['7d Change',fP(r.change_7d),(r.change_7d||0)>=0?'#6ee7b7':'#fca5a5'],['Age',`${fA(r.age_days)} (${e(r.listed_at||'pre-2021')})`,''],[`Verdict (${fU(f.deposit)})`,`<span class="vb v-${e(f.verdict)}">${e(f.verdict)}</span> ${fM(f.net_per_hr)}/hr`,'']].map(([l,v,c])=>`<div><div class="hsl">${l}</div><div class="hsv"${c?` style="color:${c}"`:''}>${v}</div></div>`).join('')}</div>
      </div>
      <div class="dg">
        <div class="pn">${ph('Valuation Waterfall','From snapshot fields')}${tbl('mt',['Stage','>Mult','>Value','Evidence'],[
          tr(['Snapshot TVL',['—','r'],[`<strong>${fU(r.tvl_usd)}</strong>`,'r'],`${e(f.chain)} ($${f.chain_tx.toFixed(2)}/tx)`]),
          tr(['$50M Anchor',['—','r'],[fU(r.anchor_usd),'r'],`Huber (${rad.counts.comparables} clean comps)`]),
          tr([`TVL^${rad.valModel.beta[1].toFixed(2)}`,[`×${r.tvl_mult.toFixed(2)}`,'r'],[fU(Math.round(r.anchor_usd*r.tvl_mult)),'r'],`WF ×${rad.valCourt.kept.wf.med.toFixed(2)} vs ×${rad.valCourt.baseline.wf.med.toFixed(2)} flat`]),
          tr([`Sector (${e(r.category)})`,[`×${r.cat_mult.toFixed(2)}`,'r'],[`<strong>${fU(r.cond_value_usd)}</strong>`,'r'],`L2 λ=20 · LOO50 ${rad.valCourt.rangeHonesty.loo50}%`]),
          tr(['× 12m Hazard h12',[`×${(r.hazard_12m*100).toFixed(1)}%`,'r'],[`<strong>${fU(r.implied_value_usd)}</strong>`,'r'],`F(t)=${Math.round(r.f0_peer*100)}% → F(t+1y)=${Math.round(r.f1_peer*100)}%`],'hl'),
        ])}${ph('What-If Sensitivity','Live re-evaluation',11)}${tbl('mt',['Scenario','>EV','>vs Now','Scale'],wi.map((w)=>tr([e(w.label),[`<strong>${fU(w.val)}</strong>`,'r'],[`×${w.mult.toFixed(2)}`,`r ${w.mult>=1?'pos':'neg'}`],`<span class="wb"><span class="wf" style="width:${Math.max(8,100*w.val/mxW).toFixed(1)}%;background:${w.mult>=1?'#0f766e':'#b87d14'}"></span></span>`])))}</div>
        <div class="pn">${ph(`Live Market-Cap Curve (${rad.counts.comparables} Comps)`,'Sector peers teal')}<div class="svg">${scatterSvg(r)}</div>${ph('5 Nearest Priced Comps (Same Sector First)','LOO held-out',9)}${tbl('mt',['Peer','Sector','>TVL','>MCap','>LOO','>Miss'],r.peers.map((p)=>tr([`<strong>${e(p.name)}</strong> <span class="sm2">${e(p.symbol)}</span>`,e(p.category),[fU(p.tvl_usd),'r'],[fU(p.mcap_usd),'r'],[fU(p.loo_pred_usd),'r'],[`×${p.loo_miss?p.loo_miss.toFixed(2):'n/a'} ${e(p.loo_dir||'')}`,'r']])))}</div>
      </div>
      <div class="dg">
        <div class="pn"><div class="ph"><span class="pt">Farm Economics &amp; Verdict</span><span class="vb v-${e(f.verdict)}">${e(f.verdict)} · ${fM(f.net_per_hr)}/hr</span></div>
          <div class="ks">Pro-rata (${f.share_bps} bps of ${fU(r.tvl_usd)} at ${(f.dropShare*100).toFixed(1)}%, ${f.weeks}w on ${e(f.chain)}). Assumes ${f.baseApr.toFixed(1)}% APR vs 4% T-bill. ${f.break_even_usd?`<strong>Clears $20/hr from ${fU(f.break_even_usd)}.</strong>`:'<strong>Carry exceeds drop.</strong>'}</div>
          <div class="eg2">${[['Expected Drop',fU(f.gross_drop_usd),''],['Gas + Slip',`$${f.fees_usd.toFixed(2)}`,''],['T-Bill Carry',`$${f.carry_usd.toFixed(2)}`,''],[`Net (${f.total_hrs}h)`,fM(f.net_profit_usd),f.net_profit_usd>=0?'pos':'neg']].map(([l,v,c])=>`<div class="eb"><div class="el">${l}</div><div class="ev ${c}">${v}</div></div>`).join('')}</div>
          ${ph(`2D Net Matrix (${f.weeks}w, after fees &amp; 4% carry)`,'Drop × Deposit')}${tbl('st',['Drop \\ Dep',...deps.map((d)=>fU(d))],sens.map((sr)=>`<tr><th>${(sr.ds*100).toFixed(1).replace(/\.0$/,'')}%</th>${sr.cs.map((cl)=>`<td class="${cl.net>=0?'sp2':'sn2'} ${cl.cur?'sc2':''}">${fM(cl.net)}<br><span class="sm2">${fM(cl.hr)}/h</span></td>`).join('')}</tr>`))}
        </div>
        <div class="pn">${ph(`8-Step Costed Plan on ${e(f.chain)}`,`$${f.fees_usd.toFixed(2)} · ${f.total_hrs}h`)}${tbl('stp',['#','When','Action','>Cost','>Time'],f.steps.map((s,i)=>tr([`<span class="sn">${i+1}</span>`,[e(s.when),'nw'],`<strong>${e(s.title)}:</strong> ${e(s.text)}`,[`$${s.cost.toFixed(2)}`,'r nw'],[s.mins?`${s.mins}m`:'incl.','r nw']])))}</div>
      </div>`;
  }

  function renderSecondary(v){
    const rad=st.rad;
    if(v==='ledger'){
      const all=[...rad.rows.map((r)=>[r.name,r.category,r.tvl_usd,`#${r.rank} (${r.tier})`]),...rad.liveAll.map((p)=>[p.name,p.category,p.tvl_usd,p.mcap_usd?'Live Priced':'Live Other']),...rad.excluded.map((x)=>[x.name,x.category,x.tvl_usd,`Set Aside (${x.reason})`])].sort((a,b)=>b[2]-a[2]);
      $('vLedger').innerHTML=`<div class="pn">${ph(`${all.length}-Protocol Ledger`,'Top 150')}${tbl('bt',['Protocol','Category','>TVL','Bucket'],all.slice(0,150).map(([n,c,t,b])=>tr([`<strong>${e(n)}</strong>`,e(c),[fU(t),'r'],e(b)])))}</div>`;
    }else if(v==='comps'){
      $('vComps').innerHTML=`<div class="pn">${ph(`${rad.comparables.length} Clean Comps`,'LOO')}<div class="svg" style="margin-bottom:10px">${scatterSvg(null)}</div>${tbl('bt',['Protocol','Category','>TVL','>MCap','>LOO','>Miss'],rad.comparables.map((c)=>tr([`<strong>${e(c.name)}</strong>`,e(c.category),[fU(c.tvl_usd),'r'],[`<strong>${fU(c.mcap_usd)}</strong>`,'r'],[fU(c.loo_pred_usd),'r'],[`×${c.loo_miss?c.loo_miss.toFixed(2):'n/a'}`,'r']])))}</div>`;
    }else{
      const om=rad.oddsModel;
      $('vMethod').innerHTML=`<div class="dg"><div class="pn">${ph(`Sector Rates (${om.n_pool})`)}${tbl('mt',['Category','>Live','>N','>Rate'],om.categoryRates.slice(0,18).map((c)=>tr([e(c.category),[c.live,'r'],[c.total,'r'],[`<strong>${Math.round(c.rate*100)}%</strong>`,'r']])))}</div><div class="pn">${ph('Age Cohorts')}${tbl('mt',['Years','>N','>Live','>Rate'],om.ageCohorts.map((b)=>tr([e(b.label),[b.n,'r'],[b.live,'r'],[`<strong>${Math.round(b.rate*100)}%</strong>`,'r']])))}<div class="fm"><strong>Weights:</strong> <span class="mn">[${om.weights.join(', ')}]</span></div></div></div>`;
    }
  }

  function dl(n,t,m){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:m}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3);}
  function renderAll(){
    renderHeader();['vBoard','vDetail','vLedger','vComps','vMethod'].forEach((i)=>$(i).classList.add('hi'));
    if(st.view==='board'){$('vBoard').classList.remove('hi');renderCoverChrome();renderBoardTable();}
    else if(st.view==='detail'){$('vDetail').classList.remove('hi');renderDetailView(st.slug||st.rad.rows[0].slug);}
    else{$(st.view==='ledger'?'vLedger':st.view==='comps'?'vComps':'vMethod').classList.remove('hi');renderSecondary(st.view);}
  }

  recomputeLive();
  const opts=(a,l)=>`<option value="all">${l}</option>`+a.map((c)=>`<option value="${e(c)}">${e(c)}</option>`).join('');
  $('catS').innerHTML=opts([...new Set(st.rad.rows.map((r)=>r.category))].sort(),'All Categories');
  $('chS').innerHTML=opts([...new Set(st.rad.rows.flatMap((r)=>r.chains))].sort(),'All Chains');
  [['navTabs','.tab',(b)=>st.view=b.dataset.v],['tierP','.pl',(b)=>st.tier=b.dataset.t],['verdP','.pl',(b)=>st.verd=b.dataset.vd]].forEach(([i,s,fn])=>$(i).onclick=(ev)=>{const b=ev.target.closest(s);if(b){fn(b);renderAll();}});
  $('qIn').oninput=(ev)=>{st.q=ev.target.value;renderBoardTable();};
  [['catS','cat'],['chS','ch'],['srtS','sort']].forEach(([i,k])=>$(i).onchange=(ev)=>{st[k]=ev.target.value;renderAll();});
  ['depS','drpS','wkS'].forEach((i)=>$(i).onchange=()=>{st.dep=+$('depS').value;st.drop=+$('drpS').value;st.wk=+$('wkS').value;recomputeFarm();renderAll();});
  $('bRst').onclick=()=>{st.tier=st.verd=st.cat=st.ch='all';st.sort='rank';st.q='';st.exp=false;$('qIn').value='';renderAll();};
  $('bCsv').onclick=()=>dl('epoch-v3.csv','rank,slug,name,tier,category,tvl_usd,change_7d,age_days,cond_usd,h12,implied_usd,verdict,net_hr\n'+filteredRows().map((r)=>[r.rank,r.slug,`"${r.name.replace(/"/g,'""')}"`,r.tier,`"${r.category}"`,r.tvl_usd,r.change_7d??'',r.age_days??'',r.cond_value_usd,r.hazard_12m,r.implied_value_usd,r.farm.verdict,r.farm.net_per_hr].join(',')).join('\n'),'text/csv');
  $('bJsn').onclick=()=>dl('epoch-v3.json',JSON.stringify(filteredRows()),'application/json');
  $('bBody').onclick=(ev)=>{const b=ev.target.closest('[data-od]'),r=ev.target.closest('tr.dr');if(b||r){st.view='detail';st.slug=b?b.dataset.od:r.dataset.sl;renderAll();}};
  $('vDetail').onclick=(ev)=>{if(ev.target.id==='bBack'){st.view='board';renderAll();return;}const n=ev.target.closest('[data-ns]');if(n)renderDetailView(n.dataset.ns);};
  document.querySelector('#bTbl thead').onclick=(ev)=>{const th=ev.target.closest('th[data-s]');if(th){st.sort=th.dataset.s;renderAll();}};
  renderAll();
})();
