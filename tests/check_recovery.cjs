const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN});
 try{
 const p=await b.newPage();
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 await p.evaluate(()=>{localStorage.cindyOnboardingV31Seen='1';CindyCoachIntegration.requestBaseline(10);primaryAction.click()});
 await p.waitForTimeout(1100);
 await p.evaluate(()=>{primaryAction.click();const s=CINDYAppRuntimeV3.getSession();s.startedAt=Date.now()-620000;CINDYAppRuntimeV3.saveSession()});
 await p.reload();
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.cindyHistory)[0].v3?.sessionPurpose),'BASELINE');
 }finally{await b.close()}
})()
