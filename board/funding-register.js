/* Board-only funding summary and project ideas; no public card renderer. */
(()=>{"use strict";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const projectIdeas=Object.freeze({
 "rbms-cwdf-2027": "Pilot a landowner-agreed Nanny riparian buffer and sediment-interception site; fund baseline and follow-up water-quality assessments.",
 "rbms-small": "Run a volunteer water-quality training day at Sonairte and a supervised Nanny or Delvin survey.",
 "carranstown-2027": "Create a native river-edge habitat demonstration or interpretation space in a qualifying Duleek/Carranstown location.",
 "meath-lep-2027": "Provide eligible monitoring equipment and recover qualifying insurance or professional costs already incurred.",
 "rbms-csf-2027": "Fund a part-time catchment coordinator: grant applications, volunteer coordination, reporting and eligible core administration.",
 "rbms-csf-next": "Prepare a funded coordinator post with a costed 12-month work programme, governance and reporting commitments.",
 "ifi-habitats-2027": "With IFI or an angling partner, assess fish-passage and spawning habitat and deliver an agreed habitat improvement.",
 "heritage-2027": "Document and restore a suitable riverbank heritage habitat; pair ecological assessment with local heritage interpretation.",
 "cfi-biodiversity": "Commission an ecologist-led community biodiversity action plan for a priority Nanny or Delvin subcatchment.",
 "leader-meath": "Develop a rural landowner and community demonstration of riparian buffers or nature-based flood resilience.",
 "fingal-community": "Organise a Delvin community river-monitoring and habitat-awareness programme with local volunteers.",
 "meath-leaf": "Create a community native-plant riparian demonstration with Meath partners, subject to future scheme themes.",
 "patagonia": "Develop a grassroots river stewardship and pollution-prevention outreach programme; avoid capital works or lobbying.",
 "ireland-funds": "Explore core operational support for community engagement and coordination only if organisational eligibility is resolved.",
 "cfi-biodiversity-2026": "Commission an ecologist-led subcatchment biodiversity plan or deliver a specific priority from an existing plan.",
 "fingal-leaf-2026": "Work with an eligible Fingal community group on Delvin habitat enhancement, planting or volunteer training.",
 "meath-ccap-phase2": "Demonstrate eligible community climate resilience through rainwater retention or native habitat measures; verify themes.",
 "fingal-ccap-phase2": "Partner on a rural Fingal climate-resilience demonstration, such as a community rain garden or water-retention site.",
 "npws-pathfinder-2027": "Propose a partner-led Nanny Estuary restoration demonstrator with ecological baseline, land permissions and measurable outcomes.",
 "rbms-csf-stream1": "Cover eligible insurance, accounts, governance, website and training costs; keep Trust-wide payroll separate.",
 "heritage-hosf-2027": "Seek support for a part-time natural-heritage coordinator managing volunteers, heritage projects, governance and records; verify role.",
 "rivers-trust-development": "Seek successor capacity funding for a small paid coordinator, shared governance and technical support; no current call confirmed.",
 "life-clima-2026": "Join a larger consortium demonstrating stacked nature-based solutions for floodplain retention and climate resilience.",
 "bim-flag-ne-2027": "Develop a modest coastal-community Nanny Estuary habitat and interpretation project, with local partners.",
 "npws-natura-2026": "Map saltmarsh habitat and Spartina extent in the Nanny Estuary SPA; prepare authorised conservation and monitoring actions.",
 "changex-servicenow-2026": "Deliver a small community rainwater-retention or riparian habitat project with volunteer participation and measured outcomes.",
 "leader-dublin": "Develop a Delvin rural river-stewardship demonstration with an eligible Fingal landowner or community partner.",
 "ri-discover-2026": "Create a paid project-coordinator-led catchment citizen-science programme with Sonairte and an education partner.",
 "ri-science-week-2026": "Host hands-on river science demonstrations, macroinvertebrate learning and water-quality education at Sonairte.",
 "epa-sponsorship-2027": "Run a public water-quality and pollution-prevention workshop with practical demonstrations and a community action guide.",
 "clean-coasts-2026": "Equip and organise a small estuary litter survey and clean-up with an established Clean Coasts group.",
 "rbms-water-heritage-2026": "Deliver a guided Nanny river heritage walk and water-quality interpretation event during Heritage Week.",
 "meath-community-2026": "Hold a community river-awareness or volunteer recruitment event in Meath using eligible event costs.",
 "life-nature-2026": "Join an experienced conservation consortium contributing authorised estuary habitat restoration, monitoring and community engagement.",
 "npws-lbaf": "Pitch a council-led Nanny/Delvin habitat survey or invasive-species action as a delivery partner, not direct applicant.",
 "erasmus-ka210-2027": "Develop adult-learning modules on river stewardship and citizen science with a European community education partner.",
 "ien-core": "Explore capacity and network support if membership requirements can be met; do not budget on assumed entitlement.",
 "epa-research-2026": "Partner with a university on a Nanny/Delvin nature-based solutions field demonstrator and quality-assured monitoring.",
 "eirgrid-east-meath-north-dublin": "Test a host-community river biodiversity or monitoring project within the verified eligible area; retain Trust independence.",
 "seai-ress-community-benefit": "Match eligible renewable-energy fund areas with a local riparian restoration or community monitoring proposal.",
 "gsi-geoheritage-2027": "Develop a geological and hydrological river-landscape trail with a qualified specialist and accessible interpretation.",
 "heritage-stewardship-2027": "Partner with an eligible public-sector lead on a river heritage conservation and climate-resilience study; exclude payroll overhead.",
 "rivers-trust-tesco-partnership": "Explore an agreed farm water-stewardship demonstration on the Nanny or Delvin with landowners and a delivery partner."
});
if(typeof window!=="undefined")window.NDRTProjectIdeas=projectIdeas;
const zone="Europe/Dublin";
const fmt=v=>v?new Date(v.length===10?v+"T12:00:00Z":v).toLocaleDateString("en-IE",{day:"numeric",month:"short",year:"numeric",timeZone:zone}):"Not confirmed";
const dayISO=(ms=Date.now())=>{const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(ms);const obj=Object.fromEntries(parts.map(x=>[x.type,x.value]));return obj.year+"-"+obj.month+"-"+obj.day};
const offsetFormatter=new Intl.DateTimeFormat("en",{timeZone:zone,timeZoneName:"longOffset"});
const deadlineCache=new Map();
const deadlineTime=p=>{
 if(!p.deadline)return Infinity;
 const key=p.deadline+"|"+(p.deadline_time||"");if(deadlineCache.has(key))return deadlineCache.get(key);
 const wall=Date.parse(p.deadline+"T"+(p.deadline_time?p.deadline_time+":00Z":"23:59:59Z"));
 if(!Number.isFinite(wall))return Infinity;
 // Apply the Irish time-zone offset, including daylight savings.
 const offset=offsetFormatter.formatToParts(wall).find(x=>x.type==="timeZoneName")?.value||"GMT";
 const m=offset.match(/GMT([+-])(\d{2}):(\d{2})/);
 const timestamp=wall-(m?(m[1]==="-"?-1:1)*(Number(m[2])*60+Number(m[3]))*60000:0);deadlineCache.set(key,timestamp);return timestamp;
};
const status=p=>p.archived?"retired":p.status!=="open"?p.status:p.lifecycle?.state==="uncertain"?"enquire":p.opens&&p.opens>dayISO()?"watch":nextDeadline(p)?"open":(p.deadline||p.additional_deadlines?.length)?"closed":"enquire";
window.NDRTFundingStatus=status;

window.NDRTDeadlineTime=deadlineTime;
const active=p=>["open","rolling"].includes(status(p));
function nextDeadline(p){const ds=[p.deadline,...(p.additional_deadlines||[])].filter(Boolean).sort();return ds.map(d=>({...p,deadline:d,deadline_time:p.deadline_times?.[d]||(d===p.deadline?p.deadline_time:null)})).find(x=>deadlineTime(x)>=Date.now())||null}
window.NDRTProgrammes=fetch("../funding/data/programmes.json",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error(r.status);const j=await r.json();if(!Array.isArray(j.programmes)||!j.programmes.length)throw Error('Invalid register');return j});
function updateSummary(data,checked){

  const upcoming=data.filter(p=>status(p)==="open").map(nextDeadline).filter(Boolean).sort((a,b)=>deadlineTime(a)-deadlineTime(b));
  $("openCount").textContent=data.filter(p=>status(p)==="open").length;
  const rollingCount=$("rollingCount");if(rollingCount)rollingCount.textContent=data.filter(p=>status(p)==="rolling").length;
  $("coreCount").textContent=data.filter(p=>active(p)&&["yes","conditional"].includes(p.coverage?.admin)).length;
  $("nextDate").textContent=upcoming.length?fmt(upcoming[0].deadline):"None verified";
  $("fundingUpdated").textContent="Curated register checked "+fmt(checked)+" · Includes source-assessed discoveries";
  $("boardDeadlines").innerHTML=upcoming.length?upcoming.slice(0,3).map(p=>'<li><span><strong>'+esc(p.name)+'</strong></span><time datetime="'+esc(p.deadline)+'">'+esc(fmt(p.deadline))+(p.deadline_time?' · '+esc(p.deadline_time):'')+'</time></li>').join(""):"<li>No confirmed upcoming deadlines.</li>";
}
window.NDRTUpdateFundingSummary=updateSummary;
async function load(){try{const j=await window.NDRTProgrammes;updateSummary(j.programmes,j.checked); }catch(e){$("fundingUpdated").textContent="Register unavailable";$("boardDeadlines").textContent="Deadlines unavailable. Reload to retry.";}
}
load();
})();

