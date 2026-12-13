const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-gpu']});
 try{
 const p=await b.newPage();
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 const states=await p.evaluate(async()=>{
  window.SpeechRecognition=class{start(){window.rec=this}abort(){}};
  primaryAction.click();voiceAction.click();
  const status=()=>CINDYAppRuntimeV3.getSession().status,cmd=transcript=>{rec.onresult({results:[[{transcript}]]});rec.onend()};
  const wait=()=>new Promise(r=>setTimeout(r,220));
  const first=rec;first.onerror({error:'no-speech'});first.onend();await wait();
  const results=[rec!==first];
  for(const word of ['Pause','Resume','Pause','Continue']){cmd(word);results.push(status());await wait()}
  voiceAction.click();window.SpeechRecognition=window.webkitSpeechRecognition=null;
  let calls=0,stops=0,closed=0;
  navigator.mediaDevices.getUserMedia=async()=>{calls++;return {getTracks:()=>[{stop(){stops++}}]}};
  window.AudioContext=class{createMediaStreamSource(){return {connect(){}}}createAnalyser(){return {getFloatTimeDomainData(){}}}close(){closed++}};
  voiceAction.click();voiceAction.click();await wait();voiceAction.click();
  return [...results,calls,stops,closed]
 });
 assert.deepEqual(states,[true,'paused','running','paused','running',1,1,1]);console.log('audio PASS')
 }finally{await b.close()}
})()
