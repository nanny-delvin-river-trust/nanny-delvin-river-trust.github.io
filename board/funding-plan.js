/* NDRT v7.5.11 Web: public client code; plan records stay in this browser. */
(()=>{
'use strict';
const storage=window.NDRTLocalPlan;if(!storage)return;
const root=document.querySelector('main');if(!root||root.id!=='boardMain')return;
const boardFundingHistory=document.getElementById('boardFundingHistoryTemplate')?.innerHTML||'';
const key='ndrt-funding-board-plan-v1', roles=['Funding lead','Finance / governance','Science / project design','Community / partnerships'];
const stages=['Not started','Eligibility check','Preparing','Board approval','Ready to submit','Submitted','Awarded','Unsuccessful','Deferred','Not proceeding'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const utc=d=>new Date(d+'T12:00:00Z');const iso=d=>d.toISOString().slice(0,10);
function todayISO(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const m=Object.fromEntries(parts.map(x=>[x.type,x.value]));return `${m.year}-${m.month}-${m.day}`}
const today=todayISO(), addDays=(d,n)=>iso(new Date(utc(d).getTime()+n*86400000)), fmt=(d)=>d?utc(d).toLocaleDateString('en-IE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Not set';
const monthKey=d=>d.slice(0,7);const monthName=m=>utc(m+'-01').toLocaleDateString('en-IE',{month:'short',year:'numeric',timeZone:'UTC'});
// Streams share a single bid decision; future watch duplicates map to their evidence-backed past record.
const aliases={'rbms-csf-stream1':'rbms-csf-2027','rbms-csf-next':'rbms-csf-2027','cfi-biodiversity':'cfi-biodiversity-2026'};
const canonical=id=>aliases[id]||id;
const objectives=[
 {id:'admin',name:'Restore paid administrative capacity',priority:'Critical',measure:'Paid coordinator hours or FTE sustainably funded'},
 {id:'sustainable',name:'Financial sustainability',priority:'Critical',measure:'Core costs covered; reserve and cash-flow plan'},
 {id:'restoration',name:'Measurable catchment restoration',priority:'High',measure:'Habitat extent, intervention survival and water-quality evidence'},
 {id:'monitoring',name:'Monitoring and scientific capacity',priority:'High',measure:'Quality-assured monitoring sites, datasets and reporting'},
 {id:'community',name:'Community participation',priority:'High',measure:'Active volunteers, landowner agreements and repeat engagement'}
];
const objectiveIds=objectives.map(o=>o.id);
const strategyStatuses=['Proposed','Agreed','In progress','Achieved','Deferred'];
const storedDefault=()=>({version:1,members:roles.map(()=>''),items:{},strategy:{},reviewed_programmes:{},lead_reviews:{},planner:{mode:'baseline',period:'12',start:monthKey(today),length:12,objectives:[],needs:[]}});
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(utc(v).valueOf())&&iso(utc(v))===v?v:'';
const cleanText=(v,n)=>typeof v==='string'?v.slice(0,n):'';
const moneyValue=v=>typeof v==='string'&&v.trim()!==''&&/^\d+(?:\.\d{1,2})?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)<=1e9?v:'';
const moneyFmt=v=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:2}).format(v);
function objectiveItem(o){return state.strategy[o.id]??{status:'Proposed',priority:o.priority,owner:'',target:'',action:'',notes:''}}
function editObjective(o){return state.strategy[o.id]??=objectiveItem(o)}
function suggestedObjective(p){const c=p.coverage||{};if(p.board_objective&&objectiveIds.includes(p.board_objective))return p.board_objective;if(['yes','conditional','historical'].includes(c.admin))return 'admin';if(['yes','conditional','historical'].includes(c.running))return 'sustainable';if(/research|monitoring|science/i.test(p.name))return 'monitoring';if(/events|community|erasmus|heritage week/i.test(p.name)&&!p.types?.includes('core'))return 'community';return 'restoration'}
function objectiveOptions(p,i){return '<option value="">Unassigned · suggest '+esc(objectives.find(o=>o.id===suggestedObjective(p)).name)+'</option>'+objectives.map(o=>`<option value="${o.id}" ${i.objective===o.id?'selected':''}>${esc(o.name)}</option>`).join('')}

let state=storedDefault(), publicProgrammes=[], all=[], catalogue=[], selected='now', saveOK=true, expanded=new Set(), settingsOpen=false,strategyOpen=false;
function cleanState(input){if(!input||input.version!==1||!Array.isArray(input.members)||!input.items||typeof input.items!=='object'||Array.isArray(input.items))throw Error('Not an NDRT plan export (version 1).');const r=storedDefault();r.members=roles.map((_,i)=>typeof input.members[i]==='string'?input.members[i].slice(0,100):'');for(const [id,v] of Object.entries(input.items)){if(!/^[a-z0-9-]{1,100}$/.test(id)||!v||typeof v!=='object')continue;const date=typeof v.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&Number.isFinite(utc(v.date).valueOf())?v.date:'';const suggestion=typeof v.suggested_date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v.suggested_date)&&Number.isFinite(utc(v.suggested_date).valueOf())?v.suggested_date:'';r.items[id]={suggested_date:suggestion,suggested_kind:typeof v.suggested_kind==='string'?v.suggested_kind.slice(0,100):'',include:v.include===true,considered:v.considered===true,application_deadline:validDate(v.application_deadline),owner:['0','1','2','3'].includes(String(v.owner))?String(v.owner):'',stage:stages.includes(v.stage)?v.stage:stages[0],date,action:typeof v.action==='string'?v.action.slice(0,1000):'',notes:typeof v.notes==='string'?v.notes.slice(0,3000):'',target:typeof v.target==='string'?v.target.slice(0,80):'',objective:objectiveIds.includes(v.objective)?v.objective:'',submitted:validDate(v.submitted),reference:cleanText(v.reference,150),award_eur:moneyValue(v.award_eur),received_eur:moneyValue(v.received_eur),evidence:cleanText(v.evidence,1000),outcome:cleanText(v.outcome,1500)};}for(const o of objectives){const v=input.strategy?.[o.id];if(!v||typeof v!=='object')continue;r.strategy[o.id]={status:strategyStatuses.includes(v.status)?v.status:'Proposed',priority:['Critical','High','Medium','Low'].includes(v.priority)?v.priority:o.priority,owner:['0','1','2','3'].includes(String(v.owner))?String(v.owner):'',target:cleanText(v.target,500),action:cleanText(v.action,1000),notes:cleanText(v.notes,1500)};}r.reviewed_programmes=cleanReviewed(input.reviewed_programmes);r.lead_reviews=cleanReviews(input.lead_reviews);r.planner=input.planner||r.planner;return r}
try{const raw=storage.getItem(key);if(raw)state=cleanState(JSON.parse(raw))}catch(e){saveOK=false}
function save(){try{const encoded=JSON.stringify(state);if(storage.getItem(key)!==encoded)storage.setItem(key,encoded);saveOK=true}catch(e){saveOK=false} const n=document.getElementById('planSaveStatus');if(n)n.textContent=saveOK?'Saved in this browser':'Local save failed. Export JSON before leaving.'}
const dated=actualDeadlines;
const priority=p=>p.recommended_rank??(p.priority==='High'?30:50);
function recommendedRole(p){if(p.board_objective)return ['admin','sustainable'].includes(p.board_objective)?1:p.board_objective==='community'?3:2;if(['rbms-csf-2027','heritage-hosf-2027','rivers-trust-development','ien-core','meath-lep-2027'].includes(p.id))return 1;if(p.id.includes('science')||p.id.includes('epa-sponsorship')||p.id.includes('erasmus')||p.id.includes('heritage')||p.id.includes('clean-coasts'))return 3;if(p.id.includes('leader')||p.id.includes('life')||p.id.includes('research'))return 0;return 2}
function defaultInclude(p){if(isArchived(p)||p.lifecycle?.state==='uncertain')return false;if(p.automatic_assessment)return ['likely','conditional'].includes(p.automatic_assessment.decision)&&!p.board_reviewed||p.board_recommended===true;if(p.board_reviewed)return p.board_recommended===true;return Number.isFinite(p.recommended_rank)||['open','rolling'].includes(p.status)||p.id==='rivers-trust-development'}
function item(p){return state.items[p.id]??{include:false,considered:false,application_deadline:"",owner:'',stage:stages[0],date:'',action:'',notes:'',target:'',objective:'',submitted:'',reference:'',award_eur:'',received_eur:'',evidence:'',outcome:''}}
function editItem(p){return state.items[p.id]??=item(p)}
// A fresh one-window selection can be made without a second click. Never
// silently move an existing decision to a different or expired window.
function setConsidered(p,checked){const i=editItem(p);i.considered=checked;const ds=actualDeadlines(p);if(checked&&!i.application_deadline&&ds.length===1)i.application_deadline=ds[0];return i}
function announcedWindow(p){return !isArchived(p)&&p.status==='watch'&&validDate(p.opens)&&validDate(p.deadline)&&p.opens<=p.deadline&&p.deadline>=today?{opens:p.opens,closes:p.deadline}:null}
function windowNote(p){const a=announcedWindow(p);return a?'Announced window: '+fmt(a.opens)+' to '+fmt(a.closes)+' · not verified open':'No confirmed new deadline'}
function nextReview(p){if(isArchived(p))return {date:today,kind:'Archived record · no new application'};const future=dated(p);if(future.length)return {date:[today,addDays(future[0],-28)].sort().pop(),kind:'Preparation target (internal)'};const a=announcedWindow(p);if(a)return {date:[today,addDays(a.opens,-14)].sort().pop(),kind:'Prepare / recheck announced call (internal)'};
 if(p.lifecycle?.next_review)return {date:p.lifecycle.next_review<today?today:p.lifecycle.next_review,kind:'Funding recheck (internal)'};
 // A monitor month is an editorial review month, never a forecast of the actual call deadline.
 if(p.status==='enquire'||p.status==='rolling'||p.id==='rbms-csf-2027'||p.id==='rivers-trust-development'||p.id==='npws-natura-2026')return {date:today,kind:'Check / enquire now (internal)'};
 let m=p.monitor_month|| (p.deadline?Math.max(1,Number(p.deadline.slice(5,7))-2):Number(today.slice(5,7)));
 let y=Number(today.slice(0,4));let target=`${y}-${String(m).padStart(2,'0')}-01`;if(monthKey(target)<monthKey(today))target=`${y+1}-${String(m).padStart(2,'0')}-01`;if(target<today)target=today;
 return {date:target,kind:'Monitoring reminder (indicative)'};
}
function deadlineLabel(p,d){const t=p.deadline_times?.[d]||(d===p.deadline?p.deadline_time:null);return fmt(d)+(t?' · '+t+' Irish time':' · time not confirmed') }
function chosenDeadline(p){const d=item(p).application_deadline;return d&&actualDeadlines(p).includes(d)?d:''}
function task(p){const i=item(p),follow=['Submitted','Awarded'].includes(i.stage),choice=follow?'':chosenDeadline(p),allDates=dated(p),selected=i.considered,base=nextReview(p);
 const dates=follow?[]:selected?(choice?[choice]:[]):allDates;
 const suggestion=selected&&(allDates.length||i.application_deadline)?(choice?{date:[today,addDays(choice,-28)].sort().pop(),kind:'Preparation target (internal)'}:{date:today,kind:'Choose / verify application window'}):base;
 return {p,i,date:follow?(i.date||''):(i.date||suggestion.date),kind:follow?'User-set follow-up':i.date?'User-set next action':suggestion.kind,deadlines:dates,allDates,choice};}
function deadlineSelector(p,i){const ds=actualDeadlines(p),d=i.application_deadline||'',stale=d&&!ds.includes(d);if(!ds.length&&!d)return '<small>'+esc(windowNote(p))+' · enquiry or monitoring only</small>';return `<label class="v75-round">Application window<select data-field="application_deadline" aria-label="Application deadline for ${esc(name(p))}"><option value="">Choose a deadline</option>${stale?`<option value="${esc(d)}" selected>${esc(fmt(d))} · no longer current</option>`:''}${ds.map(x=>opt(x,fmt(x)+((p.deadline_times?.[x]||(x===p.deadline?p.deadline_time:null))?' · '+(p.deadline_times?.[x]||p.deadline_time)+' Irish time':''),d)).join('')}</select></label>${stale?'<small role="status">Previously chosen deadline is no longer current. Verify and select again.</small>':''}`}
function plannedAction(t){if(isArchived(t.p)&&!['Submitted','Awarded'].includes(t.i.stage))return 'Archived: no new application. Retain the Board record and review any outstanding action.';if(t.i.considered&&!t.choice&&(t.allDates.length||t.i.application_deadline)&&!['Submitted','Awarded'].includes(t.i.stage))return 'Choose or revalidate one current official application window before submitting.'+(t.i.action?' Existing action: '+t.i.action:'');if(t.i.considered&&!['Submitted','Awarded'].includes(t.i.stage)&&!['open','rolling'].includes(t.p.status))return 'Enquiry / preparation only; no verified open application window. '+(t.i.action||t.p.action||t.p.next_preparation||'Recheck official source.');if(t.i.action)return t.i.action;return t.i.action||(t.i.considered&&t.choice&&t.allDates.length>1?'Confirm eligibility, agree budget and prepare for the selected application window.':t.p.action||t.p.next_preparation||'Agree next action.')}
const done=i=>['Submitted','Awarded','Unsuccessful','Deferred','Not proceeding'].includes(i.stage);
const plan=document.createElement('section');plan.id='ndrtPrivatePlan';root.append(plan);

function memberName(i){return state.members[Number(i)]||roles[Number(i)]+' (name not assigned)'}
function ownerOptions(i){return '<option value="">Unassigned</option>'+roles.map((r,n)=>`<option value="${n}" ${i.owner===String(n)?'selected':''}>${esc(memberName(n))}</option>`).join('')}
const csvEscape=value=>{let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
function download(name,contents,type){const u=URL.createObjectURL(new Blob([contents],{type})),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}
function exportCSV(){const h=['Programme','Owner','Suggested role','Stage','Next action date','Timing basis','Chosen application deadline','Other available verified deadlines','Next action','Target EUR / note','Strategic objective','Submitted date','Application reference','Award EUR','Received EUR','Award evidence','Delivery / outcomes','Notes','Official URL'];const lines=[h,...catalogue.filter(p=>item(p).considered).map(p=>{const t=task(p),i=t.i;return [p.name,i.owner===''?'Unassigned':memberName(i.owner),roles[recommendedRole(p)],i.stage,t.date,t.kind,t.choice?deadlineLabel(p,t.choice):'',t.allDates.filter(d=>d!==t.choice).join('; '),plannedAction(t),i.target,objectives.find(o=>o.id===i.objective)?.name||'',i.submitted||'',i.reference||'',i.award_eur||'',i.received_eur||'',i.evidence||'',i.outcome||'',i.notes,p.url]})];download('NDRT-funding-plan-'+today+'.csv','\uFEFF'+lines.map(r=>r.map(csvEscape).join(',')).join('\r\n'),'text/csv;charset=utf-8')}
const shortNames={'heritage-hosf-2027':'Heritage Organisations Support Fund','rbms-csf-2027':'RBMS Catchment Support Fund','rbms-cwdf-2027':'Community Water Development Fund','npws-natura-2026':'NPWS Peatlands & Natura','bim-flag-ne-2027':'BIM FLAG North East','ri-discover-2026':'Research Ireland Discover','ri-science-week-2026':'Research Ireland Science Week','epa-sponsorship-2027':'EPA Sponsorship','cfi-biodiversity-2026':'Community Foundation Biodiversity','rivers-trust-development':'Rivers Trust core funding','leader-dublin':'LEADER Dublin Rural','leader-meath':'LEADER Meath','meath-lep-2027':'Meath Local Enhancement','carranstown-2027':'Carranstown Environmental Grant','erasmus-ka210-2027':'Erasmus+ Small-scale Partnerships','rbms-small':'RBMS Small Grants & Events','ien-core':'IEN core funding'};
const pastRound=p=>p.status==='closed'||(!dated(p).length&&(p.status==='watch'||(!!p.deadline&&p.deadline<today)));
const name=p=>p.automatic_assessment?p.name:shortNames[p.id]||p.name.replace(/ · Standard Action Projects 2026$/,'').replace(/ 2026$/,'').replace(/ 2027$/,'');
function purpose(p){if(isArchived(p))return 'Archived funding · no new application';const c=p.coverage||{},old=pastRound(p);if(['yes','conditional'].includes(c.admin))return (old?'Past round: ':'')+(c.admin==='yes'?'Admin salary allowed':'Admin salary may qualify');if(c.admin==='historical')return 'Past core funding route';if(['yes','conditional'].includes(c.project_admin))return (old?'Past round: ':'')+'Project administration '+(c.project_admin==='conditional'?'(verify)':'');if(['yes','conditional'].includes(c.project_staff))return (old?'Past round: ':'')+'Project staff '+(c.project_staff==='conditional'?'(verify)':'');if(p.types?.includes('project'))return 'Environmental project';return 'Funding route to check'}
function editDetails(t){const {p,i,date,deadlines}=t;const past=pastRound(p);return `<p><strong>${past?'Previous round amount':'Grant amount'}:</strong> ${esc(p.amount)}${t.allDates.length>1?` · All confirmed dates: ${t.allDates.map(fmt).join('; ')}`:''}</p><div class="plan-fields"><label>Next action date<input type="date" data-field="date" value="${esc(i.date||date)}"></label><label>Proposed funding / match<input data-field="target" value="${esc(i.target)}" placeholder="To agree"></label><label class="span-all">Strategic objective<select data-field="objective">${objectiveOptions(p,i)}</select></label><label>Submitted date<input type="date" data-field="submitted" value="${esc(i.submitted||'')}"></label><label>Application reference<input data-field="reference" value="${esc(i.reference||'')}" placeholder="Optional reference"></label><label>Confirmed written award (€)<input type="number" min="0" max="1000000000" step="0.01" data-field="award_eur" value="${esc(i.award_eur||'')}" placeholder="Not recorded"></label><label>Actual cash received (€)<input type="number" min="0" max="1000000000" step="0.01" data-field="received_eur" value="${esc(i.received_eur||'')}" placeholder="Not recorded"></label><label class="span-all">Award evidence / conditions<textarea data-field="evidence" placeholder="Decision letter, conditions, evidence location">${esc(i.evidence||'')}</textarea></label><label class="span-all">Delivery / measurable outcomes<textarea data-field="outcome" placeholder="Record verified outputs or impact, not assumed results">${esc(i.outcome||'')}</textarea></label><label class="span-all">Next action<textarea data-field="action" placeholder="${esc(p.action)}">${esc(i.action)}</textarea></label><label class="span-all">Board notes / decision<textarea data-field="notes">${esc(i.notes)}</textarea></label></div><div class="plan-actions">${safeURL(p.url)?'<a href="'+esc(safeURL(p.url))+'" target="_blank" rel="noopener noreferrer">Official source</a>':'Official source unavailable'}<button type="button" class="text-button" data-reset-date="${esc(p.id)}">Reset suggested date</button></div>`}
const activeStage=i=>['Preparing','Board approval','Ready to submit'].includes(i.stage);
function strategyRow(o){const i=objectiveItem(o);return `<article class="strategy-row" data-objective="${o.id}"><div class="strategy-summary"><strong>${esc(o.name)}</strong><span class="chip ${i.priority==='Critical'?'priority':'neutral'}">${esc(i.priority)}</span></div><p class="strategy-measure">Measure: ${esc(o.measure)}</p><span class="objective-state">${esc(i.status)} · ${i.owner===''?'Unassigned':esc(memberName(i.owner))}${i.target?' · '+esc(i.target):''}</span><details class="strategy-detail" data-strategy="${o.id}" ${expanded.has('strategy-'+o.id)?'open':''}><summary>Agree target / action</summary><div class="plan-fields"><label>Priority<select data-strategy-field="priority">${['Critical','High','Medium','Low'].map(x=>`<option ${i.priority===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Decision status<select data-strategy-field="status">${strategyStatuses.map(x=>`<option ${i.status===x?'selected':''}>${x}</option>`).join('')}</select></label><label>Owner<select data-strategy-field="owner">${ownerOptions(i)}</select></label><label>Measurable target<input data-strategy-field="target" value="${esc(i.target)}" placeholder="To agree"></label><label class="span-all">Next strategic action<textarea data-strategy-field="action">${esc(i.action)}</textarea></label><label class="span-all">Board decision / evidence<textarea data-strategy-field="notes">${esc(i.notes)}</textarea></label></div></details></article>`}
function financeStats(tasks){const awards=tasks.filter(t=>t.i.stage==='Awarded'&&moneyValue(t.i.award_eur)!=='');const receipts=tasks.filter(t=>t.i.stage==='Awarded'&&moneyValue(t.i.received_eur)!=='');const sum=(rs,k)=>rs.reduce((n,t)=>n+Number(t.i[k]),0);return {awards:awards.length?moneyFmt(sum(awards,'award_eur')):'Not recorded',received:receipts.length?moneyFmt(sum(receipts,'received_eur')):'Not recorded',submitted:tasks.filter(t=>t.i.stage==='Submitted').length}}
// The generated plan is separate from application decisions, so changing a
// report filter cannot erase owners, application stages, notes or awards.
// One human-readable focus replaces the two former Boolean filters.
const focusOptions=[['recommended','Recommended to consider'],['all','All opportunities'],['added','Automatically added'],['archived','Archived funding'],['my-plan','My plan (selected)'],['governance','Governance compatibility'],['admin','Paid administrator / coordinator'],['project-staff','Project staff & administration'],['running','Running costs'],['restoration','River & habitat restoration'],['monitoring','Monitoring & science'],['community','Community & education']];
const focusLabels=Object.fromEntries(focusOptions);
const legacyNeedIds=['admin','project_admin','project_staff','running','project'];
const oldObjectives={admin:'admin',sustainable:'running',restoration:'restoration',monitoring:'monitoring',community:'community'};
const oldNeeds={admin:'admin',project_admin:'project-staff',project_staff:'project-staff',running:'running',project:'restoration'};
let boardSearch='';
const historyBasis={
 'rbms-csf-2027':'2027 round: application prepared, not submitted. Funding stream unverified. Review both streams and prepare for the next call.',
 'rivers-trust-development':'Previous core funding supported administrative capacity; no further support reported by November 2026. Renewal submission and award allocation unverified. Review replacement capacity funding.'
};
let coverageAudit=null,sourceRegistryReady=false;
let discoveryState={status:'loading',generated_at:null,leads:[],sources:[]},registerChecked='',monitoredSources=[];
function plannerDefaults(){return {mode:'baseline',focus:'recommended',period:'12',start:monthKey(today),length:12,objectives:[],needs:[]}}
function cleanPlanner(v){
 const d=plannerDefaults();if(!v||typeof v!=='object')return d;
 const objectives=Array.isArray(v.objectives)?[...new Set(v.objectives.filter(x=>objectiveIds.includes(x)))]:[];
 const needs=Array.isArray(v.needs)?[...new Set(v.needs.filter(x=>legacyNeedIds.includes(x)))]:[];
 // Keep former selection metadata; a complex legacy combination is reopened as recommended.
 const legacy=v.mode!=='strategy'?'recommended':objectives.length+needs.length===0?'my-plan':objectives.length+needs.length===1?(oldObjectives[objectives[0]]||oldNeeds[needs[0]]):'recommended';
 const focus=Object.hasOwn(focusLabels,v.focus)?v.focus:legacy||'recommended';
 return {mode:focus==='recommended'?'baseline':'strategy',focus,period:['1','3','6','12','rest','next-year','custom','all'].includes(v.period)?v.period:d.period,start:typeof v.start==='string'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(v.start)&&v.start>=monthKey(today)?v.start:d.start,length:Number.isInteger(Number(v.length))?Math.max(1,Math.min(24,Number(v.length))):d.length,objectives,needs}
}
function monthShift(m,n){const [y,k]=m.split('-').map(Number);return iso(new Date(Date.UTC(y,k-1+n,1,12))).slice(0,7)}
function periodRange(cfg){
 let start=monthKey(today),n=Number(cfg.period)||12,from=today,to,rolling=['1','3','6','12'].includes(cfg.period);
 if(rolling){
  const limitMonth=monthShift(start,n),last=Number(addDays(monthShift(limitMonth,1)+'-01',-1).slice(8));
  const exclusive=limitMonth+'-'+String(Math.min(Number(today.slice(8)),last)).padStart(2,'0');
  to=addDays(exclusive,-1);
 }else{
  if(cfg.period==='rest')n=13-Number(start.slice(5));
  if(cfg.period==='next-year'){start=(Number(today.slice(0,4))+1)+'-01';n=12}
  if(cfg.period==='custom'){start=cfg.start;n=cfg.length}
  from=start===monthKey(today)?today:start+'-01';
  to=addDays(monthShift(start,n)+'-01',-1);
 }
 const keys=[];for(let m=monthKey(from);m<=monthKey(to);m=monthShift(m,1))keys.push(m);
 return {keys,from,to,label:cfg.period==='rest'?'Rest of '+today.slice(0,4):cfg.period==='next-year'?'Next calendar year':cfg.period==='custom'?'Custom monthly plan':'Next '+n+' month'+(n===1?'':'s')}
}
function actualDeadlines(p){if(isArchived(p)||p.status!=='open'||validDate(p.opens)&&p.opens>today||p.lifecycle?.state==='uncertain'||p.lifecycle?.call_status&&p.lifecycle.call_status!=='open')return [];return [...new Set([p.deadline,...(p.additional_deadlines||[])].filter(d=>validDate(d)&&d>=today&&(!window.NDRTDeadlineTime||window.NDRTDeadlineTime({...p,deadline:d,deadline_time:p.deadline_times?.[d]||(d===p.deadline?p.deadline_time:null)})>=Date.now())))].sort()}
let variantsById=new Map(),wordsById=new Map(),wordCorpus=new Set();
function indexCatalogue(){
 variantsById=new Map();wordsById=new Map();wordCorpus=new Set();
 for(const x of all){
  const k=canonical(x.id);if(!variantsById.has(k))variantsById.set(k,[]);variantsById.get(k).push(x);
  const words=new Set(searchableWords(x));wordsById.set(x.id,words);for(const w of words)wordCorpus.add(w);
 }
}
function candidateVariants(p){return variantsById.get(p.id)||[p]}
function predictedObjectives(p){const i=item(p);if(i.objective)return [i.objective];const set=new Set([suggestedObjective(p)]);for(const candidate of candidateVariants(p)){const c=candidate.coverage||{},txt=[candidate.name,candidate.description,candidate.eligibility].join(' ').toLowerCase();if(['yes','conditional','historical'].includes(c.admin))set.add('admin');if(['yes','conditional','historical'].includes(c.running))set.add('sustainable');if(candidate.types?.includes('project')&&/habitat|restor|river|biodivers|peatland|water|natural heritage|nature/.test(txt))set.add('restoration');if(/science|monitoring|research|sampling|survey|data collection/.test(txt))set.add('monitoring');if(/community|engagement|volunteer|educat|partnership|outreach/.test(txt))set.add('community')}return [...set]}
function focusMatches(p,cfg){
 const f=cfg.focus;if(f==='archived')return isArchived(p);if(f==='my-plan')return item(p).considered;if(isArchived(p))return false;const variants=candidateVariants(p), covers=keys=>variants.some(x=>keys.some(k=>['yes','conditional','historical'].includes(x.coverage?.[k])));
 if(f==='recommended')return baselineCandidate(p);
 if(f==='all'||f==='governance')return true;
 if(f==='added')return !!p.automatic_assessment;
 if(f==='admin')return covers(['admin'])||p.board_objective==='admin';
 if(f==='project-staff')return covers(['project_admin','project_staff']);
 if(f==='running')return covers(['running'])||p.board_objective==='sustainable';
 return predictedObjectives(p).includes(f)||variants.some(x=>{
 const t=[x.name,x.description,x.eligibility].join(' ').toLowerCase();
 return f==='restoration'?x.types?.includes('project')&&/habitat|restor|river|biodivers|peatland|water|natural heritage|nature/.test(t):f==='monitoring'?/science|monitoring|research|sampling|survey|data collection/.test(t):f==='community'?/community|engagement|volunteer|educat|partnership|outreach/.test(t):false;
 });
}
function searchableWords(x){return [x.name,x.funder,x.description,x.eligibility,x.area,x.amount,x.requirements,...governanceSearchWords(x)].join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]}
function searchMatches(p,q){
 const tokens=q.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 if(!tokens.length)return true;
 return candidateVariants(p).some(x=>{const words=wordsById.get(x.id)||new Set();return tokens.every(t=>wordCorpus.has(t)?words.has(t):[...words].some(w=>w.startsWith(t)))});
}
function scopeProgrammes(cfg){return catalogue.filter(p=>focusMatches(p,cfg)&&searchMatches(p,boardSearch))}

function baselineCandidate(p){return !isArchived(p)&&p.lifecycle?.state!=='uncertain'&&(defaultInclude(p)||Object.hasOwn(historyBasis,p.id))}
function candidateReason(p){if(historyBasis[p.id])return 'Funding history: '+historyBasis[p.id];if(actualDeadlines(p).length)return 'Published deadline '+fmt(actualDeadlines(p)[0])+': verify eligibility and decide whether to prepare.';if(['rolling','enquire'].includes(p.status))return 'Check continuing availability and fit.';return 'Recommended past/future opportunity: check next call; no future deadline assumed.'}
function makePlan(cfg,printScope=false){const range=periodRange(cfg),chosen=printScope?catalogue.filter(p=>item(p).considered):scopeProgrammes(cfg),groups=Object.fromEntries(range.keys.map(m=>[m,[]])),outside=[];
 for(const p of chosen){const t=task(p),i=t.i;if(['Unsuccessful','Deferred','Not proceeding'].includes(i.stage))continue;
 const row=actionsInRange([t],cfg,range)[0];if(!row){outside.push(p.id);continue}const date=t.date||range.from,slot=row.date||date,scheduled=slot<range.from?range.from:slot;if(scheduled>range.to||!groups[monthKey(scheduled)]){outside.push(p.id);continue}
 groups[monthKey(scheduled)].push({id:p.id,name:name(p),date:scheduled,original:date,kind:t.kind,action:plannedAction(t),reason:purpose(p),owner:i.owner===''?'Unassigned':memberName(i.owner),stage:i.stage,url:p.url,carry:scheduled!==date,deadline:t.choice,deadlineLabel:t.choice?deadlineLabel(p,t.choice):''});}
 for(const rows of Object.values(groups))rows.sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name));return {range,chosen,groups,outside};}
const opt=(v,label,actual)=>'<option value="'+esc(v)+'" '+(v===actual?'selected':'')+'>'+esc(label)+'</option>';
let boardPage=0;
const boardRowOptions=[3,...Array.from({length:20},(_,i)=>(i+1)*5)];
const boardRowsKey='ndrt-board-action-rows';
const boardSortKey='ndrt-board-action-sort';
const sortOptions=[['target','Target date'],['added-desc','Date added · newest'],['added-asc','Date added · oldest']];
let boardSort='target';
try{const v=window.localStorage.getItem(boardSortKey);if(sortOptions.some(([k])=>k===v))boardSort=v}catch{}
function setBoardSort(v){if(!sortOptions.some(([k])=>k===v))return;boardSort=v;boardPage=0;try{window.localStorage.setItem(boardSortKey,v)}catch{}renderPlan()}
function normalizedStamp(v){if(typeof v!=='string')return '';if(validDate(v))return v;if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v)||!Number.isFinite(Date.parse(v))||!validDate(v.slice(0,10)))return '';return new Date(v).toISOString()}
function addedStamp(p){return normalizedStamp(p.added_at)||normalizedStamp(Object.values(state.lead_reviews).find(r=>r.programme===p.id&&r.status==='added')?.date)}
function addedLabel(p){const stamp=addedStamp(p);if(!stamp)return 'Date added not recorded';if(stamp.length===10)return 'Added '+fmt(stamp);return 'Added '+new Intl.DateTimeFormat('en-IE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Dublin'}).format(new Date(stamp))}
function compareTasks(a,b){if(boardSort!=='target'){const x=addedStamp(a.p),y=addedStamp(b.p);if(!!x!==!!y)return x?-1:1;if(x&&y){const diff=Date.parse(x)-Date.parse(y);if(diff)return boardSort==='added-desc'?-diff:diff}}
 return Number(activeStage(b.i))-Number(activeStage(a.i))||(a.date||'0000-00-00').localeCompare(b.date||'0000-00-00')||priority(a.p)-priority(b.p)||name(a.p).localeCompare(name(b.p))}
let boardRows=null;
try{const saved=Number(window.localStorage.getItem(boardRowsKey));if(boardRowOptions.includes(saved))boardRows=saved}catch{}
function setBoardRows(value){const n=Number(value);if(!boardRowOptions.includes(n))return;boardRows=n;boardPage=0;try{window.localStorage.setItem(boardRowsKey,String(n))}catch{}renderPlan()}

let managementOpen=false,intelOpen=false;
function setFocus(v){
 if(!Object.hasOwn(focusLabels,v))return;
 planner=cleanPlanner({...planner,focus:v,period:['archived','governance'].includes(v)?'all':planner.period});boardPage=0;selected='now';saveView();renderPlan();
}
function plannerControls(cfg,printCount,selectedCount){
 return `<section class="compact-plan-controls v6-controls v7-controls" aria-label="Funding plan">
 <div class="compact-plan-row">
 <label>Focus<select data-board-focus>${focusOptions.map(([v,l])=>opt(v,l,cfg.focus)).join('')}</select></label>
 <label>Period<select data-planner-field="period">${[['1','1 month'],['3','3 months'],['6','6 months'],['12','12 months'],['rest','Rest of this year'],['next-year','Next calendar year'],['custom','Custom monthly range'],['all','All records (no date filter)']].map(([v,l])=>opt(v,l,cfg.period)).join('')}</select></label>
 <label class="v7-search"><span class="sr-only">Search this focus</span><input type="search" aria-label="Search this focus" data-board-search placeholder="Search opportunities…" value="${esc(boardSearch)}"></label>
 <button type="button" class="button" data-print-plan ${printCount?'':'disabled'}>Print my plan (${printCount})</button></div><p class="v73-selection-note">${selectedCount} selected. Tick Consider to add an opportunity. A single current deadline is selected automatically for a new selection; choose one window when several exist. Print includes one row per selected fund in the period.</p>
 ${cfg.period==='custom'?`<div class="compact-plan-row"><label>Start month<input type="month" min="${monthKey(today)}" max="2099-12" data-planner-field="start" value="${esc(cfg.start)}"></label><label>Months (1–24)<input type="number" min="1" max="24" data-planner-field="length" value="${cfg.length}"></label></div>`:''}
 </section>`
}
function projectIdea(p){return p.board_idea||window.NDRTProjectIdeas?.[p.id]||'Project idea not assessed. Review the official scope and define a measurable NDRT output.'}
function defaultAction(t){if(isArchived(t.p)&&!['Submitted','Awarded'].includes(t.i.stage))return plannedAction(t);if(t.deadlineOnly)return 'Confirm eligibility and application readiness before the deadline.';if(['Submitted','Awarded'].includes(t.i.stage))return 'Agree follow-up and record outcome or delivery evidence.';return t.p.action||t.p.next_preparation||'Agree next action.'}
// Scenario assumptions are session-local and never published as NDRT facts.
let governanceScenario={constitution:'unknown',pay:'unknown'};
const governanceLabels={required:'Required',not_required:'Not required',unknown:'Unverified'};
const operationalLabels={allowed:'Permitted by funder',prohibited:'Excluded by funder',conditional:'Conditional',unknown:'Unverified'};
function cleanGovernance(raw){
 if(!raw||!safeURL(raw.source_url)||!validDate(raw.checked)||raw.checked>today||typeof raw.finding!=='string'||!raw.finding.trim())return null;
 const requirement=v=>['required','not_required'].includes(v)?v:'unknown';
 const operational=v=>['allowed','prohibited','conditional'].includes(v)?v:'unknown';
 return {constitution_prohibition:requirement(raw.constitution_prohibition),unpaid_directors:requirement(raw.unpaid_directors),director_operational_pay:operational(raw.director_operational_pay),source_url:safeURL(raw.source_url),checked:raw.checked,finding:cleanText(raw.finding,900)};
}
function governanceSourceSignal(p){
 const a=p.automatic_assessment,urls=[p.url,p.guidelines,a?.lead_url,a?.source_url].map(normalURL).filter(Boolean);
 const hits=(discoveryState.leads||[]).filter(l=>!l.stale&&urls.includes(normalURL(l.url))&&Object.keys(l.detail?.preliminary?.governance_signals||{}).length);
 const l=hits.sort((a,b)=>String(b.detail?.checked_at||'').localeCompare(String(a.detail?.checked_at||'')))[0];
 if(!l)return null;
 const checked=validDate(String(l.detail?.checked_at||'').slice(0,10));if(!checked||checked>today)return null;
 return {source_url:safeURL(l.url),checked,signals:Object.entries(l.detail.preliminary.governance_signals).filter(([k,v])=>['constitutional_prohibition','unpaid_directors','director_cost_exclusion'].includes(k)&&typeof v==='string').map(([k,v])=>cleanText(v,220))};
}
function governanceOf(p){return cleanGovernance(p.governance)||cleanGovernance(p.automatic_assessment?.governance)}
function assessGovernance(p,s=governanceScenario){
 const g=governanceOf(p),signal=governanceSourceSignal(p);
 if(!g)return {status:signal?'conditional':'unknown',reason:signal?'Possible restriction detected; verify the official wording.':'No verified governance determination.',g,signal};
 const c=g.constitution_prohibition,u=g.unpaid_directors,d=g.director_operational_pay;
 if([c,u,d].every(v=>v==='unknown'))return {status:signal?'conditional':'unknown',reason:signal?'Possible restriction detected; verify the official wording.':'Reviewed source does not establish a governance rule.',g,signal};
 if(c==='required'&&s.constitution==='permits')return {status:'ineligible',reason:'The assumed constitution does not satisfy the mandatory prohibition.',g,signal};
 if(u==='required'&&s.pay==='director')return {status:'ineligible',reason:'The assumed director remuneration conflicts with the published requirement.',g,signal};
 if(d==='prohibited'&&s.pay==='operational')return {status:'conditional',reason:'Director operational pay is excluded; the Trust may still apply without claiming that cost.',g,signal};
 if((c==='required'&&s.constitution!=='prohibits')||(u==='required'&&s.pay!=='unpaid')||s.pay==='operational'&&d!=='allowed'||d==='conditional'||c==='unknown'||u==='unknown'||d==='unknown'&&s.pay!=='unpaid')return {status:'conditional',reason:'Confirm the constitution, director pay arrangements and any separate operational role.',g,signal};
 return {status:'compatible',reason:'The assumed arrangement meets the verified governance requirements only; other eligibility still needs checking.',g,signal};
}
const governanceStatusLabels={compatible:'Compatible',conditional:'Conditional',ineligible:'Ineligible under scenario',unknown:'Unverified'};
function governanceSearchWords(p){const g=governanceOf(p),s=governanceSourceSignal(p);return [g?'governance director remuneration constitution '+g.finding+' '+g.constitution_prohibition+' '+g.director_operational_pay:'',s?'governance signal '+s.signals.join(' '):'']}
function governanceBadge(p){const a=assessGovernance(p);return '<span class="v6-cost '+({compatible:'yes',conditional:'maybe',ineligible:'no',unknown:'unknown'}[a.status])+'">Governance: '+esc(governanceStatusLabels[a.status])+'</span>'}
function governanceDetails(p){const a=assessGovernance(p),g=a.g,signal=a.signal;
 return '<div class="governance-details"><h4>Governance eligibility</h4>'+governanceBadge(p)+'<p>'+esc(a.reason)+'</p><dl><div><dt>Constitutional prohibition on director remuneration</dt><dd>'+esc(governanceLabels[g?.constitution_prohibition||'unknown'])+'</dd></div><div><dt>Unpaid directors required</dt><dd>'+esc(governanceLabels[g?.unpaid_directors||'unknown'])+'</dd></div><div><dt>Separate paid operational work by a director</dt><dd>'+esc(operationalLabels[g?.director_operational_pay||'unknown'])+'</dd></div></dl>'+(g?'<p>'+esc(g.finding)+' · Checked '+esc(fmt(g.checked))+' · <a href="'+esc(g.source_url)+'" target="_blank" rel="noopener noreferrer">Official criteria</a></p>':'')+(signal?'<p>Automatic wording signal (not a verified rule): '+esc(signal.signals.join('; '))+' · <a href="'+esc(signal.source_url)+'" target="_blank" rel="noopener noreferrer">Official page</a> · '+esc(fmt(signal.checked))+'</p>':'')+'</div>';
}
function governancePanel(){
 const records=all.filter(p=>!isArchived(p)).map(p=>({p,a:assessGovernance(p)}));
 const live=records.filter(({p})=>['open','rolling'].includes(programmeStatus(p).toLowerCase()));
 const count=(arr,status)=>arr.filter(({a})=>a.status===status).length;
 const known=records.filter(({a})=>a.signal||a.g&&['constitution_prohibition','unpaid_directors','director_operational_pay'].some(k=>a.g[k]!=='unknown'));
 const row=({p,a})=>'<tr><td>'+esc(p.name)+'<small> '+programmeStatusBadge(p)+'</small></td><td>'+esc(p.amount||'Amount unconfirmed')+'</td><td>'+governanceBadge(p)+'<small>'+esc(a.reason)+'</small></td></tr>';
 return '<section class="board-panel governance-panel"><h2>Governance compatibility</h2><p>Scenario only. The NDRT constitution and remuneration arrangements have not been verified. This is not a full fund eligibility assessment.</p><div class="plan-fields"><label>Assumed constitution<select data-governance-scenario="constitution">'+[['unknown','Not yet checked'],['prohibits','Prohibits director remuneration'],['permits','Does not prohibit director remuneration']].map(([v,l])=>opt(v,l,governanceScenario.constitution)).join('')+'</select></label><label>Assumed director remuneration<select data-governance-scenario="pay">'+[['unknown','Not yet confirmed'],['unpaid','All directors unpaid'],['director','Director remuneration paid'],['operational','Separate paid operational work']].map(([v,l])=>opt(v,l,governanceScenario.pay)).join('')+'</select></label></div><p><strong>Open / rolling:</strong> '+count(live,'ineligible')+' ineligible under scenario · '+count(live,'conditional')+' conditional · '+count(live,'compatible')+' compatible on verified rules · '+count(live,'unknown')+' unverified.</p><p><strong>Verified or detected restrictions:</strong> '+known.length+' records (including past rounds). Amounts are published scheme figures, not additive or secured income.</p><div class="compact-table-wrap"><table class="compact-action-table"><thead><tr><th>Programme / round</th><th>Published amount</th><th>Governance impact</th></tr></thead><tbody>'+known.map(row).join('')+'</tbody></table></div></section>';
}
function costHint(p){
 const labels={yes:'Yes',conditional:'Possible',historical:'Past rules',no:'No',not_listed:'Not listed',unknown:'Unverified'};
 return [['Admin','admin'],['Project admin','project_admin'],['Project staff','project_staff'],['Running','running']].map(([label,key])=>{const v=p.coverage?.[key]||'unknown';return '<span class="v6-cost '+(v==='yes'?'yes':v==='conditional'||v==='historical'?'maybe':v==='no'?'no':'unknown')+'">'+label+': '+esc(labels[v]||'Unverified')+'</span>'}).join('');
}
function fitHint(p){if(isArchived(p))return p.archive_reason||'Archived; no new application';if(p.lifecycle?.state==='uncertain')return 'Current availability needs recheck';if(p.automatic_assessment)return assessmentDecisionLabels[p.automatic_assessment.decision];return ({conditional:'Check NDRT eligibility',restricted:'Restriction to resolve',partner:'Partner route',unclear:'Eligibility unclear',unannounced:'Future rules unconfirmed'}[p.eligibility_status]||'Verify eligibility')}
function programmeStatus(p){if(isArchived(p))return p.archive_reason==='NDRT no longer eligible'?'Excluded':'Archived';const status=window.NDRTFundingStatus?window.NDRTFundingStatus(p):p.status;return ({open:'Open',rolling:'Rolling',closed:'Closed',enquire:'Enquire',watch:'Monitor'}[status]||'Check')}
function programmeStatusBadge(p){const label=programmeStatus(p);const cls=({Open:'open',Closed:'closed',Rolling:'rolling',Enquire:'neutral',Monitor:'neutral',Check:'neutral'})[label]||'neutral';return '<span class="fund-status fund-status-'+cls+'">'+esc(label)+'</span>'}
function researchDetails(p){
 const fields=[['Description','description'],['Eligible applicants','eligibility'],['Geographic fit','area'],['Staff rules','staff'],['Match funding','match'],['Cash flow','cash'],['Delivery period','duration'],['Requirements','requirements'],['Board-checked evidence','board_evidence'],['Why consider it','recommendation_reason'],['Preparation','next_preparation'],['Effort','effort']];
 const link=(url,label)=>/^https:\/\//.test(url||'')?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:'';
 return `<div class="v7-research">${candidateVariants(p).map(x=>`<section class="v7-variant"><h3>${esc(x.name)}</h3><p><strong>${esc(x.funder)}</strong> · ${esc(x.amount||'Amount unconfirmed')} · ${programmeStatusBadge(x)}${x.deadline?' · '+(actualDeadlines(x).includes(x.deadline)?'Current deadline: ':announcedWindow(x)?'Announced closing date: ':'Recorded date (not a current deadline): ')+esc(fmt(x.deadline))+(x.deadline_time?' '+esc(x.deadline_time):''):''}</p><div class="v6-costs">${costHint(x)}</div>${governanceDetails(x)}<dl>${fields.filter(([l,k])=>x[k]).map(([l,k])=>`<div><dt>${l}</dt><dd>${esc(x[k])}</dd></div>`).join('')}</dl><p>${link(x.url,'Official programme')} ${link(x.guidelines,'Guidelines')} · Checked ${esc(x.verified||'not recorded')}</p>${lifecycleDetails(x)}${x.automatic_assessment?'<details><summary>Full assessment &amp; source evidence</summary>'+assessmentDetails(x.automatic_assessment)+'</details>':''}</section>`).join('')}</div>`
}
function detailsRow(t){
 return `<tr class="v6-extra-row"><td colspan="6"><div class="plan-task v6-extra" data-id="${esc(t.p.id)}"><div class="plan-rowdetails" style="grid-column:1/-1">${researchDetails(t.p)}${editDetails(t)}</div></div></td></tr>`;
}
function reportHTML(data){const {range,groups}=data;const rows=Object.values(groups).flat();return `<section hidden id="plannerReport" class="board-panel planner-report" aria-label="Printable funding plan"><header class="report-header"><h2>My funding plan</h2><p><strong>${esc(range.label)} · ${esc(fmt(range.from))} to ${esc(fmt(range.to))}</strong></p><p>${rows.length} selected programmes · Prepared ${esc(fmt(today))}</p><p>Only Board-selected opportunities; one row per programme. Chosen application windows are distinct from internal preparation targets.</p></header>${range.keys.filter(m=>groups[m].length).map(m=>`<div class="report-month"><h3>${esc(monthName(m))}</h3><div class="report-table-wrap"><table class="report-table"><thead><tr><th>Programme</th><th>Preparation / chosen deadline</th><th>Next action</th><th>Owner / status</th></tr></thead><tbody>${groups[m].map(a=>`<tr><td><strong>${esc(a.name)}</strong><small>${esc(a.reason)}</small></td><td><strong>${esc(fmt(a.original))}</strong><small>${esc(a.kind)}${a.carry?' · outstanding':''}</small><small>${a.deadline?'Application: '+esc(a.deadlineLabel):'No application window selected'}</small></td><td>${esc(a.action)}</td><td>${esc(a.owner)}<small>${esc(a.stage)}</small></td></tr>`).join('')}</tbody></table></div></div>`).join('')}<p class="report-note">${data.outside.length?data.outside.length+' selected programme(s) outside this period. ':''}Verify official eligibility, dates and submission times before applying. Board working document. Store and share responsibly.</p></section>`}
function registerReport(tasks){return `<section hidden id="plannerReport" class="board-panel planner-report"><header class="report-header"><h2>My funding plan</h2><p>${tasks.length} selected opportunities · ${esc(fmt(today))}</p><p>One row per selected programme. Confirm official eligibility and dates before applying.</p></header><table class="report-table"><thead><tr><th>Programme</th><th>Preparation / chosen deadline</th><th>Next action</th><th>Owner / status</th></tr></thead><tbody>${tasks.map(t=>`<tr><td><strong>${esc(name(t.p))}</strong><small>${esc(programmeStatus(t.p))} · ${esc(t.p.amount||'Amount unconfirmed')}</small></td><td>${esc(fmt(t.date))}<small>${esc(t.kind)}</small><small>${t.choice?'Application: '+esc(deadlineLabel(t.p,t.choice)):'No application window selected'}</small></td><td>${esc(plannedAction(t))}</td><td>${esc(t.i.owner===''?'Unassigned':memberName(t.i.owner))}<small>${esc(t.i.stage)}</small></td></tr>`).join('')}</tbody></table></section>`}
function printableReport(){const cfg={...planner,focus:'my-plan'};if(cfg.period==='all')return registerReport(catalogue.filter(p=>item(p).considered).map(task).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||priority(a.p)-priority(b.p)));return reportHTML(makePlan(cfg,true));}
function preparePrint(){
 document.getElementById('plannerReport')?.remove();
 plan.insertAdjacentHTML('beforeend',printableReport());
 const report=document.getElementById('plannerReport');
 report.querySelectorAll('details').forEach(el=>el.open=true);
 document.body.classList.add('print-ndrt-plan');
}
function finishPrint(){document.getElementById('plannerReport')?.remove();document.body.classList.remove('print-ndrt-plan')}
function printGeneratedPlan(){preparePrint();window.print()}
window.addEventListener('beforeprint',()=>{if(!document.getElementById('plannerReport'))preparePrint()});
window.addEventListener('afterprint',finishPrint);

const viewKey='ndrt-board-view-v71';
let planner=cleanPlanner(state.planner);
try{const v=window.localStorage.getItem(viewKey);if(v)planner=cleanPlanner(JSON.parse(v))}catch{}
function saveView(){try{window.localStorage.setItem(viewKey,JSON.stringify(planner))}catch{}}
function actionsInRange(tasks,cfg,range){
 const current=range.from<=today&&today<=range.to;
 if(cfg.period==='all')return tasks.map(t=>({...t,deadlineOnly:false}));
 return tasks.filter(t=>!done(t.i)||['Submitted','Awarded'].includes(t.i.stage)).flatMap(t=>{
  const follow=['Submitted','Awarded'].includes(t.i.stage);
  const official=follow?[]:t.deadlines;
  const inRange=official.filter(d=>d>=range.from&&d<=range.to);
  const due=t.date&&t.date<=range.to&&(t.date>=range.from||current);
  if(due||(!t.date&&current))return [{...t,deadlines:official,deadlineOnly:false}];
  if(inRange.length)return [{...t,date:inRange[0],deadlines:inRange,deadlineOnly:true}];
  return [];
 });
}
function renderPlan(){
 planner=cleanPlanner(planner);
 const generated={range:periodRange(planner),chosen:scopeProgrammes(planner)};
 const pending=actionsInRange(generated.chosen.map(task),planner,generated.range);
 const sorted=pending.sort(compareTasks);
 const pageSize=boardRows??(typeof window!=="undefined"&&window.innerWidth&&window.innerWidth<=650?5:10),pages=Math.max(1,Math.ceil(sorted.length/pageSize));boardPage=Math.max(0,Math.min(boardPage,pages-1));
 const fin=financeStats(catalogue.map(p=>({p,i:item(p)})));
 const printCfg={...planner,focus:'my-plan'};
 const printable=makePlan(printCfg,true);
 const selectedCount=printable.chosen.length;
 const printCount=planner.period==='all'?selectedCount:new Set(Object.values(printable.groups).flat().map(x=>x.id)).size;

 const rows=sorted.slice(boardPage*pageSize,boardPage*pageSize+pageSize).map(t=>{
  const {p,i,date,deadlines}=t, missing=i.owner===''||!state.members[Number(i.owner)],status=programmeStatus(p),selectedRow=selected===p.id;
  const shownDate=t.deadlineOnly?(i.date||''):(i.date||date||'');
  const action=isArchived(p)&&!['Submitted','Awarded'].includes(i.stage)?plannedAction(t):i.considered?plannedAction(t):(i.action||defaultAction(t));
  return `<tr class="compact-action-row v6-action-row" data-id="${esc(p.id)}">
  <td data-label="Opportunity"><label class="v73-consider"><input type="checkbox" data-plan-include="${esc(p.id)}" ${i.considered?'checked':''} ${isArchived(p)&&!i.considered?'disabled':''} aria-label="Consider ${esc(name(p))}"> Consider</label><button class="action-name" data-inspect="${esc(p.id)}" type="button" aria-expanded="${selectedRow}">${esc(name(p))}</button>
  ${addedStamp(p)?'<small class="v757-added">'+esc(addedLabel(p))+'</small>':''}
  <span class="v6-fund-info"><strong> ${status==='Closed'||isArchived(p)?'Previous: ':''}${esc(p.amount||'Amount unconfirmed')}</strong> · ${programmeStatusBadge(p)}</span>
  <small>${isArchived(p)?'Not accepting new applications':t.allDates.length?'Next available: '+esc(fmt(t.allDates[0]))+(t.allDates.length>1?' · '+t.allDates.length+' windows':''):p.status==='rolling'?'Rolling call':esc(windowNote(p))}</small>${i.considered&&!isArchived(p)?deadlineSelector(p,i):''}
  <div class="v6-costs">${costHint(p)}${planner.focus==='governance'||governanceOf(p)||governanceSourceSignal(p)?governanceBadge(p):''}</div><small class="v71-fit${p.automatic_assessment?' newfund-fit '+esc(p.automatic_assessment.decision):''}">${esc(fitHint(p))}</small>${candidateVariants(p).length>1?'<small>Multiple rounds / streams · see details</small>':''}</td>
  <td data-label="Possible use" class="v6-idea">${esc(projectIdea(p))}</td>
  <td data-label="Next action"><textarea class="v6-action-input" data-field="action" aria-label="Next action for ${esc(name(p))}" rows="3">${esc(action)}</textarea></td>
  <td data-label="Target"><input type="date" data-field="date" class="v6-date" aria-label="Next action date for ${esc(name(p))}" value="${esc(shownDate)}"><small>${t.deadlineOnly?'Deadline '+esc(fmt(date)):(date&&date<today?'Overdue · ':'')+(i.date?'Agreed target':date?'Suggested target':'Set date')}</small></td>
  <td data-label="Owner"><select data-field="owner" class="v6-owner ${missing?'unassigned':''}" aria-label="Owner of ${esc(name(p))}">${ownerOptions(i)}</select></td>
  <td data-label="Status"><select data-field="stage" class="v6-stage" aria-label="Status of ${esc(name(p))}">${stages.map(st=>opt(st,st,i.stage)).join('')}</select></td>
  </tr>${selectedRow?detailsRow(task(p)):''}`;
 }).join('');
 const actions=`<section class="compact-action-panel v6-action-panel"><div class="action-heading"><h2>${planner.period==='all'?'Funding register':'Funding actions'} <small class="action-period">${planner.period==='all'?'All records':esc(fmt(generated.range.from))+' – '+esc(fmt(generated.range.to))}</small></h2><div class="action-heading-controls"><span>${sorted.length} ${planner.period==='all'?'records':'in period'} · ${sorted.filter(t=>t.i.owner===''||!state.members[Number(t.i.owner)]).length} unassigned</span><label class="action-rows-label">Sort <select data-board-sort aria-label="Sort funding opportunities">${sortOptions.map(([v,l])=>opt(v,l,boardSort)).join('')}</select></label><label class="action-rows-label">Rows <select data-board-rows aria-label="Action rows per page">${boardRowOptions.map(n=>opt(String(n),String(n),String(pageSize))).join('')}</select></label></div></div><div class="compact-table-wrap"><table class="compact-action-table v6-action-table"><thead><tr><th>Opportunity / funding</th><th>What NDRT could do</th><th>Next action</th><th>Target date</th><th>Owner</th><th>Progress</th></tr></thead><tbody>${rows||'<tr><td colspan="6">No matching opportunities. Change focus or period, or tick Consider on opportunities to add them to My plan.</td></tr>'}</tbody></table></div><div class="fund-pagination">${pages>1?`<button class="button secondary" data-board-page="-1" ${boardPage===0?'disabled':''}>Previous</button><span>${boardPage+1} / ${pages}</span><button class="button secondary" data-board-page="1" ${boardPage>=pages-1?'disabled':''}>Next</button>`:''}</div><p class="v6-idea-note">Project ideas are proposals, not confirmed eligible costs. Verify the official rules and permissions.</p></section>`;
 const unlinked=Object.keys(state.items).filter(id=>!catalogue.some(p=>p.id===id));
 const manage=`<details class="board-panel v6-settings" data-fold="management" ${managementOpen?'open':''}><summary><strong>Board settings &amp; records</strong></summary>${mergeWarnings.length?`<p role="status">${mergeWarnings.map(esc).join('; ')}</p>`:''}${unlinked.length?`<p role="status">${unlinked.length} historical or alternate-stream record(s) are not shown in the grouped register. They remain in the local JSON backup. Review before changing programme IDs.</p>`:''}
 <details class="board-panel" data-fold="strategy" ${strategyOpen?'open':''}><summary><strong>Strategic objectives, targets &amp; ownership</strong></summary><div class="strategy-list">${objectives.map(strategyRow).join('')}</div></details>
 <details class="board-panel funding-figures"><summary><strong>Application finance</strong></summary><div class="cockpit-metrics"><div class="cockpit-metric"><span>Confirmed awards</span><strong>${esc(fin.awards)}</strong></div><div class="cockpit-metric"><span>Actual receipts</span><strong>${esc(fin.received)}</strong></div><div class="cockpit-metric"><span>Submitted</span><strong>${fin.submitted}</strong></div></div><p class="plan-summary-caption">Tracked application records, not the Trust’s complete accounts.</p></details>
 
 <details class="board-panel" data-fold="settings" ${settingsOpen?'open':''}><summary><strong>Team, backup &amp; privacy</strong></summary><div class="plan-roster">${roles.map((r,n)=>`<label>${esc(r)}<input data-member="${n}" value="${esc(state.members[n])}" placeholder="Name to agree"></label>`).join('')}</div><div class="plan-actions"><button class="button secondary" data-export="csv">Export planned CSV</button><button class="button secondary" data-export="json">Back up JSON</button><button class="button secondary" data-import>Restore JSON</button><input type="file" accept=".json,application/json" id="planImportFile" hidden><span class="plan-save" id="planSaveStatus">${saveOK?'Saved in this browser':'Local save failed. Export before leaving.'}</span></div><p class="plan-setting-note">Saved only in this browser, not synchronised with other directors. Import replaces this browser’s plan; export a JSON backup before importing or clearing browser data. Share a backup only by a trusted method. Dates and eligibility must be verified.</p></details>
 ${boardFundingHistory}
 </details>`;
 plan.innerHTML=`${plannerControls(planner,printCount,selectedCount)}${planner.focus==='governance'?governancePanel():''}${actions}<details class="board-panel" data-fold="intel" ${intelOpen?'open':''}><summary><strong>Funding discovery &amp; review</strong> <span class="discovery-health" data-health-summary>${esc(coverageLabel())}</span></summary><div class="intel-content">${intelOpen?intelligenceHTML():''}</div></details>${manage}`;
}
// Use delegated events and save immediately, retaining open detail panels during normal typing.
plan.addEventListener('change',async e=>{const el=e.target;if(el.dataset.governanceScenario!==undefined){const k=el.dataset.governanceScenario;if(k==='constitution'&&['unknown','prohibits','permits'].includes(el.value)||k==='pay'&&['unknown','unpaid','director','operational'].includes(el.value)){governanceScenario[k]=el.value;renderPlan();plan.querySelector('[data-governance-scenario="'+k+'"]')?.focus?.({preventScroll:true})}return}if(el.dataset.boardFocus!==undefined){setFocus(el.value);return}if(el.dataset.boardSort!==undefined){setBoardSort(el.value);return}if(el.dataset.boardRows!==undefined){setBoardRows(el.value);return}if(el.dataset.plannerField){boardPage=0;selected='now';let v=el.value;if(el.dataset.plannerField==='length')v=Number(v);planner=cleanPlanner({...planner,[el.dataset.plannerField]:v});saveView();renderPlan();return}if(el.dataset.planInclude){const p=catalogue.find(x=>x.id===el.dataset.planInclude);if(p&&(!isArchived(p)||!el.checked)){setConsidered(p,el.checked);save();renderPlan();plan.querySelector('[data-plan-include="'+p.id+'"]')?.focus?.({preventScroll:true})}return}if(el.id==='planImportFile'){const f=el.files?.[0];if(!f)return;try{const restored=cleanState(JSON.parse(await f.text()));if(!confirm('Replace the plan and team names in this browser with this backup? Export your current plan first.'))return;state=restored;rebuildCatalogue();save();renderPlan()}catch(err){alert('Cannot restore plan: '+err.message)}return}if(el.dataset.strategyField){const o=objectives.find(o=>o.id===el.closest('.strategy-row')?.dataset.objective);if(o){editObjective(o)[el.dataset.strategyField]=el.value;save();if(['priority','status','owner'].includes(el.dataset.strategyField))renderPlan();else if(el.dataset.strategyField==='target'){const i=objectiveItem(o),label=el.closest('.strategy-row')?.querySelector('.objective-state');if(label)label.textContent=i.status+' · '+(i.owner===''?'Unassigned':memberName(i.owner))+(i.target?' · '+i.target:'')}}return}if(el.dataset.member!==undefined){state.members[Number(el.dataset.member)]=el.value.trim();save();renderPlan();return}const id=el.closest('.plan-task, .compact-action-row')?.dataset.id;const p=catalogue.find(p=>p.id===id);if(!p||!el.dataset.field)return;if(el.dataset.field==='application_deadline'){if(el.value&&!actualDeadlines(p).includes(el.value)){alert('Choose a currently published deadline.');return}editItem(p).application_deadline=el.value;save();renderPlan();return}editItem(p)[el.dataset.field]=['award_eur','received_eur'].includes(el.dataset.field)?moneyValue(el.value):el.value;save();if(['owner','stage','date','award_eur','received_eur','objective'].includes(el.dataset.field)){renderPlan();plan.querySelector('.compact-action-row[data-id="'+p.id+'"] [data-field="'+el.dataset.field+'"]')?.focus?.({preventScroll:true})}});
plan.addEventListener('input',e=>{const el=e.target;if(el.dataset.boardSearch!==undefined){boardSearch=el.value;boardPage=0;selected='now';renderPlan();const replacement=plan.querySelector('[data-board-search]');replacement?.focus?.({preventScroll:true});if(replacement&&typeof replacement.setSelectionRange==='function'&&el.selectionStart!==null)try{replacement.setSelectionRange(el.selectionStart,el.selectionEnd)}catch{}return}if(el.dataset.strategyField){const o=objectives.find(o=>o.id===el.closest('.strategy-row')?.dataset.objective);if(o){editObjective(o)[el.dataset.strategyField]=el.value;save()}return}if(el.dataset.member!==undefined){state.members[Number(el.dataset.member)]=el.value;save();return}const p=catalogue.find(p=>p.id===el.closest('.plan-task, .compact-action-row')?.dataset.id);if(p&&['action','target','notes','reference','evidence','outcome'].includes(el.dataset.field)){editItem(p)[el.dataset.field]=el.value;save()}});
plan.addEventListener('toggle',e=>{const el=e.target;if(el.dataset?.details){if(el.open)expanded.add(el.dataset.details);else expanded.delete(el.dataset.details)}if(el.dataset?.strategy){if(el.open)expanded.add('strategy-'+el.dataset.strategy);else expanded.delete('strategy-'+el.dataset.strategy)}if(el.dataset?.fold==='strategy')strategyOpen=el.open;if(el.dataset?.fold==='settings')settingsOpen=el.open;if(el.dataset?.fold==='management')managementOpen=el.open;if(el.dataset?.fold==='intel'){intelOpen=el.open;if(intelOpen){const node=el.querySelector('.intel-content');if(node)node.innerHTML=intelligenceHTML();loadIntelligence()}}},true);
plan.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.boardPage){boardPage+=Number(b.dataset.boardPage);renderPlan();return}if(b.hasAttribute('data-print-plan')){if(!b.disabled)printGeneratedPlan();return}if(b.dataset.inspect){selected=selected===b.dataset.inspect?'now':b.dataset.inspect;renderPlan();return}if(b.dataset.export==='csv'){exportCSV();return}if(b.dataset.export==='json'){download('NDRT-funding-plan-'+today+'.json',JSON.stringify(state,null,2),'application/json');return}if(b.hasAttribute('data-import')){document.getElementById('planImportFile').click();return}if(b.dataset.resetDate){const p=catalogue.find(p=>p.id===b.dataset.resetDate);if(p){const i=editItem(p);i.date='';save();renderPlan()}}});
/* Browser-local corrections, plus source-assessed automatic catalogue entries. */
function safeURL(v){try{const u=new URL(String(v));return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1000?u.href:''}catch{return ''}}
function normalURL(v){try{const u=new URL(safeURL(v));u.hostname=u.hostname.toLowerCase().replace(/^www\./,'');u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid|mc_cid|mc_eid)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.hostname+u.pathname.replace(/\/$/,'')+(u.search||'')}catch{return ''}}
function leadKey(l){return (l.kind==='page_change'?'change':'link')+'|'+normalURL(l.url)+(l.kind==='page_change'?'|'+String(l.revision||l.first_seen||'').slice(0,100):'')}
function titleKey(x){return String(x||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()}
function cleanReviewed(input){const result={};for(const [id,p] of Object.entries(input||{}).slice(0,500)){if(!/^[a-z0-9-]{1,100}$/.test(id)||!p||!safeURL(p.url)||!p.name||!p.funder||!validDate(p.verified))continue;const statuses=['open','rolling','closed','enquire','watch'];const dates=[...new Set([p.deadline,...(Array.isArray(p.additional_deadlines)?p.additional_deadlines:[])].map(validDate).filter(Boolean))].sort().slice(0,30);
 const cv={};for(const key of ['admin','running','project_admin','project_staff'])cv[key]=['yes','no','conditional','unknown','not_listed','historical'].includes(p.coverage?.[key])?p.coverage[key]:'unknown';
 const coverage=cv;const fields={};for(const k of ['name','funder','amount','eligibility','description','requirements','action','board_idea','board_evidence'])fields[k]=cleanText(p[k],k==='name'||k==='funder'?210:1500);
 result[id]={id,...fields,url:safeURL(p.url),status:statuses.includes(p.status)?p.status:'enquire',deadline:dates[0]||null,additional_deadlines:dates.slice(1),deadline_time:p.deadline_times?.[dates[0]]||((/^([01]\d|2[0-3]):[0-5]\d$/.test(p.deadline_time||''))?p.deadline_time:null),deadline_times:Object.fromEntries(dates.filter(d=>/^([01]\d|2[0-3]):[0-5]\d$/.test(p.deadline_times?.[d]||'')).map(d=>[d,p.deadline_times[d]])),verified:p.verified,added_at:normalizedStamp(p.added_at),coverage,types:[['yes','conditional'].includes(cv.admin)||['yes','conditional'].includes(cv.running)?'core':'project'],priority:p.priority==='High'?'High':'Medium',eligibility_status:'conditional',board_reviewed:true,board_recommended:p.board_recommended===true,board_objective:objectiveIds.includes(p.board_objective)?p.board_objective:'restoration',board_evidence:cleanText(p.board_evidence,1500),board_existing:p.board_existing===true};}return result}
function cleanReviews(input){const out={};for(const [k,v] of Object.entries(input||{}).slice(0,1500)){if(k.length>1200||!v||!['dismissed','linked','added','updated'].includes(v.status)||!validDate(v.date))continue;out[k]={status:v.status,date:v.date,programme:cleanText(v.programme,100),note:cleanText(v.note,1000),signal:cleanText(v.signal,100),title:cleanText(v.title,210),url:safeURL(v.url)}}return out}
// Evidence-only lifecycle projection. The original programme and Board data
// remain in the catalogue and history; the active view simply excludes archives.
let lifecycleRecords={},extensionSources=[],lifecycleFeedStatus='loading';
function isArchived(p){return p.archived===true}
const lifecycleLabels={current:'Current round checked',recurring:'Recurring · monitor next round',uncertain:'Availability unconfirmed',retired:'Retired'};
const retirementBases=['official_discontinued','official_one_off_complete','official_replaced'];
function loadLifecycle(j){
 if(j?.schema!==1||!j.programmes||typeof j.programmes!=='object'||Array.isArray(j.programmes)||!j.sources||typeof j.sources!=='object'||Array.isArray(j.sources))return null;
 const programmes={},sources=[];
 for(const [id,r] of Object.entries(j.programmes)){
  if(!/^[a-z0-9-]{1,100}$/.test(id)||!r||!Object.hasOwn(lifecycleLabels,r.state)||!validDate(r.checked)||r.checked>today||!safeURL(r.programme_url)||!safeURL(r.source_url)||!cleanText(r.reason,1200).trim())continue;
  if(r.state==='retired'&&(!retirementBases.includes(r.basis)||!cleanText(r.retirement_evidence,500).trim()))continue;
  const call_status=['open','rolling','closed','enquire','watch'].includes(r.call_status)?r.call_status:'';
  const windows=Array.isArray(r.windows)?r.windows:[],dates=[...new Set(windows.map(x=>validDate(x?.date)).filter(Boolean))].sort();
  const validWindows=windows.length<=30&&windows.every(x=>x&&validDate(x.date)&&(!x.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time)));
  if(call_status==='open'&&(!validWindows||!dates.length||!dates.some(d=>d>=r.checked)))continue;
  const next=validDate(r.next_review);if(!next||next<r.checked)continue;
  programmes[id]={state:r.state,basis:cleanText(r.basis,80),checked:r.checked,next_review:next,programme_url:safeURL(r.programme_url),source_url:safeURL(r.source_url),reason:cleanText(r.reason,1200),retirement_evidence:cleanText(r.retirement_evidence,500),successor_url:safeURL(r.successor_url),call_status:r.state==='retired'?'closed':r.state==='uncertain'?'':call_status,dates,deadline_times:validWindows?Object.fromEntries(windows.filter(x=>x.time).map(x=>[x.date,x.time])):{},governance:cleanGovernance(r.governance)};
 }
 for(const [id,r] of Object.entries(j.sources)){
  if(!/^auto-[a-z0-9-]{1,90}$/.test(id)||!r||!safeURL(r.url)||!safeURL(r.evidence_url)||!validDate(r.checked)||r.checked>today||!normalizedStamp(r.added_at)||!cleanText(r.name,210).trim()||!cleanText(r.reason,500).trim())continue;
  if(r.state==='retired'&&['official_discontinued','official_replaced'].includes(r.retirement_basis)&&cleanText(r.retirement_evidence,500).trim())continue;
  sources.push({id,name:cleanText(r.name,210),url:safeURL(r.url),evidence_url:safeURL(r.evidence_url),reason:cleanText(r.reason,500),checked:r.checked,added_at:normalizedStamp(r.added_at)});
 }
 return {programmes,sources};
}
function matchedLifecycle(p){const r=lifecycleRecords[p.id];return r&&normalURL(r.programme_url)===normalURL(p.url)&&r.checked>=String(p.verified||'')?r:null}
function applyLifecycle(mapped){
 for(const [id,p] of mapped){
  const r=matchedLifecycle(p);if(!r)continue;
  // Do not suppress a grouped bid unless the evidence covers every stored stream/round.
  const siblings=[...mapped.values()].filter(x=>x.id!==id&&canonical(x.id)===id&&x.id!==canonical(x.id));
  const incompleteGroup=r.state==='retired'&&siblings.some(x=>matchedLifecycle(x)?.state!=='retired');
  if(incompleteGroup){mapped.set(id,{...p,lifecycle:{...r,state:'uncertain',call_status:'',reason:r.reason+' Other grouped records have not been confirmed retired.'}});continue}
  let next={...p,lifecycle:r};
  const prior=governanceOf(p),g=r.governance;if(g&&(!prior||g.checked>=prior.checked)&&(!prior||['constitution_prohibition','unpaid_directors','director_operational_pay'].some(k=>g[k]!=='unknown'))){next.governance=g}
  if(r.state==='retired'){next.archived=true;next.archive_reason='Programme retired';next.status='closed'}
  else if(r.state==='uncertain'){
   // An inaccessible page is not evidence that a call closed or was discontinued.
   if(['open','rolling'].includes(p.status))next.status='enquire';
  }else if(r.call_status){
   next.status=r.call_status;
   if(r.call_status==='open'){next.deadline=r.dates[0];next.additional_deadlines=r.dates.slice(1);next.deadline_times=r.deadline_times;next.deadline_time=r.deadline_times[r.dates[0]]||null}
  }
  mapped.set(id,next);
 }
}
function lifecycleDetails(p){const r=p.lifecycle;if(!r)return '';return '<p class="v758-lifecycle"><strong>'+esc(lifecycleLabels[r.state])+'</strong> · '+esc(fmt(r.checked))+'<br>'+esc(r.reason)+(r.retirement_evidence?' '+esc(r.retirement_evidence):'')+' · <a href="'+esc(r.source_url)+'" target="_blank" rel="noopener noreferrer">Funder evidence</a>'+(r.successor_url?' · <a href="'+esc(r.successor_url)+'" target="_blank" rel="noopener noreferrer">Successor programme</a>':'')+'<br>Next system review: '+esc(fmt(r.next_review))+'</p>'}
let mergeWarnings=[];
function rebuildCatalogue(){const overrides=state.reviewed_programmes||{},mapped=new Map(publicProgrammes.map(p=>[p.id,p]));mergeWarnings=[];
 for(const p of assessedProgrammes(mapped))mapped.set(p.id,p);
 const boardClassification=p=>({board_reviewed:true,board_objective:p.board_objective,board_recommended:p.board_recommended,board_idea:p.board_idea,board_evidence:p.board_evidence,priority:p.priority});
 for(const [id,p] of Object.entries(overrides)){const old=mapped.get(id);
  if(old){mapped.set(id,String(old.verified||'')<=p.verified?{...old,...p,added_at:old.added_at||p.added_at}:{...old,...boardClassification(p)});continue}
  if(p.board_existing){mergeWarnings.push(p.name+' · public programme ID is no longer present; retained in backup.');continue}
  const exact=publicProgrammes.filter(x=>normalURL(x.url)===normalURL(p.url)&&titleKey(x.name)===titleKey(p.name)&&titleKey(x.funder)===titleKey(p.funder)&&!aliases[x.id]);
  if(exact.length===1&&!Object.hasOwn(state.items,exact[0].id)&&mapped.has(exact[0].id)){const x=exact[0];mapped.delete(x.id);mapped.set(id,String(x.verified||'')>p.verified?{...x,...boardClassification(p),id}:{...x,...p,id});}
  else {if(exact.length)mergeWarnings.push(p.name+' · possible duplicate now in public register. Existing Board records retained; reconcile manually.');mapped.set(id,p);}
 }
 applyLifecycle(mapped);
 all=[...mapped.values()];indexCatalogue();catalogue=all.filter(p=>!aliases[p.id]).sort((a,b)=>priority(a)-priority(b));window.NDRTUpdateFundingSummary?.(catalogue,registerChecked);if(assessmentFeedStatus==='unavailable'||lifecycleFeedStatus==='unavailable'||assessmentFeedStatus==='cached'||lifecycleFeedStatus==='cached'){const n=document.getElementById('fundingUpdated');if(n)n.textContent+=' · Automatic data refresh unavailable; using available saved evidence. Reload to retry.'}}
function sameRound(x,y){const years=t=>titleKey(t).match(/\b20\d{2}\b/g)||[],a=years(x),b=years(y);return !(a.length&&b.length&&!a.some(v=>b.includes(v)))}
function duplicateMatches(p){return all.filter(x=>sameRound(x.name,p.name)&&(normalURL(x.url)===normalURL(p.url)||titleKey(x.name)===titleKey(p.name)&&titleKey(x.funder)===titleKey(p.funder)))}
function leadMatches(l){return catalogue.filter(p=>(l.kind==='page_change'&&candidateVariants(p).some(x=>l.screen?.matched_programmes?.includes(x.id)))||normalURL(p.url)===normalURL(l.url)||candidateVariants(p).some(x=>normalURL(x.url)===normalURL(l.url)||normalURL(x.guidelines)===normalURL(l.url))||titleKey(p.name)===titleKey(l.title))}
function recordReview(l,status,programme,note){const k=leadKey(l);if(!state.lead_reviews[k]&&Object.keys(state.lead_reviews).length>=1500)throw Error('Review archive limit reached. Back up the plan and resolve the archive before adding reviews.');state.lead_reviews[k]={status,programme,date:today,note:cleanText(note,1000),signal:cleanText(l.screen?.alert_key,100),title:cleanText(l.title,210),url:safeURL(l.url)}}
function applyVerified(l,values,existing=''){
 if(values.verified!==true||values.name==='Manual programme review'||!values.name.trim()||!values.funder.trim()||!safeURL(values.url)||!values.eligibility.trim()||!values.board_evidence.trim())throw Error('Enter official programme, funder, eligibility and evidence; confirm that you checked them.');
 const raw=values.dates.split(/[,;\s]+/).filter(Boolean),parts=raw.map(x=>x.split('@')),dates=[...new Set(parts.map(x=>validDate(x[0])))].sort();if(parts.some(x=>x.length>2||x[1]&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(x[1]))||dates.includes('')||dates.length>30)throw Error('Enter valid ISO dates (YYYY-MM-DD), separated by commas.');
 if(values.status==='open'&&!dates.some(d=>d>=today))throw Error('An open fixed-date call requires a current official deadline. Use Enquire or Rolling when appropriate.');
 const id=existing||'board-'+stableId(normalURL(values.url)+'|'+titleKey(values.name));if(existing&&!catalogue.some(p=>p.id===existing))throw Error('Existing programme not found.');
 if(!existing&&(duplicateMatches(values).length||all.some(p=>p.id===id)))throw Error('Possible duplicate: link to or update the existing programme instead.');
 if(!state.reviewed_programmes[id]&&Object.keys(state.reviewed_programmes).length>=500)throw Error('Reviewed register limit reached.');
 const record=cleanReviewed({[id]:{...values,added_at:catalogue.find(p=>p.id===id)?.added_at||state.reviewed_programmes[id]?.added_at||(!existing?new Date().toISOString():''),verified:today,deadline:dates[0]||null,additional_deadlines:dates.slice(1),deadline_times:Object.fromEntries(parts.filter(x=>x[1]).map(x=>[x[0],x[1]])),board_existing:!!existing&&publicProgrammes.some(p=>p.id===id)}})[id];if(!record)throw Error('Invalid verified record.');
 recordReview(l,existing?'updated':'added',id,values.board_evidence);state.reviewed_programmes[id]=record;rebuildCatalogue();return id;}
function stableId(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
let reviewFilter='pending',reviewPage=0,reviewActive='',reviewExisting='',manualLead=null;
function validScanTime(value){const n=Date.parse(value||'');return Number.isFinite(n)?n:null}
function activeReview(l){const r=state.lead_reviews[leadKey(l)],signal=l.screen?.alert_key;if(!signal)return r;
 if(r&&(!r.signal||r.signal===signal)){if(r.signal||String(l.screen.alert_at||'').slice(0,10)<=r.date)return r}
 return Object.values(state.lead_reviews).find(v=>v.signal===signal)||null;}
function shortlisted(l){return l===manualLead||(!l.stale&&l.screen?.bucket==='shortlist')}
function reviewList(){const seen=new Set(),out=[];for(const l of [...(manualLead?[manualLead]:[]),...discoveryState.leads]){if(!safeURL(l.url))continue;const k=leadKey(l);if(seen.has(k))continue;seen.add(k);out.push(l)}return out}
/* Evidence-only assessments are separate from discovery and from Board decisions. */
let fundingAssessments={},assessmentFeedStatus='loading';
const assessmentDecisionLabels={likely:'Likely fit · verify',conditional:'Conditional fit',unlikely:'Low fit / not recommended',unknown:'Eligibility unconfirmed'};
const assessmentStatuses={yes:'Supported by criteria',conditional:'Conditional',no:'Not supported',unknown:'Not established'};
const costNames={admin:'General administrator',project_staff:'Project staff',project_admin:'Project administration',running:'Running costs'};
function cleanAssessment(r){
 if(!r||!safeURL(r.lead_url)||!safeURL(r.source_url)||!validDate(r.checked)||r.checked>today)return null;
 const fields={};for(const k of ['title','funder','eligibility','amount','scope','project_idea','action','contact','evidence_note','effort'])fields[k]=cleanText(r[k],k==='title'||k==='funder'?210:1500);
 if(!fields.title||!fields.eligibility||!fields.action)return null;
 const level=v=>Object.hasOwn(assessmentStatuses,v)?v:'unknown';
 const coverage={};for(const k of Object.keys(costNames)){const v=r.coverage?.[k];coverage[k]={status:level(v?.status),finding:cleanText(v?.finding,500)||'Not established in the checked material.'}}
 const criteria=(Array.isArray(r.criteria)?r.criteria:[]).slice(0,12).filter(x=>x&&typeof x.label==='string'&&typeof x.finding==='string').map(x=>({label:cleanText(x.label,120),status:level(x.status),finding:cleanText(x.finding,500),source_url:safeURL(x.source_url)}));
 return {...fields,lead_url:safeURL(r.lead_url),source_url:safeURL(r.source_url),checked:r.checked,added_at:normalizedStamp(r.added_at),assessed_at:normalizedStamp(r.assessed_at),programme_id:/^board-[a-f0-9]{8}$/.test(r.programme_id||'')?r.programme_id:'',call_status:['open','rolling','closed','enquire','watch'].includes(r.call_status)?r.call_status:'enquire',opens:validDate(r.opens),deadline:validDate(r.deadline),deadline_time:/^([01]\d|2[0-3]):[0-5]\d$/.test(r.deadline_time||'')?r.deadline_time:'',decision:Object.hasOwn(assessmentDecisionLabels,r.decision)?r.decision:'unknown',objective:objectiveIds.includes(r.objective)?r.objective:'restoration',priority:r.priority==='High'?'High':'Medium',coverage,criteria,governance:cleanGovernance(r.governance)};
}
function loadAssessments(j){
 const out={};if(j?.schema!==1||!j.records||typeof j.records!=='object'||Array.isArray(j.records))return null;
 for(const [key,r] of Object.entries(j.records)){if(!/^(?:[a-f0-9]{24,64}|direct-[a-f0-9]{24})$/.test(key))continue;const x=cleanAssessment(r);if(x)out[key]=x}
 return out;
}
function sourcedAssessment(l){
 const r=fundingAssessments[l.screen?.alert_key];
 const urls=[l.url,...(Array.isArray(l.screen?.related_links)?l.screen.related_links.map(x=>x.url):[])].map(normalURL).filter(Boolean);
 if(r&&urls.includes(normalURL(r.lead_url)))return r;
 // Direct official-source assessments need not originate in the scanner.
 // Only bind exact source URLs from the same round, and never suppress a
 // changed deadline under an older assessment of an evergreen programme page.
 const dates=(Array.isArray(l.screen?.deadline_signals)?l.screen.deadline_signals:[]).filter(validDate);
 const matches=Object.values(fundingAssessments).filter(a=>sameRound(l.title,a.title)&&[a.lead_url,a.source_url].some(u=>urls.includes(normalURL(u)))&&(!dates.length||a.deadline&&dates.includes(a.deadline)));
 return matches.sort((a,b)=>Date.parse(b.assessed_at||b.checked)-Date.parse(a.assessed_at||a.checked))[0]||null;
}
function candidateAssessment(l){
 const review=sourcedAssessment(l);if(review)return {...review,researched:true};
 const s=l.screen||{},p=s.provisional||{},detail=l.detail||{};
 const objective=objectiveIds.includes(p.objective)?p.objective:suggestedObjective({name:l.title,coverage:{}});
 const dates=(Array.isArray(s.deadline_signals)?s.deadline_signals:[]).filter(validDate);
 const caps=(Array.isArray(p.cap_signals)?p.cap_signals:[]).filter(x=>typeof x==='string').slice(0,6);
 const funding='Not established from the available source material.';
 const coverage=Object.fromEntries(Object.keys(costNames).map(k=>[k,{status:'unknown',finding:funding}]));
 if(s.staff_signal)coverage.project_staff.finding='Staff or cost wording detected; not proof that NDRT salaries qualify.';
 if(p.cost_exclusion_signal)coverage.admin.finding='A salary or core-cost exclusion was detected; check the official terms.';
 const ideas={admin:'Assess a costed coordinator role only if salaries are explicitly eligible.',sustainable:'Explore eligible organisational costs only after confirming the scope.',restoration:'Identify a landowner-agreed Nanny or Delvin habitat or water-quality project fitting the rules.',monitoring:'Explore a catchment survey or water-quality monitoring project with clear outcomes.',community:'Explore an eligible river-stewardship, awareness or volunteer activity.'};
 return {researched:false,title:l.title,funder:l.source||'Unconfirmed',source_url:safeURL(s.evidence_url)||safeURL(l.url),checked:validDate(p.detail_checked)||validDate(String(detail.checked_at||'').slice(0,10)),decision:'unknown',eligibility:s.eligibility||'Applicant criteria not yet established.',criteria:[{label:'Applicant',status:'unknown',finding:s.eligibility||'Formal applicant requirements not yet checked.'},{label:'Charity status',status:'unknown',finding:p.charity_requirement_signal?'A registered-charity requirement was detected; NDRT is not currently a registered charity. Check the exact wording.':'No reliable charity-status determination yet.'},{label:'Geography',status:'unknown',finding:p.ireland_mention?'Ireland is mentioned; geographic eligibility still needs checking.':'Geographic eligibility not established.'},{label:'Purpose',status:'unknown',finding:s.reason||'Check scheme scope.'}],amount:caps.length?'Cap wording detected: '+caps.join(', ')+' (category and applicability unverified).':'Applicant award cap not established.',deadline:dates.find(x=>x>=today)||'',deadline_time:'',scope:s.scope_note||s.reason||'Scope not yet assessed.',coverage,objective,priority:'Medium',effort:'Not assessed',project_idea:ideas[objective],action:'Check the official eligibility, exact award cap, deadline and cost rules before deciding whether to proceed.',contact:'',evidence_note:'Preliminary automatic screening only. The scheduled criteria assessment will supplement this where official evidence is accessible.'};
}
function assessmentDetails(a){
 const criteria=(a.criteria||[]).map(x=>'<div class="newfund-criterion"><dt>'+esc(x.label)+'</dt><dd><span class="newfund-fit '+esc(x.status)+'">'+esc(assessmentStatuses[x.status]||'Not established')+'</span> '+esc(x.finding)+(x.source_url?' · <a href="'+esc(x.source_url)+'" target="_blank" rel="noopener noreferrer">Source</a>':'')+'</dd></div>').join('');
 const costs=Object.entries(costNames).map(([k,label])=>{const x=a.coverage[k];return '<div class="newfund-criterion"><dt>'+esc(label)+'</dt><dd><span class="newfund-fit '+esc(x.status)+'">'+esc(assessmentStatuses[x.status])+'</span> '+esc(x.finding)+'</dd></div>'}).join('');
 return '<div class="newfund-assessment"><h4>Eligibility assessment</h4><dl>'+criteria+'</dl><h4>What can it fund?</h4><dl>'+costs+'</dl><h4>Possible NDRT project</h4><p>'+esc(a.project_idea)+'</p><p><strong>Application effort:</strong> '+esc(a.effort||'Not assessed')+' · <strong>Priority:</strong> '+esc(a.priority)+'</p><p><strong>Scope:</strong> '+esc(a.scope)+'</p>'+governanceDetails({url:a.source_url,automatic_assessment:a})+'<p>'+esc(a.evidence_note)+(a.checked?' · Checked '+esc(fmt(a.checked)):'')+' · <a href="'+esc(a.source_url)+'" target="_blank" rel="noopener noreferrer">Official criteria / source</a></p>'+(a.contact?'<p><strong>Contact:</strong> '+esc(a.contact)+'</p>':'')+'</div>';
}
// The assessed feed is a durable register source, independent of the scanner's
// 90-day lead retention. Only source-assessed likely/conditional opportunities
// with an actual addition timestamp enter the catalogue. Never select Consider.
function assessedProgrammes(mapped){
 const groups=new Map();
 for(const a of Object.values(fundingAssessments)){
  if(!a.funder||!a.added_at)continue;
  const id=a.programme_id||'board-'+stableId(normalURL(a.source_url)+'|'+titleKey(a.title));
  if(!groups.has(id))groups.set(id,[]);groups.get(id).push(a);
 }
 const result=[];
 for(const [id,versions] of groups){
  versions.sort((a,b)=>Date.parse(b.assessed_at||b.checked)-Date.parse(a.assessed_at||a.checked)||b.checked.localeCompare(a.checked));
  const a=versions[0],eligible=['likely','conditional'].includes(a.decision),prior=versions.filter(v=>['likely','conditional'].includes(v.decision));
  if(!eligible&&!prior.length)continue;
  const duplicates=[...mapped.values(),...result].filter(p=>p.id===id||titleKey(p.name)===titleKey(a.title)&&titleKey(p.funder)===titleKey(a.funder)||normalURL(p.url)===normalURL(a.source_url)&&sameRound(p.name,a.title));
  if(duplicates.length)continue;
  const localMatch=Object.values(state.reviewed_programmes).find(p=>normalURL(p.url)===normalURL(a.source_url)&&titleKey(p.name)===titleKey(a.title)&&p.id!==id);
  if(localMatch)continue;
  const added=prior.map(v=>v.added_at).sort()[0]||a.added_at;
  const coverage=Object.fromEntries(Object.entries(a.coverage).map(([k,v])=>[k,v.status]));
  const status=!eligible?'watch':a.call_status==='open'&&a.opens>today?'watch':a.call_status==='open'&&!a.deadline?'enquire':a.call_status;
  result.push({id,name:a.title,funder:a.funder,url:a.source_url,status,opens:a.opens||null,deadline:a.deadline||null,deadline_time:a.deadline_time||null,
   amount:a.amount||'Amount unconfirmed',eligibility:a.eligibility,description:a.scope,coverage,types:[['yes','conditional'].includes(coverage.admin)||['yes','conditional'].includes(coverage.running)?'core':'project'],
   priority:a.priority,board_objective:a.objective,board_idea:a.project_idea,action:a.action,effort:a.effort,verified:a.checked,added_at:added,eligibility_status:a.decision==='conditional'?'conditional':'unclear',
   automatic_assessment:a,governance:a.governance,archived:a.decision==='unlikely',archive_reason:a.decision==='unlikely'?'NDRT no longer eligible':''});
 }
 return result;
}
function alreadyIntegrated(l){const a=sourcedAssessment(l);return !!a&&catalogue.some(p=>p.automatic_assessment&&(p.automatic_assessment===a||titleKey(p.name)===titleKey(a.title)&&titleKey(p.funder)===titleKey(a.funder)))}
function reviewEditor(l){const matches=leadMatches(l),p=catalogue.find(x=>x.id===reviewExisting),a=candidateAssessment(l),v=p||(l===manualLead?{}:{name:a.title,funder:a.funder,url:a.source_url,amount:a.amount,eligibility:a.eligibility,description:a.scope,board_idea:a.project_idea,action:a.action,board_evidence:a.evidence_note+' Source: '+a.source_url,deadline:a.deadline,deadline_time:a.deadline_time,board_objective:a.objective,priority:a.priority}),fields=[['name','Official programme title',v.name||l.title],['funder','Funder',v.funder||''],['url','Official source URL',v.url||l.url],['amount','Grant amount / cap',v.amount||'Amount unconfirmed'],['eligibility','Eligibility and geographic fit',v.eligibility||''],['description','Scope',v.description||''],['board_idea','Possible NDRT use',v.board_idea||''],['action','Next action',v.action||''],['board_evidence','Evidence checked (rules, date, limitations)',v.board_evidence||'']];
 return `<div class="v75-review-editor" data-review-editor><label>Existing programme (for link or update)<select data-review-existing><option value="">New programme</option>${catalogue.map(x=>opt(x.id,(matches.some(m=>m.id===x.id)?'Possible match · ':'')+name(x),reviewExisting)).join('')}</select></label><label>Review note (for link or dismiss)<input data-review-note maxlength="1000"></label><div class="plan-actions"><button type="button" class="button secondary" data-review-action="link">Link to existing</button><button type="button" class="button secondary" data-review-action="dismiss">Dismiss lead</button></div><div class="plan-fields">${fields.map(([k,label,value])=>`<label class="span-all">${label}<input data-review-field="${k}" value="${esc(value||'')}" maxlength="1500"></label>`).join('')}<label>Call status<select data-review-field="status">${[['enquire','Enquire / not confirmed'],['open','Open fixed deadline'],['rolling','Rolling'],['closed','Closed'],['watch','Monitor']].map(([a,b])=>opt(a,b,v.status||'enquire')).join('')}</select></label><label>Published dates (YYYY-MM-DD or YYYY-MM-DD@HH:MM Irish time)<input data-review-field="dates" value="${esc([v.deadline,...(v.additional_deadlines||[])].filter(Boolean).map(d=>d+((v.deadline_times?.[d]||(d===v.deadline?v.deadline_time:null))?'@'+(v.deadline_times?.[d]||v.deadline_time):'')).join(', '))}" placeholder="2027-03-19@17:00, 2027-06-18"></label><label>Strategic hierarchy<select data-review-field="board_objective">${objectives.map(o=>opt(o.id,o.name,v.board_objective||suggestedObjective(v.name?v:{name:l.title,coverage:{}}))).join('')}</select></label><label>Priority<select data-review-field="priority">${['High','Medium'].map(x=>opt(x,x,v.priority||'Medium')).join('')}</select></label>${[['admin','Paid administrator'],['project_admin','Project administration'],['project_staff','Project staff'],['running','Running costs']].map(([k,label])=>`<label>${label}<select data-review-coverage="${k}">${[['unknown','Unverified'],['yes','Yes'],['conditional','Conditional'],['no','No'],['not_listed','Not listed'],['historical','Past rules']].map(([a,b])=>opt(a,b,v.coverage?.[k]||'unknown')).join('')}</select></label>`).join('')}</div><label><input type="checkbox" data-review-recommend ${v.board_recommended?'checked':''}> Recommend to Board (does not select for plan)</label><label><input type="checkbox" data-review-verified> I checked the official source and the dates, eligibility and cost rules entered above.</label><div class="plan-actions"><button type="button" class="button" data-review-action="promote">${p?'Save verified update':'Add verified programme'}</button><button type="button" class="button secondary" data-review-action="cancel">Cancel</button></div><p role="status" data-review-error></p></div>`}
// Success coverage describes the monitored network, not the universe of grants.
function coverageHealth(sources,feed,now=Date.now(),ready=true){
 const scan=validScanTime(feed.generated_at), ids=[...new Set(sources.map(x=>x.id).filter(Boolean))];
 if(!ready||feed.status!=='available'||scan===null||!ids.length)return null;
 const successes=feed.source_last_success||{},rows=new Map((feed.sources||[]).map(x=>[x.id,x]));
 const success=id=>{const t=validScanTime(successes[id]||(!Object.hasOwn(successes,id)&&String(rows.get(id)?.status||'').startsWith('Scanned:')?feed.generated_at:''));return t!==null&&t<=now&&t>=now-7*86400000};
 const recent=ids.filter(success).length,unavailable=ids.filter(id=>String(rows.get(id)?.status||'').startsWith('Source unavailable')).length;
 const queued=ids.filter(id=>!rows.has(id)||String(rows.get(id)?.status||'').startsWith('Queued')).length;
 return {total:ids.length,recent,percent:Math.round(1000*recent/ids.length)/10,unavailable,queued,stale:now-scan>48*3600000,met:100*recent/ids.length>=95};
}
function currentCoverage(){return coverageHealth(monitoredSources,discoveryState,Date.now(),sourceRegistryReady&&lifecycleFeedStatus==='available')}
function coverageLabel(){const h=currentCoverage();if(!h)return discoveryState.status==='loading'?'· Checking coverage…':'· Coverage unavailable';return '· '+h.recent+'/'+h.total+' scanned in 7 days ('+h.percent+'%) · '+(h.stale?'scan stale':h.met?'target met':'below 95% target')}
function coverageDetails(){
 const h=currentCoverage(),p=discoveryState.peer_register_audit,a=coverageAudit;
 const health=h?'<p><strong>Seven-day scan coverage:</strong> '+h.recent+' of '+h.total+' monitored pages retrieved successfully ('+h.percent+'%; target 95%). '+h.unavailable+' unavailable on latest scan; '+h.queued+' queued or awaiting first scan. '+(h.stale?'Last scan older than 48 hours. ':'')+'A successful retrieval is not evidence that every opportunity was found. New and inaccessible sources remain in the denominator.</p>':'<p>Current coverage cannot be calculated until the source registry and discovery feed are available.</p>';
 const peer=p&&Number.isInteger(p.awards)&&Number.isInteger(p.peers)&&Number.isInteger(p.matched_awards)&&validDate(p.checked)?'<p><strong>Peer award comparison:</strong> '+p.matched_awards+'/'+p.awards+' published award records across '+p.peers+' other trusts match known programme families; compared '+esc(fmt(p.checked))+'. Historical awards do not establish current eligibility.</p>':'<p>Peer award comparison not yet available.</p>';
 const findings=Array.isArray(a?.peer_findings)?a.peer_findings.filter(x=>x&&safeURL(x.source_url)&&safeURL(x.official_url)&&x.peer&&x.finding).slice(0,30):[];
 const evidence=findings.length?'<details><summary>Reverse funding research · '+esc(fmt(a.peer_checked))+'</summary><ul>'+findings.map(x=>'<li><strong>'+esc(x.peer)+' · '+esc(x.route)+'</strong>: '+esc(x.finding)+' · <a href="'+esc(safeURL(x.source_url))+'" target="_blank" rel="noopener noreferrer">Peer evidence</a> · <a href="'+esc(safeURL(x.official_url))+'" target="_blank" rel="noopener noreferrer">Official source</a></li>').join('')+'</ul></details>':'<p>Reverse funding research not yet recorded.</p>';
 const r=a?.retrospective,valid=r&&validDate(r.checked)&&validDate(r.period_start)&&r.period_start<=r.checked&&Array.isArray(r.calls)&&r.calls.every(x=>x&&safeURL(x.source_url)&&x.title&&['missed','caught','ineligible','uncertain'].includes(x.outcome)&&x.finding);
 const audit=valid?'<details><summary>Retrospective audit · '+esc(fmt(r.checked))+' · '+r.calls.filter(x=>x.outcome==='missed').length+' confirmed missed in sample</summary><p>Sample since '+esc(fmt(r.period_start))+'; '+r.calls.length+' calls investigated. '+esc(r.limitations||'This is a sample, not exhaustive coverage.')+'</p><ul>'+r.calls.slice(0,40).map(x=>'<li><a href="'+esc(safeURL(x.source_url))+'" target="_blank" rel="noopener noreferrer">'+esc(x.title)+'</a> · '+esc(x.outcome)+' · '+esc(x.finding)+'</li>').join('')+'</ul></details>':'<p><strong>Missed-opportunity audit:</strong> first retrospective pending; number missed not yet established.</p>';
 return '<div class="discovery-health-detail">'+health+peer+evidence+audit+'</div>';
}
function intelligenceHTML(){const leads=reviewList(),archive=Object.entries(state.lead_reviews),pending=leads.filter(l=>shortlisted(l)&&!activeReview(l)&&!alreadyIntegrated(l)),watch=leads.filter(l=>l.screen?.bucket==='watch'),filtered=reviewFilter==='pending'?pending:reviewFilter==='watch'?watch:reviewFilter==='screened'?leads.filter(l=>['known','filtered','duplicate'].includes(l.screen?.bucket)):reviewFilter==='reviewed'?leads.filter(l=>activeReview(l)):leads;const pages=Math.max(1,Math.ceil(filtered.length/12));reviewPage=Math.min(reviewPage,pages-1);
 return `${coverageDetails()}<p><a href="../funding/peers/">Compare other river trusts</a></p><p>${discoveryState.generated_at?'Last automatic scan: '+esc(String(discoveryState.generated_at).slice(0,10))+(Date.now()-Date.parse(discoveryState.generated_at)>48*3600000?' (older than 48 hours)':''):discoveryState.status==='unavailable'?'Discovery feed unavailable':'Scan date unavailable'} · ${pending.length} shortlisted · ${watch.length} monitoring · ${leads.filter(l=>l!==manualLead).length} raw links · ${archive.length} recorded decisions${discoveryState.omitted_count?' · '+discoveryState.omitted_count+' leads omitted by scanner limit':''}${discoveryState.sources.length?' · '+discoveryState.sources.filter(x=>String(x.status).startsWith('Source unavailable')).length+' of '+discoveryState.sources.length+' sources unavailable':''}</p><p>Eligible assessed discoveries are added to the main register automatically. Uncertain or excluded leads remain here for audit; no review queue needs completion. Only Consider adds an opportunity to your plan.</p><div class="plan-fields"><label class="span-all">Official programme URL (manual discovery)<input type="url" data-manual-review-url placeholder="https://…"></label></div><button type="button" class="button secondary" data-manual-review-start>Review URL</button><span data-manual-review-error role="status"></span><label>Lead review<select data-review-filter>${[['pending','Shortlist · not integrated'],['watch','Monitoring · no review needed'],['screened','Screened out / known / duplicate'],['all','All raw links (audit)'],['reviewed','Reviewed current leads']].map(([a,b])=>opt(a,b,reviewFilter)).join('')}</select></label><div class="v75-leads">${filtered.slice(reviewPage*12,reviewPage*12+12).map(l=>{const k=leadKey(l),r=activeReview(l),matches=leadMatches(l),screen=l.screen||{};return `<article class="v75-lead"><a href="${esc(safeURL(l.url))}" target="_blank" rel="noopener noreferrer"><strong>${esc(l.title)}</strong></a><small>${esc(l.source||'Source')} · ${l.kind==='page_change'?'Changed programme page':'Candidate link'} · last seen ${esc(String(l.last_seen||'unknown').slice(0,10))}${l.stale?' · stale evidence':''}</small>${screen.bucket?'<small><strong>'+esc(({shortlist:'Shortlisted',watch:'Monitoring',known:'Already in register',filtered:'Screened out',duplicate:'Alternate link'})[screen.bucket]||screen.bucket)+'</strong> · '+esc(screen.reason||'')+'</small>':''}${screen.deadline_signals?.length?'<small>Deadline evidence (check official rules): '+screen.deadline_signals.map(d=>esc(fmt(d))).join(', ')+'</small>':''}${screen.staff_signal?'<small>Staff / cost wording detected (not confirmed eligible).</small>':''}${screen.scope_note&&!sourcedAssessment(l)?'<small>'+esc(screen.scope_note)+'</small>':''}${sourcedAssessment(l)?'<details><summary>Assessment · '+esc(assessmentDecisionLabels[candidateAssessment(l).decision])+'</summary>'+assessmentDetails(candidateAssessment(l))+'</details>':screen.eligibility?'<small>'+esc(screen.eligibility)+'</small>':''}${screen.evidence?'<small>'+esc(screen.evidence)+(safeURL(screen.evidence_url)?' · <a href="'+esc(safeURL(screen.evidence_url))+'" target="_blank" rel="noopener noreferrer">Source evidence</a>':'')+'</small>':''}${screen.related_links?.length?'<details><summary>Related links ('+screen.related_links.length+')</summary><ul>'+screen.related_links.filter(x=>safeURL(x.url)).map(x=>'<li><a href="'+esc(safeURL(x.url))+'" target="_blank" rel="noopener noreferrer">'+esc(x.title)+'</a></li>').join('')+'</ul></details>':''}${matches.length?'<small>Possible existing match: '+matches.map(x=>esc(name(x))).join(', ')+'</small>':''}${r?'<small>Reviewed: '+esc(r.status)+' · '+esc(r.date)+'</small>':''}<button type="button" class="button secondary" data-review-open="${esc(k)}">${r?'Review again':'Review'}</button>${reviewActive===k?reviewEditor(l):''}</article>`}).join('')||(reviewFilter==='pending'?'<p>No additional shortlisted leads. Monitoring continues automatically.</p>':'<p>No matching links.</p>')}</div><div class="fund-pagination">${pages>1?`<button type="button" data-review-page="-1" ${reviewPage===0?'disabled':''}>Previous</button><span>${reviewPage+1} / ${pages}</span><button type="button" data-review-page="1" ${reviewPage>=pages-1?'disabled':''}>Next</button>`:''}</div><details><summary>Review archive (${archive.length})</summary><ul>${archive.slice().reverse().map(([k,r])=>`<li>${esc(r.title)} · ${esc(r.status)} · ${esc(r.date)}${r.programme?' · '+esc(catalogue.find(p=>p.id===r.programme)?.name||r.programme):''}</li>`).join('')}</ul></details><details><summary>Monitored sources (${monitoredSources.length})</summary><ul>${monitoredSources.map(x=>`<li>${safeURL(x.url)?'<a href="'+esc(safeURL(x.url))+'" target="_blank" rel="noopener noreferrer">'+esc(x.name||x.id)+'</a>':esc(x.name||x.id)} · ${esc(discoveryState.sources.find(s=>s.id===x.id)?.status||'Awaiting first scan')+(discoveryState.source_last_success?.[x.id]?' · last successful '+esc(String(discoveryState.source_last_success[x.id]).slice(0,10)):'')}</li>`).join('')}</ul></details>`}
function redrawIntel(){const node=plan.querySelector('.intel-content');if(node)node.innerHTML=intelligenceHTML()}
plan.addEventListener('change',e=>{const el=e.target;if(el.dataset.reviewFilter!==undefined){reviewFilter=el.value;reviewPage=0;reviewActive='';redrawIntel()}if(el.dataset.reviewExisting!==undefined){reviewExisting=el.value;redrawIntel()}});
plan.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-manual-review-start')){const field=plan.querySelector('[data-manual-review-url]'),url=safeURL(field?.value);if(!url){plan.querySelector('[data-manual-review-error]').textContent='Enter a valid HTTPS official source URL.';return}manualLead={kind:'link',url,title:'Manual programme review',source:'Board manual discovery',first_seen:today,last_seen:today};reviewFilter='all';reviewPage=0;reviewActive=leadKey(manualLead);reviewExisting=leadMatches(manualLead)[0]?.id||'';redrawIntel();return}if(b.dataset.reviewOpen!==undefined){reviewActive=b.dataset.reviewOpen;const l=reviewList().find(x=>leadKey(x)===reviewActive);reviewExisting=l?leadMatches(l)[0]?.id||'':'';redrawIntel();return}if(b.dataset.reviewPage){reviewPage+=Number(b.dataset.reviewPage);reviewActive='';redrawIntel();return}if(!b.dataset.reviewAction)return;const l=reviewList().find(x=>leadKey(x)===reviewActive),editor=b.closest('[data-review-editor]');if(!l||!editor)return;try{const action=b.dataset.reviewAction;if(action==='cancel'){reviewActive='';redrawIntel();return}const note=editor.querySelector('[data-review-note]').value.trim();if(action==='dismiss'){if(!note)throw Error('Record a reason for dismissal.');recordReview(l,'dismissed','',note)}else if(action==='link'){if(!reviewExisting||!note)throw Error('Select an existing programme and explain the connection.');recordReview(l,'linked',reviewExisting,note)}else if(action==='promote'){const values={};for(const el of editor.querySelectorAll('[data-review-field]'))values[el.dataset.reviewField]=el.value;values.coverage={};for(const el of editor.querySelectorAll('[data-review-coverage]'))values.coverage[el.dataset.reviewCoverage]=el.value;values.board_recommended=editor.querySelector('[data-review-recommend]').checked;values.verified=editor.querySelector('[data-review-verified]').checked;const id=applyVerified(l,values,reviewExisting);planner=cleanPlanner({...planner,focus:'all',period:'all'});boardSearch=state.reviewed_programmes[id].name;boardPage=0;saveView()}reviewActive='';if(manualLead&&leadKey(manualLead)===leadKey(l))manualLead=null;save();renderPlan()}catch(err){editor.querySelector('[data-review-error]').textContent=err.message}});

// Last successfully validated public files stay available through a transient
// network failure. This cache is separate from local Board plans or backups.
function publicCache(name){try{return JSON.parse(window.localStorage.getItem('ndrt-public-radar-v1:'+name)||'null')}catch{return null}}
function savePublicCache(name,j){try{window.localStorage.setItem('ndrt-public-radar-v1:'+name,JSON.stringify(j))}catch{}}
let intelLoaded=false;
async function loadIntelligence(){
 if(intelLoaded)return;intelLoaded=true;
 const get=async name=>{const r=await fetch( '../funding/data/'+name+'.json',{cache:'no-store'});if(!r.ok)throw Error(r.status);return r.json()};
 const results=await Promise.allSettled([get('sources'),get('discovery'),get('assessments'),get('intelligence')]);
 sourceRegistryReady=results[0].status==='fulfilled'&&Array.isArray(results[0].value?.sources);if(sourceRegistryReady)monitoredSources=results[0].value.sources;
 if(results[1].status==='fulfilled'&&results[1].value&&Array.isArray(results[1].value.leads)&&validScanTime(results[1].value.generated_at)!==null){const j=results[1].value;discoveryState={status:'available',generated_at:j.generated_at||null,omitted_count:Number(j.omitted_count)||0,screening:j.schema>=3&&j.screening?j.screening:null,leads:Array.isArray(j.leads)?j.leads:[],sources:Array.isArray(j.sources)?j.sources:[],source_last_success:j.source_last_success||{},peer_register_audit:j.peer_register_audit||null}}
 else {discoveryState.status='unavailable';intelLoaded=false}
 const records=results[2].status==='fulfilled'?loadAssessments(results[2].value):null;
 if(records){fundingAssessments=records;savePublicCache('assessments',results[2].value);assessmentFeedStatus='available'}else{const cached=loadAssessments(publicCache('assessments'));if(cached)fundingAssessments=cached;assessmentFeedStatus=cached?'cached':'unavailable';intelLoaded=false}
 const life=results[3].status==='fulfilled'?loadLifecycle(results[3].value):null;
 if(life){coverageAudit=results[3].value.coverage_audit?.schema===1?results[3].value.coverage_audit:null;lifecycleRecords=life.programmes;extensionSources=life.sources;savePublicCache('intelligence',results[3].value);lifecycleFeedStatus='available'}else{const raw=publicCache('intelligence'),cached=loadLifecycle(raw);if(cached){coverageAudit=raw.coverage_audit?.schema===1?raw.coverage_audit:null;lifecycleRecords=cached.programmes;extensionSources=cached.sources}lifecycleFeedStatus=cached?'cached':'unavailable';intelLoaded=false}
 const seen=new Set(monitoredSources.map(s=>normalURL(s.url)));for(const src of extensionSources){const k=normalURL(src.url);if(!seen.has(k)){monitoredSources.push(src);seen.add(k)}}
 rebuildCatalogue();renderPlan();
}
(window.NDRTProgrammes||Promise.reject(Error('Register unavailable'))).then(j=>{publicProgrammes=j.programmes;registerChecked=j.checked||"";rebuildCatalogue();renderPlan();loadIntelligence()}).catch(()=>{plan.textContent='Funding plan unavailable: the register could not be loaded.'});
})();


