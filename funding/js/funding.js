"use strict";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const url=v=>{try{const u=new URL(v);return u.protocol==="https:"?u.href:""}catch{return ""}};
const zone="Europe/Dublin";
const fmt=v=>v?new Date(v.length===10?v+"T12:00:00Z":v).toLocaleDateString("en-IE",{day:"numeric",month:"short",year:"numeric",timeZone:zone}):"Not confirmed";
const dayISO=(ms=Date.now())=>{const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(ms);const obj=Object.fromEntries(parts.map(x=>[x.type,x.value]));return obj.year+"-"+obj.month+"-"+obj.day};
const dayDistance=date=>Math.round((Date.parse(date+"T00:00:00Z")-Date.parse(dayISO()+"T00:00:00Z"))/86400000);
const deadlineTime=p=>{
 if(!p.deadline)return Infinity;
 const wall=Date.parse(p.deadline+"T"+(p.deadline_time?p.deadline_time+":00Z":"23:59:59Z"));
 if(!Number.isFinite(wall))return Infinity;
 // Apply the Irish time-zone offset, including daylight savings.
 const offset=new Intl.DateTimeFormat("en",{timeZone:zone,timeZoneName:"longOffset"}).formatToParts(wall).find(x=>x.type==="timeZoneName")?.value||"GMT";
 const m=offset.match(/GMT([+-])(\d{2}):(\d{2})/);
 return wall-(m?(m[1]==="-"?-1:1)*(Number(m[2])*60+Number(m[3]))*60000:0);
};
const status=p=>p.deadline&&deadlineTime(p)<Date.now()?"closed":p.status==="open"&&!p.deadline?"enquire":p.status;
const labels={open:"Open",rolling:"Rolling",enquire:"Enquire",watch:"Monitor",closed:"Closed"};
const eligibilityLabels={conditional:"Potential fit · verify",restricted:"Restriction to resolve",partner:"Partner route",unclear:"Eligibility not established",unannounced:"Future eligibility unknown"};
const coverageLabels={yes:"Eligible",conditional:"Possible – verify role",no:"Excluded",not_listed:"Not listed",unknown:"Not verified",historical:"Past rules only"};
const covClass={yes:"yes",conditional:"maybe",no:"no",not_listed:"unknown",unknown:"unknown",historical:"unknown"};
const conf=p=>p.coverage||{};
const approved=v=>v==="yes"||v==="conditional";
const adminRank=p=>({yes:0,conditional:1,historical:2,unknown:3,not_listed:4,no:5}[conf(p).admin]??3);
const active=p=>["open","rolling"].includes(status(p));
const isRecommended=p=>Number.isFinite(p.recommended_rank);
const statusClass=s=>s==="closed"?"closed":s==="open"||s==="rolling"?"open":"warn";
const purposeIds={admin:"purposeAdmin",project_admin:"purposeProjectAdmin",project_staff:"purposeProjectStaff",running:"purposeRunning",project:"purposeProject"};
let data=[],visibleLimit=8;
const selectedPurposes=()=>Object.keys(purposeIds).filter(key=>$(purposeIds[key]).checked);
function cov(label,value){const v=value||"unknown";return `<span class="coverage-cell"><span>${esc(label)}</span><strong class="coverage-value ${covClass[v]||"unknown"}"><span class="coverage-icon" aria-hidden="true">${v==="yes"?"✓":v==="no"?"×":v==="conditional"?"~":"?"}</span> ${esc(coverageLabels[v]||coverageLabels.unknown)}</strong></span>`}
function detail(label,value){return `<div><dt>${esc(label)}</dt><dd>${esc(value||"Not verified")}</dd></div>`}
function deadlineHTML(p,s){
 if(!p.deadline)return `<span class="key-number"><span>Timing</span><strong>${s==="rolling"?"Rolling":s==="enquire"?"Enquire first":"Not announced"}</strong><small>${s==="rolling"?"Check remaining budget":"No confirmed deadline"}</small></span>`;
 const days=dayDistance(p.deadline),count=s==="closed"?(p.recurrence||"Next round not announced"):days===0?"Closes today":days===1?"1 day remaining":days+" days remaining";
 return `<span class="key-number"><span>${s==="closed"?"Previous deadline":"Deadline (Irish time)"}</span><strong>${esc(fmt(p.deadline))}${p.deadline_time?" · "+esc(p.deadline_time):""}</strong><small class="${s==="open"&&days<=14?"urgent":""}">${esc(count)}</small></span>`;
}
function prep(p,s){
 if(s!=="open"||!p.deadline)return "";
 const internal=new Date(Date.parse(p.deadline+"T12:00:00Z")-14*86400000).toISOString().slice(0,10);
 return `<p class="prep-date"><strong>Suggested internal target:</strong> ${esc(fmt(internal))}${dayDistance(internal)<0?" (start now; target passed)":""}</p>`;
}
function card(p){
 const s=status(p),href=url(p.url),guide=url(p.guidelines),c=conf(p),e=p.eligibility_status||"unclear";
 const reason=p.recommendation_reason||p.description;
 const actionPreview=String(p.action||p.next_preparation||"Check official rules").trim();
 const next=p.next_preparation||p.action;
 const staffColor=(approved(c.admin)||approved(c.project_admin))?" staff-focus":"";
 const projectSignal=p.types.includes("project")?'<span class="coverage-cell"><span>River projects</span><strong class="coverage-value yes">✓ In scope</strong></span>':'<span class="coverage-cell"><span>River projects</span><strong class="coverage-value unknown">? See scope</strong></span>';
 return `<article class="fund-card compact-card${staffColor}" id="fund-${esc(p.id)}">
 <div class="fund-card-top"><div class="byline"><span class="chip ${statusClass(s)}">${esc(labels[s]||s)}</span>${isRecommended(p)?'<span class="chip neutral">Recommended</span>':""}<span class="funder">${esc(p.funder)}</span></div></div>
 <details class="fund-plate">
 <summary class="plate-summary"><span class="plate-summary-main"><span class="plate-title">${esc(p.name)}</span><span class="plate-key-numbers"><span class="key-number"><span>${s==="closed"?"Previous round amount":"Grant amount"}</span><strong>${esc(p.amount||"Not confirmed")}</strong></span>${deadlineHTML(p,s)}</span><span class="coverage-grid plate-coverage" aria-label="Costs covered">${cov("General admin salary",c.admin)}${cov("Project admin",c.project_admin)}${cov("Project staff",c.project_staff)}${cov("Running costs",c.running)}</span><span class="assessment"><strong>NDRT: </strong><span class="eligibility ${esc(e)}">${esc(eligibilityLabels[e]||eligibilityLabels.unclear)}</span> <span>· ${esc(p.area||"Check geographic fit")}</span></span><span class="card-next-step"><strong>Next step:</strong> ${esc(actionPreview)}</span></span><span class="plate-expand" aria-hidden="true"><span class="plate-more">Details</span><span class="plate-less">Close</span><span class="plate-chevron">⌄</span></span></summary>
 <div class="plate-content">
 <p class="fund-reason">${esc(reason)}</p><div class="scope-signal">${projectSignal}</div>
 <div class="practical-grid"><div><span>Cash-flow</span><strong>${esc(p.payment_signal||"Not verified")}</strong></div><div><span>Match funding</span><strong>${esc(p.match_signal||"Not verified")}</strong></div><div><span>Bid effort (estimate)</span><strong>${esc(p.effort||"Not assessed")}</strong></div></div>
 <div class="next-action"><span>Suggested next step</span><p>${esc(next)}</p>${prep(p,s)}</div>
 <dl class="fund-detail-grid">${detail("Staff rules",p.staff)}${detail("Eligibility / barriers",p.eligibility)}${detail("Payment / cash-flow",p.cash)}${detail("Match funding",p.match)}${detail("Funding period",p.duration)}${detail("Preparation effort (NDRT estimate)",p.effort)}${detail("Prepare / confirm",p.requirements)}${detail("Programme scope",p.description)}</dl>
 ${p.peer_group?`<p class="peer-proof"><a href="../funding/peers/?programme=${encodeURIComponent(p.peer_group)}#award-register">See grants awarded to comparable rivers trusts ↗</a></p>`:""}
 <div class="fund-links">${href?`<a href="${esc(href)}" class="button secondary" target="_blank" rel="noopener noreferrer">Official programme ↗</a>`:""}${guide&&guide!==href?`<a href="${esc(guide)}" target="_blank" rel="noopener noreferrer">Rules / guidelines ↗</a>`:""}<small>Reviewed ${esc(fmt(p.verified))}</small></div>
 </div></details>
 </article>`;
}
function purposeMatches(p,needs=selectedPurposes()){
 const c=conf(p);
 return needs.every(need=>need==="project"?p.types.includes("project"):approved(c[need]));
}
function eligibilityMatches(p,e){return e==="all"||e==="unclear"&&["unclear","unannounced"].includes(p.eligibility_status)||p.eligibility_status===e}
function availabilityMatches(p,f){return f==="all"||f==="recommended"&&isRecommended(p)||f==="actionable"&&["open","rolling","enquire"].includes(status(p))||f==="open"&&active(p)||status(p)===f}
function stats(){
 $("openCount").textContent=data.filter(active).length;
 $("coreCount").textContent=data.filter(p=>active(p)&&approved(conf(p).admin)).length;
 const upcoming=data.filter(p=>status(p)==="open"&&p.deadline).sort((a,b)=>deadlineTime(a)-deadlineTime(b));$("nextDate").textContent=upcoming.length?fmt(upcoming[0].deadline):"None verified";
}
// Token-based search: exact vocabulary terms take precedence across the full
// register, even if a call is excluded by an availability or eligibility filter.
// Unfinished words may use prefix matching; related words are not synonyms.
const searchWords=value=>String(value??"").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const programmeWords=p=>new Set(searchWords([p.name,p.funder,p.description,p.staff,p.area,p.action,p.eligibility].join(" ")));
function searchRegister(query,programmes=data){
 const terms=[...new Set(searchWords(query))];
 if(!query.trim())return {matches:new Set(programmes.map(p=>p.id)),partial:false};
 if(!terms.length)return {matches:new Set(),partial:false};
 const documents=programmes.map(p=>({id:p.id,words:programmeWords(p)}));
 const vocabulary=new Set(documents.flatMap(d=>[...d.words]));
 const rules=terms.map(term=>({term,exact:vocabulary.has(term)}));
 const matches=new Set(documents.filter(d=>rules.every(({term,exact})=>exact?d.words.has(term):[...d.words].some(word=>word.startsWith(term)))).map(d=>d.id));
 return {matches,partial:rules.some(r=>!r.exact)};
}
function render(){
 const q=$("fundSearch").value.trim().toLowerCase(),f=$("fundStatus").value,e=$("fundEligibility").value,sort=$("fundSort").value;
 stats();
 const needs=selectedPurposes();
 const search=searchRegister(q);
 const rows=data.filter(p=>purposeMatches(p,needs)&&availabilityMatches(p,f)&&eligibilityMatches(p,e)&&search.matches.has(p.id));
 const rank=p=>p.recommended_rank??(100+({High:0,Medium:1,Low:2}[p.priority]??3));
 const byDeadline=(a,b)=>(status(a)==="open"?deadlineTime(a):Infinity)-(status(b)==="open"?deadlineTime(b):Infinity)||rank(a)-rank(b);
 rows.sort((a,b)=>sort==="deadline"?byDeadline(a,b):sort==="staff"?adminRank(a)-adminRank(b)||rank(a)-rank(b):rank(a)-rank(b));
 $("fundSummary").textContent=rows.length+" programme"+(rows.length===1?"":"s")+(needs.length?" matching all "+needs.length+" selected "+(needs.length===1?"need":"needs"):"")+(rows.length&&search.partial?" · partial-word search":"")+(rows.length>visibleLimit?" · showing "+visibleLimit:"");
 $("fundList").innerHTML=rows.length?rows.slice(0,visibleLimit).map(card).join(""):'<div class="empty">No programmes match your search and selected requirements. Try a different search or change the filters.</div>';
 $("showMore").hidden=rows.length<=visibleLimit;
}
function setPurposes(needs=[]){Object.entries(purposeIds).forEach(([key,id])=>{$(id).checked=needs.includes(key)})}
function reset(){setPurposes();$("fundStatus").value="all";$("fundEligibility").value="all";$("fundSort").value="priority";$("fundSearch").value="";visibleLimit=8}
function syncFilterURL(){if(typeof history==='undefined'||typeof location==='undefined'||!location.href)return;try{const u=new URL(location.href);const values={q:$("fundSearch").value.trim(),availability:$("fundStatus").value,eligibility:$("fundEligibility").value,sort:$("fundSort").value,needs:selectedPurposes().join(",")};for(const [k,v] of Object.entries(values)){if(v&&v!=="all"&&!(k==="sort"&&v==="priority"))u.searchParams.set(k,v);else u.searchParams.delete(k)}history.replaceState(null,"",u.href)}catch{}}
function restoreFilters(){if(typeof location==='undefined'||!location.href)return;try{const q=new URL(location.href).searchParams;const valid=(id,v)=>Array.from($(id).options||[]).some(o=>o.value===v);for(const [key,id] of [["availability","fundStatus"],["eligibility","fundEligibility"],["sort","fundSort"]]){const v=q.get(key);if(v&&valid(id,v))$(id).value=v}if(q.has("q"))$("fundSearch").value=q.get("q");if(q.has("needs"))setPurposes(q.get("needs").split(","));if(q.has("eligibility")||q.has("sort"))document.querySelector(".advanced-filters")?.setAttribute("open","")}catch{}}
function changed(){visibleLimit=8;render();syncFilterURL()}
async function load(){try{const r=await fetch("../funding/data/programmes.json",{cache:"no-store"});if(!r.ok)throw Error(r.status);const j=await r.json();data=(j.programmes||[]).map(p=>{if(!p.additional_deadlines)return p;const dates=[p.deadline,...p.additional_deadlines].filter(Boolean).sort();const d=dates.find(d=>deadlineTime({...p,deadline:d})>=Date.now())||dates.at(-1);return {...p,deadline:d}});$("fundingUpdated").textContent="Curated register checked "+fmt(j.checked)+" · official rules take precedence";render()}catch(e){$("fundingUpdated").textContent="Register unavailable";$("fundList").innerHTML='<div class="empty">Could not load the funding register. Check your connection or preview server.</div>';console.warn(e)}}
async function leads(){try{const [r,s]=await Promise.all([fetch("../funding/data/discovery.json",{cache:"no-store"}),fetch("../funding/data/sources.json",{cache:"no-store"})]);const sources=await s.json(),j=r.ok?await r.json():{leads:[],sources:[]};$("leadCount").textContent="("+j.leads.length+")";$("leadList").innerHTML=j.leads.length?j.leads.map(x=>url(x.url)?`<article class="entry"><div class="byline"><span class="chip warn">Unverified lead</span><span>${esc(x.source)}</span></div><h3><a href="${esc(url(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.title)}</a></h3><p>Discovered ${esc(fmt(x.first_seen))}; confirm call status and eligibility.</p></article>`:"").join(""):'<div class="empty">No new candidate leads recorded. Run the source monitor to refresh.</div>';const states=Object.fromEntries((j.sources||[]).map(x=>[x.id,x]));$("sourceList").innerHTML=(sources.sources||[]).map(x=>`<div class="source-row"><a href="${esc(url(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.name)}</a> · ${esc(states[x.id]?.status||"Not yet scanned")}</div>`).join("")+(j.generated_at?"<p>Last scan: "+esc(fmt(j.generated_at))+"</p>":"")}catch(e){$("leadList").textContent="Source monitor data unavailable.";console.warn(e)}}
Object.values(purposeIds).forEach(id=>$(id).addEventListener("change",changed));
$("showMore").addEventListener("click",()=>{visibleLimit+=8;render()});
$("resetFilters").addEventListener("click",()=>{reset();render();syncFilterURL()});
["fundSearch","fundStatus","fundEligibility","fundSort"].forEach(id=>$(id).addEventListener(id==="fundSearch"?"input":"change",changed));
restoreFilters();load();leads();
