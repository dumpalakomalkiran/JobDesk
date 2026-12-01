import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import http from 'node:http'
import {withBrowser,renderPDF,apply} from './browser.mjs'
const dir=await mkdtemp(join(tmpdir(),'jobdesk-test-'));process.env.JOBDESK_DATA=dir
const {slot,titleMatch,db,clock,atCap,settings,defaults}=await import('./engine.mjs')
assert.equal(slot(new Date('2026-11-30T03:30:00Z')),'2026-11-30 AM')
assert.equal(slot(new Date('2026-11-29T13:00:00Z')),null)
assert.equal(slot(new Date('2026-11-30T11:30:00Z')),'2026-11-30 PM')
assert(titleMatch('Sr. Front-End Engineer, Platform',defaults.roles))
assert.throws(()=>settings({...defaults,enabled:true}))
for(let i=0;i<5;i++)db.jobs[i]={attempt:clock()}
assert(atCap())
let submissions=0
const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');if(req.url==='/receipt'){submissions++;res.end('Thank you for applying');return}res.end('<form id="application-form" onsubmit="event.preventDefault();fetch(\'/receipt\').then(r=>r.text()).then(t=>document.body.textContent=t)"><input name=name required><input type=email name=email required><input type=file name=resume required>'+(req.url==='/unknown'?'<label>Unknown field<input required></label>':'')+'<button type=submit>Submit</button></form>')})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
try{await withBrowser(async browser=>{
 const p={name:'Test Person',email:'test@example.invalid',resume:'Developed Angular applications.',answers:{}},file=join(dir,'test.pdf')
 await renderPDF(browser,file,p,'Frontend Engineer',[p.resume]);assert.equal((await readFile(file)).subarray(0,4).toString(),'%PDF')
 const host='http://127.0.0.1:'+server.address().port
 await assert.rejects(apply(browser,host+'/unknown',file,p,()=>assert.fail()),/Missing answer/)
 const receipt=await apply(browser,host+'/apply',file,p,a=>assert.equal(a.name,p.name));assert.match(receipt.message,/thank you/i);assert.equal(submissions,1)
 });console.log('Schedule, matching, quota, setup validation, PDF, exception and submission tests passed.')}
finally{server.close();await rm(dir,{recursive:true,force:true})}

