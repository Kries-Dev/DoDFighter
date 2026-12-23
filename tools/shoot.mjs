// node tools/shoot.mjs "path?query" out.png [width height]
import {chromium} from 'playwright-core';
const [,, url, out, w=1680, h=920]=process.argv;
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w,height:+h}});p.on('console',m=>{if(!/GPU stall|vite/.test(m.text()))console.log(m.text().slice(0,600))});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:5200/'+url);await p.waitForFunction('window.ok',{timeout:120000});await p.screenshot({path:out});await b.close();
