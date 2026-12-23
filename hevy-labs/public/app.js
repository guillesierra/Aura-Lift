const $=id=>document.getElementById(id);
const storedLanguage=()=>{try{return localStorage.getItem('aura-language')}catch{return null}};
let lang=storedLanguage()==='es'?'es':'en',mode='demo',status={configured:false,connected:false},data=null,requestId=0,controller=null;
const tr=(en,es)=>lang==='es'?es:en;
const labels={progress:['Progress','Progreso'],'performance-dip':['Performance dip','Bajada de rendimiento'],'plateau-candidate':['Possible plateau','Posible estancamiento'],'volume-up':['Stable estimate, more work','Rendimiento estimado estable, más trabajo'],'volume-down':['Stable estimate, less work','Rendimiento estimado estable, menos trabajo'],steady:['Stable','Estable'],'building-baseline':['Not enough history','Historial insuficiente']};
const actions={
 progress:['Repeat the setup or consider a small progression only if the effort felt comparable and the sets were controlled.','Repite el planteamiento o valora una pequeña progresión únicamente si el esfuerzo fue parecido y las series fueron controladas.'],
 'performance-dip':['Compare recent effort, exercise order and technique before increasing the load. One lower session is not proof of fatigue.','Compara esfuerzo, orden y técnica antes de subir la carga. Una sesión peor no demuestra fatiga.'],
 'plateau-candidate':['Keep the exercise and rep range constant for the next session. Consider changing one variable after checking recent effort; do not chase weight at the expense of technique.','Mantén el ejercicio y rango de repeticiones en la próxima sesión. Valora cambiar una sola variable tras revisar el esfuerzo, sin sacrificar la técnica.'],
 'volume-up':['Your best estimated performance held steady while comparable volume rose. Repeat the load and check whether the extra work was intentional before adding more.','Tu mejor rendimiento estimado se mantiene y aumenta el volumen comparable. Repite la carga y comprueba si el trabajo adicional era intencionado antes de añadir más.'],
 'volume-down':['Your best estimated performance is stable but comparable volume fell. Check whether you planned fewer sets before interpreting this as a setback.','Tu mejor rendimiento estimado se mantiene pero baja el volumen comparable. Comprueba si tenías previstas menos series antes de interpretarlo como un retroceso.'],
 steady:['Use the same setup next time to make the trend easier to interpret.','Repite el planteamiento la próxima vez para interpretar mejor la tendencia.'],
 'building-baseline':['Log more comparable working sets in Hevy before drawing a conclusion.','Registra más series comparables en Hevy antes de sacar conclusiones.']
};
function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
function fmt(x){return x===null||x===undefined?'—':new Intl.NumberFormat(lang,{maximumFractionDigits:1}).format(x);}
const signed=x=>x==null?'—':(x>0?'+':'')+fmt(x)+'%';
const date=x=>new Intl.DateTimeFormat(lang,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(x));
function evidence(x){
 let s=tr('Best comparable set: ','Mejor serie comparable: ')+fmt(x.current.weight)+' kg × '+x.current.reps+'. ';
 if(x.baseline!==null)s+=tr('Estimated 1RM vs prior median: ','1RM estimado frente a mediana previa: ')+signed(x.delta)+'. ';
 if(x.volumeDelta!==null)s+=tr('Matched volume: ','Volumen comparable: ')+signed(x.volumeDelta)+'. ';
 if(x.baselineSets!==null)s+=tr('Comparable sets: ','Series comparables: ')+fmt(x.current.sets)+tr(' vs prior median ',' frente a mediana previa ')+fmt(x.baselineSets)+'. ';
 if(x.rpeChange!==null)s+=tr('RPE difference: ','Diferencia RPE: ')+fmt(x.rpeChange)+'.';
 return s;
}
function coverage(x){return tr(x.coverage[0].toUpperCase()+x.coverage.slice(1)+' data coverage',({high:'Cobertura alta',medium:'Cobertura media',low:'Cobertura baja'})[x.coverage])+' · '+x.prior.length+' '+tr('previous','previas');}
function card(x,detail=false){
 const a=el('article','card');const header=el('div','kicker');header.append(el('span','signal '+(['performance-dip','plateau-candidate'].includes(x.signal)?'caution':''),tr(...labels[x.signal])),el('span',null,x.band+' '+tr('reps','rep.')));a.append(header,el('h3',null,x.title));
 if(!detail)a.append(el('p',null,tr(...actions[x.signal])),el('p','evidence',evidence(x)),el('div','subtle',coverage(x)));
 else {
   const row=el('div','compare-values');row.append(el('span',null,tr('Prior median: ','Mediana previa: ')+fmt(x.baseline)+' kg'),el('span',null,tr('Current: ','Actual: ')+fmt(x.current.estimatedMax)+' kg'));a.append(row);
   a.append(chart(x),el('p','evidence',evidence(x)),el('div','subtle',coverage(x)));
 }
 return a;
}
function chart(x){
 const box=el('div','trend'),series=[...x.prior].reverse().concat(x.current);
 if(series.length<2){box.append(el('p',null,tr('One comparable observation so far.','Por ahora, solo una observación comparable.')));return box;}
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 350 90');svg.setAttribute('role','img');svg.setAttribute('aria-label',tr('Estimated strength trend','Tendencia de fuerza estimada')+': '+series.map(s=>fmt(s.estimatedMax)).join(', '));
 const values=series.map(s=>s.estimatedMax);const min=Math.min(...values)*.97,max=Math.max(...values)*1.03;
 const points=series.map((s,i)=>[12+i*(326/(series.length-1)),77-(s.estimatedMax-min)/(max-min||1)*64]);
 for(const y of [15,45,75]){const l=document.createElementNS(ns,'line');l.setAttribute('x1','12');l.setAttribute('x2','338');l.setAttribute('y1',y);l.setAttribute('y2',y);l.setAttribute('class','trend-grid');svg.append(l);}
 const poly=document.createElementNS(ns,'polyline');poly.setAttribute('points',points.map(p=>p.join(',')).join(' '));poly.setAttribute('class','trend-line');svg.append(poly);
 for(const p of points){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',p[0]);c.setAttribute('cy',p[1]);c.setAttribute('r','4');c.setAttribute('class','trend-dot');svg.append(c);}
 box.append(svg,el('div','subtle',date(series[0].date)+' → '+date(series.at(-1).date)+' · '+tr('Estimated 1RM','1RM estimado')));return box;
}
function staticText(){
 document.documentElement.lang=lang;
 $('language').textContent=lang==='en'?'ES':'EN';
 $('eyebrow').textContent=tr('YOUR NEXT SESSION, EXPLAINED','TU PRÓXIMA SESIÓN, EXPLICADA');
 $('headline').replaceChildren(document.createTextNode(tr('Train with','Entrena con')),document.createElement('br'),document.createTextNode(tr('more clarity.','más claridad.')));
 $('intro').textContent=tr('Turn your workout history into three evidence-backed actions. No second workout log.','Convierte tu historial en tres acciones justificadas por datos. Sin duplicar el registro.');
 $('session-label').textContent=tr('ANALYZE WORKOUT','ANALIZAR ENTRENO');
 $('demo-mode').textContent='Demo';$('hevy-mode').textContent=tr('My Hevy','Mi Hevy');
 $('metric1').textContent=tr('COMPARABLE LIFTS','EJERC. COMPARABLES');
 $('metric2').textContent=tr('WORKING SETS','SERIES VÁLIDAS');
 $('metric3').textContent=tr('MATCHED VOLUME','VOLUMEN VÁLIDO');
 $('label1').textContent=tr('2+ prior sessions','2+ sesiones previas');
 $('label2').textContent=tr('Weighted, 1–12 reps','Con peso, 1–12 rep.');
 $('why-label').textContent=tr('01 / WHAT NOW','01 / QUÉ HACER');
 $('priority-title').textContent=tr('Your next three moves','Tus próximos pasos');
 $('listen').textContent=tr('Listen','Escuchar');
 $('detail-label').textContent=tr('02 / EVIDENCE','02 / EVIDENCIA');
 $('comparison-title').textContent=tr('Compare like with like','Compara lo comparable');
 $('window-label').textContent=tr('90-day history','90 días de historial');
 $('method-title').textContent=tr('How these insights are calculated','Cómo calculamos estas señales');
 $('method-text').textContent=tr('We compare up to six earlier sessions in 90 days, only with the same exercise ID and repetition band. We discard warm-up, drop, failure and unweighted sets. The Epley formula estimates 1RM, not a measured maximum. A plateau candidate requires at least three prior sessions with estimated values within 3%; changes in comparable volume of at least 20% take precedence when estimated performance is stable. Data coverage counts comparable observations, not the certainty of an outcome. Technique, sleep, recovery and health cannot be inferred. No account changes are made.','Comparamos hasta seis sesiones previas en 90 días con el mismo identificador de ejercicio y rango de repeticiones. Excluimos calentamientos, descendentes, fallo y series sin peso. La fórmula Epley estima el 1RM; no es una medición. Un posible estancamiento requiere al menos tres sesiones previas con valores estimados dentro de un 3%; si el rendimiento estimado es estable, priorizamos los cambios de volumen comparable de al menos un 20%. La cobertura mide observaciones comparables, no certeza de resultados. No inferimos técnica, sueño, recuperación ni salud. No cambiamos tu cuenta.');
 $('footer-note').textContent=tr('Independent companion. Not affiliated with Hevy. No medical or readiness claims.','Complemento independiente, no afiliado a Hevy. Sin afirmaciones médicas ni de recuperación.');
 $('privacy').textContent=tr('Privacy','Privacidad');
}
function render(){
 staticText();
 $('notice').textContent=mode==='demo'?tr('DEMO • Fictional training data. No personal data is used.','DEMO • Datos ficticios. No se usan datos personales.'):tr('HEVY • Read-only account history. No changes are made to your workouts.','HEVY • Historial en modo lectura. No modificamos tus entrenamientos.');
 if(data?.truncated)$('notice').textContent+=' '+tr('History capped at 120 workouts.','Historial limitado a 120 entrenamientos.');
 $('connection').textContent=status.connected?tr('Disconnect','Desconectar'):tr('Connect Hevy','Conectar Hevy');
 $('hevy-mode').disabled=!status.connected;
 $('demo-mode').setAttribute('aria-pressed',mode==='demo');$('hevy-mode').setAttribute('aria-pressed',mode==='hevy');
 if(!data){$('session').replaceChildren();$('session').disabled=true;for(const id of ['comparable','sets','volume'])$(id).textContent='—';$('recommendations').replaceChildren();$('exercise-list').replaceChildren();return;}
 const drop=$('session');drop.replaceChildren(...data.workouts.map(w=>{const o=el('option',null,w.title+' · '+date(w.date));o.value=w.id;o.selected=w.id===data.selected?.id;return o;}));
 if(!data.selected){const o=el('option',null,tr('No workouts found','Sin entrenamientos'));drop.append(o);}
 drop.disabled=!data.selected;
 $('comparable').textContent=fmt(data.stats.comparable);$('sets').textContent=fmt(data.stats.workingSets);$('volume').textContent=fmt(data.stats.volumeKg);
 $('recommendations').replaceChildren(...data.recommendations.map(x=>card(x)));
 $('exercise-list').replaceChildren(...data.insights.map(x=>card(x,true)));
 if(!data.recommendations.length)$('recommendations').append(el('p','card',tr('No qualifying weighted sets yet. Log a workout in Hevy to start.','Todavía no hay series con peso válidas. Registra un entreno en Hevy para empezar.')));
}
function error(msg){$('error').hidden=!msg;$('error').textContent=msg||'';}
async function load(id){
 const request=++requestId;controller?.abort();controller=new AbortController();const target=mode;error('');
 try{const p=new URLSearchParams({mode:target});if(id)p.set('workoutId',id);
 const r=await fetch('/api/insights?'+p,{signal:controller.signal});
 if(request!==requestId)return;
 if(r.status===401){status.connected=false;mode='demo';data=null;render();await load();error(tr('Reconnect Hevy to see your own data.','Vuelve a conectar Hevy para ver tus datos.'));return;}
 if(!r.ok)throw Error('load');const result=await r.json();if(request!==requestId||target!==mode)return;data=result;render();}
 catch(e){if(request===requestId&&e.name!=='AbortError')error(tr('Could not load the workout. Please try again.','No se pudo cargar el entrenamiento. Inténtalo de nuevo.'));}
}
function switchMode(next){if(mode===next)return;mode=next;data=null;render();load();}
$('language').addEventListener('click',()=>{lang=lang==='en'?'es':'en';try{localStorage.setItem('aura-language',lang)}catch{}render();});
$('session').addEventListener('change',()=>load($('session').value));
$('demo-mode').addEventListener('click',()=>{switchMode('demo');});
$('hevy-mode').addEventListener('click',()=>{if(status.connected){switchMode('hevy');}});
$('connection').addEventListener('click',async()=>{
 if(!status.configured){error(tr('The Hevy integration is not configured in this prototype. Demo mode is fully functional.','La integración Hevy aún no está configurada en este prototipo. El modo demo funciona.'));return;}
 try{if(status.connected){const r=await fetch('/auth/disconnect',{method:'POST'});if(!r.ok)throw Error('disconnect');status.connected=false;mode='demo';data=null;render();await load();}else{
   const r=await fetch('/auth/connect',{method:'POST'});if(!r.ok)throw Error('connect');const {authorize}=await r.json();location.assign(authorize);
 }}catch{error(tr('Connection failed. Please try again.','No se pudo conectar. Inténtalo de nuevo.'));}
});
$('listen').addEventListener('click',()=>{
 if(!data?.recommendations.length)return;
 if(!('speechSynthesis' in window)){error(tr('Audio is unavailable on this device.','Audio no disponible en este dispositivo.'));return;}
 const voice=speechSynthesis.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith(lang));
 if(!voice){error(tr('No local voice found. We do not send your data to online voices.','No hay voz local disponible. No enviamos tus datos a servicios de voz en línea.'));return;}
 speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(data.recommendations.map(x=>x.title+'. '+tr(...actions[x.signal])).join(' '));utterance.voice=voice;utterance.lang=voice.lang;speechSynthesis.speak(utterance);
});
staticText();
try{const r=await fetch('/api/status');status=await r.json();mode=status.connected?'hevy':'demo';const p=new URLSearchParams(location.search);await load();if(p.get('connection')==='failed')error(tr('Hevy connection was not completed.','No se completó la conexión con Hevy.'));if(p.has('connection'))history.replaceState(null,'','/');}catch{error(tr('Unable to initialize.','No se pudo iniciar.'));}
