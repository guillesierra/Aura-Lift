import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createCoach,cueText,parseHeartRate,demoRoutine,validateRoutine} from '../public/coach-engine.mjs';
class Element{constructor(){this.children=[];this.handlers={};this.attributes={};this._text='';this.options=[{}];this.checked=false;}set textContent(v){this._text=String(v);}get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}replaceChildren(...v){this.children=v;}setAttribute(k,v){this.attributes[k]=v;}addEventListener(k,v){this.handlers[k]=v;}}
test('Coach UI exercises real engine via start, finish, pause, countdown and voice gate',async()=>{
 const nodes=new Map();const $=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};let time=0,tick;
 const context={document:{getElementById:$,documentElement:new Element(),createElement:()=>new Element()},window:{},navigator:{},performance:{now:()=>time},setInterval:f=>{tick=f;},fetch:async()=>Response.json({configured:false,connected:false}),createCoach,cueText,parseHeartRate,demoRoutine,validateRoutine};
 const code=(await readFile(new URL('../public/coach.js',import.meta.url),'utf8')).replace(/^import .*?;\n/,'');await vm.runInNewContext('(async()=>{'+code+'})()',context);
 assert.equal($('phase').textContent,'PREPARACIÓN');$('primary').handlers.click();assert.equal($('phase').textContent,'SERIE EN CURSO');
 for(let i=0;i<16;i++){time+=1000;tick();}assert.match($('cue').textContent,/técnica/);
 $('primary').handlers.click();assert.equal($('phase').textContent,'DESCANSO');assert.equal($('timer').textContent,'01:30');assert.equal($('primary').disabled,true);
 $('extend').handlers.click();assert.equal($('timer').textContent,'01:45');$('pause').handlers.click();assert.equal($('phase').textContent,'PAUSA');
 $('language').handlers.click();assert.equal($('phase').textContent,'PAUSED');await $('hevy').handlers.click();assert.match($('banner').textContent,/OAuth is not registered/);
});
