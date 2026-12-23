// node tools/play.mjs out-prefix WxH scenario : runs the real game, steps it by hand and saves pictures.
import {chromium} from 'playwright-core';
const [,, out, size='1600x900', scene='moves', base='http://localhost:5200/']=process.argv, [w,h]=size.split('x').map(Number);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:scene==='touch',isMobile:scene==='touch'});const p=await ctx.newPage();
p.on('console',m=>{if(!/GPU stall|vite|404/.test(m.text()))console.log(m.text().slice(0,500))});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto(base+'#test');await p.waitForFunction('window.dod',{timeout:120000});
const go=(t,render=true)=>p.evaluate(([t,r])=>{for(let k=0;k<t;k++)dod.advance(1/30,false);if(r)dod.advance(0.0001)},[t,render]);
const shot=n=>p.screenshot({path:`${out}${n}.png`});
const place=(gap,mp=500)=>p.evaluate(([g,mp])=>{const [a,b]=dod.match.fighters;a.x=700;b.x=700+g;a.z=b.z=100;b.cpu=false;a.mp=mp;b.face=-1;dod.match.tick=100},[gap,mp]);
const press=async s=>{for(const k of s.split(' ')){const c={D:64,R:2,U:4,V:8,A:16,J:32,'.':0}[k];await p.evaluate(c=>{dod.input.read=i=>i===0?c:0},c);await go(1,false)}await p.evaluate(()=>{dod.input.read=()=>0})};
if(scene==='menu'||scene==='touch'){await go(110);await shot('menu');await p.evaluate(()=>dod.start(matchMedia('(pointer:coarse)').matches?'duel':'team'));await go(150);await shot('play')}
else{const set=[['slash1','A',3,55],['slash3','A . . . . . . . . A . . . . . . . . . A',9,55],['crescent','D . R . A',14,260],['lunge','D . R . J',9,150],['rising','D . U . A',7,50],['moon','D . V . A',11,50],['parry','D . J . A',8,70],['run','R . R R R R R R',4,300]];
for(const [n,keys,t,gap] of set){await p.evaluate(()=>dod.start('duel'));await go(45,false);await place(gap);await go(8,false);await press(keys);await go(t);await shot(n)}}
await b.close();
