import http from 'node:http'
import {portals} from './portals.mjs'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
import {db,save,settings,run,busy,slot,directory} from './engine.mjs'
const token=randomBytes(24).toString('hex'),host='127.0.0.1:47831'
const html=readFileSync(new URL('index.html',import.meta.url),'utf8').replace('TOKEN_PLACEHOLDER',token)
const server=http.createServer(async(req,res)=>{
 const reply=(status,value,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});res.end(Buffer.isBuffer(value)||type.startsWith('text')?value:JSON.stringify(value))}
 try{
 if(req.headers.host!==host)return reply(403,{error:'Local access only'})
 if(req.method==='GET'){
 if(req.url==='/')return reply(200,html,'text/html; charset=utf-8')
 if(req.url==='/state')return reply(200,{...db,busy,portalNames:portals.map(p=>p.name),portalReady:!!process.env.SERPAPI_KEY})
 const m=req.url.match(/^\/pdf\/([\w-]+)$/)
 if(m&&db.jobs[m[1]]?.pdf)return reply(200,readFileSync(join(directory,m[1]+'.pdf')),'application/pdf')
 }else if(req.method==='POST'){
 if(req.headers['x-jobdesk']!==token||req.headers.origin!=='http://'+host)return reply(403,{error:'Invalid dashboard request'})
 if(req.url==='/pause'){db.profile.enabled=false;save();return reply(200,{})}
 if(busy)return reply(409,{error:'A search is running. You can still pause submissions.'})
 if(req.url==='/profile'){let body='';for await(const b of req){body+=b;if(body.length>200000)throw Error('Profile is too large')}
 db.profile=settings(JSON.parse(body));save();return reply(200,{})}
 if(req.url==='/run'){void run();return reply(202,{})}
 }
 reply(404,{error:'Unknown request'})
 }catch(e){reply(400,{error:e.message})}
})
server.on('error',e=>{console.error(e.message);process.exit(1)})
server.listen(47831,'127.0.0.1',()=>{
 console.log('JobDesk is running at http://'+host+'. Keep this window open.')
 if(process.platform==='win32'&&!process.env.JOBDESK_NO_OPEN)spawn('explorer.exe',['http://'+host],{stdio:'ignore'}).unref()
 function tick(){const s=slot();if(!busy&&db.profile.enabled&&s&&!db.slots.includes(s)){db.slots=[...db.slots.slice(-40),s];save();void run()}}
 tick();setInterval(tick,30000)
})

