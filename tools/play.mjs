// node tools/play.mjs out-prefix WxH scenario : runs the real game, steps it by hand and saves pictures.
import {chromium} from 'playwright-core';
const [,, out, size='1600x900', scene='moves', base='http://localhost:5200/']=process.argv, [w,h]=size.split('x').map(Number);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:scene==='touch',isMobile:scene==='touch'});const p=await ctx.newPage();
p.on('console',m=>{if(!/GPU stall|vite|404/.test(m.text()))console.log(m.text().slice(0,500))});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(base+'#test');await p.waitForFunction(()=>window.dod,null,{timeout:120000});
const go=(t,render=true)=>p.evaluate(([t,r])=>{for(let k=0;k<t;k++)dod.advance(1/30,false);if(r)dod.advance(0.0001)},[t,render]);
const shot=n=>p.screenshot({path:`${out}${n}.png`});
const place=(gap,mp=500)=>p.evaluate(([g,mp])=>{const [a,b]=dod.match.fighters;const X=globalThis.X??700;a.x=X;b.x=X+g;a.z=b.z=100;b.cpu=false;a.mp=mp;b.face=-1;for(const f of [a,b]){f.state='idle';f.vx=f.vz=0;f.ai.buttons=0}dod.match.tick=100},[gap,mp]);
const press=async s=>{for(const k of s.split(' ')){const c={D:64,R:2,U:4,V:8,A:16,J:32,'.':0}[k];await p.evaluate(c=>{dod.input.read=i=>i===0?c:0},c);await go(1,false)}await p.evaluate(()=>{dod.input.read=()=>0})};
if(scene==='menu'||scene==='touch'){await go(110);await shot('menu');await p.evaluate(()=>dod.start(matchMedia('(pointer:coarse)').matches?'duel':'team'));await go(150);await shot('play')}
else if(scene==='washers'){await p.evaluate(()=>dod.start('duel'));await go(45,false);await p.evaluate(()=>{globalThis.X=430});await place(70);await go(70);await p.evaluate(()=>{document.querySelector('#big').className=''});for(let i=0;i<4;i++){await go(24);await shot('l'+i)}for(const x of [60,820,1180]){await p.evaluate(x=>{globalThis.X=x},x);await place(70);await go(75);await shot('x'+x)}}
else if(scene==='wall'){await p.evaluate(()=>dod.start('duel'));await go(45,false);await p.evaluate(()=>{globalThis.X=1420});await place(50);await go(60);await p.evaluate(()=>{document.querySelector('#big').className=''});await press('A . . . . . . A . . . . . . A . . . . . . . . . . . . .');for(let i=0;i<9;i++){await go(3);await shot('w'+i);if(i===3)await press('A .')}}
else{const set=[['slash1','A',3,55],['slash3','A . . . . . . . . A . . . . . . . . . A',9,55],['crescent','D . R . A',14,260],['lunge','D . R . J',9,150],['rising','D . U . A',7,50],['cyclone','D . V . A',12,50],['parry','D . J . A',8,70],['hit','A',4,50],['wall','A . . . . . . A . . . . . . A',19,50],['run','R . R R R R R R',4,300],['wall2','A . . . . . . A . . . . . . A',27,50],['wave2','D . R . A',9,260],['idle','.',3,120]];
for(const [n,keys,t,gap] of set){await p.evaluate(()=>dod.start('duel'));await go(45,false);await p.evaluate(x=>{globalThis.X=x},n==='wall'?1400:({slash1:300,slash3:560,crescent:850,lunge:1150,rising:80,cyclone:950,parry:600,wall2:1400,wave2:300,idle:760,run:200,hit:480})[n]);await place(gap);await go(45,true);await p.evaluate(()=>{document.querySelector('#big').className=''});await go(8,false);await press(keys);await go(t);await shot(n)}}
await b.close();
