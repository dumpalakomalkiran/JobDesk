import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
export const delay=ms=>new Promise(r=>setTimeout(r,ms))
export const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export async function withBrowser(task){
 const exe=[process.env.EDGE_PATH,join(process.env['ProgramFiles(x86)']||'','Microsoft/Edge/Application/msedge.exe'),join(process.env.ProgramFiles||'','Google/Chrome/Application/chrome.exe')].find(x=>x&&existsSync(x))
 if(!exe) throw Error('Install Microsoft Edge or set EDGE_PATH.')
 const dir=await mkdtemp(join(tmpdir(),'jobdesk-'))
 const proc=spawn(exe,['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+dir,'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']})
 let ws
 try{
 const endpoint=await new Promise((ok,fail)=>{const timer=setTimeout(()=>fail(Error('Browser startup timed out')),20000)
 let log='';proc.stderr.on('data',b=>{log=(log+b).slice(-8192);const m=log.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\/devtools/);if(m){clearTimeout(timer);ok('http://127.0.0.1:'+m[1])}})
 proc.once('error',e=>{clearTimeout(timer);fail(e)});proc.once('exit',()=>{clearTimeout(timer);fail(Error('Browser exited'))})})
 const pages=await (await fetch(endpoint+'/json/list')).json()
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await once(ws,'open')
 let id=0;const pending=new Map()
 ws.onmessage=e=>{const m=JSON.parse(e.data);pending.get(m.id)?.(m)}
 function command(method,params={}){return new Promise((ok,fail)=>{const seq=++id
 const timer=setTimeout(()=>{pending.delete(seq);fail(Error(method+' timed out'))},20000)
 pending.set(seq,m=>{clearTimeout(timer);pending.delete(seq);m.error?fail(Error(m.error.message)):ok(m.result)})
 ws.send(JSON.stringify({id:seq,method,params}))})}
 async function evaluate(fn,...args){const res=await command('Runtime.evaluate',{expression:'('+fn.toString()+')(...'+JSON.stringify(args)+')',returnByValue:true,awaitPromise:true})
 if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||'Browser evaluation failed')
 return res.result.value}
 return await task({command,evaluate})
 }finally{ws?.close();proc.kill();await rm(dir,{force:true,recursive:true,maxRetries:5,retryDelay:250}).catch(()=>{})}
}
export async function renderPDF(browser,file,profile,title,highlights){
 const {frameTree}=await browser.command('Page.getFrameTree')
 const html='<meta charset=utf-8><style>@page{size:A4;margin:18mm}body{font:10.5pt/1.45 Arial;color:#182a33}h1{font-size:24pt;margin:0}h2{font-size:13pt;color:#165d55}li{break-inside:avoid}section{white-space:pre-wrap}</style><h1>'+escape(profile.name)+'</h1><p>'+escape(profile.email)+'</p><h2>'+escape(title)+'</h2><ul>'+highlights.map(s=>'<li>'+escape(s)+'</li>').join('')+'</ul><h2>Professional background</h2><section>'+escape(profile.resume)+'</section>'
 await browser.command('Page.setDocumentContent',{frameId:frameTree.frame.id,html})
 const pdf=await browser.command('Page.printToPDF',{preferCSSPageSize:true})
 await writeFile(file,Buffer.from(pdf.data,'base64'))
}
// Runs inside the hosted page. Only exact labels or standard Lever contact names are filled.
export function prepareForm(data){
 const form=document.querySelector('form#application-form')
 if(!form) return {error:'Unsupported application form'}
 if(document.querySelector('iframe[src*="captcha"],.g-recaptcha,.h-captcha'))return {error:'Application requires a challenge'}
 const files=[...form.querySelectorAll('input[type=file]')].filter(x=>x.name==='resume')
 if(files.length!==1)return {error:'Could not identify the résumé upload'}
 const answers={};const norm=s=>s.toLowerCase().replace(/\*/g,'').replace(/\s+/g,' ').trim()
 const known=new Map(Object.entries(data.answers).map(([k,v])=>[norm(k),String(v)]))
 for(const el of form.elements){
 if(el.disabled||['hidden','file','submit','button'].includes(el.type)||!el.getClientRects().length)continue
 const container=el.closest('li.application-question,.application-question')
 const label=(container?.querySelector('.application-label,.text')?.textContent||el.labels?.[0]?.innerText||el.getAttribute('aria-label')||el.name||'').trim()
 let value=known.get(norm(label))
 if(el.name==='name')value=data.name
 if(el.name==='email')value=data.email
 const required=el.required||el.getAttribute('aria-required')==='true'||label.includes('*')||container?.classList.contains('required')
 if(!value){if(required)return {error:'Missing answer: '+label};continue}
 if(el.type==='radio'||el.type==='checkbox')return {error:'Choice requires review: '+label}
 if(el.tagName==='SELECT'){const op=[...el.options].find(o=>norm(o.text)===norm(value));if(!op)return {error:'No exact option: '+label};el.value=op.value}
 else if(['text','email','tel','url','textarea','number'].includes(el.type))el.value=value
 else return {error:'Unsupported control: '+label}
 el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));answers[label]=value
 }
 return {answers}
}
export async function apply(browser,url,file,profile,beforeClick){
 await browser.command('Page.navigate',{url})
 let ready=false
 for(let i=0;i<50;i++){await delay(250);ready=await browser.evaluate(u=>location.href.split('?')[0]===u&&!!document.querySelector('form#application-form'),url);if(ready)break}
 if(!ready)throw Error('Form unavailable, redirected or unsupported')
 const result=await browser.evaluate(prepareForm,{name:profile.name,email:profile.email,answers:profile.answers})
 if(result.error)throw Error(result.error)
 const {root}=await browser.command('DOM.getDocument')
 const {nodeId}=await browser.command('DOM.querySelector',{nodeId:root.nodeId,selector:'form#application-form input[name=resume][type=file]'})
 await browser.command('DOM.setFileInputFiles',{nodeId,files:[file]})
 await delay(1200)
 const check=await browser.evaluate(u=>{const f=document.querySelector('form#application-form');if(location.href.split('?')[0]!==u||!f?.checkValidity())return false
 const b=f.querySelector('button[type=submit],input[type=submit],#btn-submit');return !!b&&!b.disabled},url)
 if(!check)throw Error('Required field, upload or submit button needs review')
 beforeClick(result.answers)
 await browser.evaluate(u=>{if(location.href.split('?')[0]!==u)throw Error('Form changed');document.querySelector('form#application-form').querySelector('button[type=submit],input[type=submit],#btn-submit').click()},url)
 for(let i=0;i<40;i++){await delay(400);const receipt=await browser.evaluate(()=>({url:location.href,message:document.body.innerText.match(/thank you for applying|application (?:has been |was )?(?:successfully )?submitted/i)?.[0]}))
 if(receipt.url.startsWith(url.split('/apply')[0])&&receipt.message)return receipt}
 throw Error('Confirmation unavailable. Check with the employer before taking further action.')
}
