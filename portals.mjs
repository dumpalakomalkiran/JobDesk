import {createHash} from 'node:crypto'

// Accept individual postings, excluding search, company and editorial pages.
export const portals = [
  {name:'LinkedIn', domain:'linkedin.com', posting:/^\/jobs\/view\/[^/]+/},
  {name:'Naukri', domain:'naukri.com', posting:/^\/job-listings-[^/]+/},
  {name:'Indeed', domain:'indeed.com', posting:/^\/(?:viewjob|rc\/clk)(?:\/|$)/},
  {name:'foundit', domain:'foundit.in', posting:/^\/job\/[^/]+/},
  {name:'Shine', domain:'shine.com', posting:/^\/jobs\/.+\/\d+\/?$/},
  {name:'Cutshort', domain:'cutshort.io', posting:/^\/job\/[^/]+/},
  {name:'Glassdoor', domain:'glassdoor.co.in', posting:/^\/job-listing\//i}
]

function httpsUrl(value){
  try {
    const u=new URL(value)
    if(u.protocol==='https:' && !u.username && !u.password && !u.port)return u
  } catch {}
}

function identity(value){
  return createHash('sha256').update(value).digest('hex').slice(0,32)
}

function clean(u){
  for(const key of [...u.searchParams.keys()]){
    if(key.startsWith('utm_') || ['trk','refId','trackingId','from'].includes(key))u.searchParams.delete(key)
  }
  u.hash=''
  return u.href
}

export function indexedOpening(row,portal){
  const u=httpsUrl(row.link)
  if(!u || !(u.hostname===portal.domain || u.hostname.endsWith('.'+portal.domain)) || !portal.posting.test(u.pathname) || !row.title)return
  const url=clean(u)
  return {id:'portal-'+identity(url),title:row.title,company:'',location:'',description:row.snippet||'',source:portal.name,url,manual:true,previewOnly:true}
}

export function aggregateOpening(row){
  if(!row.title || !row.description)return
  const options=(row.apply_options||[]).flatMap(option=>{
    const u=httpsUrl(option.link)
    return u?[{name:String(option.title||u.hostname),url:clean(u)}]:[]
  })
  if(!options.length)return
  const hosted=options.map(o=>new URL(o.url)).find(u=>['jobs.lever.co','jobs.eu.lever.co'].includes(u.hostname) && /^\/[\w-]+\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/apply)?\/?$/i.test(u.pathname))
  const source=String(row.via||'Google Jobs').replace(/^via\s+/i,'')
  const id=hosted?hosted.pathname.split('/')[2]:'jobs-'+identity(row.job_id||options[0].url)
  const url=hosted?hosted.origin+'/'+hosted.pathname.split('/').slice(1,3).join('/')+'/apply':options[0].url
  return {id,title:row.title,company:row.company_name||'',location:row.location||'',description:row.description,source,url,options,manual:!hosted}
}

export function searchSources(profile){
  const roles=[...new Set(profile.roles.split(/\r?\n/).map(s=>s.trim()).filter(Boolean))]
  const place=profile.market
  const sources=roles.map(role=>({name:'Google Jobs · '+role,params:{engine:'google_jobs',q:[role,place].filter(Boolean).join(' ')},parse:data=>(data.jobs_results||[]).map(aggregateOpening).filter(Boolean)}))
  for(const portal of portals.filter(p=>profile.portals.includes(p.name))){
    const q='site:'+portal.domain+' ('+roles.map(r=>'"'+r.replace(/"/g,'')+'"').join(' OR ')+') '+place
    sources.push({name:portal.name,params:{engine:'google',q},parse:data=>(data.organic_results||[]).map(row=>indexedOpening(row,portal)).filter(Boolean)})
  }
  return sources
}

export async function fetchSource(source){
  const endpoint=new URL('https://serpapi.com/search.json')
  endpoint.search=new URLSearchParams({...source.params,hl:'en',gl:'in',api_key:process.env.SERPAPI_KEY})
  const response=await fetch(endpoint,{signal:AbortSignal.timeout(30000)})
  if(!response.ok)throw Object.assign(Error('Search provider returned HTTP '+response.status),{stopProvider:[401,403,429].includes(response.status)})
  const data=await response.json()
  if(data.error && !/hasn.t returned any results|no results/i.test(data.error))throw Error('Search provider could not complete this query')
  return source.parse(data)
}
