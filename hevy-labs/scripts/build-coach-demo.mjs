import {readFile,mkdir,writeFile} from 'node:fs/promises';
const p=new URL('../public/',import.meta.url),out=new URL('../artifacts/',import.meta.url);
const [html,css,coachCss,engine,app]=await Promise.all(['coach.html','style.css','coach.css','coach-engine.mjs','coach.js'].map(x=>readFile(new URL(x,p),'utf8')));
const shim="const fetch=async path=>path==='/api/status'?Response.json({configured:false,connected:false}):new Response('',{status:503});\n";
const js=engine.replace(/^export /gm,'')+'\n'+shim+app.replace(/^import .*?;\n/,'');
const portable=html.replace('<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/coach.css">','<style>'+css+'\n'+coachCss+'</style>').replace('<script type="module" src="/coach.js"></script>','<script type="module">'+js.replaceAll('</script','<\\/script')+'</script>').replace('href="/insights" id="insights"','href="#events-title" id="insights" hidden').replace('href="/privacy"','href="#safety"');
await mkdir(out,{recursive:true});await writeFile(new URL('Aura-Lift-Coach-demo.html',out),portable);console.log('Portable Coach demo built.');
