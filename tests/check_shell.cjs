const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
 try{
 const errors=[];
 for(const cfg of [{performanceMode:'sport'},{orbEnabled:false}]){
 const p=await b.newPage();
 await p.addInitScript(c=>{
   localStorage.cindyOnboardingV31Seen='1';
   localStorage.cindyCfg=JSON.stringify({version:8,...c});
   window.count=0;const get=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(k,...args){if(k.includes('webgl'))window.count++;return get.call(this,k,...args)}
 },cfg);
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 if(await p.evaluate(()=>window.count))errors.push(cfg);
 await p.evaluate(()=>{document.body.dataset.performanceMode='full';document.body.dataset.orbEnabled='on';CINDYOrbEngine.refresh()});
 assert(await p.evaluate(()=>CINDYOrbEngine.debugState().webglReady));
 const before=await p.evaluate(()=>localStorage.cindyCfg);
 await p.locator('#importLocalBackupInput').setInputFiles({name:'partial.json',mimeType:'application/json',buffer:Buffer.from('{"config":{"version":8}}')});
 await p.waitForTimeout(300);
 if(await p.evaluate(()=>localStorage.cindyCfg)!==before)errors.push('partial');
 const data=await p.evaluate(()=>({schema:3,updatedAt:Date.now(),config:{...CINDYAppRuntimeV3.getConfig(),minutes:11},history:[],active:null}));
 await p.locator('#importLocalBackupInput').setInputFiles({name:'complete.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>CINDYAppRuntimeV3.getConfig().minutes),11);
 await p.close()
 }
 const handlers={},removed=[];
 require('vm').runInNewContext(fs.readFileSync('service-worker.js','utf8'),{self:{addEventListener:(k,f)=>handlers[k]=f,clients:{claim(){}}},caches:{keys:async()=>['foreign','cindy-coach-v3-old-shell'],delete:k=>removed.push(k)}});
 let done;handlers.activate({waitUntil:p=>done=p});await done;
 if(removed.join()!=='cindy-coach-v3-old-shell')errors.push('cache');
 assert.deepEqual(errors,[]);console.log('shell PASS')
 }finally{await b.close()}
})()
