const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-gpu']});
 try{
 for(const start of [true,false])for(const n of [1,8,15]){
 const p=await b.newPage();
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 await p.evaluate(()=>{localStorage.cindyOnboardingV31Seen='1';CindyCoachIntegration.requestBaseline(10);primaryAction.click()});
 await p.evaluate(n=>{const start=Date.now(); for(let j=1;j<=n;j++){Date.now=()=>start+Math.floor(j*590000/n);primaryAction.click()}Date.now=()=>start+600000;document.dispatchEvent(new Event('visibilitychange'))},n);
 await p.waitForSelector('#resultModal:not(.hidden)');
 await p.evaluate(()=>newWorkout.click());
 await p.waitForTimeout(1100);
 if(!start){
 await p.evaluate(()=>navPrograms.click());
 await p.evaluate(()=>[...document.querySelectorAll('#programs button')].find(x=>x.textContent.trim()==='ПРИМЕНИТЬ'&&x.offsetWidth).click());
 assert(await p.evaluate(()=>CindyCoachIntegration.state().starterApplied));
 }else{
 await p.evaluate(()=>[...workoutCoachHost.querySelectorAll('button')].find(x=>x.innerText.includes('ПРИНЯТЬ')).click());
 assert.equal(await p.evaluate(()=>CINDYAppRuntimeV3.getSession().status),'running');
 }
 await p.close();console.log(n,'PASS')
 }
 }finally{await b.close()}
})()
