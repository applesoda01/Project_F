// 진행판을 짓습니다 — docs/progress/<판>.json → docs/book-<판>/src/progress.md
// 쓰는 법: node docs/tools/progress-gen.mjs        (V6 — 지금까지와 같음)
//         node docs/tools/progress-gen.mjs v7     (V7 — 2026-12-09 · 석 달마다 침공)
// 그 뒤에 책을 다시 짓습니다.
// 상태를 바꿀 때는 v6.json의 "status" 한 줄만 고칩니다. 합계와 진행도는 여기서 다시 셉니다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const VER = /^v\d+$/.test(process.argv[2] || '') ? process.argv[2] : 'v6';   // 2026-12-09: 판을 고를 수 있게 (넘기지 않으면 v6 — 지금까지와 같음)
const src = path.join(root, 'docs', 'progress', VER + '.json');
const out = path.join(root, 'docs', 'book-' + VER, 'src', 'progress.md');
const D = JSON.parse(fs.readFileSync(src, 'utf8'));

const ST = {
  done: { mark: '●', name: '완료', mean: '게임에 들어가 저장소에 올라옴' },
  doing: { mark: '◐', name: '작업중', mean: '세션이 짓는 중임을 확인함' },
  handed: { mark: '◔', name: '넘김', mean: '명세와 지시를 써서 올림. 세션이 차례가 되면 지음' },
  spec: { mark: '○', name: '명세 필요', mean: '설계는 책에 있음. 아키가 명세를 써야 함' },
  talk: { mark: '◇', name: '논의 필요', mean: '설계가 아직 없음. 사용자와 정해야 함' },
  later: { mark: '–', name: '표지 밖', mean: '「처음 해 볼 판」에 들지 않음 (E급의 것)' },
};
const ORDER = ['done', 'doing', 'handed', 'spec', 'talk', 'later'];
const count = subs => { const c = {}; for (const k of ORDER) c[k] = 0; for (const s of subs) { if (!ST[s.status]) throw new Error('모르는 상태: ' + s.status + ' — ' + s.name); c[s.status]++; } return c; };
const bar = (n, d) => { const k = d ? Math.round(n / d * 10) : 0; return '█'.repeat(k) + '░'.repeat(10 - k); };
const pct = (n, d) => (d ? Math.round(n / d * 100) : 0) + '%';
const HERE = D.here || null, HM = '◀';   // 지금의 자리(결정 42-245): 자료에 here가 있을 때만 — { group, mid, done, now, next } · 없으면 표가 그대로
const all = D.groups.flatMap(g => g.mids.flatMap(m => m.subs));
const T = count(all), inScope = all.length - T.later;

let h = '';
h += `# ${VER.toUpperCase()} 진행판\n\n`;
h += `> **쓴 때: ${D.updated} · 기준 커밋 \`${D.commit}\`** — 이 쪽이 진행의 원본입니다. 일이 넘어가거나 끝날 때마다 아키(A세션)가 고쳐 올립니다.\n`;
h += `> **끝의 표지:** ${D.milestone}\n`;
h += `> 원본 자료: 저장소의 \`docs/progress/${VER}.json\`. 이 쪽은 \`node docs/tools/progress-gen.mjs${VER === 'v6' ? '' : ' ' + VER}\`가 그 자료에서 짓습니다(합계를 손으로 세지 않음).\n`;
if (D.intro) h += D.intro.map(x => '> ' + x + '\n').join('');
h += '\n';

h += '<div class="pf-key">\n\n**지금 한 줄**\n\n';
h += `- 표지 안의 소분류 **${inScope}개** 가운데 **완료 ${T.done}** · 작업중 ${T.doing} · 넘김 ${T.handed} · 명세 필요 ${T.spec} · 논의 필요 ${T.talk} — 진행도 **${pct(T.done, inScope)}**\n`;
h += `- 지어지고 있거나 지을 준비가 된 것(완료 + 작업중 + 넘김): ${T.done + T.doing + T.handed}개 (${pct(T.done + T.doing + T.handed, inScope)})\n`;
h += `- 아직 손대지 않은 것(명세 필요 + 논의 필요): ${T.spec + T.talk}개 (${pct(T.spec + T.talk, inScope)})\n\n</div>\n\n`;

h += '## 한눈에\n\n';
h += `| 대분류 | 소분류 | 완료 | 작업중 | 넘김 | 명세 필요 | 논의 필요 | 진행도 |${HERE ? ' 지금 |' : ''}\n| --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |${HERE ? ' :---: |' : ''}\n`;
for (const g of D.groups) { const c = count(g.mids.flatMap(m => m.subs)), n = g.mids.reduce((t, m) => t + m.subs.length, 0) - c.later;
  h += `| **${g.id}. ${g.name}** | ${n} | ${c.done} | ${c.doing} | ${c.handed} | ${c.spec} | ${c.talk} | ${bar(c.done, n)} ${pct(c.done, n)} |${HERE ? ` ${g.id === HERE.group ? HM : ''} |` : ''}\n`; }
h += `| **모두** | **${inScope}** | **${T.done}** | **${T.doing}** | **${T.handed}** | **${T.spec}** | **${T.talk}** | ${bar(T.done, inScope)} **${pct(T.done, inScope)}** |${HERE ? '  |' : ''}\n\n`;
if (T.later) h += `- 표지 밖으로 둔 것 ${T.later}개는 셈에 넣지 않았습니다.\n\n`;
if (HERE) { const g = D.groups.find(x => x.id === HERE.group); if (!g) throw new Error('here.group을 찾지 못함: ' + HERE.group);
  h += `### 지금 있는 자리 ${HM} — ${g.id}. ${g.name}\n\n| 중분류 | 소분류 | 완료 | 작업중 | 넘김 | 명세 필요 | 논의 필요 | 지금 |\n| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |\n`;
  for (const m of g.mids) { const c = count(m.subs); h += `| **${m.id} ${m.name}** | ${m.subs.length - c.later} | ${c.done} | ${c.doing} | ${c.handed} | ${c.spec} | ${c.talk} | ${m.id === HERE.mid ? HM : ''} |\n`; }
  h += '\n';
  if (HERE.done) h += `- **방금 한 것:** ${HERE.done}\n`; if (HERE.now) h += `- **지금:** ${HERE.now}\n`; if (HERE.next) h += `- **다음:** ${HERE.next}\n`; h += '\n'; }

h += '## 상태의 뜻\n\n| 표시 | 상태 | 뜻 |\n| :---: | --- | --- |\n';
for (const k of ORDER) h += `| ${ST[k].mark} | ${ST[k].name} | ${ST[k].mean} |\n`;
h += '\n- 「넘김」과 「작업중」은 저장소로는 가를 수 없을 때가 있습니다. 세션이 짓고 있다고 사용자가 알려 주거나 커밋이 보이면 「작업중」으로 고칩니다.\n\n';

h += '## 지금 세션마다 하는 일\n\n| 세션 | 지금 | 다음 |\n| --- | --- | --- |\n';
for (const q of D.queue) h += `| ${q.who} | ${q.now} | ${q.next} |\n`;
h += '\n';

for (const g of D.groups) {
  const c = count(g.mids.flatMap(m => m.subs)), n = g.mids.reduce((t, m) => t + m.subs.length, 0) - c.later;
  h += `## ${g.id}. ${g.name} — ${c.done} / ${n}${HERE && g.id === HERE.group ? ' ' + HM : ''}\n\n${g.note}\n\n`;
  h += '| 중분류 | 소분류 | 상태 | 누가 | 근거 (결정 · 지시 · 책) |\n| --- | --- | --- | --- | --- |\n';
  for (const m of g.mids) m.subs.forEach((s, i) => { h += `| ${i === 0 ? `**${m.id} ${m.name}**${HERE && m.id === HERE.mid ? ' ' + HM : ''}` : ''} | ${s.name} | ${ST[s.status].mark}&nbsp;${s.status === 'done' ? '**완료**' : ST[s.status].name.replace(' ', '&nbsp;')} | ${s.who} | ${s.ref} |\n`; });
  h += '\n';
}

h += '## 지은 뒤에 다시 볼 것 (셈에 넣지 않음)\n\n| 무엇 | 언제 | 근거 |\n| --- | --- | --- |\n';
for (const w of D.watch) h += `| ${w.what} | ${w.when} | ${w.ref} |\n`;
h += '\n## 고친 기록\n\n| 때 | 무엇 |\n| --- | --- |\n';
for (const l of D.log.slice().reverse()) h += `| ${l.at} | ${l.what} |\n`;
if (D.foot) h += '\n' + D.foot.map(x => '- ' + x + '\n').join('');   // 2026-12-09: 판마다의 맺음 줄
else {
h += '\n- 번호만 적힌 근거(「26-36」 · 「17-4」)는 결정 기록 `docs/design/시간과_미니뷰_2026-11-26.md`의 번호입니다. 「넘김 글 NN절」은 `docs/handoff_2026-11-27_opus_개발.md`, 「유키 화-N」은 `docs/handoff_2026-12-01_유키_화면.md`입니다.\n';
h += '- 묶음 「가」 ~ 「자」는 남은 일을 짓는 차례로 묶은 것입니다 — [V6 개편 개발 관리](development/v6.md) 맨 위의 표.\n';
}

fs.writeFileSync(out, h);
console.log(`${VER.toUpperCase()} 진행판을 지었습니다: 소분류 ${inScope} · 완료 ${T.done} (${pct(T.done, inScope)}) · 작업중 ${T.doing} · 넘김 ${T.handed} · 명세 필요 ${T.spec} · 논의 필요 ${T.talk}`);
