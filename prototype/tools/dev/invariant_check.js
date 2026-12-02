// 불변식 훑기 (2026-12-02 · 아키 · 부록 G B-10): 봇 판을 돌리며 주마다 상태가 깨지지 않았는지 봄. 게임 파일은 고치지 않음
//   BOT=manage node prototype/tools/dev/invariant_check.js 20   (BOT = manage · heart · idle)
//   찾은 것이 없으면 「찾은 것 없음」. 2026-12-03 5-25: 열어 둔 세트 · 간판 · 마르타 건네기를 더함. 5-26: 같은 갈래 둘(물약은 병마다 고르므로 뺌) · 물약 + 윗급 물약의 상한 · 3단계가 아닌 사람의 윗급. B-10을 고친 뒤에는 「한 모험가가 원정 둘에 동시에」가 0이어야 함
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
    { const seenX=g.__xSeen=g.__xSeen||new Set(),WHO={fac_forge:'smith',fac_herb:'greta',fac_seer:'mira'},PB=Object.fromEntries((Gm.PREP_ALL||[]).map(p=>[p.id,p]));   // 2026-12-03 5-26 확-2
      for(const x of g.active||[]){ if(seenX.has(x.uid)||!x.prep)continue; seenX.add(x.uid);
        const per={};for(const l of x.prep){ if(!(l.n>0))continue; const D=PB[l.item]||{},cat=Gm.upCat(l.item)||(l.item==='seer1'||l.item==='seer2'?'seer':l.item),K=(per[l.id]=per[l.id]||{}); K[cat]=(K[cat]||0)+1; if(K[cat]>1&&cat!=='potion')add('한 사람의 한 원정에 같은 갈래가 둘',at+' '+l.id+' '+cat);
          if(D.up&&Gm.agStage(g,WHO[D.fac])<3)add('3단계가 아닌 사람의 윗급이 팔림',at+' '+l.item); }
        for(const pid of x.party||[]){ const a=g.advs.find(b=>b.id===pid); if(!a||!x.prep.some(l=>l.id===pid&&(l.item==='potion'||l.item==='potion_up')&&l.n>0))continue; const c=((g.cfg.combat||{}).potionCarry||[1,2,3])[a.spend!=null?a.spend:1]; if((a.pots||0)+(a.pots2||0)>c)add('물약 + 윗급 물약이 지참 상한을 넘음',at+' '+a.name+' '+(a.pots||0)+'+'+(a.pots2||0)+'>'+c); } }
      if(g.fac)for(const fid in WHO){const F=g.fac[fid];if(F&&F.items)for(const it in F.items)if(PB[it]&&PB[it].up&&Gm.agStage(g,WHO[fid])<3)add('3단계가 아닌 시설에 윗급 품목',at+' '+fid+'.'+it);} }
    if(w%12===11)scan(g,'s',0,new Set());
  }}
console.log(`## ${KIND} · ${N}판 · 72주`);const ks=Object.keys(found);if(!ks.length)console.log('찾은 것 없음');
for(const k of ks)console.log(`- ${k} — ${found[k].n}번 · 예: ${found[k].ex.join(' | ')}`);
