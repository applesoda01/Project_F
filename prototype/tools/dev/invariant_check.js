// 불변식 훑기 (2026-12-02 · 아키 · 부록 G B-10): 봇 판을 돌리며 주마다 상태가 깨지지 않았는지 봄. 게임 파일은 고치지 않음
//   BOT=manage node prototype/tools/dev/invariant_check.js 20   (BOT = manage · heart · idle)
//   찾은 것이 없으면 「찾은 것 없음」. 2026-12-03 5-25: 열어 둔 세트 · 간판 · 마르타 건네기를 더함. B-10을 고친 뒤에는 「한 모험가가 원정 둘에 동시에」가 0이어야 함
const fs=require('fs'),vm=require('vm');const JS=require('path').join(__dirname,'..','..','js');
const ctx={console,Math,JSON,Date};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['data_gen.js','combat.js','sim_engine.js','game_core.js'])vm.runInContext(fs.readFileSync(JS+'/'+f,'utf8'),ctx,{filename:f});
const Gm=ctx.GuildGame,Sim=ctx.GuildSim;const N=+(process.argv[2]||20),WEEKS=72,KIND=process.env.BOT||'manage';
const found={};const add=(k,ex)=>{const F=found[k]=found[k]||{n:0,ex:[]};F.n++;if(F.ex.length<3)F.ex.push(ex);};
function scan(o,path,depth,seen){ if(depth>6||o==null)return; if(typeof o==='number'){ if(!Number.isFinite(o))add('수가 NaN·무한: '+path.replace(/\[\d+\]/g,'[]').replace(/\.(mats|knownMats|fac|items|menu|seen\w*)\.[\w$]+/g,'.$1.*'),path); return;} if(typeof o!=='object'||seen.has(o))return; seen.add(o);
  if(Array.isArray(o)){ if(path.endsWith('.log')||path.endsWith('history'))return; o.slice(0,200).forEach((v,i)=>scan(v,path+'['+i+']',depth+1,seen)); return;}
  for(const k in o){ if(k==='log'||k==='cfg'||k==='R')continue; scan(o[k],path+'.'+k,depth+1,seen);} }
for(let i=0;i<N;i++){const g=Gm.newGame(Sim.defaults(),7000+i);Gm.autoPlace(g,true);const BW=Gm.BPW(g);
  for(let w=0;w<WEEKS;w++){
    try{ if(KIND!=='none')Gm.botStep(g,KIND);const end=(Math.floor(g.tick/BW)+1)*BW;let k=0;while(g.tick<end&&k++<BW*3){if(g.main&&g.main.state==='live')break;Gm.stepBeat(g);} if(KIND!=='idle'){Gm.autoCook(g);if(g.week%Gm.WPM===0)Gm.autoPlace(g,false);} }
    catch(e){add('오류: '+String(e.message).slice(0,120),`seed ${7000+i} w${w} `+String(e.stack).split('\n')[1]);break;}
    const at=`seed ${7000+i} ${g.week}주`;
    if(g.gold<0)add('금고가 0 아래',at+' '+g.gold);
    for(const m in g.mats)if(g.mats[m]<0)add('창고 소재가 0 아래',at+' '+m+' '+g.mats[m]);
    const ids=new Set();for(const a of g.advs){ if(ids.has(a.id))add('모험가 id 겹침',at+' '+a.id);ids.add(a.id);
      if(a.alive){ if(a.hp!=null&&a.hpMax!=null&&a.hp>a.hpMax+1e-6)add('체력이 최대보다 큼',at+' '+a.name+' '+a.hp+'/'+a.hpMax);
        if(a.attach<0||a.attach>100)add('애착이 0 ~ 100 밖',at+' '+a.name+' '+a.attach);
        if((a.wallet||0)<0)add('모험가 주머니가 0 아래',at+' '+a.name+' '+a.wallet);
        if(a.lv!=null&&a.lv<1)add('레벨이 1 아래',at+' '+a.name+' '+a.lv); } }
    for(const x of g.active||[]){ for(const pid of x.party||[]){ const a=g.advs.find(b=>b.id===pid); if(!a)add('원정의 모험가가 명부에 없음',at+' '+pid); else if(!a.alive)add('죽은 모험가가 원정 중',at+' '+a.name);} }
    const busy={};for(const x of g.active||[])for(const pid of x.party||[])busy[pid]=(busy[pid]||0)+1; for(const k in busy)if(busy[k]>1)add('한 모험가가 원정 둘에 동시에',at+' '+k);
    if(g.fac)for(const fid in g.fac){const F=g.fac[fid];if(F&&F.items)for(const it in F.items){const I=F.items[it];if(I&&I.price!=null&&I.price<0)add('시설 값이 0 아래',at+' '+fid+'.'+it);} }
    for(const k in g.pot||{})if(g.pot[k]<0)add('열어 둔 세트(s.pot)가 0 아래',at+' '+k+' '+g.pot[k]);   // 2026-12-03 5-25 확-2
    if(g.sign!=null&&(typeof g.sign!=='object'||typeof g.sign.dish!=='string'))add('간판이 하나가 아님',at+' '+JSON.stringify(g.sign));
    { const M=g.marta||{n1:0,n2:0},sum=(M.n1||0)+(M.n2||0),here=!!((g.car||{}).farm||{}).here; if(sum>(g.__mSum||0)&&!here)add('마르타가 없는 주에 건넨 것이 있음',at+' '+sum); g.__mSum=sum; }
    if(w%12===11)scan(g,'s',0,new Set());
  }}
console.log(`## ${KIND} · ${N}판 · 72주`);const ks=Object.keys(found);if(!ks.length)console.log('찾은 것 없음');
for(const k of ks)console.log(`- ${k} — ${found[k].n}번 · 예: ${found[k].ex.join(' | ')}`);
