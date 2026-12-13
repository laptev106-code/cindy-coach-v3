const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-gpu']});
 try{
 const p=await b.newPage();
 await p.addInitScript(()=>{
   const db=window.db={},data={cindy_cfg:{version:8,language:'en'},cindy_h:[{id:'one',rounds:2,duration:90}]};
   for(const [k,v] of Object.entries(data)){db[k+'_0']=JSON.stringify(v);db[k+'_meta']=JSON.stringify({chunks:1,updatedAt:100})}
   localStorage.cindyOnboardingV31Seen='1';
   window.Telegram={WebApp:{ready(){},expand(){},initData:'test',BackButton:{show(){},hide(){},onClick(f){window.back=f}},CloudStorage:{
    getItem(k,cb){setTimeout(()=>cb(null,db[k]||''),k.startsWith('cindy_h')?40:1)},
    setItem(k,v,cb){setTimeout(()=>{if(window.refuse)return cb('denied');db[k]=v;cb(null,true)},1)}
   }}}
 });
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 await p.waitForTimeout(600);
 assert.equal(await p.evaluate(()=>CINDYAppRuntimeV3.records().length),1);
 await p.evaluate(async()=>{
  const api=window.CindyTelegramSync;
  await api.write('cindy_h',[],110);
  const old=db.cindy_h_meta;window.refuse=true;
  for(const payload of [[1],['x'.repeat(128001)]]){
    let rejected=false;try{await api.write('cindy_h',payload,120)}catch{rejected=true}
    if(!rejected||db.cindy_h_meta!==old)throw Error('bad commit')
  }
  window.refuse=false;
  await api.restore();
  if(CINDYAppRuntimeV3.records().length)throw Error('delete');
 });
 console.log('cloud PASS')
 }finally{await b.close()}
})()
