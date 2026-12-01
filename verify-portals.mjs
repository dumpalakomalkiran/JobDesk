import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {portals,indexedOpening,aggregateOpening,searchSources} from './portals.mjs'

const paths=['/jobs/view/123','/job-listings-angular-123','/viewjob?jk=123','/job/angular-123','/jobs/angular/example/123','/job/angular-123','/job-listing/angular-123.htm']
for(const [i,portal] of portals.entries()){
  const row={title:'Angular Developer',link:'https://'+portal.domain+paths[i],snippet:'Search extract'}
  assert(indexedOpening(row,portal)?.previewOnly)
  assert.equal(indexedOpening({...row,link:'https://'+portal.domain+'.example/jobs/view/123'},portal),undefined)
  assert.equal(indexedOpening({...row,link:'https://'+portal.domain+'/jobs'},portal),undefined)
}
const id='01234567-89ab-cdef-0123-456789abcdef'
const job={title:'Frontend',description:'Full description',apply_options:[{link:'https://jobs.lever.co/acme/'+id}]}
assert.equal(aggregateOpening(job).id,id)
assert.equal(aggregateOpening(job).url,'https://jobs.lever.co/acme/'+id+'/apply')
assert.equal(aggregateOpening({...job,apply_options:[{link:'https://jobs.lever.co.example/acme/'+id}]}).manual,true)
assert.equal(aggregateOpening({...job,apply_options:[{link:'javascript:alert(1)'}]}),undefined)
const dir=await mkdtemp(join(tmpdir(),'jobdesk-portals-'))
process.env.JOBDESK_DATA=dir
process.env.SERPAPI_KEY='fixture-key'
const network=globalThis.fetch
try{
  const {db,defaults,settings,run}=await import('./engine.mjs')
  db.profile=settings({...defaults,boards:'',roles:'Frontend',portals:['LinkedIn']})
  assert.equal(searchSources(db.profile).length,2)
  const link='https://www.linkedin.com/jobs/view/123'
  let calls=0
  globalThis.fetch=async endpoint=>{
    calls++
    assert.equal(endpoint.hostname,'serpapi.com')
    const data=endpoint.searchParams.get('engine')==='google_jobs'?{jobs_results:[{...job,apply_options:[{link}]}]}:{organic_results:[{title:'Frontend',link}]}
    return {ok:true,json:async()=>data}
  }
  await run();await run()
  assert.equal(calls,4)
  assert.equal(Object.keys(db.jobs).length,1)
  assert.equal(Object.values(db.jobs)[0].manual,true)
  calls=0
  globalThis.fetch=async()=>{calls++;return {ok:false,status:429}}
  await run();assert.equal(calls,1)
  assert(db.logs.some(entry=>entry.message.includes('429')))
  console.log('PASS: seven portal formats, scoped discovery, full postings, handoff, deduplication and quota handling.')
}finally{globalThis.fetch=network;await rm(dir,{recursive:true,force:true})}
