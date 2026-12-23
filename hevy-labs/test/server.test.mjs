import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.mjs';
import {createHevyClient} from '../src/hevy.mjs';
import {demoWorkouts} from '../src/demo.mjs';

async function fixture(t,client,now){
 const server=createServer({origin:'http://localhost:8787',client,now});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());return 'http://127.0.0.1:'+server.address().port;
}
const post={method:'POST',headers:{Origin:'http://localhost:8787'}};
test('demo endpoint and UI; no OAuth configured',async t=>{
 const base=await fixture(t,createHevyClient());
 let r=await fetch(base+'/api/insights');assert.equal(r.status,200);assert.equal((await r.json()).stats.count,5);
 r=await fetch(base+'/');assert.equal(r.status,200);assert.match(await r.text(),/Aura Lift/);
 r=await fetch(base+'/auth/connect',post);assert.equal(r.status,503);
 r=await fetch(base+'/api/insights?mode=hevy');assert.equal(r.status,401);
});
test('auth state, token never returned, disconnect clears data access',async t=>{
 let requests=0;
 const client={configured:true,authorize:s=>'https://hevy.com/oauth/authorize?state='+s,exchange:async()=>({access:'PRIVATE_ACCESS',refresh:'PRIVATE_REFRESH',expires:Date.now()+3600000}),workouts:async()=>{requests++;return {workouts:demoWorkouts,truncated:false};}};
 const base=await fixture(t,client);
 const start=await fetch(base+'/auth/connect',post);assert.equal(start.status,200);const startCookie=start.headers.get('set-cookie').split(';')[0];
 const state=new URL((await start.json()).authorize).searchParams.get('state');
 let cb=await fetch(base+'/auth/callback?state=bad&code=x',{headers:{cookie:startCookie},redirect:'manual'});assert.match(cb.headers.get('location'),/failed/);
 const next=await fetch(base+'/auth/connect',post);
 const st=new URL((await next.json()).authorize).searchParams.get('state');assert.notEqual(st,state);
 cb=await fetch(base+'/auth/callback?state='+st+'&code=x',{headers:{cookie:next.headers.get('set-cookie').split(';')[0]},redirect:'manual'});assert.match(cb.headers.get('location'),/connected/);
 const cookie=cb.headers.get('set-cookie').split(';')[0];
 assert.match(cb.headers.get('set-cookie'),/HttpOnly/);
 let r=await fetch(base+'/api/insights?mode=hevy',{headers:{cookie}});const body=await r.text();assert.equal(r.status,200);assert.doesNotMatch(body,/PRIVATE_ACCESS|PRIVATE_REFRESH/);assert.equal(requests,1);
 r=await fetch(base+'/auth/disconnect',{method:'POST',headers:{cookie,Origin:'https://wrong.test'}});assert.equal(r.status,403);
 r=await fetch(base+'/auth/disconnect',{method:'POST',headers:{cookie,Origin:'http://localhost:8787'}});assert.equal(r.status,200);
 r=await fetch(base+'/api/insights?mode=hevy',{headers:{cookie}});assert.equal(r.status,401);
});
test('Hevy client exchanges only server-side and paginates without leaking secrets',async()=>{
 const calls=[];const mock=async(url,opt)=>{calls.push({url,opt});return Response.json(url.includes('/token')?{access_token:'access',refresh_token:'refresh',expires_in:3600,user_id:'id'}:{workouts:[],page_count:1});};
 const h=createHevyClient({clientId:'client',clientSecret:'SECRET',redirectUri:'https://example.com/auth/callback',fetchImpl:mock});
 assert.doesNotMatch(h.authorize('state'),/SECRET/);
 const t=await h.exchange('code');assert.equal(t.access,'access');
 await h.workouts(t);assert.equal(calls[1].opt.headers.Authorization,'Bearer access');
 assert.match(calls[0].opt.body.toString(),/client_secret=SECRET/);
});
test('Coach entry and routine endpoint cannot expose user data unauthenticated',async t=>{
 const base=await fixture(t,createHevyClient());
 let r=await fetch(base+'/');assert.match(await r.text(),/Aura Lift Coach/);
 assert.equal((await fetch(base+'/coach-engine.mjs')).status,200);
 assert.equal((await fetch(base+'/api/routines')).status,401);
 assert.match(await (await fetch(base+'/insights')).text(),/Aura Lift Insights/);
});
test('authorized routine route exposes narrow per-set guidance, not OAuth tokens or extra fields',async t=>{
 const client={configured:true,authorize:s=>'https://hevy.com/oauth/authorize?state='+s,exchange:async()=>({access:'PRIVATE_ACCESS',refresh:'PRIVATE_REFRESH',expires:Date.now()+3600000}),routines:async()=>[{id:'test',title:'Fixture',secret:'PRIVATE_FIELD',exercises:[{title:'Bench',rest_seconds:90,notes:'not necessary',sets:[{reps:8,weight_kg:75},{reps:6,weight_kg:80}]}]}]};
 const base=await fixture(t,client);const start=await fetch(base+'/auth/connect',post);const st=new URL((await start.json()).authorize).searchParams.get('state');const cb=await fetch(base+'/auth/callback?state='+st+'&code=fake',{headers:{cookie:start.headers.get('set-cookie').split(';')[0]},redirect:'manual'});const cookie=cb.headers.get('set-cookie').split(';')[0];
 const r=await fetch(base+'/api/routines',{headers:{cookie}});assert.equal(r.status,200);const body=await r.text();assert.doesNotMatch(body,/PRIVATE_ACCESS|PRIVATE_REFRESH|PRIVATE_FIELD|not necessary/);assert.equal(JSON.parse(body).routines[0].exercises[0].targets[1].weight,80);
});

test('does not silently flatten supersets or omit timed exercises',async()=>{
 const {coachRoutine}=await import('../src/server.mjs');
 const e={title:'Bench',rest_seconds:900,sets:[{reps:8,weight_kg:40}]};
 assert.equal(coachRoutine({id:'x',title:'x',exercises:[e]}).exercises[0].restSeconds,900);
 assert.equal(coachRoutine({id:'x',title:'x',exercises:[e,{...e,superset_id:1}]}),null);
 assert.equal(coachRoutine({id:'x',title:'x',exercises:[{...e,sets:[{duration_seconds:60}]}]}),null);
});
