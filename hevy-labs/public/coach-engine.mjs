// Device-independent coach state machine. FC changes contextualize, never dictate effort.
// All timestamps are monotonic milliseconds supplied by the device adapter.
const freshMs=10000;
const minTrendMs=8000;
const median=values=>{const a=[...values].sort((a,b)=>a-b);return(a[(a.length-1)>>1]+a[a.length>>1])/2;};
export const demoRoutine={id:'demo-push',title:'Torso · demo',exercises:[
 {title:'Press banca',sets:3,reps:8,weight:75,restSeconds:90},
 {title:'Remo polea',sets:2,reps:10,weight:55,restSeconds:75}
]};
export function validateRoutine(r){
 if(!r||!Array.isArray(r.exercises)||!r.exercises.length||r.exercises.length>40)return null;
 const exercises=r.exercises.map(e=>{
   if(typeof e.title!=='string'||!Number.isInteger(e.sets)||e.sets<1||e.sets>20)return null;
   if(e.restSeconds!=null&&(!Number.isInteger(e.restSeconds)||e.restSeconds<1||e.restSeconds>3600))return null;
   return {title:e.title.slice(0,120),sets:e.sets,reps:Number.isInteger(e.reps)&&e.reps>0?e.reps:null,
     weight:typeof e.weight==='number'&&Number.isFinite(e.weight)&&e.weight>=0?e.weight:null,
     restSeconds:e.restSeconds??90,
     targets:Array.isArray(e.targets)&&e.targets.length===e.sets?e.targets.map(x=>({reps:Number.isInteger(x?.reps)&&x.reps>0?x.reps:null,weight:typeof x?.weight==='number'&&Number.isFinite(x.weight)&&x.weight>=0?x.weight:null})):null};
 });
 return exercises.includes(null)?null:{id:String(r.id??'routine'),title:String(r.title??'Rutina').slice(0,120),exercises};
}
export function createCoach({routine=demoRoutine,now=()=>performance.now(),onCue=()=>{}}={}){
 let plan=validateRoutine(routine);if(!plan)throw new TypeError('Invalid routine');
 let phase='ready',previous=null,exercise=0,set=1,phaseAt=now(),lastClock=phaseAt,
   restEnd=0,restAnnounced=false,restWarning=false,motivationSent=false,pausedAt=0,samples=[],source='none',events=[],lastCue='setup';
 const clock=()=>{const t=now();lastClock=Math.max(lastClock,Number.isFinite(t)?t:lastClock);return lastClock;};
 function cue(key,extra={}){lastCue=key;const item={key,time:clock(),...extra};events.push(item);if(events.length>100)events.shift();onCue(item);}
 const current=()=>plan.exercises[exercise]??null;
 const target=()=>{const e=current();return e?.targets?.[set-1]??e;};
 function trend(t=clock()){
   const recent=samples.filter(s=>t-s.at<=15000 && s.at<=t);
   if(!recent.length||t-recent.at(-1).at>freshMs)return {bpm:null,trend:'unknown',quality:'stale'};
   const bpm=recent.at(-1).bpm;
   if(recent.length<4||recent.at(-1).at-recent[0].at<minTrendMs)return {bpm,trend:'unknown',quality:'fresh'};
   const n=Math.max(2,Math.floor(recent.length/2));
   const delta=median(recent.slice(-n).map(x=>x.bpm))-median(recent.slice(0,n).map(x=>x.bpm));
   return {bpm,trend:delta>=3?'rising':delta<=-3?'falling':'stable',quality:'fresh'};
 }
 function snapshot(){const t=clock(),hr=trend(t),e=current();
   const effective=phase==='paused'?pausedAt:t;
   return {phase,previous,exercise,set,totalExercises:plan.exercises.length,planTitle:plan.title,exerciseTitle:e?.title??null,
     totalSets:e?.sets??0,reps:target()?.reps??null,weight:target()?.weight??null,restSeconds:e?.restSeconds??0,
     elapsed:Math.max(0,Math.floor((effective-phaseAt)/1000)),remaining:phase==='rest'||(phase==='paused'&&previous==='rest')?Math.max(0,Math.ceil((restEnd-effective)/1000)):0,
     ...hr,source,lastCue,events:[...events]};}
 function setSource(next){if(!['simulated','ble','none'].includes(next))throw new TypeError('source');if(next!==source){samples=[];source=next;}}
 function sample(bpm,at=clock()){
   const t=clock();if(source==='none'||!Number.isFinite(at)||at>t||t-at>freshMs||!Number.isInteger(bpm)||bpm<25||bpm>250)return false;
   if(samples.length&&at<=samples.at(-1).at)return false;
   samples.push({bpm,at});samples=samples.filter(s=>t-s.at<=20000).slice(-200);return true;
 }
 function tick(){
   const t=clock(),hr=trend(t);
   if(phase==='working'&&!motivationSent&&t-phaseAt>=8000&&t-phaseAt<=25000&&hr.quality==='fresh'&&hr.trend==='rising'){
     motivationSent=true;cue('motivate');
   }
   if(phase==='rest'&&!restWarning&&restEnd-t>0&&restEnd-t<=10000){restWarning=true;cue('rest-warning',{seconds:Math.ceil((restEnd-t)/1000)});}
   if(phase==='rest'&&t>=restEnd&&!restAnnounced){
     restAnnounced=true;
     cue(hr.quality==='fresh'&&(hr.trend==='rising'||hr.trend==='stable')?'rest-check':'rest-complete');
   }
   return snapshot();
 }
 function start(){
   if(phase==='rest'){if(clock()<restEnd)return false;advance();if(phase==='complete')return false;}
   if(phase!=='ready')return false;
   phase='working';phaseAt=clock();motivationSent=false;samples=[];cue('start',{exercise:current().title,set,total:current().sets,reps:target().reps,weight:target().weight});return true;
 }
 function advance(){
   if(set<current().sets){set++;phase='ready';phaseAt=clock();return;}
   if(exercise+1<plan.exercises.length){exercise++;set=1;phase='ready';phaseAt=clock();return;}
   phase='complete';phaseAt=clock();cue('complete');
 }
 function end(){
   if(phase!=='working')return false;
   if(set===current().sets&&exercise===plan.exercises.length-1){phase='complete';phaseAt=clock();cue('complete');return true;}
   phase='rest';phaseAt=clock();restEnd=phaseAt+current().restSeconds*1000;restAnnounced=false;restWarning=false;cue('rest',{seconds:current().restSeconds});return true;
 }
 function extend(seconds=15){if(phase!=='rest'||!Number.isInteger(seconds)||seconds<5||seconds>120)return false;
   restEnd=Math.max(restEnd,clock())+seconds*1000;restAnnounced=false;restWarning=false;cue('extend',{seconds});return true;}
 function pause(){if(!['working','rest','ready'].includes(phase))return false;previous=phase;pausedAt=clock();phase='paused';cue('pause');return true;}
 function resume(){if(phase!=='paused')return false;const elapsed=clock()-pausedAt;phase=previous;previous=null;phaseAt+=elapsed;if(phase==='rest')restEnd+=elapsed;samples=[];cue('resume');return true;}
 function reset(r=plan){const p=validateRoutine(r);if(!p)return false;plan=p;phase='ready';previous=null;exercise=0;set=1;phaseAt=clock();restEnd=0;restAnnounced=false;restWarning=false;samples=[];events=[];lastCue='setup';return true;}
 return {snapshot,setSource,sample,tick,start,end,extend,pause,resume,reset};
}
export function parseHeartRate(buffer){
 const view=buffer instanceof DataView?buffer:new DataView(buffer);
 if(view.byteLength<2)return null;const wide=!!(view.getUint8(0)&1);if(wide&&view.byteLength<3)return null;
 const bpm=wide?view.getUint16(1,true):view.getUint8(1);
 return Number.isInteger(bpm)&&bpm>=25&&bpm<=250?bpm:null;
}
export function cueText(c,lang='es'){
 const es=lang==='es';const reps=c.reps==null?'':es?', '+c.reps+' repeticiones':', '+c.reps+' reps';
 const weight=c.weight==null?'':es?', '+c.weight+' kilos':', '+c.weight+' kilograms';
 return ({
   start:es?'Serie '+c.set+' de '+c.total+'. '+c.exercise+reps+weight+'. Empieza cuando estés preparado.':'Set '+c.set+' of '+c.total+'. '+c.exercise+reps+weight+'. Start when ready.',
   motivate:es?'Vamos, mantén la técnica y termina las repeticiones previstas si te encuentras bien.':'Keep your form. Finish the planned reps if you feel comfortable.',
   rest:es?'Serie terminada. Descanso previsto: '+c.seconds+' segundos.':'Set complete. Planned rest: '+c.seconds+' seconds.',
   'rest-warning':es?'Quedan '+c.seconds+' segundos de descanso previsto.':' '+c.seconds+' seconds of planned rest remaining.',
   'rest-check':es?'Ha terminado el descanso previsto. El pulso no muestra una bajada clara. Puedes descansar más y continuar cuando te encuentres preparado.':'Planned rest is over. Recent pulse has not clearly fallen. Take longer and continue when you feel ready.',
   'rest-complete':es?'Ha terminado el descanso previsto. Continúa cuando te encuentres preparado.':'Planned rest is over. Continue when you feel ready.',
   extend:es?'Descanso ampliado '+c.seconds+' segundos.':'Rest extended '+c.seconds+' seconds.',
   pause:es?'Entrenador en pausa.':'Coach paused.',
   resume:es?'Entrenador reanudado.':'Coach resumed.',
   complete:es?'Entrenamiento de audio terminado. Guarda tu sesión en Hevy.':'Audio coaching complete. Save your workout in Hevy.'
 })[c.key]??'';
}
