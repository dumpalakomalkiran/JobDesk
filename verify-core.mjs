import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const dir=await mkdtemp(join(tmpdir(),'jobdesk-core-'));process.env.JOBDESK_DATA=dir
process.env.JOBDESK_NO_OPEN='1'
const {db,slot,clock,atCap,settings,run,defaults,assess}=await import('./engine.mjs')
const network=globalThis.fetch
try{
 assert.equal(slot(new Date('2026-11-30T03:30:00Z')),'2026-11-30 AM')
 assert.equal(slot(new Date('2026-11-29T13:00:00Z')),null)
 assert.equal(slot(new Date('2026-11-30T11:30:00Z')),'2026-11-30 PM')
 for(let i=0;i<5;i++)db.jobs[i]={attempt:clock()}
 assert(atCap());db.jobs={}
 assert.throws(()=>settings({...defaults,enabled:true}))
 db.profile=settings({...defaults,name:'Test',email:'test@example.invalid',boards:'example',locations:'India',rules:'Full time only',resume:'Used Angular to build dashboards.',model:'fixture'})
 let verdict='uncertain'
 globalThis.fetch=async url=>({ok:true,json:async()=>url.includes('lever.co')?[{id:'sample',text:'Sr. Front-End Engineer',categories:{location:'India'},descriptionPlain:'Angular experience required.'},{id:'irrelevant',text:'Data Analyst'}]:{message:{content:JSON.stringify({decision:verdict,reason:'Fixture',highlights:[0,99,-1,'fiction']})}}})
 await run();assert.equal(db.jobs.sample.status,'Exception');assert.equal(db.jobs.irrelevant,undefined)
 verdict='eligible';assert.deepEqual((await assess(db.jobs.sample,db.profile)).highlights,[db.profile.resume])
 db.jobs.sample.attempt=clock();db.jobs.sample.status='Verify submission';await run();assert.equal(db.jobs.sample.status,'Verify submission')
 console.log('PASS: discovery, assessment, source-backed highlights, unknown requirements, duplicate prevention, daily cap, IST schedule and validation.')
}finally{globalThis.fetch=network;await rm(dir,{recursive:true,force:true})}

