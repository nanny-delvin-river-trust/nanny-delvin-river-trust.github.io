"use strict";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clean=v=>String(v??"").replace(/\s+/g," ").trim();
const safeUrl=v=>{try{const u=new URL(v,location.href);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}};
const dateFmt=v=>{const d=new Date(v);return Number.isNaN(+d)?"Date not supplied":d.toLocaleDateString("en-IE",{day:"numeric",month:"short",year:"numeric"})};
const topics={
 local:"Nanny & Delvin",julianstown:"Julianstown traffic relief",restoration:"Restoration & NbS",quality:"Water quality & pressures",biodiversity:"Biodiversity & habitats",policy:"Planning & policy",community:"Community & citizen science",research:"Research & evidence"
};
const localRx=/\b(nanny[- ]delvin|river nanny|nanny river|river delvin|delvin river|east meath|north fingal|balbriggan|balrothery|ballyboghil|garristown|stamullen|gormanston|julianstown|laytown|bettystown|mornington|duleek|naul|sonairte|bellewstown|ardcath|clonalvy)\b/i;
const irelandRx=/\b(ireland|irish|éire|meath|fingal|dublin|louth|cork|galway|mayo|donegal|limerick|waterford|wicklow|kildare|wexford|kilkenny|clare|sligo|leitrim|roscommon|westmeath|offaly|laois|longford|tipperary|cavan|monaghan|kerry|fermanagh|tyrone|armagh|antrim|derry|belfast|northern ireland|lawpro|rbms|teagasc|npws|inland fisheries ireland|uisce éireann)\b/i;
const outsideTitle=/\b(england|scotland|wales|denmark|china|australia|united states|canada|greece|netherlands|north america|germany|france|new zealand|somerset|yangtze)\b/i;
const waterRx=/\b(river|rivers|stream|streams|catchment|catchments|water quality|waterways|wetland|wetlands|riparian|estuary|estuaries|freshwater|aquatic|fish|floodplain|septic|wastewater|runoff|slurry|nutrient|nutrients|sediment|waterbody|waterbodies|bathing water|algal bloom|spartina|hydromorphology|culvert|river trust|water framework|river restoration)\b/i;
const patterns={
 restoration:/\b(restoration|rewilding|nature.based|riparian|buffer|wetland|wetlands|flood retention|floodplain|fish passage|barrier removal|habitat enhancement|leaky dam)\b/i,
 quality:/\b(water quality|pollution|septic|wastewater|slurry|manure|nitrate|nutrient|phosphorus|sediment|runoff|fish kill|algal bloom|monitoring)\b/i,
 biodiversity:/\b(biodiversity|ecology|habitat|habitats|invasive|spartina|otter|salmon|trout|crayfish|waterbirds|macroinvertebrates|fish passage|estuary)\b/i,
 policy:/\b(policy|planning|bypass|bridge|road|culvert|infrastructure|legislation|regulation|directive|assessment|development plan|water action plan)\b/i,
 community:/\b(citizen science|community|volunteer|rivers trust|school|training|engagement|landowner|farmer|farmers)\b/i
};
const junk=/^(skip to (main )?content|home|news|read more|more|contact us|menu|search|accessibility|latest news|click here)$/i;
const grantCall=/\b(applications? (are |now )?(open|invited)|apply for (funding|a grant|grants)|funding call|grant scheme|grant applications?|funding opportunity|funding opportunities|funding available)\b/i;
let all=[],limit=12;
function normalize(raw){
 const title=clean(raw.title),url=safeUrl(raw.url);
 if(!title||junk.test(title)||!url||title.length<10)return null;
 if(/\b(case.study homepage|citizen science hub)\b/i.test(title)&&/nanny[- ]delvin/i.test(title))return null;
 const section=raw.section||raw.section_id||"";
 const isResearch=section==="research-papers";
 if(section==="grants-opportunities"||grantCall.test(title))return null;
 const summary=clean(raw.summary),body=title+" "+summary;
 const local=localRx.test(body);
 const knownScheme=/\bJulianstown\b.*\b(bypass|traffic relief|route options?)\b/i.test(title);
 const ireland=irelandRx.test(body)||local;
 const irelandTitle=irelandRx.test(title)||localRx.test(title);
 const sourceOfficial=/^(npws|epa|rbms|lawpro|ifi|teagasc|meath|fingal)$/i.test(raw.source_id||"");
 // Do not infer Ireland from the query feed label or an automated score.
 if(!ireland&&!sourceOfficial)return null;
 if(outsideTitle.test(title)&&!irelandTitle)return null;
 if(!waterRx.test(body)&&!knownScheme)return null;
 const primary=isResearch?"research":Object.keys(patterns).find(k=>patterns[k].test(title))||Object.keys(patterns).find(k=>patterns[k].test(summary))||"quality";
 const tags=new Set([primary,...Object.keys(patterns).filter(k=>patterns[k].test(title))]);
 if(local)tags.add("local");
 if(/\bjulianstown\b/i.test(body))tags.add("julianstown");
 if(isResearch)tags.add("research");
 // Local road stories need a plausible water/catchment connection, but keep known Julianstown scheme screening.
 if(section==="planning-infrastructure"&&!local&&!waterRx.test(title))return null;
 if(section==="planning-infrastructure"&&!waterRx.test(title)&&!localRx.test(title))return null;
 const relevant={restoration:"Potential restoration method or site-management example for the Trust.",quality:"Relevant to understanding water-quality pressures, monitoring or mitigation.",biodiversity:"Relevant to freshwater, estuarine or connected habitats and species.",policy:"Screen for implications for river corridors, habitats, drainage or environmental obligations; this is not evidence that harm has occurred.",community:"May inform community participation, partnerships or volunteer monitoring.",research:"Evidence to evaluate for Irish river management, monitoring or restoration."};
 let relevance=(local?"Local context. ":"Irish context. ")+relevant[primary];
 const pub=Date.parse(raw.published||"");
 const age=Number.isFinite(pub)?Math.max(0,(Date.now()-pub)/864e5):999;
 const score=(local?24:12)+(waterRx.test(title)?30:10)+(isResearch?10:12)+(sourceOfficial?10:0)+(age<=30?18:age<=90?8:0)+Math.min(15,Math.max(0,Number(raw.score)||0)*.15);
 const dedup=title.toLowerCase().split(/\s[-–—]\s/)[0].replace(/[^a-z0-9 ]/g,"").replace(/\s+/g," ").trim();
 const origin=/^google-news/.test(raw.source_id||"")?"google":isResearch||raw.source_id==="openalex"?"research":"direct";
 return {title,url,summary,source:clean(raw.publisher||raw.source_name||"Source"),published:raw.published,primary,tags:[...tags],local,relevance,score,pub,dedup,origin,reviewed:false};
}
function normalizeReviewed(raw){
 const title=clean(raw.title),url=safeUrl(raw.url);
 if(!title||!url||!['official','reporting','community','social'].includes(raw.kind))return null;
 const pub=raw.sort_date?Date.parse(raw.sort_date+'T12:00:00Z'):NaN;
 const dedup=title.toLowerCase().split(/\s[-–—]\s/)[0].replace(/[^a-z0-9 ]/g,"").replace(/\s+/g," ").trim();
 return {title,url,summary:clean(raw.summary),source:clean(raw.source),published:raw.sort_date,dateLabel:raw.date_label,primary:"policy",tags:["local","julianstown","policy","community"],local:true,relevance:clean(raw.relevance),position:clean(raw.position),note:clean(raw.note),score:105,pub,dedup,origin:['community','social'].includes(raw.kind)?"community":"direct",reviewed:true,kind:raw.kind,matchingTitles:(raw.matching_titles||[]).map(titleKey)};
}
const titleKey=v=>clean(v).toLowerCase().split(/\s[-–—]\s/)[0].replace(/[^a-z0-9 ]/g,"").replace(/\s+/g," ").trim();
const originLabel={google:"Via Google News",direct:"Direct source",community:"Direct community",research:"Research source"};
function dedupe(items){const keys=new Set(),urls=new Set();return items.filter(x=>{let u;try{const parsed=new URL(x.url);u=parsed.origin+parsed.pathname.replace(/\/$/,"")}catch{u=x.url}if(keys.has(x.dedup)||urls.has(u))return false;keys.add(x.dedup);for(const alias of x.matchingTitles||[])keys.add(alias);urls.add(u);return true})}
function card(x){const snippet=x.summary.length>430?x.summary.slice(0,420).replace(/\s+\S*$/,"")+"…":x.summary;
return `<article class="entry compact-card news-plate"><details class="news-disclosure"><summary class="plate-summary"><span class="plate-summary-main"><span class="byline"><span class="chip">${esc(topics[x.primary])}</span>${x.local?'<span class="chip">Local context</span>':''}<span>${esc(x.source)}</span><span class="chip neutral">${esc(originLabel[x.origin]||"Source")}</span><span class="editorial-status">${x.reviewed?"Reviewed source":"Auto-discovered"}</span><span>${esc(x.dateLabel||dateFmt(x.published))}</span></span><span class="plate-title">${esc(x.title)}</span>${x.position?`<span class="news-position">Source perspective: ${esc(x.position)}</span>`:""}${x.reviewed&&snippet&&snippet!==x.title?`<span class="plate-relevance"><strong>What happened:</strong> ${esc(snippet)}</span>`:""}<span class="plate-relevance"><strong>Why it matters:</strong> ${esc(x.relevance)}</span></span><span class="plate-expand" aria-hidden="true"><span class="plate-more">Details</span><span class="plate-less">Close</span><span class="plate-chevron">⌄</span></span></summary><div class="plate-content">${!x.reviewed&&snippet&&snippet!==x.title?`<p>${esc(snippet)}</p>`:'<p>Open the original source for details.</p>'}<p class="plate-note">${x.reviewed?"Reviewed source and attributed context; not an NDRT finding or endorsement.":"Relevance is automated screening, not an NDRT finding or endorsement."} ${esc(x.note||"")}</p><a class="button secondary" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Read original source ↗</a></div></details></article>`}
function render(){const q=clean($("searchInput").value).toLowerCase(),theme=$("themeFilter").value,period=$("dateFilter").value,sort=$("sortFilter").value,origin=$("newsOrigin")?.value||"all";
 const sorted=all.filter(x=>(!q||[x.title,x.summary,x.source,x.relevance,...x.tags.map(t=>topics[t])].join(" ").toLowerCase().includes(q))&&(theme==="all"||x.tags.includes(theme))&&(origin==="all"||origin==="direct"&&["direct","community"].includes(x.origin)||x.origin===origin)&&(period==="all"||(Number.isFinite(x.pub)&&x.pub>=Date.now()-Number(period)*864e5&&x.pub<=Date.now()+864e5))).sort((a,b)=>sort==="recent"?(b.pub||0)-(a.pub||0)||b.score-a.score:b.score-a.score||(b.pub||0)-(a.pub||0));
 $("summary").textContent=sorted.length+" relevant item"+(sorted.length===1?"":"s")+(sorted.length>limit?" · showing "+limit:"");
 $("newsList").innerHTML=sorted.length?sorted.slice(0,limit).map(card).join(""):'<div class="empty">No items match these filters. Try a wider period or another topic.</div>';
 $("loadMore").hidden=sorted.length<=limit;
}
async function load(){let data=null,watch=null;
 const results=await Promise.allSettled([fetch("data/news.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}),fetch("data/community-watch.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})]);
 if(results[0].status==="fulfilled")data=results[0].value;
 if(results[1].status==="fulfilled")watch=results[1].value;
 const direct=(watch?.records||[]).map(normalizeReviewed).filter(Boolean);
 const discovered=(data?.items||[]).map(normalize).filter(Boolean).sort((a,b)=>b.score-a.score);
 all=dedupe([...direct,...discovered]);
 if(watch&&$("issueSummary"))$("issueSummary").textContent=watch.issue.status+". "+watch.issue.latest;
 if($("issueCoverage"))$("issueCoverage").textContent=watch?direct.length+" reviewed direct records · social monitoring not active":"Issue watch data unavailable";
 $("lastRefresh").textContent=(data?"Daily feed refreshed "+dateFmt(data.generated_at):"Daily feed unavailable")+(watch?" · direct-source review "+dateFmt(watch.reviewed):"");
 if(!data&&!watch){$("summary").textContent="Feed unavailable";$("newsList").innerHTML='<div class="empty">The source feed could not be loaded. Please try again later.</div>';return}
 render();
}
async function archive(){try{const r=await fetch("data/archive/index.json",{cache:"no-store"});if(!r.ok)throw new Error(r.status);const data=await r.json();const rows=(data.snapshots||[]).slice(0,10).filter(x=>safeUrl(x.path));$("archiveList").innerHTML='<p>Recent original snapshots (unchanged):</p><div class="archive-links">'+rows.map(x=>`<a href="${esc(safeUrl(x.path))}">${esc(x.date)} · ${esc(x.count)} items</a>`).join("")+'</div><a href="data/archive/index.json">Full archive index</a>'}catch{$("archiveList").textContent="Archive index unavailable."}}
const newsURLFields={q:"searchInput",topic:"themeFilter",period:"dateFilter",sort:"sortFilter",source:"newsOrigin"};
function storeNewsFilters(){if(typeof history==='undefined')return;try{const u=new URL(location.href),defaults={q:"",topic:"all",period:"90",sort:"relevance",source:"all"};for(const [k,id] of Object.entries(newsURLFields)){const v=$(id)?.value||defaults[k];if(v!==defaults[k])u.searchParams.set(k,v);else u.searchParams.delete(k)}history.replaceState(null,"",u.href)}catch{}}
function restoreNewsFilters(){try{const params=new URL(location.href).searchParams;for(const [k,id] of Object.entries(newsURLFields)){const v=params.get(k),el=$(id);if(!v||!el)continue;if(id==="searchInput"||Array.from(el.options||[]).some(o=>o.value===v))el.value=v}if(["dateFilter","sortFilter","newsOrigin"].some(id=>params.has(Object.keys(newsURLFields).find(k=>newsURLFields[k]===id))))document.querySelector(".news-advanced")?.setAttribute("open","")}catch{}}
restoreNewsFilters();
["searchInput","themeFilter","dateFilter","sortFilter","newsOrigin"].forEach(id=>$(id)?.addEventListener(id==="searchInput"?"input":"change",()=>{if(id==="themeFilter"&&$("themeFilter").value==="julianstown"||id==="newsOrigin"&&$("newsOrigin")?.value==="community")$("dateFilter").value="all";limit=12;render();storeNewsFilters()}));
$("loadMore").addEventListener("click",()=>{limit+=12;render()});
load();archive();
