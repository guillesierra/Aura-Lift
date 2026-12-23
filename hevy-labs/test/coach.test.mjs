import test from 'node:test';
import assert from 'node:assert/strict';
import {createCoach,parseHeartRate,cueText,validateRoutine} from '../public/coach-engine.mjs';
function fixture(){let t=0;const cues=[];const c=createCoach({now:()=>t,onCue:x=>cues.push(x.key)});function advance(sec){t+=sec*1000;c.tick()}function reading(bpm){c.sample(bpm);c.tick()}return {c,cues,advance,reading,clock:()=>t};}
test('only explicit controls begin and end sets, no HR-only transitions',()=>{let {c,advance,reading}=fixture();assert.equal(c.snapshot().phase,'ready');c.setSource('ble');reading(100);advance(10);reading(130);assert.equal(c.snapshot().phase,'ready');assert(c.start());advance(40);assert.equal(c.snapshot().phase,'working');assert(c.end());assert.equal(c.snapshot().remaining,90);assert.equal(c.start(),false);advance(90);assert.equal(c.snapshot().phase,'rest');assert(c.start());assert.equal(c.snapshot().set,2);});
test('fresh rising signal contextual encouragement exactly once without prescribing HR increase',()=>{const {c,cues,advance,reading}=fixture();c.setSource('simulated');c.start();for(const bpm of [90,95,100,105,110,115]){advance(2);reading(bpm);}assert.equal(cues.filter(x=>x==='motivate').length,1);assert.match(cueText({key:'motivate'}),/técnica/);});
test('no pulse cues with stale readings and no automatic rest shortening',()=>{const {c,cues,advance,reading}=fixture();c.setSource('ble');c.start();reading(90);advance(15);assert.equal(c.snapshot().quality,'stale');assert(!cues.includes('motivate'));c.end();advance(89);assert(!cues.includes('rest-complete'));advance(1);assert(cues.includes('rest-complete'));assert.equal(c.snapshot().phase,'rest');});
test('flat pulse at planned rest completion suggests additional rest, not readiness',()=>{const {c,cues,advance,reading}=fixture();c.setSource('ble');c.start();c.end();advance(75);for(let i=0;i<8;i++){advance(2);reading(120);}assert(cues.includes('rest-check'));assert.equal(c.snapshot().phase,'rest');assert(c.extend());assert.equal(c.start(),false);assert.equal(c.snapshot().remaining,15);});
test('pause freezes countdown, no queued coaching, resume requires fresh readings',()=>{const {c,cues,advance,reading}=fixture();c.setSource('ble');c.start();c.end();advance(10);c.pause();advance(500);reading(100);assert.equal(c.snapshot().remaining,80);assert.equal(cues.includes('rest-complete'),false);c.resume();assert.equal(c.snapshot().remaining,80);assert.equal(c.snapshot().quality,'stale');});
test('source switch clears readings; malformed, old and out of order packets rejected',()=>{const {c,clock,advance}=fixture();c.setSource('ble');assert(c.sample(100));assert(!c.sample(101,clock()));assert(!c.sample(500));advance(20);assert(!c.sample(100,0));c.setSource('none');assert.equal(c.snapshot().bpm,null);});
test('BLE Heart Rate Measurement supports 8 bit and 16 bit format, rejects invalid lengths',()=>{assert.equal(parseHeartRate(new Uint8Array([0,105]).buffer),105);assert.equal(parseHeartRate(new Uint8Array([1,130,0]).buffer),130);assert.equal(parseHeartRate(new Uint8Array([1,130]).buffer),null);});
test('routine validation, reset and completion',()=>{const {c}=fixture();assert.equal(validateRoutine({exercises:[]}),null);assert(c.reset({title:'One set',exercises:[{title:'Squat',sets:1,reps:5,weight:50,restSeconds:90}]}));c.start();c.end();assert.equal(c.snapshot().phase,'complete');assert.equal(c.start(),false);});
test('individual routine targets are read per step, not assumed uniform',()=>{const {c,advance,cues}=fixture();assert(c.reset({title:'Different targets',exercises:[{title:'Bench',sets:2,restSeconds:30,targets:[{reps:8,weight:75},{reps:6,weight:80}]}]}));assert.equal(c.snapshot().weight,75);c.start();c.end();advance(30);c.start();assert.equal(c.snapshot().reps,6);assert.equal(c.snapshot().weight,80);});

test('rest ten-second warning only once, extension re-arms, no shortening',()=>{
 let t=0;const coach=createCoach({now:()=>t});
 coach.start();coach.end();t=80000;coach.tick();assert.equal(coach.snapshot().lastCue,'rest-warning');
 t=83000;const before=coach.snapshot().events.length;coach.tick();assert.equal(coach.snapshot().events.length,before);
 coach.extend();t=95000;coach.tick();assert.equal(coach.snapshot().lastCue,'rest-warning');
 assert.equal(coach.start(),false);t=105000;coach.tick();assert.equal(coach.snapshot().lastCue,'rest-complete');
});

test('does not silently shorten a long Hevy rest',()=>{
 const r={title:'Long rest',exercises:[{title:'Bench',sets:2,restSeconds:900}]};
 assert.equal(validateRoutine(r).exercises[0].restSeconds,900);
 assert.equal(validateRoutine({...r,exercises:[{...r.exercises[0],restSeconds:3601}]}),null);
});
