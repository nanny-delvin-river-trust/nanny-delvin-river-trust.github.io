const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const script=fs.readFileSync(require('node:path').join(__dirname,'../board/access.js'),'utf8');
let session=new Map(),local=new Map(),loaded=[];
function start({deny=false}={}) {
 const els={}, events={};
 const el=id=>els[id]??=({value:'',hidden:id==='boardMain',disabled:id==='boardEnter',textContent:'',style:{},focus(){this.focused=true},addEventListener(k,f){this[k]=f},reset(){el('boardUser').value='';el('boardCode').value=''}});
 const document={getElementById:el,createElement:()=>({}),head:{appendChild(s){loaded.push(s.src);s.onload()}}};
 const makeStorage=m=>({getItem:k=>{if(deny&&m===local)throw Error('disabled');return m.get(k)??null},setItem:(k,v)=>{if(deny&&m===local)throw Error('disabled');m.set(k,v)},removeItem:k=>m.delete(k)});
 const window={addEventListener:(k,f)=>events[k]=f};
 vm.runInNewContext(script,{document,sessionStorage:makeStorage(session),localStorage:makeStorage(local),window,Date,Map});
 return {el,window,events};
}
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 let {el,window,events}=start();
 assert.equal(el('boardMain').hidden,true);assert.equal(loaded.length,0);
 el('boardUser').value='board';el('boardCode').value='wrong';el('boardAccessForm').submit({preventDefault(){}});
 assert.equal(el('boardMain').hidden,true);assert.match(el('boardAccessStatus').textContent,/not recognised/);
 el('boardCode').value='NDRT';el('boardAccessForm').submit({preventDefault(){}});await tick();
 assert.equal(el('boardMain').hidden,false);assert.equal(el('boardGate').hidden,true);
 assert.deepEqual(loaded, ['funding-register.js?v=7511','funding-plan.js?v=7511']);
 let key='ndrt-funding-board-plan-v1',a=JSON.stringify({version:1,members:['','','',''],items:{a:{considered:true}}});
 assert.equal(window.NDRTLocalPlan.getItem(key),null);
 window.NDRTLocalPlan.setItem(key,a);assert.equal(local.get('ndrt-web:'+key),a);
 let reload=start();await tick();assert.equal(reload.el('boardMain').hidden,false);
 assert.equal(reload.window.NDRTLocalPlan.getItem(key),a);
 // Another tab cannot silently overwrite a newer local plan.
 window.NDRTLocalPlan.setItem(key,'newer');
 assert.throws(()=>reload.window.NDRTLocalPlan.setItem(key,'conflicting'),/conflict/);
 assert.equal(local.get('ndrt-web:'+key),'newer');
 let warned=false;reload.events.beforeunload({preventDefault(){warned=true}});assert(warned);
 reload.el('boardLock').click();assert.equal(reload.el('boardMain').hidden,true);assert.equal(session.size,0);
 let locked=start();assert.equal(locked.el('boardMain').hidden,true);
 assert.equal(local.get('ndrt-web:'+key),'newer');
 let denied=start({deny:true});denied.el('boardUser').value='board';denied.el('boardCode').value='NDRT';denied.el('boardAccessForm').submit({preventDefault(){}});await tick();
 assert.throws(()=>denied.window.NDRTLocalPlan.getItem(key),/disabled/);
 assert.throws(()=>denied.window.NDRTLocalPlan.setItem(key,a),/disabled/);
 console.log('PASS access: incorrect/correct code, lazy script order, local persistence, reload, cross-tab conflict, save failure, exit.');
})().catch(e=>{console.error(e);process.exit(1)});



// v7.5.7: test the actual planner/catalogue against the checked-in funding data.
{
 const path=require('node:path');
 const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 const db=JSON.parse(read('funding/data/programmes.json')),file={"schema":1,"records":{"1fb941eee18e64a819c844d1":{"title":"IFI Sponsorship Programme 2027","lead_url":"https://www.fisheriesireland.ie/news/media-releases/ifi-launches-its-60000-sponsorship-programme-for-2027","source_url":"https://www.fisheriesireland.ie/our-services/funding/ifi-sponsorship-programme","checked":"2026-12-26","funder":"Inland Fisheries Ireland","decision":"conditional","eligibility":"A constituted river trust could be considered for a fisheries awareness or conservation event; direct applicant and event eligibility must be confirmed by IFI.","criteria":[{"label":"Organisation","status":"conditional","finding":"Groups, clubs, associations and other suitable bodies may receive support; ask whether NDRT as a CLG can apply directly."},{"label":"Registered charity","status":"unknown","finding":"Registered charity status is not specified in the published criteria; do not assume exemption."},{"label":"Activity","status":"yes","finding":"Fisheries conservation, awareness and education events are explicitly within scope."},{"label":"Geography","status":"conditional","finding":"A Nanny–Delvin event in Ireland is plausibly within the programme; confirm location and activity with IFI."},{"label":"Operational conditions","status":"conditional","finding":"Confirm public liability cover, biosecurity and child safeguarding if relevant; submit event reporting and claim documentation."},{"label":"Angling partner","status":"unknown","finding":"No universal requirement for an angling-club partner is stated; ask IFI about direct river-trust applications and, if useful, a local partner."}],"amount":"Up to €1,000 per fisheries awareness/conservation event (not the full €60,000 programme budget).","deadline":"2027-01-29","deadline_time":"","scope":"Event sponsorship for fisheries awareness, conservation, education and relevant angling initiatives; optional IFI assistance, subject to availability.","coverage":{"admin":{"status":"unknown","finding":"No evidence that general Trust administration or salary is covered."},"project_staff":{"status":"unknown","finding":"IFI can provide its own personnel; this is not funding for an NDRT employee. Ask about paid delivery costs."},"project_admin":{"status":"unknown","finding":"Event-specific administrative costs are not expressly established."},"running":{"status":"unknown","finding":"Not a general core-running-cost grant."}},"objective":"community","priority":"Medium","effort":"Low–moderate","project_idea":"Nanny–Delvin River Ecology and Fisheries Awareness Day: habitat education, water-quality demonstrations, biosecurity and river stewardship, potentially at Sonairte if agreed.","action":"Ask IFI whether a constituted river trust can apply directly for a conservation/awareness event; confirm eligible event costs and insurance before preparing a bid.","contact":"sponsorship@fisheriesireland.ie","evidence_note":"Official 2027 scheme criteria checked 26 Dec 2026. Individual eligibility and award remain unconfirmed; the €1,000 cap is specific to awareness/conservation activities.","added_at":"2026-12-26T17:20:02Z","assessed_at":"2026-12-26T17:20:02Z","call_status":"open","programme_id":"board-e9113d98"}}};
 const clock=Date.UTC(2026,11,28,14);class FixedDate extends Date{constructor(...a){super(...(a.length?a:[clock]))}static now(){return clock}}
 class El{constructor(){this.innerHTML='';this.textContent='';this.dataset={};this.events={};this.children=[];}addEventListener(e,cb){const old=this.events[e];this.events[e]=old?async(ev)=>{await old(ev);await cb(ev)}:cb}querySelector(){return null}querySelectorAll(){return []}append(){}}
 const root=new El();root.id='boardMain';let plan;const prefs=new Map(),storage=new Map();let counts=[];
 const window={innerWidth:1440,addEventListener(){},NDRTLocalPlan:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},localStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},NDRTFundingStatus:p=>p.status,NDRTUpdateFundingSummary:p=>{counts=p}};
 const document={querySelector:()=>root,getElementById:()=>null,createElement:()=>{plan=new El();return plan}};
 const ctx=vm.createContext({document,window,URL,Intl,Date:FixedDate,console,DB:db,alert:()=>{},confirm:()=>true});
 const registerWindow={};vm.runInNewContext(read('board/funding-register.js'),{window:registerWindow,document,URL,Intl,Date:FixedDate,console,fetch:()=>new Promise(()=>{})});
 window.NDRTDeadlineTime=registerWindow.NDRTDeadlineTime;window.NDRTFundingStatus=registerWindow.NDRTFundingStatus;
 assert.equal(window.NDRTDeadlineTime({deadline:'2027-01-18',deadline_time:'23:30'}),Date.UTC(2027,0,18,23,30));
 assert.equal(window.NDRTDeadlineTime({deadline:'2027-06-18',deadline_time:'17:00'}),Date.UTC(2027,5,18,16));
 let src=read('board/funding-plan.js');
 src=src.replace(/\(window.NDRTProgrammes\|\|[\s\S]*?\n\}\)\(\);\s*$/,"globalThis.hooks={init:()=>{publicProgrammes=DB.programmes;rebuildCatalogue();renderPlan()},setFeed:j=>{fundingAssessments=loadAssessments(j)||{};rebuildCatalogue();renderPlan()},setLife:j=>{lifecycleRecords=loadLifecycle(j)?.programmes||{};rebuildCatalogue();renderPlan()},loadLifecycle,isArchived,focusMatches,plannedAction,programmeStatus,scopeProgrammes,editItem,getCatalogue:()=>catalogue,getState:()=>state,item,task,makePlan,cleanPlanner,compareTasks,setBoardSort,addedStamp,addedLabel,fitHint,loadAssessments,printableReport,suggestedObjective,actualDeadlines,setConsidered,announcedWindow,windowNote,sourcedAssessment,assessGovernance,governanceOf,governancePanel,coverageHealth};})();");
 vm.runInContext(src,ctx);const h=ctx.hooks;h.init();const before=h.getCatalogue().length;
 const t=Date.UTC(2026,11,28,14), roster=[{id:'a'},{id:'b'},{id:'new'}], coverageFeed={status:'available',generated_at:new Date(t).toISOString(),sources:[{id:'a',status:'Source unavailable: HTTPError'},{id:'b',status:'Scanned: 0 candidate links'}],source_last_success:{a:new Date(t-2*86400000).toISOString(),b:new Date(t).toISOString()}};
 const coverage=h.coverageHealth(roster,coverageFeed,t,true);
 assert.equal(coverage.recent,2);assert.equal(coverage.total,3);assert.equal(coverage.percent,66.7);assert.equal(coverage.unavailable,1);assert.equal(coverage.queued,1);assert.equal(coverage.met,false);
 assert.equal(h.coverageHealth(roster,coverageFeed,t+8*86400000,true).recent,0);
 assert.equal(h.coverageHealth(roster,coverageFeed,t+3*86400000,true).stale,true);
 assert.equal(h.coverageHealth(roster,coverageFeed,t,false),null);
 assert.equal(h.coverageHealth([{id:'b'}],coverageFeed,t,true).met,true);
 assert.match(plan.innerHTML,/data-health-summary/);
 assert.equal(plan.innerHTML.includes('data-fold="intel" open'),false);

 const hosf=h.getCatalogue().find(p=>p.id==='heritage-hosf-2027');
 assert.equal(h.assessGovernance(hosf,{constitution:'unknown',pay:'unknown'}).status,'conditional');
 assert.equal(h.assessGovernance(hosf,{constitution:'permits',pay:'unpaid'}).status,'ineligible');
 assert.equal(h.assessGovernance(hosf,{constitution:'prohibits',pay:'director'}).status,'ineligible');
 assert.equal(h.assessGovernance(hosf,{constitution:'prohibits',pay:'operational'}).status,'conditional');
 assert.equal(h.assessGovernance(hosf,{constitution:'prohibits',pay:'unpaid'}).status,'compatible');
 const noEvidence=h.getCatalogue().find(p=>p.id==='rbms-cwdf-2027');
 assert.equal(h.assessGovernance(noEvidence,{constitution:'prohibits',pay:'unpaid'}).status,'unknown');
 assert.match(h.governancePanel(),/Scenario only/);assert.match(h.governancePanel(),/Heritage Organisations Support Fund/);
 
 const key=Object.keys(file.records)[0],ifi=file.records[key];
 // The source assessment alone is sufficient, even when the transient raw scan has expired.
 h.setFeed(file);const p=h.getCatalogue().find(p=>p.name===ifi.title);
 assert(p);assert.equal(h.getCatalogue().length,before+1);assert.equal(p.status,'open');assert.equal(p.deadline,'2027-01-29');
 assert.equal(h.suggestedObjective(p),'community');assert.equal(h.fitHint(p),'Conditional fit');assert.equal(h.item(p).considered,false);
 assert.equal(h.getState().items[p.id],undefined);assert.equal(counts.filter(p=>p.status==='open').length, db.programmes.filter(p=>p.status==='open'&&!['rbms-csf-stream1','rbms-csf-next','cfi-biodiversity'].includes(p.id)).length+1);
 h.setBoardSort('added-desc');assert.match(plan.innerHTML,/Date added/);assert.match(plan.innerHTML,/IFI Sponsorship Programme/);assert.match(plan.innerHTML,/Conditional fit/);assert.match(plan.innerHTML,/Added 26 Dec 2026/);
 assert(!h.printableReport().includes(ifi.title));assert(!read('board/index.html').includes('newFundingRegister'));assert(!read('board/index.html').includes('discoveryBanner'));
 const x={...ifi,programme_id:'',title:'Synthetic second grant',funder:'Example organisation',source_url:'https://example.org/other',lead_url:'https://example.org/other',added_at:'2026-12-26T17:55:00Z',assessed_at:'2026-12-26T17:55:00Z',decision:'likely'};
 const unknown={...x,title:'Uncertain grant',source_url:'https://example.org/unknown',decision:'unknown'},bad={...x,title:'Excluded grant',source_url:'https://example.org/bad',decision:'unlikely'};
 const revised={...ifi,programme_id:p.id,assessed_at:'2026-12-26T17:59:00Z',action:'Revised action',deadline:'2027-02-01'};
 const feed={schema:1,records:{...file.records,['a'.repeat(24)]:x,['b'.repeat(24)]:unknown,['c'.repeat(24)]:bad,['d'.repeat(24)]:revised}};
 h.setFeed(feed);assert.equal(h.getCatalogue().length,before+2);
 const second=h.getCatalogue().find(p=>p.name===x.title),updated=h.getCatalogue().find(row=>row.id===p.id&&row.name===ifi.title);
 assert.equal(updated.id,p.id);assert.equal(updated.deadline,revised.deadline);assert.equal(updated.added_at,p.added_at);
 h.setBoardSort('added-desc');assert(h.compareTasks(h.task(second),h.task(updated))<0);h.setBoardSort('added-asc');assert(h.compareTasks(h.task(second),h.task(updated))>0);
 const old=h.getCatalogue().find(p=>!p.automatic_assessment);assert(h.compareTasks(h.task(updated),h.task(old))<0);
 assert.equal(Object.keys(h.getState().items).length,0);
 assert(!h.printableReport().includes(ifi.title));
 assert.equal(h.loadAssessments({schema:1,records:{[key]:{...ifi,source_url:'javascript:alert(1)'}}})[key],undefined);
 const inventory=JSON.parse(read('funding/data/programmes.json'));
 assert(inventory.programmes.length>40);

 // Archive only a programme-specific official retirement, preserving selection,
 // action history, chosen deadline and identifiers. An inaccessible page is not retirement.
 const life={state:'retired',basis:'official_discontinued',checked:'2026-12-26',next_review:'2027-06-26',programme_url:updated.url,source_url:updated.url,reason:'Synthetic official retirement evidence',retirement_evidence:'Fixture funder explicitly states permanent programme discontinuation.',call_status:'closed',windows:[]};
 const rejected={schema:1,sources:{},programmes:{[updated.id]:{...life,basis:'page_missing',retirement_evidence:''}}};
 assert.equal(h.loadLifecycle(rejected).programmes[updated.id],undefined);
 const entry=h.editItem(updated);entry.considered=true;entry.notes='Keep Board history';entry.action='Prior agreed application action';entry.application_deadline='2027-02-01';entry.owner='2';
 h.setLife({schema:1,sources:{},programmes:{[updated.id]:life}});
 const archived=h.getCatalogue().find(r=>r.id===updated.id);
 assert(h.isArchived(archived));assert.equal(h.programmeStatus(archived),'Archived');
 assert.equal(h.item(archived).notes,'Keep Board history');assert.equal(h.item(archived).owner,'2');assert.equal(h.item(archived).application_deadline,'2027-02-01');assert.equal(h.item(archived).considered,true);
 assert.equal(h.actualDeadlines(archived).length,0);
 assert.equal(h.focusMatches(archived,{focus:'all'}),false);assert.equal(h.focusMatches(archived,{focus:'recommended'}),false);assert.equal(h.focusMatches(archived,{focus:'archived'}),true);assert.equal(h.focusMatches(archived,{focus:'my-plan'}),true);
 assert.match(h.plannedAction(h.task(archived)),/no new application/);
 assert.equal(h.getCatalogue().length,before+2);
 // Reinstatement with an explicit current call restores same ID without losing history.
 h.setLife({schema:1,sources:{},programmes:{[updated.id]:{...life,state:'current',basis:'official_current',call_status:'open',windows:[{date:'2027-02-03',time:'17:00'}],retirement_evidence:''}}});
 const reopened=h.getCatalogue().find(r=>r.id===updated.id);
 assert(!h.isArchived(reopened));assert.equal(reopened.deadline,'2027-02-03');assert.equal(reopened.deadline_time,'17:00');assert.equal(h.item(reopened).notes,'Keep Board history');
 // Unrelated URL cannot retire a programme; grouped records cannot be hidden on partial evidence.
 h.setLife({schema:1,sources:{},programmes:{[updated.id]:{...life,programme_url:'https://example.org/unrelated'}}});
 assert(!h.isArchived(h.getCatalogue().find(r=>r.id===updated.id)));
 const grouped=h.getCatalogue().find(r=>r.id==='rbms-csf-2027');
 h.setLife({schema:1,sources:{},programmes:{[grouped.id]:{...life,programme_url:grouped.url,source_url:grouped.url}}});
 assert(!h.isArchived(h.getCatalogue().find(r=>r.id===grouped.id)));
 // Negative fit revisions preserve a previously admitted programme even on a fresh browser.
 const negative={...revised,decision:'unlikely',assessed_at:'2026-12-26T18:00:00Z'};
 h.setLife({schema:1,sources:{},programmes:{}});h.setFeed({schema:1,records:{...feed.records,['e'.repeat(24)]:negative}});
 const excluded=h.getCatalogue().find(r=>r.id===updated.id);assert(h.isArchived(excluded));assert.equal(h.programmeStatus(excluded),'Excluded');assert.equal(h.item(excluded).notes,'Keep Board history');
 console.log('PASS lifecycle retirement evidence, archive and local plan preservation, checked dates, exact URL binding, grouped safety, reopened and excluded history.');
 console.log('PASS automatic assessed integration, timestamp sorting, persistent revision, fit filtering, deduplication, source validation, explicit print selection and no separate strip.');
 // Full public snapshot: enforce relationships that remain true as new entries
 // are assessed, without hard-coding the growing catalogue's size.
 const liveStore=new Map(),liveWindow={...window,NDRTLocalPlan:{getItem:k=>liveStore.get(k),setItem:(k,v)=>liveStore.set(k,v)},localStorage:{getItem:()=>null,setItem(){}},NDRTUpdateFundingSummary(){}};
 const realRegister={};vm.runInNewContext(read('board/funding-register.js'),{window:realRegister,document,URL,Intl,Date,console,fetch:()=>new Promise(()=>{})});
 liveWindow.NDRTDeadlineTime=realRegister.NDRTDeadlineTime;liveWindow.NDRTFundingStatus=realRegister.NDRTFundingStatus;
 const liveCtx=vm.createContext({document,window:liveWindow,URL,Intl,Date,console,DB:db,alert:()=>{},confirm:()=>true});
 vm.runInContext(src,liveCtx);const live=liveCtx.hooks;live.init();
 const liveFeed=JSON.parse(read('funding/data/assessments.json'));
 const accepted=live.loadAssessments(liveFeed);assert.equal(Object.keys(accepted).length,Object.keys(liveFeed.records).length,'No published source assessment may silently disappear');
 live.setFeed(liveFeed);live.setLife(JSON.parse(read('funding/data/intelligence.json')));
 const rows=live.getCatalogue();assert.equal(new Set(rows.map(p=>p.id)).size,rows.length);
 assert.equal(rows.filter(p=>p.name===ifi.title).length,1);
 assert(!rows.some(p=>['rbms-csf-stream1','rbms-csf-next'].includes(p.id)));
 assert(!rows.some(p=>p.id==='cfi-biodiversity'));
 for(const p of rows){
   const dates=live.actualDeadlines(p);
   assert.equal(new Set(dates).size,dates.length);
   if(p.status!=='open'||live.isArchived(p)||p.lifecycle?.state==='uncertain')assert.equal(dates.length,0,p.name+' must not expose an active deadline');
   if(liveWindow.NDRTFundingStatus(p)==='open')assert(dates.length,p.name+' must have a current deadline');
 }
 const upcoming=rows.find(p=>p.name.includes('European Open Rivers Programme'));
 const lush=rows.find(p=>p.name.includes('Lush Charity Pot'));
 assert(upcoming,'Direct Open Rivers assessment was lost');assert(lush,'Direct Lush Charity Pot assessment was lost');
 if(upcoming.automatic_assessment){
  const u=upcoming.automatic_assessment;
  const lead={title:u.title,url:u.lead_url,screen:{deadline_signals:u.deadline?[u.deadline]:[]}};
  assert(live.sourcedAssessment(lead),'Direct assessment should link to the same official lead');
  assert.equal(live.sourcedAssessment({...lead,screen:{deadline_signals:['2099-01-01']}}),null,'A new deadline cannot be hidden behind a prior assessment');
 }
 if(upcoming&&live.announcedWindow(upcoming)){
   assert.equal(live.actualDeadlines(upcoming).length,0);
   assert.match(live.windowNote(upcoming),/Announced window:.*not verified open/);
   live.setConsidered(upcoming,true);assert.equal(live.task(upcoming).choice,'');assert.match(live.plannedAction(live.task(upcoming)),/Enquiry \/ preparation only/);live.setConsidered(upcoming,false);
 }
 // Test selection and printing with a real multi-window opportunity and a
 // single-window opportunity. No accidental selection of alternate windows.
 const epa=rows.find(p=>p.id==='epa-sponsorship-2027'), water=rows.find(p=>p.id==='rbms-cwdf-2027');
 for(const p of rows)live.editItem(p).considered=false;
 if(water&&live.actualDeadlines(water).length===1){
   live.setConsidered(water,true);assert.equal(live.task(water).choice,live.actualDeadlines(water)[0]);assert.equal(live.task(water).deadlines.length,1);
   const one=live.makePlan(live.cleanPlanner({focus:'my-plan',period:'12'}),true);
   assert.equal(Object.values(one.groups).flat().length,1);assert.equal(Object.values(one.groups).flat()[0].id,water.id);
   assert.match(live.printableReport(),/Community Water Development Fund/);
   assert(!live.printableReport().includes('EPA Sponsorship'));
   live.setConsidered(water,false);
 }
 if(epa&&live.actualDeadlines(epa).length>1){
   const windows=live.actualDeadlines(epa);live.setConsidered(epa,true);assert.equal(live.task(epa).choice,'');assert.equal(live.task(epa).deadlines.length,0);
   const i=live.editItem(epa);i.application_deadline=windows[1];assert.equal(live.task(epa).deadlines.length,1);
   const one=live.makePlan(live.cleanPlanner({focus:'my-plan',period:'12'}),true),flat=Object.values(one.groups).flat();
   assert.equal(flat.length,1);assert.equal(flat[0].deadline,windows[1]);
   i.application_deadline='2026-01-01';i.action='Agree event scope';assert.equal(live.task(epa).choice,'');assert.match(live.plannedAction(live.task(epa)),/revalidate/);assert.match(live.plannedAction(live.task(epa)),/Agree event scope/);
   live.setConsidered(epa,false);
 }
 // Future and past test fixtures continue to be covered even if the public
 // grant dates are subsequently revised.
 const fake={id:'fixture-watch',name:'Fixture',status:'watch',deadline:'2027-04-15',opens:'2027-03-01'};
 assert.equal(h.actualDeadlines(fake).length,0);
 assert.equal(h.actualDeadlines({...fake,status:'closed'}).length,0);
 assert.equal(h.actualDeadlines({...fake,status:'open',lifecycle:{state:'uncertain',call_status:''}}).length,0);
 assert.equal(h.actualDeadlines({...fake,status:'open'}).length,0);assert.equal(h.actualDeadlines({...fake,status:'open',opens:''}).length,1);
 const liveCounts={catalogue:rows.length,fixed:rows.filter(p=>liveWindow.NDRTFundingStatus(p)==='open').length,rolling:rows.filter(p=>liveWindow.NDRTFundingStatus(p)==='rolling').length};
 console.log('PASS public snapshot, timezone, watch-vs-open, single and multi-window selection, one printed row, stale selection warning:',JSON.stringify(liveCounts));

}
