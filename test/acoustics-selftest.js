// Funktionstest Beschallung: node test/acoustics-selftest.js
const AC=require(require('path').join(__dirname,'../public/js/acoustics-lib.js'));
const top=AC.SPK.find(x=>x.t!=='sub'&&x.t!=='mon'), sub=AC.SPK.find(x=>x.t==='sub');
const ok=(name,cond,info)=>console.log((cond?'OK  ':'FAIL')+' '+name+'  '+info);
const L=(spk,x,y,f,cfg)=>AC.levelP(AC.prep(spk,Object.assign({hall:{st:'free'},walls:[]},cfg||{})),x,y,1.7,f);
// 1 Abstandsgesetz (Top auf Achse, Höhe gleich)
{const s=[{id:'a',m:top.id,x:0,y:0,z:1.7,r:180,tilt:0}];const a=L(s,0,4,1000),b=L(s,0,8,1000);ok('Abstandsgesetz 4→8 m',Math.abs(a-b-6)<1.0,(a-b).toFixed(2)+' dB (soll ~6, Luftdämpfung minimal)');}
// 2 zwei Subs auf Kontakt, 63 Hz, 10 m davor: kohärent ~+6 dB
{const one=[{id:'a',m:sub.id,x:0,y:0,r:180}],two=[{id:'a',m:sub.id,x:-0.36,y:0,r:180},{id:'b',m:sub.id,x:0.36,y:0,r:180}];const a=L(one,0,10,63),b=L(two,0,10,63);ok('2 Subs gekoppelt 63 Hz',Math.abs(b-a-6)<1.5,(b-a).toFixed(2)+' dB (soll ~6)');}
// 3 Top-Paar 4 kHz inkohärent/kohärent? Mitte ~+3..+6
{const one=[{id:'a',m:top.id,x:-3,y:0,r:180}],two=[{id:'a',m:top.id,x:-3,y:0,r:180},{id:'b',m:top.id,x:3,y:0,r:180}];const a=L(one,0,10,4000),b=L(two,0,10,4000);ok('L/R Tops Mitte 4 kHz',b-a>2&&b-a<6.5,(b-a).toFixed(2)+' dB (soll 3..6)');}
// 4 Cardioid (subRow block) Rückwärtsdämpfung
{const row=AC.subRow({m:sub.id,n:2,cx:0,cy:0,r:180,pat:'block',sp:'contact'});const s=row.map((q,i)=>Object.assign({id:'q'+i},q));const f=L(s,0,8,63),b=L(s,0,-8,63);ok('Cardioid hinten leiser',f-b>10,'vorn-hinten '+(f-b).toFixed(1)+' dB (soll >10)');
 const s2=s.map(q=>Object.assign({},q,{pol:false,d:0}));const b2=L(s2,0,-8,63),f2=L(s2,0,8,63);ok('Gegenprobe ohne Delay/Polarität',(f2-b2)<f-b,'vorn-hinten '+(f2-b2).toFixed(1)+' dB');}
// 5 Delay: 2 Subs 3 m versetzt, Delay auf vorderen -> Summe vorn größer als ohne
{const d=3/343*1000;const a=[{id:'a',m:sub.id,x:0,y:0,r:180},{id:'b',m:sub.id,x:0,y:3,r:180}],b=[{id:'a',m:sub.id,x:0,y:0,r:180},{id:'b',m:sub.id,x:0,y:3,r:180,d}];const la=L(a,0,15,63),lb=L(b,0,15,63);ok('Delay richtet Endfire aus',lb>=la-0.1,'mit '+lb.toFixed(1)+' / ohne '+la.toFixed(1)+' dB');}
// 6 subPlan liefert sinnvolle absolute Pegel
{const r=AC.subPlan({aud:[{t:'aud',x:-6,y:4,w:12,h:14}],cfg:{},ze:1.7,m:sub.id,n:4,width:5,cx:0,cy:0,r:180,goal:'even'});ok('subPlan Pegel plausibel',r.rows[0].mean>80&&r.rows[0].mean<140,'mittel '+r.rows[0].mean.toFixed(1)+' dB');}
{const TN=require(require('path').join(__dirname,'../public/js/tuning-dsp.js'));

const fs=48000, sw=TN.sweep({fs,T:3});
const ir=TN.simIR({fs,delay:20,rt:1.2,peaks:[{f:1000,g:6,q:2}],len:2});
const rec=TN.simRecord(sw,ir,{latency:30,noise:-90});
const h=TN.deconv(rec,sw), a=TN.analyse(h,{});
ok('Laufzeit',Math.abs(a.t0-50)<0.5,'t0 '+a.t0.toFixed(2)+' ms (soll 50 = 20 Laufzeit + 30 Latenz)');
ok('Rauschabstand',a.snr>40,'SNR '+a.snr.toFixed(1)+' dB');
const at=f=>{let i=0,b=1e9;a.f.forEach((x,k)=>{if(Math.abs(Math.log(x/f))<b){b=Math.abs(Math.log(x/f));i=k}});return a.m[i]};
{const d=TN.analyse(TN.deconv(TN.simRecord(sw,TN.simIR({fs,delay:20,rt:.05,dr:60,peaks:[{f:1000,g:6,q:2}],len:2}),{noise:-90}),sw),{});const q=f=>{let i=0,b=1e9;d.f.forEach((x,k)=>{if(Math.abs(Math.log(x/f))<b){b=Math.abs(Math.log(x/f));i=k}});return d.m[i]};const pk=q(1000)-q(300),th=TN.peqMag({f:1000,g:6,q:2},1000)-TN.peqMag({f:1000,g:6,q:2},300);ok('Frequenzgang (trocken) Glocke 1 kHz',Math.abs(pk-th)<1,pk.toFixed(1)+' dB (soll '+th.toFixed(1)+')');}
ok('Nachhall RT 1 kHz',a.rt1k&&Math.abs(a.rt1k-1.2)<0.25,'RT '+(a.rt1k||0).toFixed(2)+' s (soll 1,2)');
ok('STI plausibel',a.sti>0.3&&a.sti<0.9,'STI '+(+a.sti).toFixed(2));
// Sub-Ausrichtung: Sub 5 ms später
const top=TN.analyse(TN.deconv(TN.simRecord(sw,TN.simIR({fs,delay:20,rt:.6,lowcut:80}),{latency:0}),sw),{});
const sub=TN.analyse(TN.deconv(TN.simRecord(sw,TN.simIR({fs,delay:25,rt:.6,lowcut:30,highcut:120}),{latency:0}),sw),{});
const al=TN.alignSub(top,sub,100);ok('Sub-Ausrichtung',al&&Math.abs(al.delay+5)<1.2,'Delay '+(al?al.delay:'-')+' ms (soll ca. −5, also Top verzögern oder Sub vorziehen), Polarität '+(al?al.pol:'-'));
}
