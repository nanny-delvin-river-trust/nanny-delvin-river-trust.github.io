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
 assert.deepEqual(loaded, ['funding-register.js?v=756','funding-plan.js?v=756']);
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


// Board-screening regression: use the actual planner's count/alert functions,
// without entering or modifying anyone's browser plan.
{
 const source=fs.readFileSync(require('node:path').join(__dirname,'../board/funding-plan.js'),'utf8');
 const lines=source.slice(source.indexOf('function activeReview('),source.indexOf('function updateDiscoveryBanner('));
 const stamp='2026-12-26T12:00:00Z',before=Date.parse(stamp)-1;
 const lead=(url,bucket,signal,stale=false)=>({url,stale,screen:{bucket,alert_key:signal,alert_at:stamp}});
 const raw=[lead('a','shortlist','a1'),lead('b','watch','b1'),lead('c','filtered','c1'),lead('d','shortlist','d1',true)];
 const local={lead_reviews:{}};
 const context={state:local,manualLead:null,reviewList:()=>raw,leadKey:l=>l.url,validScanTime:Date.parse,discoverySeenThrough:before};
 vm.runInNewContext(lines+';globalThis.test={discoveryCounts,newDiscovery,activeReview};',context);
 assert.equal(context.test.discoveryCounts().pending,1);assert.equal(context.test.discoveryCounts().fresh,1);
 local.lead_reviews.a={signal:'a1',date:'2026-12-26'};assert.equal(context.test.discoveryCounts().pending,0);
 raw[0].screen.alert_key='a2';assert.equal(context.test.discoveryCounts().pending,1);
 local.lead_reviews.other={signal:'a2',date:'2026-12-26'};assert.equal(context.test.discoveryCounts().pending,0);
 console.log('PASS shortlist counts, hidden raw noise, cross-link review dedup and material revision re-review.');
}


// Deep assessment records are bound to a specific discovery revision and HTTPS
// source. Evidence is rendered as provisional; no write to Board plan occurs.
{
 const source=fs.readFileSync(require('node:path').join(__dirname,'../board/funding-plan.js'),'utf8');
 const lines=source.slice(source.indexOf('let fundingAssessments='),source.indexOf('function renderNewFunding('));
 const id='1fb941eee18e64a819c844d1',record={title:'Synthetic awareness grant',funder:'Example funder',lead_url:'https://example.org/news/call',source_url:'https://example.org/criteria',checked:'2026-12-26',eligibility:'Direct application conditional.',decision:'conditional',amount:'€1,000 per event',deadline:'2027-01-29',objective:'community',action:'Confirm eligibility.',project_idea:'River awareness event.',evidence_note:'Test fixture.',criteria:[{label:'Applicant',status:'conditional',finding:'Check applicant rules.'}],coverage:{admin:{status:'unknown',finding:'Not established.'}}};const file={schema:1,records:{[id]:record}};
 const raw={title:record.title,url:record.lead_url,screen:{alert_key:id,alert_at:'2026-12-26T12:24:43Z',bucket:'shortlist',deadline_signals:['2027-01-29'],provisional:{objective:'community'}}};
 const context={today:'2026-12-26',objectiveIds:['admin','sustainable','restoration','monitoring','community'],objectives:[{id:'community',name:'Community participation'}],safeURL:v=>{try{const u=new URL(String(v));return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}},normalURL:v=>String(v),validDate:v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'',cleanText:(v,n)=>typeof v==='string'?v.slice(0,n):'',suggestedObjective:()=> 'restoration',esc:v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),fmt:v=>v,reviewList:()=>[raw],manualLead:null,shortlisted:l=>l.screen?.bucket==='shortlist',activeReview:()=>false,newDiscovery:()=>true,leadKey:l=>l.url,discoveryState:{status:'available'},state:{lead_reviews:{},reviewed_programmes:{}},file};
 vm.runInNewContext(lines+'; fundingAssessments=loadAssessments(file);globalThis.test={sourcedAssessment,candidateAssessment,newFundingHTML,loadAssessments};',context);
 assert.equal(context.test.candidateAssessment(raw).researched,true);
 assert.equal(context.test.candidateAssessment(raw).coverage.admin.status,'unknown');
 assert.equal(context.test.sourcedAssessment({...raw,url:'https://example.com/unrelated'}),null);
 assert.equal(context.test.candidateAssessment({...raw,screen:{...raw.screen,alert_key:'a'.repeat(24)}}).researched,false);
 const html=context.test.newFundingHTML();assert.match(html,/Community participation/);assert.match(html,/€1,000/);assert.match(html,/Conditional fit/);assert.match(html,/Full assessment/);assert.match(html,/Review \/ add to verified register/);assert.match(html,/provisional opportunities/);
 assert.equal(Object.keys(context.state.reviewed_programmes).length,0);
 assert.equal(Object.keys(context.state.lead_reviews).length,0);
 assert.equal(context.test.loadAssessments({schema:1,records:{[id]:{...record,source_url:'javascript:alert(1)'}}})[id],undefined);
 console.log('PASS v7.5.6: evidence bound to revision, no plan change, criteria and hierarchy displayed, unsafe source rejected.');
}
