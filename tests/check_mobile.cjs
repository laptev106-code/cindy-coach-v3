const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-gpu']});
 const rows=[],errors=[];
 try{
 const p=await b.newPage({isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 p.on('pageerror',e=>errors.push(e.message));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 const url=require('url').pathToFileURL(require('path').resolve('index.html')).href;
 for(const [width,height] of [[320,568],[390,844]]){
 await p.setViewportSize({width,height});
 for(const theme of ['light','dark'])for(const fontScale of ['standard','large','huge'])for(const language of ['ru','en']){
 await p.goto(url);await p.evaluate(c=>{localStorage.clear();localStorage.cindyOnboardingV31Seen='1';localStorage.cindyCfg=JSON.stringify({...c,sound:false,version:8})},{theme,fontScale,language});
 await p.goto('about:blank');await p.goto(url);
 if(await p.evaluate(()=>CINDYAppRuntimeV3.active())){await p.evaluate(()=>{CINDYAppRuntimeV3.getSession().status='idle';localStorage.removeItem('cindyActiveSession')});await p.reload()}
 for(const tab of ['Workout','Programs','Progress','Profile','Active']){
 const row=await p.evaluate(async tab=>{
 document.getElementById('nav'+(tab==='Active'?'Workout':tab)).click();
 if(tab==='Active')primaryAction.click();
 await new Promise(r=>setTimeout(r,140));
 const hits=[primaryAction,roundButton,stopAction,voiceAction].filter(e=>e.offsetWidth).map(e=>{
 const r=e.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
 return [e.id,r.top,r.height,e.contains(at)]});
 return {hits,overflow:document.documentElement.scrollWidth-innerWidth,ru:document.body.innerText.split('\n').filter(t=>/[А-яЁё]/.test(t)),status:CINDYAppRuntimeV3.getSession().status,scale:document.body.dataset.fontScale,dark:document.body.classList.contains('dark')}
 },tab);
 if(language==='ru')delete row.ru;
 if(tab==='Active'&&width===320&&language==='ru'&&theme==='dark'&&fontScale==='huge')await p.screenshot({path:'scratch/short.png'});
 rows.push({width,theme,fontScale,language,tab,...row});
 }
 await p.goto('about:blank');
 }}
 require('fs').writeFileSync('scratch/mobile.json',JSON.stringify({rows,errors},null,2));
 const bad=rows.filter(r=>r.overflow||r.ru?.length||r.hits.some(h=>!h[3]||(r.width===320&&h[0]==='primaryAction'&&h[2]!==66))||r.scale!==r.fontScale||r.dark!==(r.theme==='dark')||(r.tab==='Active'&&(r.status!=='running'||r.hits.length!==4)));
 console.log(JSON.stringify({total:rows.length,bad:bad.length,first:bad.slice(0,2),errors:errors.slice(0,3)}));assert.equal(bad.length+errors.length,0)
 }finally{await b.close()}
})()
