import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {analyze} from './analysis.mjs';
import {demoWorkouts} from './demo.mjs';
import {createHevyClient} from './hevy.mjs';
import {validateRoutine} from '../public/coach-engine.mjs';
export function coachRoutine(r){
 if(!Array.isArray(r?.exercises)||!r.exercises.length)return null;
 // Fixed sequential resistance sets only. Never flatten supersets or drop timed/distance sets silently.
 if(r.exercises.some(e=>e.superset_id!=null||!Array.isArray(e.sets)||!e.sets.length||e.sets.some(s=>s.duration_seconds>0||s.distance_meters>0||s.custom_metric!=null)))return null;
 const exercises=r.exercises.map(e=>({title:e.title,sets:e.sets.length,restSeconds:typeof e.rest_seconds==='number'&&e.rest_seconds>0?e.rest_seconds:90,targets:e.sets.map(s=>({reps:s.reps,weight:s.weight_kg}))}));
 return validateRoutine({id:r.id,title:r.title,exercises});
}
const PUBLIC=new URL('../public/',import.meta.url);
const assets={'/':['coach.html','text/html; charset=utf-8'],'/coach':['coach.html','text/html; charset=utf-8'],'/insights':['index.html','text/html; charset=utf-8'],'/coach.css':['coach.css','text/css; charset=utf-8'],'/coach.js':['coach.js','text/javascript; charset=utf-8'],'/coach-engine.mjs':['coach-engine.mjs','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/privacy':['privacy.html','text/html; charset=utf-8']};
const random=()=>randomBytes(32).toString('base64url');
function same(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function createServer({origin='http://localhost:8787',client=createHevyClient(),now=Date.now}={}) {
 const sessions=new Map(),isSecure=new URL(origin).protocol==='https:';
 const cookieName=isSecure?'__Host-aura_session':'aura_session';
 const TTL=30*60*1000,MAX=500;
 function cookie(id,maxAge=1800){return cookieName+'='+id+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+maxAge+(isSecure?'; Secure':'');}
 function prune(){for(const [id,s] of sessions){if(s.expires<=now())sessions.delete(id);}}
 function session(req){prune();const id=(req.headers.cookie??'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);return {id,s:id?sessions.get(id):undefined};}
 function newSession(s={}){prune();if(sessions.size>=MAX)throw new Error('Too many sessions');const id=random();sessions.set(id,{...s,expires:now()+TTL});return id;}
 function headers(res){res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), bluetooth=(self)');res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");}
 function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
 function redirect(res,url){res.writeHead(303,{Location:url});res.end();}
 const server=http.createServer(async(req,res)=>{
  headers(res);
  let u;try{u=new URL(req.url,origin);}catch{send(res,400,{error:'bad-request'});return;}
  const path=u.pathname,method=req.method, {id,s}=session(req);
  try{
   if(method==='GET'&&assets[path]){
    const [file,mime]=assets[path];res.writeHead(200,{'Content-Type':mime});res.end(await readFile(fileURLToPath(new URL(file,PUBLIC))));return;
   }
   if(method==='GET'&&path==='/api/status')return send(res,200,{configured:client.configured,connected:!!s?.tokens,mode:s?.tokens?'hevy':'demo'});
   if(method==='GET'&&path==='/api/routines'){
    if(!s?.tokens)return send(res,401,{error:'connect-first'});
    if(s.tokens.expires<=now()+30000){
     if(!s.refreshing)s.refreshing=client.refresh(s.tokens).then(t=>{s.tokens=t;return t;}).finally(()=>{s.refreshing=null;});
     try{await s.refreshing;}catch{sessions.delete(id);res.setHeader('Set-Cookie',cookie('',0));return send(res,401,{error:'reconnect'});}
    }
    try{const routines=await client.routines(s.tokens);const supported=routines.map(coachRoutine).filter(Boolean);return send(res,200,{routines:supported,unsupported:routines.length-supported.length});}
    catch(e){if(e.status===401||e.status===403){sessions.delete(id);res.setHeader('Set-Cookie',cookie('',0));return send(res,401,{error:'reconnect'});}return send(res,502,{error:'hevy-unavailable'});}
   }
   if(method==='GET'&&path==='/api/insights'){
    const mode=u.searchParams.get('mode')??'demo';let history=demoWorkouts,truncated=false;
    if(mode==='hevy'){
      if(!s?.tokens)return send(res,401,{error:'connect-first'});
      // Serialize token refreshes and avoid storing user history on the server.
      if(s.tokens.expires<=now()+30000){
       if(!s.refreshing)s.refreshing=client.refresh(s.tokens).then(t=>{s.tokens=t;return t;}).finally(()=>{s.refreshing=null;});
       try{await s.refreshing;}catch{sessions.delete(id);res.setHeader('Set-Cookie',cookie('',0));return send(res,401,{error:'reconnect'});}
      }
      try{({workouts:history,truncated}=await client.workouts(s.tokens));}
      catch(e){if(e.status===401||e.status===403){sessions.delete(id);res.setHeader('Set-Cookie',cookie('',0));return send(res,401,{error:'reconnect'});}return send(res,502,{error:'hevy-unavailable'});}
    } else if(mode!=='demo')return send(res,400,{error:'bad-mode'});
    return send(res,200,{mode,truncated,...analyze(history,{workoutId:u.searchParams.get('workoutId')||undefined})});
   }
   if(method==='POST'&&path==='/auth/connect'){
    if(req.headers.origin!==origin)return send(res,403,{error:'origin'});
    if(!client.configured)return send(res,503,{error:'oauth-not-configured'});
    if(id)sessions.delete(id);
    const state=random(),sid=newSession({state,authDeadline:now()+10*60000});
    res.setHeader('Set-Cookie',cookie(sid));return send(res,200,{authorize:client.authorize(state)});
   }
   if(method==='GET'&&path==='/auth/callback'){
    if(!s||!same(s.state,u.searchParams.get('state'))||s.authDeadline<=now()||!u.searchParams.get('code')) {
      if(id)sessions.delete(id);res.setHeader('Set-Cookie',cookie('',0));return redirect(res,'/?connection=failed');
    }
    const code=u.searchParams.get('code');
    sessions.delete(id);
    try{const tokens=await client.exchange(code);const sid=newSession({tokens});res.setHeader('Set-Cookie',cookie(sid));return redirect(res,'/?connection=connected');}
    catch{res.setHeader('Set-Cookie',cookie('',0));return redirect(res,'/?connection=failed');}
   }
   if(method==='POST'&&path==='/auth/disconnect'){
    if(req.headers.origin!==origin)return send(res,403,{error:'origin'});
    if(id)sessions.delete(id);
    res.setHeader('Set-Cookie',cookie('',0));return send(res,200,{disconnected:true});
   }
   return send(res,404,{error:'not-found'});
  }catch(e){if(e instanceof RangeError)return send(res,404,{error:'workout-not-found'});return send(res,500,{error:'unexpected-error'});}
 });
 const timer=setInterval(prune,60*1000);timer.unref();server.on('close',()=>{clearInterval(timer);sessions.clear();});
 return server;
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT??8787),origin=process.env.PUBLIC_ORIGIN??'http://localhost:'+port;
 const hasCredentials=Boolean(process.env.HEVY_CLIENT_ID&&process.env.HEVY_CLIENT_SECRET);
 const configured=hasCredentials&&process.env.HEVY_OAUTH_ENABLE==='yes';
 if(configured&&process.env.HEVY_PRIVACY_REVIEWED!=='yes')throw Error('Publish and review the final privacy notice before enabling OAuth');
 if(configured&&new URL(origin).protocol!=='https:')throw Error('OAuth requires an HTTPS public origin');
 const client=createHevyClient({clientId:configured?process.env.HEVY_CLIENT_ID:'',clientSecret:configured?process.env.HEVY_CLIENT_SECRET:'',redirectUri:origin+'/auth/callback'});
 const server=createServer({origin,client});
 server.listen(port,process.env.HOST??'127.0.0.1',()=>console.log('Aura Lift Insights listening on '+origin+' (OAuth '+(client.configured?'configured':'demo only')+')'));
}
