import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze,normalize} from '../src/analysis.mjs';
import {demoWorkouts} from '../src/demo.mjs';
test('demo yields distinct, explainable signals',()=>{
 const r=analyze(demoWorkouts); assert.equal(r.stats.count,5);
 assert.equal(r.insights.find(x=>x.exerciseId==='bench').signal,'volume-up');
 assert.equal(r.insights.find(x=>x.exerciseId==='row').signal,'progress');
 assert.equal(r.insights.find(x=>x.exerciseId==='squat').signal,'performance-dip');
 assert.equal(r.insights.find(x=>x.exerciseId==='overhead').signal,'building-baseline');
 assert.equal(r.recommendations.length,3);
});
test('deduplicates and never considers future sessions for a comparison',()=>{
 const r=analyze([...demoWorkouts,demoWorkouts[0]],{workoutId:'demo-3'});
 assert.equal(r.stats.count,5);assert.equal(r.insights[0].prior.length,2);
});
test('empty, invalid, missing, cardio, warm-up, high rep sets are not manufactured into metrics',()=>{
 assert.equal(analyze([]).selected,null);
 const w=structuredClone(demoWorkouts[0]);w.exercises[0].sets=[{type:'warmup',weight_kg:80,reps:5},{type:'normal',weight_kg:null,reps:10},{type:'normal',weight_kg:80,reps:20},{type:'normal',weight_kg:0,reps:8}];
 assert.equal(analyze([w]).insights.some(x=>x.exerciseId==='bench'),false);
 assert.equal(normalize([{id:'bad',start_time:'x'}]).length,0);
});
test('matches IDs and rep ranges, not simply exercise names',()=>{
 const latest=structuredClone(demoWorkouts[0]);const prev=structuredClone(demoWorkouts[1]);
 prev.exercises[0].exercise_template_id='other-bench';
 prev.exercises[1].sets.forEach(x=>x.reps=5);
 const r=analyze([latest,prev]);
 assert.equal(r.insights.find(x=>x.exerciseId==='bench').prior.length,0);
 assert.equal(r.insights.find(x=>x.exerciseId==='row').prior.length,0);
});
test('unknown workout rejected rather than silently selecting another',()=>assert.throws(()=>analyze(demoWorkouts,{workoutId:'nope'}),RangeError));

test('same top set and an extra working set is volume progression, not plateau',()=>{
 const r=analyze(demoWorkouts).insights.find(x=>x.exerciseId==='bench');
 assert.equal(r.current.sets,4);assert.equal(r.baselineSets,3);
 assert.equal(r.delta,0);assert.equal(r.volumeDelta,33.3);
 assert.equal(r.signal,'volume-up');
});
test('flat estimated performance and consistent volume is a possible plateau',()=>{
 const data=structuredClone(demoWorkouts);
 data[0].exercises[0].sets.pop();
 assert.equal(analyze(data).insights.find(x=>x.exerciseId==='bench').signal,'plateau-candidate');
});
test('flat estimated performance but less matched work is not a plateau',()=>{
 const data=structuredClone(demoWorkouts);
 data[0].exercises[0].sets.splice(2);
 const r=analyze(data).insights.find(x=>x.exerciseId==='bench');
 assert.equal(r.signal,'volume-down');assert.equal(r.delta,0);assert.equal(r.volumeDelta,-33.3);
});
test('unmatched machine and warm-up do not establish progression',()=>{
 const data=structuredClone(demoWorkouts);
 for(const w of data.slice(1)) w.exercises[0].exercise_template_id='another-bench';
 data[0].exercises[0].sets.push({type:'warmup',weight_kg:100,reps:8});
 const r=analyze(data).insights.find(x=>x.exerciseId==='bench');
 assert.equal(r.signal,'building-baseline');assert.equal(r.prior.length,0);assert.equal(r.current.weight,75);assert.equal(r.current.sets,4);
});
