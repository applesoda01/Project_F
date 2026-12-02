// 장부 대조 (2026-12-02 · 아키 · 부록 G B-11): 봇 판에서 금고를 바꾼 줄과 장부(s.month의 돈 칸)를 바꾼 줄을 한 판 평균으로 견줌. 게임 파일은 고치지 않음
//   BOT=manage node prototype/tools/dev/ledger_check.js 10
//   알고 있는 어긋남: 길드 의뢰(주문할 때 금고에서 · 끝날 때 장부에) · 시설 판매의 「그 달 첫 판매」 1 ~ 2G(재는 쪽의 한계 — s.month.fac를 처음 만드는 줄)
const fs=require('fs'),vm=require('vm');const JS=require('path').join(__dirname,'..','..','js');
const ctx={console,Math,JSON,Date,Error};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['data_gen.js','combat.js','sim_engine.js','game_core.js'])vm.runInContext(fs.readFileSync(JS+'/'+f,'utf8'),ctx,{filename:f});
const where=()=>{for(const l of new Error().stack.split('\n')){const m=l.match(/game_core\.js:(\d+)/);if(m)return +m[1];}return 0;};
const MONEY=new Set(['train','wage','fee','resale','meal','tavern','subsidy','upkeep','other','reqIn','scout','prep','cpay','csup','matBuy','consign','order','gq','car','carBuy','gift','shop','royal','build','enh']);
const Gm=ctx.GuildGame,Sim=ctx.GuildSim;const N=+(process.argv[2]||10),KIND=process.env.BOT||'manage';
const G={},M={};
for(let i=0;i<N;i++){const g=Gm.newGame(Sim.defaults(),7000+i);Gm.autoPlace(g,true);const BW=Gm.BPW(g);
 let gold=g.gold;Object.defineProperty(g,'gold',{configurable:true,enumerable:true,get:()=>gold,set:v=>{const d=v-gold;if(d){const k=where();G[k]=(G[k]||0)+d;}gold=v;}});
 const PX=new WeakSet();const wrapFac=o=>{if(PX.has(o))return o;const p=new Proxy(o,{set(t,k,v){const d=(+v||0)-(+t[k]||0);if(d){const w=where();M[w]=(M[w]||0)+d;}t[k]=v;return true;}});PX.add(p);return p;};
 const wrap=m=>{if(m.fac&&!m.fac.__p){m.fac=wrapFac(m.fac);}return new Proxy(m,{set(t,k,v){ if(k==='fac'&&v&&typeof v==='object'){t[k]=wrapFac(v);return true;} if(MONEY.has(k)){const d=(+v||0)-(+t[k]||0);if(d){const w=where();M[w]=(M[w]||0)+d;}} t[k]=v;return true;}});};
 let mon=wrap(g.month);Object.defineProperty(g,'month',{configurable:true,enumerable:true,get:()=>mon,set:v=>{mon=wrap(v);}});
 for(let w=0;w<72;w++){Gm.botStep(g,KIND);const end=(Math.floor(g.tick/BW)+1)*BW;while(g.tick<end){if(g.main&&g.main.state==='live')break;Gm.stepBeat(g);}Gm.autoCook(g);if(g.week%Gm.WPM===0)Gm.autoPlace(g,false);}}
const SRC=fs.readFileSync(JS+'/game_core.js','utf8').split('\n');
const lines=new Set([...Object.keys(G),...Object.keys(M)].map(Number));
const out=[];for(const l of lines){const a=(G[l]||0)/N,b=(M[l]||0)/N;if(Math.abs(a-b)>0.5)out.push([l,a,b]);}
out.sort((x,y)=>Math.abs(y[1]-y[2])-Math.abs(x[1]-x[2]));
console.log(`${KIND} ${N}판 · 한 판 평균 · 금고를 바꾼 줄 가운데 장부(같은 줄)와 다른 것:`);
for(const [l,a,b] of out.slice(0,20))console.log(`  ${l}줄: 금고 ${a.toFixed(1)}G · 장부 ${b.toFixed(1)}G · 차 ${(a-b).toFixed(1)} | ${(SRC[l-1]||"(줄 0: 게임 밖)").trim().slice(0,150)}`);
