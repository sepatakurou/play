// node host.js 動画.js 幅 高さ コマ/秒 出力 [stills=秒,秒,… | from=コマ to=コマ]
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const [,,vid,W,H,FPS,out,...rest]=process.argv,opt=Object.fromEntries(rest.map(a=>a.split('=')));const D=__dirname,root=path.join(D,'..');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.png':'image/png'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);const f=u.startsWith('/__f/')?path.join(D,u.slice(5)):path.join(root,u.replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0);
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:480,height:300}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()!=='warning')console.log('>',m.text().slice(0,600))});
await p.addInitScript(()=>{window.__raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.__stop?0:window.__raf(f)});
await p.goto('http://localhost:'+srv.address().port+'/?lang=ja',{timeout:240000});await p.waitForFunction(()=>window.TakrawGame&&TakrawGame.m&&TakrawGame.draw&&TakrawGame.going,null,{timeout:240000});
await p.evaluate(async()=>{window.__stop=true;for(const [n,w,f] of [['Kanit',500,'Kanit-Medium'],['Kanit',700,'Kanit-Bold'],['Kanit',800,'Kanit-ExtraBold'],['Kanit',900,'Kanit-Black'],['Anton',400,'Anton-Regular']]){const o=new FontFace(n,`url(/__f/fonts/${f}.ttf)`,{weight:String(w)});await o.load();document.fonts.add(o)}});
await p.addScriptTag({url:'/__f/engine.js'});for(const f of ['props.js','poses.js','fx.js'])if(fs.existsSync(D+'/'+f))await p.addScriptTag({url:'/__f/'+f});
await p.addScriptTag({url:'/__f/v/'+vid});
const info=await p.evaluate(async([W,H,FPS])=>{Film.setSize(W,H);Film.fps=FPS;await Film.video.setup();return{len:Film.video.len,cues:Film.video.cues?.()}},[+W,+H,+FPS]);
const n=Math.round(info.len*FPS);if(info.cues)fs.writeFileSync(D+'/out/'+vid.replace('.js','')+'.cues.json',JSON.stringify({len:info.len,cues:info.cues}));console.log('len',info.len,'frames',n);
const shot=(i,show)=>p.evaluate(([i,show])=>{const v=Film.video,t=i/Film.fps;const s=v.frame(t,1/Film.fps,!show);if(!show)return null;return Film.cv.toDataURL('image/jpeg',.96)},[i,show]);
if(opt.stills){const L=opt.stills.split(',').map(Number);let k=0;for(const t of L){const i=Math.round(t*FPS);for(let j=Math.max(0,i-3);j<i;j++)await shot(j,false);const u=await shot(i,true);fs.writeFileSync(out+'_'+String(k++).padStart(2,'0')+'.jpg',Buffer.from(u.split(',')[1],'base64'))}}
else{const a=+(opt.from||0),z=Math.min(n,+(opt.to||n));const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate',FPS,'-i','-','-c:v','libx264','-preset','medium','-crf','15','-pix_fmt','yuv420p',out],{stdio:['pipe','inherit','inherit']});
for(let j=Math.max(0,a-12);j<a;j++)await shot(j,false);const t0=Date.now();for(let i=a;i<z;i++){const u=await shot(i,true);if(!ff.stdin.write(Buffer.from(u.split(',')[1],'base64')))await new Promise(r=>ff.stdin.once('drain',r));if((i-a)%30===29)console.log(i,((Date.now()-t0)/(i-a+1)|0)+'ms/f')}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
await b.close();srv.close()})().catch(e=>{console.log('FAIL',e);process.exit(1)});
