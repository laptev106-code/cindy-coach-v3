const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-gpu']});
 try{
 const p=await b.newPage();
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 const failures=[];
 const check=(v,name)=>{if(!v)failures.push(name)};
 await p.evaluate(()=>{localStorage.cindyOnboardingV31Seen='1';primaryAction.click();primaryAction.click()});
 check(await p.evaluate(()=>CINDYAppRuntimeV3.getSession().rounds===0),'double start');
 await p.waitForTimeout(1100);await p.evaluate(()=>primaryAction.click());await p.reload();
 check(await p.evaluate(()=>{primaryAction.click();return CINDYAppRuntimeV3.getSession().rounds===1}),'reload');
 await p.evaluate(()=>{const s=CINDYAppRuntimeV3.getSession();s.startedAt=Date.now()-s.plannedSeconds*1000-20000;roundButton.click()});
 check(await p.evaluate(()=>{const h=JSON.parse(localStorage.cindyHistory||'[]')[0];return h&&h.duration===h.plannedSeconds&&h.endedBy==='time'}),'deadline');
 if(!failures.length){
 await p.waitForTimeout(300);
 await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='cindyHistory')throw Error('quota');return set.call(this,k,v)};document.querySelector('[data-rpe=HARD]').click()});
 check(await p.evaluate(()=>document.querySelector('[data-rpe=HARD]').getAttribute('aria-pressed')!=='true'),'rpe');
 await p.evaluate(()=>{newWorkout.click();primaryAction.click();let s=CINDYAppRuntimeV3.getSession();s.startedAt=Date.now()-s.plannedSeconds*1000-1000;document.dispatchEvent(new Event('visibilitychange'))});
 await p.waitForTimeout(350);
 check(await p.evaluate(()=>{manualRoundsPlus.click();newWorkout.click();return !resultModal.classList.contains('hidden')}),'draft');
 }
 assert.deepEqual(failures,[]);console.log('timer PASS')
 }finally{await b.close()}
})()
