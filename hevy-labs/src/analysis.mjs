// Adapted from Aura Lift's session/progression summaries: working sets,
// total volume, best performance and transparent advice. No clinical scores.
const number = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const median = values => {
  const x = [...values].sort((a,b)=>a-b);
  return x.length ? (x[Math.floor((x.length-1)/2)]+x[Math.ceil((x.length-1)/2)])/2 : null;
};
const round = (x, places=1) => Number(x.toFixed(places));
const pct = (a,b) => b > 0 ? round((a-b)/b*100) : null;
const repBand = r => r <= 5 ? '1–5' : r <= 8 ? '6–8' : '9–12';

function validWorkingSet(s) {
  // Treat untyped legacy sets as unknown, rather than assuming a warmup is a working set.
  if (!s || s.type !== 'normal') return null;
  const weight = number(s.weight_kg), reps = number(s.reps);
  if (weight === null || reps === null || weight <= 0 || !Number.isInteger(reps) || reps <= 0 || reps > 12) return null;
  return {weight, reps, rpe: number(s.rpe), band:repBand(reps), estimatedMax:weight*(1+reps/30)};
}

export function normalize(raw) {
  if (!Array.isArray(raw)) throw new TypeError('Expected workouts array');
  const seen = new Set(), result=[];
  for(const w of raw) {
    if (!w || typeof w.id !== 'string' || seen.has(w.id)) continue;
    const start=Date.parse(w.start_time),end=Date.parse(w.end_time);
    if (!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!Array.isArray(w.exercises)) continue;
    seen.add(w.id);
    const exercises=new Map();
    for(const e of w.exercises) {
      if(typeof e.exercise_template_id!=='string'||!e.exercise_template_id||!Array.isArray(e.sets)) continue;
      const key=e.exercise_template_id;
      const prev=exercises.get(key)??{id:key,title:typeof e.title==='string'?e.title.slice(0,120):'Exercise',sets:[]};
      for(const s of e.sets){ const v=validWorkingSet(s);if(v)prev.sets.push(v); }
      exercises.set(key,prev);
    }
    result.push({id:w.id,title:typeof w.title==='string'?w.title.slice(0,120):'Workout',start,end,exercises:[...exercises.values()]});
  }
  return result.sort((a,b)=>b.start-a.start);
}

function exercisePoint(workout,exercise,band) {
  const sets=exercise.sets.filter(s=>s.band===band);
  if (!sets.length) return null;
  const best=sets.reduce((a,b)=>b.estimatedMax>a.estimatedMax?b:a);
  return {date:new Date(workout.start).toISOString(),estimatedMax:round(best.estimatedMax),weight:best.weight,reps:best.reps,rpe:best.rpe,
    sets:sets.length,volume:round(sets.reduce((a,s)=>a+s.weight*s.reps,0)), totalSets:exercise.sets.length};
}

function analyzeExercise(latest,e,history) {
  if(!e.sets.length)return null;
  const best=e.sets.reduce((a,b)=>b.estimatedMax>a.estimatedMax?b:a);
  const band=best.band;
  const current=exercisePoint(latest,e,band);
  const prior=history.filter(w=>w.start<latest.start && latest.start-w.start<=90*86400000)
    .map(w=>{const match=w.exercises.find(x=>x.id===e.id);return match?exercisePoint(w,match,band):null;}).filter(Boolean).slice(0,6);
  const baseline=median(prior.map(p=>p.estimatedMax));
  const baselineVolume=median(prior.map(p=>p.volume));
  const baselineSets=median(prior.map(p=>p.sets));
  const delta=pct(current.estimatedMax,baseline);
  const volumeDelta=pct(current.volume,baselineVolume);
  const recent=[current,...prior.slice(0,3)];
  const peak=Math.max(...recent.map(p=>p.estimatedMax)),low=Math.min(...recent.map(p=>p.estimatedMax));
  const flat=prior.length>=3&&low>0&&(peak-low)/low<=0.03;
  const rpeKnown=current.rpe!=null&&prior.filter(p=>p.rpe!=null).length>=2;
  const rpeChange=rpeKnown?round(current.rpe-median(prior.filter(p=>p.rpe!=null).map(p=>p.rpe))):null;
  // No clinical readiness claims. A confidence label represents data coverage, not scientific certainty.
  let signal='building-baseline';
  if(prior.length>=2){
    if(delta>=3)signal='progress';
    else if(delta<=-5)signal='performance-dip';
    else if(Math.abs(delta)<3&&volumeDelta>=20)signal='volume-up';
    else if(Math.abs(delta)<3&&volumeDelta<=-20)signal='volume-down';
    else if(flat)signal='plateau-candidate';
    else signal='steady';
  }
  const coverage=prior.length>=3?'high':prior.length>=2?'medium':'low';
  return {exerciseId:e.id,title:e.title,band,signal,coverage,current,prior,baseline:baseline==null?null:round(baseline),delta,volumeDelta,baselineSets,rpeChange};
}

export function analyze(raw,{workoutId}={}) {
  const workouts=normalize(raw);
  if (!workouts.length)return {workouts:[],selected:null,insights:[],recommendations:[],stats:{count:0}};
  const selected=workoutId?workouts.find(w=>w.id===workoutId):workouts[0];
  if (!selected) throw new RangeError('Workout unavailable');
  const insights=selected.exercises.map(e=>analyzeExercise(selected,e,workouts)).filter(Boolean);
  const rank={'performance-dip':0,'plateau-candidate':1,'volume-up':2,'volume-down':2,progress:3,steady:4,'building-baseline':5};
  insights.sort((a,b)=>rank[a.signal]-rank[b.signal]||a.title.localeCompare(b.title));
  const working=selected.exercises.flatMap(e=>e.sets);
  return {
    workouts:workouts.map(w=>({id:w.id,title:w.title,date:new Date(w.start).toISOString()})),
    selected:{id:selected.id,title:selected.title,date:new Date(selected.start).toISOString(),minutes:round((selected.end-selected.start)/60000,0)},
    insights, recommendations:insights.slice(0,3), stats:{count:workouts.length,workingSets:working.length,volumeKg:round(working.reduce((n,s)=>n+s.weight*s.reps,0)),comparable:insights.filter(x=>x.prior.length>=2).length},
    coverage:{maxHistoryDays:90,maxPreviousSessions:6,method:'Epley estimate; normal weighted sets, same exercise ID and rep band only'}
  };
}
