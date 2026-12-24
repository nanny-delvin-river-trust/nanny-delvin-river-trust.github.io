"use strict";
(()=>{
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function link(url,label){try{const u=new URL(url);if(u.protocol==="https:")return `<a href="${esc(u.href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`}catch{}return ""}
const kindLabel={official:"Official record",reporting:"Media / radio",community:"Direct community",social:"Direct public social post"};
let records=[],selected="all";
function render(){
 const rows=records.filter(r=>selected==="all"||selected==="community"&&["community","social"].includes(r.kind)||r.kind===selected).sort((a,b)=>(b.sort_date||"").localeCompare(a.sort_date||""));
 $("watchCount").textContent=rows.length+" reviewed source record"+(rows.length===1?"":"s");
 $("watchRecords").innerHTML=rows.length?rows.map(r=>`<article class="entry compact-card news-plate"><details class="news-disclosure"><summary class="plate-summary"><span class="plate-summary-main"><span class="byline"><span class="chip neutral">${esc(kindLabel[r.kind]||r.kind)}</span><span>${esc(r.source)}</span><span>${esc(r.date_label)}</span></span><span class="plate-title">${esc(r.title)}</span><span class="news-position">Source perspective: ${esc(r.position)}</span><span class="plate-relevance">${esc(r.summary)}</span></span><span class="plate-expand" aria-hidden="true"><span class="plate-more">Context</span><span class="plate-less">Close</span><span class="plate-chevron">⌄</span></span></summary><div class="plate-content"><p><strong>Catchment relevance:</strong> ${esc(r.relevance)}</p>${r.note?`<p class="plate-note">${esc(r.note)}</p>`:""}<p>${link(r.url,"Read the source")}</p></div></details></article>`).join(""):'<div class="empty">No verified records for this source type.</div>';
 document.querySelectorAll("[data-watch-filter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.watchFilter===selected)));
}
async function load(){try{
 const res=await fetch("../data/community-watch.json",{cache:"no-store"});if(!res.ok)throw Error(res.status);const d=await res.json();records=d.records||[];
 $("watchSummary").textContent=d.issue.summary;
 $("watchReviewed").textContent="Editorial source check: "+d.reviewed+" · Not a live social feed";
 $("watchStatus").textContent=d.issue.latest;
 const official=records.find(r=>r.id===d.issue.latest_source);$("watchOfficial").innerHTML=official?link(official.url,"Council management report"):"";
 $("watchLimitation").textContent=d.limitations;
 $("watchSources").innerHTML=d.sources.map(s=>`<div class="watch-source-row"><div><strong>${s.url?link(s.url,s.name):esc(s.name)}</strong><small>${esc(s.kind)}</small></div><span>${esc(s.status)}</span></div>`).join("");
 render();document.querySelectorAll("[data-watch-filter]").forEach(b=>b.addEventListener("click",()=>{selected=b.dataset.watchFilter;render()}));
 }catch(e){$("watchSummary").textContent="Reviewed issue records are unavailable. Check your connection.";console.warn(e)}}
 load();
})();
