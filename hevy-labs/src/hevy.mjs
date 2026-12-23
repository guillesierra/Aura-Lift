const API='https://api.hevyapp.com';
const TOKEN='https://hevy.com/api/token';
const AUTHORIZE='https://hevy.com/oauth/authorize';
export function createHevyClient({clientId='',clientSecret='',redirectUri='',fetchImpl=fetch}={}) {
 const configured=Boolean(clientId && clientSecret && redirectUri);
 const headers={Accept:'application/json'};
 async function json(url, options) {
   const r=await fetchImpl(url,{...options,redirect:'error',signal:AbortSignal.timeout(12000)});
   if(!r.ok) {const err=new Error('Hevy request unsuccessful');err.status=r.status;throw err;}
   return r.json();
 }
 async function token(fields) {
   if(!configured)throw new Error('Hevy integration not configured');
   const body=new URLSearchParams({...fields,client_id:clientId,client_secret:clientSecret});
   const r=await json(TOKEN,{method:'POST',headers:{...headers,'Content-Type':'application/x-www-form-urlencoded'},body});
   if(typeof r.access_token!=='string'||typeof r.refresh_token!=='string'||!Number.isFinite(r.expires_in))throw new Error('Invalid token response');
   return {access:r.access_token,refresh:r.refresh_token,expires:Date.now()+r.expires_in*1000,userId:typeof r.user_id==='string'?r.user_id:null};
 }
 return {
 configured,
 authorize(state) {const u=new URL(AUTHORIZE);u.search=new URLSearchParams({client_id:clientId,redirect_uri:redirectUri,state});return u.href;},
 exchange:code=>token({grant_type:'authorization_code',code}),
 async refresh(t){const fresh=await token({grant_type:'refresh_token',refresh_token:t.refresh});return {...fresh,userId:t.userId??fresh.userId};},
 async routines(t,{maxPages=5}={}){
   const all=[];
   for(let page=1;page<=maxPages;page++){
     const r=await json(API+'/v1/routines?'+new URLSearchParams({page:String(page),pageSize:'10'}),{headers:{...headers,Authorization:'Bearer '+t.access}});
     if(!Array.isArray(r.routines))throw new Error('Unexpected routine response');
     all.push(...r.routines);
     if(r.routines.length<10||Number.isInteger(r.page_count)&&page>=r.page_count)break;
   }
   return all;
 },
 async workouts(t,{maxPages=12}={}){
   const all=[];
   for(let page=1;page<=maxPages;page++){
     const r=await json(API+'/v1/workouts?'+new URLSearchParams({page:String(page),pageSize:'10'}),{headers:{...headers,Authorization:'Bearer '+t.access}});
     if(!Array.isArray(r.workouts))throw new Error('Unexpected workout response');
     all.push(...r.workouts);
     if(r.workouts.length<10||Number.isInteger(r.page_count)&&page>=r.page_count)return {workouts:all,truncated:false};
   }
   return {workouts:all,truncated:true};
 }
 };
}
