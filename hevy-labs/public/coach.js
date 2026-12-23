import {createCoach,cueText,parseHeartRate,demoRoutine,validateRoutine} from './coach-engine.mjs';
const $=id=>document.getElementById(id);
let lang='es',voice=false,source='simulated',speed=1,simTime=0,lastReal=performance.now(),lastSimSample=-1000,device=null,characteristic=null,connectionGeneration=0,connected=false,config=false,currentRoutine=demoRoutine,lastCue=null,chart=[];
const tr=(a,b)=>lang==='es'?a:b;
const clock=()=>source==='simulated'?simTime:performance.now();
function speak(text){
  if(!voice||!('speechSynthesis' in window)||!text)return;
  const v=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(lang));
  if(!v){$('banner').textContent=tr('No hay voz local en este navegador. Texto disponible.','No local voice in this browser. Text available.');return;}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.voice=v;u.lang=v.lang;u.rate=1; speechSynthesis.speak(u);
}
function cancelVoice(){if('speechSynthesis' in window)speechSynthesis.cancel();}
function showCue(c){lastCue=c;speak(cueText(c,lang));}
function makeCoach(){const m=createCoach({routine:currentRoutine,now:clock,onCue:showCue});m.setSource(source);return m;}
let coach=makeCoach();
function setSource(next){source=next;simTime=0;lastReal=performance.now();lastSimSample=-1000;chart=[];lastCue=null;coach=makeCoach();cancelVoice();}
function format(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
const labels={
 ready:['PREPARACIÓN','READY'],working:['SERIE EN CURSO','SET IN PROGRESS'],rest:['DESCANSO','REST'],paused:['PAUSA','PAUSED'],complete:['TERMINADO','COMPLETE']
};
function render(){
 const s=coach.snapshot(),paused=s.phase==='paused',isRest=s.phase==='rest'||paused&&s.previous==='rest';
 document.documentElement.lang=lang;document.documentElement.setAttribute('data-session-active',String(['working','rest','paused'].includes(s.phase)));
 $('language').textContent=tr('EN','ES');$('voice').textContent=voice?tr('Silenciar voz','Mute voice'):tr('Activar voz','Enable voice');$('voice').setAttribute('aria-pressed',String(voice));
 $('eyebrow').textContent=tr('TU ENTRENADOR EN LOS AURICULARES','YOUR COACH IN YOUR HEADPHONES');
 $('manual').textContent=tr('Sin sensor','No sensor');$('intro').textContent=tr('Entrena con Hevy. Aura te acompaña con voz, pulsaciones y descansos contextualizados.','Train with Hevy. Aura adds voice cues, heart rate and contextual rest.');
 $('consent-label').textContent=tr('Autorizo usar mi frecuencia cardíaca durante esta sesión, solo en memoria de este dispositivo.','I authorize heart-rate use during this session, only in this device memory.');
 $('export-plan').textContent=tr('Exportar rutina JSON','Export routine JSON');$('routine-label').textContent=tr('RUTINA','ROUTINE');$('hevy').textContent=connected?tr('Desconectar Hevy','Disconnect Hevy'):tr('Conectar Hevy','Connect Hevy');
 $('sensor').textContent=source==='ble'?tr('Desconectar sensor','Disconnect sensor'):tr('Vincular sensor BLE','Pair BLE sensor');$('sim').textContent=tr('Simular','Simulate');
 $('phase').textContent=tr(...labels[s.phase]);$('set-count').textContent=tr('SERIE ','SET ')+s.set+' / '+s.totalSets;
 $('exercise').textContent=s.exerciseTitle??'—';$('target').textContent=[s.weight!=null?s.weight+' kg':null,s.reps!=null?s.reps+' '+tr('rep.','reps'):null].filter(Boolean).join(' × ')||tr('Sin objetivo de carga/reps','No weight/reps target');
 $('timer').textContent=format(isRest?s.remaining:s.phase==='ready'?0:s.elapsed);
 $('timer-label').textContent=isRest?tr('Descanso previsto restante','Planned rest remaining'):tr('Tiempo de serie','Set time');
 $('primary').textContent=s.phase==='working'?tr('Terminar serie','Finish set'):s.phase==='rest'?tr('Siguiente serie','Next set'):tr('Comenzar serie','Start set');$('primary').disabled=paused||s.phase==='complete'||s.phase==='rest'&&s.remaining>0;
 $('pause').disabled=s.phase==='complete';$('pause').textContent=paused?tr('Reanudar','Resume'):tr('Pausa','Pause');$('extend').disabled=s.phase!=='rest';
 $('notice').textContent=tr('Confirma inicio y fin de cada serie; no se registra en Hevy desde aquí. Sin descanso positivo definido: 90 s de referencia.','Confirm set start and end; no workout data is written to Hevy here. No positive rest specified: 90-second fallback.');
 $('pulse-label').textContent=tr('FRECUENCIA CARDÍACA','HEART RATE');$('source').textContent=source==='simulated'?tr('SIMULADO','SIMULATED'):source==='ble'?'BLE':tr('SIN SENSOR','NO SENSOR');
 $('bpm').textContent=s.bpm??'—';$('trend').textContent=s.quality==='stale'?tr('Sin lectura reciente','No fresh reading'):tr(({rising:'Pulso en subida',falling:'Pulso en descenso',stable:'Pulso estable',unknown:'Tendencia insuficiente'})[s.trend],({rising:'Pulse rising',falling:'Pulse falling',stable:'Pulse steady',unknown:'Not enough readings'})[s.trend]);
 $('coach-label').textContent=tr('MENSAJE DEL ENTRENADOR','COACH MESSAGE');$('cue').textContent=lastCue?cueText(lastCue,lang):tr('Pulsa comenzar cuando estés preparado.','Press start when ready.');
 $('speed').textContent=speed===1?tr('Demo 4×','Demo 4×'):tr('Demo 1×','Demo 1×');$('speed').disabled=source!=='simulated';
 $('reset').textContent=tr('Reiniciar','Reset');$('events-title').textContent=tr('Lo que ha ocurrido','What happened');
 $('events').replaceChildren(...s.events.slice(-6).reverse().map(c=>{const n=document.createElement('li');n.textContent=cueText(c,lang);return n;}));
 const points=chart.slice(-50);$('pulse-line').setAttribute('points',points.map((b,i)=>[i*300/Math.max(1,points.length-1),65-Math.max(0,Math.min(1,(b-50)/130))*60].join(',')).join(' '));
 $('safety').textContent=tr('El pulso no mide la recuperación muscular ni determina si es seguro seguir. Respeta el descanso planificado y continúa solo si te encuentras preparado. Las pulsaciones quedan en memoria local.','Pulse does not measure muscle recovery or establish safety. Respect planned rest and continue only when you feel ready. Readings stay in local memory.');
 $('insights').textContent=tr('Ver Insights','View Insights');
 $('footer').textContent=tr('Aura Lift es independiente de Hevy. No duplica el registro.','Aura Lift is independent of Hevy. No duplicate workout log.');
}
function ingest(bpm){if(coach.sample(bpm)){chart.push(bpm);chart=chart.slice(-50);}coach.tick();}
function simulation(){const n=performance.now(),dt=n-lastReal;lastReal=n;if(source==='simulated'){
 simTime+=Math.min(dt,1000)*speed;const s=coach.snapshot();
 if(simTime-lastSimSample>=1000){lastSimSample=simTime;let b=s.phase==='working'?Math.min(140,90+s.elapsed*3):s.phase==='rest'?Math.max(86,138-s.elapsed):85;ingest(Math.round(b));}
 }coach.tick();render();}
function status(text){$('banner').textContent=text;}
function disconnectSensor(){connectionGeneration++;if(device?.gatt?.connected)device.gatt.disconnect();device=null;characteristic=null;}
$('sensor').addEventListener('click',async()=>{
 if(source==='ble'){disconnectSensor();coach.setSource('none');source='none';chart=[];status(tr('Sensor desconectado. Temporizador manual.','Sensor disconnected. Manual timer.'));return;}
 if(!$('sensor-consent').checked){status(tr('Autoriza primero el uso local de frecuencia cardíaca.','First authorize local heart-rate use.'));return;}
 if(!navigator.bluetooth){status(tr('Bluetooth web no disponible. Usa la simulación; la versión nativa será necesaria en iOS.','Web Bluetooth unavailable. Use simulation; iOS needs a native build.'));return;}
 if(!['ready','complete'].includes(coach.snapshot().phase)){status(tr('Termina o reinicia antes de cambiar de sensor.','Finish or reset before switching sensors.'));return;}
 const generation=++connectionGeneration;
 try{const d=await navigator.bluetooth.requestDevice({filters:[{services:['heart_rate']}]});if(generation!==connectionGeneration)return;
 const server=await d.gatt.connect();const service=await server.getPrimaryService('heart_rate');const ch=await service.getCharacteristic('heart_rate_measurement');await ch.startNotifications();
 if(generation!==connectionGeneration||!$('sensor-consent').checked){d.gatt.disconnect();return;}
 device=d;characteristic=ch;setSource('ble');status(tr('Sensor BLE conectado · experimental.','BLE sensor connected · experimental.'));
 ch.addEventListener('characteristicvaluechanged',e=>{if(generation===connectionGeneration&&source==='ble'){const b=parseHeartRate(e.target.value);if(b!==null)ingest(b);}});
 d.addEventListener('gattserverdisconnected',()=>{if(generation===connectionGeneration){coach.setSource('none');source='none';chart=[];status(tr('Señal perdida. El temporizador continúa sin pulsaciones.','Signal lost. Timer continues without heart rate.'));}});
 }catch{status(tr('No se pudo conectar el sensor Bluetooth.','Could not pair the Bluetooth sensor.'));}
});
$('sim').addEventListener('click',()=>{if(!['ready','complete'].includes(coach.snapshot().phase)){status(tr('Reinicia antes de cambiar de fuente.','Reset before switching source.'));return;}disconnectSensor();setSource('simulated');status(tr('DEMO · valores ficticios.','DEMO · fictional readings.'));render();});
$('manual').addEventListener('click',()=>{if(!['ready','complete'].includes(coach.snapshot().phase)){status(tr('Reinicia antes de cambiar de fuente.','Reset before switching source.'));return;}disconnectSensor();setSource('none');status(tr('Temporizador manual · sin pulsaciones.','Manual timer · no heart rate.'));render();});
$('sensor-consent').addEventListener('change',()=>{if(!$('sensor-consent').checked){connectionGeneration++;}if(!$('sensor-consent').checked&&source==='ble'){disconnectSensor();coach.setSource('none');chart=[];source='none';status(tr('Permiso retirado; no se usan pulsaciones.','Permission withdrawn; heart rate is not used.'));render();}});
$('primary').addEventListener('click',()=>{if(coach.snapshot().phase==='working')coach.end();else coach.start();render();window.scrollTo?.({top:0,behavior:'auto'});});
$('pause').addEventListener('click',()=>{if(coach.snapshot().phase==='paused')coach.resume();else coach.pause();render();});
$('extend').addEventListener('click',()=>{coach.extend();render();});
$('reset').addEventListener('click',()=>{coach.reset(currentRoutine);chart=[];lastCue=null;cancelVoice();render();});
$('speed').addEventListener('click',()=>{speed=speed===1?4:1;render();});
$('voice').addEventListener('click',()=>{voice=!voice;if(voice)speak(tr('Entrenador de audio activado.','Voice coach enabled.'));else cancelVoice();render();});
$('language').addEventListener('click',()=>{lang=lang==='es'?'en':'es';cancelVoice();render();});
// Only the selected, validated routine is exported on explicit button press; no token, IDs or HR.
$('export-plan').addEventListener('click',()=>{
 const {title,exercises}=currentRoutine;
 const data=JSON.stringify({version:1,title,exercises},null,2);
 const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='aura-lift-routine.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),2000);
 status(tr('Rutina exportada. Puedes importarla desde Coach para Android.','Routine exported. Import it from Coach for Android.'));
});
let plans=[demoRoutine];$('routine').options[0].value=demoRoutine.id;
async function fetchRoutines(){try{const r=await fetch('/api/routines');if(!r.ok)throw Error();const v=await r.json();plans=[demoRoutine,...(v.routines??[]).map(validateRoutine).filter(Boolean)];if(v.unsupported>0)status(tr(v.unsupported+' rutinas no compatibles (superseries, métricas o descansos fuera de rango).',v.unsupported+' unsupported routines (supersets, metrics or out-of-range rests).'));$('routine').replaceChildren(...plans.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.title;return o;}));}catch{status(tr('No se pudieron leer rutinas de Hevy.','Could not load Hevy routines.'));}}
$('routine').addEventListener('change',()=>{if(!['ready','complete'].includes(coach.snapshot().phase)){$('routine').value=currentRoutine.id;status(tr('Reinicia antes de cambiar de rutina.','Reset before switching routine.'));return;}currentRoutine=plans.find(p=>p.id===$('routine').value)??demoRoutine;coach.reset(currentRoutine);lastCue=null;chart=[];render();});
$('hevy').addEventListener('click',async()=>{if(!config){status(tr('OAuth aún sin registrar. La demo no conecta cuentas reales.','OAuth is not registered. Demo cannot connect real accounts.'));return;}try{if(connected){const r=await fetch('/auth/disconnect',{method:'POST'});if(!r.ok)throw Error();connected=false;plans=[demoRoutine];currentRoutine=demoRoutine;coach.reset(currentRoutine);$('routine').replaceChildren(new Option(demoRoutine.title,demoRoutine.id));}else{const r=await fetch('/auth/connect',{method:'POST'});if(!r.ok)throw Error();location.assign((await r.json()).authorize);}}catch{status(tr('No se pudo conectar.','Connection failed.'));}render();});
try{const r=await fetch('/api/status');const data=await r.json();config=!!data.configured;connected=!!data.connected;if(connected)await fetchRoutines();}catch{}
render();setInterval(simulation,250);
