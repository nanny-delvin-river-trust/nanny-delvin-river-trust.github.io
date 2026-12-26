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
 assert.deepEqual(loaded, ['funding-register.js?v=754','funding-plan.js?v=754']);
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
