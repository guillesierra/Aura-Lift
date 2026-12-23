import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {analyze} from '../src/analysis.mjs';
import {demoWorkouts} from '../src/demo.mjs';
const dir=new URL('../public/',import.meta.url),out=new URL('../artifacts/',import.meta.url);
const [html,css,js]=await Promise.all(['index.html','style.css','app.js'].map(x=>readFile(new URL(x,dir),'utf8')));
const report=Object.fromEntries([['latest',analyze(demoWorkouts)],...demoWorkouts.map(x=>[x.id,analyze(demoWorkouts,{workoutId:x.id})])]);
const shim='const demoReports='+JSON.stringify(report).replace(/</g,'\\u003c')+';\nconst fetch=async (url)=> {const u=new URL(url,\'http://demo.local\');if(u.pathname===\'/api/status\')return Response.json({configured:false,connected:false,mode:\'demo\'});if(u.pathname===\'/api/insights\')return Response.json({mode:\'demo\',truncated:false,...demoReports[u.searchParams.get(\'workoutId\')||\'latest\']});return new Response(\'\',{status:503});};\n';
let portable=html.replace('<link rel="stylesheet" href="/style.css">','<style>'+css+'</style>').replace('<script type="module" src="/app.js"></script>','<script type="module">'+shim+js.replaceAll('</script','<\\/script')+'</script>').replace('href="/privacy"','href="#privacy-note"').replace('</main>','<p class="subtle" id="privacy-note">Offline demo: all workouts are fictional; no account or internet access is required. OAuth is not available in this file.</p></main>');
await mkdir(out,{recursive:true});await writeFile(new URL('Aura-Lift-Insights-demo.html',out),portable);console.log('Portable demo built.');
