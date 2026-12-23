import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {analyze} from '../src/analysis.mjs';
import {demoWorkouts} from '../src/demo.mjs';
// Tiny deterministic DOM contract fixture. This tests UI logic, not CSS/layout.
class Element {
 constructor(tag='div'){this.tag=tag;this.children=[];this.handlers={};this.attributes={};this._text='';this.value='';}
 set textContent(s){this._text=String(s);this.children=[];}
 get textContent(){return this._text+this.children.map(x=>typeof x==='string'?x:x.textContent).join('');}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this._text='';this.children=nodes;}
 setAttribute(k,v){this.attributes[k]=String(v);}
 addEventListener(k,v){this.handlers[k]=v;}
}
test('demo UI renders real engine results, language switch and connection gate',async()=>{
 const nodes=new Map();
 const document={
  documentElement:new Element('html'),
  getElementById(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);},
  createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),createTextNode:s=>String(s)
 };
 const ctx={document,localStorage:{getItem:()=>null,setItem(){}},location:{search:''},history:{replaceState(){}},window:{},AbortController,URLSearchParams,Intl,Date,console,
 fetch:async(url)=>url.startsWith('/api/status')?Response.json({configured:false,connected:false}):Response.json({mode:'demo',...analyze(demoWorkouts)})};
 const source=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 await vm.runInNewContext('(async()=>{'+source+'})()',ctx);
 assert.equal(nodes.get('recommendations').children.length,3);
 assert.match(nodes.get('recommendations').textContent,/Stable estimate, more work/);
 assert.match(nodes.get('recommendations').textContent,/Comparable sets: 4 vs prior median 3/);
 assert.equal(nodes.get('comparable').textContent,'3');
 nodes.get('language').handlers.click();
 assert.equal(nodes.get('priority-title').textContent,'Tus próximos pasos');
 assert.equal(document.documentElement.lang,'es');
 await nodes.get('connection').handlers.click();
 assert.match(nodes.get('error').textContent,/aún no está configurada/);
});
