"use strict";
(()=>{
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=(n,c="EUR")=>new Intl.NumberFormat("en-IE",{style:"currency",currency:c,minimumFractionDigits:n%1?2:0,maximumFractionDigits:2}).format(n);
const link=(v,label)=>{try{const u=new URL(v);if(u.protocol==="https:")return '<a target="_blank" rel="noopener noreferrer" href="'+esc(u.href)+'">'+esc(label)+' ↗</a>'}catch{}return ''};
const labels={"heritage-hosf":"Heritage Organisations Support","rbms-csf":"Catchment Support Fund","rbms-cwdf":"Community Water Development Fund","npws-natura":"NPWS Natura","ifi-habitats":"IFI Habitats & Conservation","rivers-trust":"The Rivers Trust (UK)"};
const sum=rs=>rs.reduce((s,r)=>s+r.amount,0);
const names=["Boyne Rivers Trust","Nanny-Delvin Rivers Trust","Inishowen Rivers Trust","East Wicklow Rivers Trust CLG"];
let awards=[];
const filter=(rows,trust,programme,year)=>rows.filter(r=>(!trust||r.trust===trust)&&(!programme||r.programme===programme)&&(!year||String(r.year)===String(year)));
function addOpts(id,values,display=v=>v){$(id).insertAdjacentHTML("beforeend",values.map(v=>'<option value="'+esc(v)+'">'+esc(display(v))+'</option>').join(""))}
function render(){
 const rows=filter(awards,$("peerTrust").value,$("peerProgramme").value,$("peerYear").value).sort((a,b)=>b.year-a.year||a.trust.localeCompare(b.trust)||a.programme.localeCompare(b.programme));
 $("peerResult").textContent=rows.length+" records · "+["EUR","GBP"].filter(c=>rows.some(r=>r.currency===c)).map(c=>money(sum(rows.filter(r=>r.currency===c)),c)+(c==="GBP"?" in listed payments":" in identified awards/offers")).join(" · ");
 $("peerRecords").innerHTML=rows.length?'<div class="peer-record-list">'+rows.map(r=>'<article class="peer-record"><div><strong>'+esc(r.trust)+'</strong><span>'+esc(r.year)+' · '+esc(r.funder)+'</span></div><div><strong>'+esc(money(r.amount,r.currency))+'</strong><span>'+esc(r.basis)+'</span></div><div><strong>'+esc(labels[r.programme]||r.programme)+'</strong><span>'+esc(r.purpose)+'</span>'+link(r.source,"Source record")+'</div></article>').join("")+'</div>':'<p>No records match these filters.</p>';
}
function boyne(j){
 const rows=filter(awards,names[0],"",""),euro=rows.filter(r=>r.currency==="EUR"),total=sum(euro),core=sum(euro.filter(r=>r.category==="capacity")),project=sum(euro.filter(r=>r.category==="project")),gbp=sum(rows.filter(r=>r.currency==="GBP")),pct=Math.round(core/total*1000)/10;
 const capacity=euro.filter(r=>r.category==="capacity").sort((a,b)=>a.year-b.year),capacity26=sum(capacity.filter(r=>r.year===2026));
 $("boyneCapacityFocus").innerHTML='<div><span>2026 alone · staffing and organisational grant awards / offers</span><strong>'+esc(money(capacity26))+'</strong></div><p>Not a salary bill. The identified 2026 funding supports the project officer and wider catchment support. Actual staff pay and expenditure are not disclosed in these award records.</p>';
 $("boyneCapacityRows").innerHTML='<div class="peer-capacity-table"><div class="capacity-head"><span>Year</span><span>Grant purpose</span><span>Amount</span></div>'+capacity.map(r=>'<div class="capacity-row"><span>'+esc(r.year)+'</span><span><strong>'+esc(labels[r.programme]||r.programme)+'</strong><small>'+esc(r.purpose)+' · '+link(r.source,"Source")+'</small></span><strong>'+esc(money(r.amount))+'</strong></div>').join("")+'<div class="capacity-total"><strong>Total capacity-related grants</strong><strong>'+esc(money(core))+'</strong></div></div><p class="peer-muted">These four awards and offers are part of the '+esc(money(total))+' Irish total, not additional funding. Capacity includes organisational costs; do not interpret this as the amount spent on staff.</p>';
 $("boyneMetrics").innerHTML='<div><span>Irish grants awarded / offered</span><strong>'+money(total)+'</strong></div><div><span>Separate UK payment (2024)</span><strong>'+money(gbp,"GBP")+'</strong></div>';
 $("boyneSplit").innerHTML='<div class="peer-split" role="img" aria-label="'+esc(pct+' percent of identified Irish awards associated with capacity; '+(100-pct).toFixed(1)+' percent project awards')+'"><div class="capacity" style="width:'+pct+'%"></div><div class="projects" style="width:'+(100-pct)+'%"></div></div><div class="peer-legend"><div><span class="peer-dot capacity"></span><strong>'+money(core)+'</strong><span>Staff &amp; organisational capacity ('+pct.toFixed(1)+'%)</span></div><div><span class="peer-dot projects"></span><strong>'+money(project)+'</strong><span>Environmental projects ('+(100-pct).toFixed(1)+'%)</span></div></div><p class="peer-muted">Classified by stated grant purpose, not by actual salary spend. 2026 Catchment Support stream split unknown. <a href="#award-register" id="showBoyne">See each award ↓</a></p>';
 $("boyneDelivery").innerHTML=j.boyne_delivery.map(d=>'<article><span>'+esc(d.title)+'</span><strong>'+esc(d.value)+'</strong><p>'+esc(d.text)+'</p>'+link(d.source,"Evidence")+'</article>').join("");
 $("showBoyne").addEventListener("click",()=>{$("peerTrust").value=names[0];$("peerProgramme").value="";$("peerYear").value="";render()});
}
function compare(){
 const data=names.map(t=>({t,cs:filter(awards,t,"rbms-csf",2026),he:filter(awards,t,"heritage-hosf",2026)}));
 $("peerCompare").innerHTML='<div class="peer-comparison"><div class="peer-comparison-header"><span>Trust</span><span>Catchment Support</span><span>Heritage Support</span></div>'+data.map(x=>'<div class="peer-comparison-row"><strong>'+esc(x.t)+'</strong><span><small>Catchment Support</small>'+(x.cs.length?link(x.cs[0].source,money(sum(x.cs))):"—")+'</span><span><small>Heritage Support</small>'+(x.he.length?link(x.he[0].source,money(sum(x.he))):"—")+'</span></div>').join("")+'</div>';
}
async function init(){try{
 const r=await fetch("../data/peer-awards.json",{cache:"no-store"});if(!r.ok)throw Error(r.status);const j=await r.json();awards=j.awards;
 $("peerChecked").textContent="Source records checked "+j.checked+" · Selected examples";
 addOpts("peerTrust",[...new Set(awards.map(r=>r.trust))].sort());
 addOpts("peerProgramme",[...new Set(awards.map(r=>r.programme))].sort(),v=>labels[v]||v);
 addOpts("peerYear",[...new Set(awards.map(r=>r.year))].sort((a,b)=>b-a));
 const query=new URLSearchParams(location.search);
 $("peerTrust").value=query.has("programme")?"":names[0];
 for(const [id,k] of [["peerProgramme","programme"],["peerTrust","trust"],["peerYear","year"]])if(query.has(k)){const v=query.get(k);if([...$(id).options].some(o=>o.value===v))$(id).value=v}
 boyne(j);compare();render();
 ["peerTrust","peerProgramme","peerYear"].forEach(id=>$(id).addEventListener("change",render));
 $("peerReset").addEventListener("click",()=>{["peerTrust","peerProgramme","peerYear"].forEach(id=>$(id).value="");render()});
 $("showUK").addEventListener("click",()=>{$("peerTrust").value="";$("peerProgramme").value="rivers-trust";$("peerYear").value="";render();$("award-register").scrollIntoView({behavior:"smooth"})});
 if(query.has("programme")||query.has("trust"))$("award-register").scrollIntoView();
 }catch(e){$("peerChecked").textContent="Unable to load source records. Restart the localhost preview.";console.error(e)}}
 init();
})();
