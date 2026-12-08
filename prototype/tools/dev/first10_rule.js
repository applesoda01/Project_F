// 2026-12-08 아키: 첫 18주(1배속 9분)를 봇(경영)의 손으로 — 주마다 장부의 「쓰는 칸」(건설 · 훈련 · 준비물 · 소재 사기 · 가게 …)이 움직인 횟수와 금화. 사람의 새 게임과 같은 설정(tut on · seq · req.nw) · 스무 판 · 재기만
//   node prototype/tools/dev/first10_rule.js
const {Gm,Sim}=require(require('path').join(__dirname, '..', 'qa', 'analysis2', 'load.js'))();
const N=20, WK=18, BW=70, SPEND=['build','train','scout','prep','matBuy','carBuy','order','shop','gift'];
const ev=Array.from({length:WK},()=>({})); const amt=Array.from({length:WK},()=>({})); let lvSum=0; const builtLv=[];
for(let i=0;i<N;i++){
  const c=Sim.defaults(); c.adv.startCount=0; c.tut=Object.assign({},c.tut,{on:1,auto:1,seq:1}); c.req=Object.assign({},c.req,{nw:1});
  const s=Gm.newGame(c,7000+i); Gm.autoPlace(s,true); let guard=0;
  const snap=()=>{const o={}; for(const k of SPEND) o[k]=(s.month&&s.month[k])||0; return o;};
  const diff=(a,w)=>{const b=snap(); for(const k of SPEND){ const d=Math.abs(b[k])-Math.abs(a[k]); if(d>0.01 && ev[w]){ ev[w][k]=(ev[w][k]||0)+1; amt[w][k]=(amt[w][k]||0)+d; } } };
  while(s.week<WK && guard++<WK*3){ const w=s.week; let a=snap(); Gm.botStep(s,'manage'); diff(a,w); const end=s.tick+BW;
    while(s.tick<end && s.week===w){ a=snap(); Gm.stepBeat(s); if(s.week===w) diff(a,w); }
    a=snap(); Gm.autoCook(s); if(s.week%Gm.WPM===0) Gm.autoPlace(s,false); diff(a,Math.min(w,WK-1)); }
  builtLv.push(JSON.stringify(s.built).slice(0,200)); 
}
const r=x=>Math.round((x||0)/N*100)/100; const tot={}, totA={};
console.log('주 | '+SPEND.join(' | '));
ev.forEach((E,w)=>{ console.log((w+1)+' | '+SPEND.map(k=>r(E[k])+(amt[w][k]?'('+Math.round(amt[w][k]/N)+'G)':'')).join(' | ')); for(const k of SPEND){ tot[k]=(tot[k]||0)+(E[k]||0)/N; totA[k]=(totA[k]||0)+(amt[w][k]||0)/N; } });
console.log('18주 합(판마다) 횟수', JSON.stringify(Object.fromEntries(Object.entries(tot).map(([k,v])=>[k,Math.round(v*10)/10]))));
console.log('18주 합(판마다) 금화', JSON.stringify(Object.fromEntries(Object.entries(totA).map(([k,v])=>[k,Math.round(v)]))));
console.log(builtLv[0]); console.log(builtLv[1]);
