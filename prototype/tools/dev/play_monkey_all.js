// 통째로 한 벌 (12-09 · 넘김 글 10-19 나 · 개발 2호) — play_monkey.js를 네 번 차례로 불러 표 하나로 묶음. 도구일 뿐: 게임 파일 · 설정 · 기준은 건드리지 않음. 시험 사본에서만 돌림
//   쓰임: NODE_PATH=<playwright가 있는 곳> node prototype/tools/dev/play_monkey_all.js <시험 사본의 index.html> <찍을 폴더> [끝 주=25] [씨앗=8101] [가로=1280]
//     (시험 사본 = play_monkey.js 머리말의 사본 — main.js에 __s · __sp · __spd · __save · __seed 고리를 넣은 것. 주소의 ?ten=1은 이 묶음이 붙임)
//   도는 것:
//     ㉮ 4배속: 새 게임(?ten=1) → 튜토리얼 → 끝 주 · 마우스를 옮기는 손(PM_MOVE=1) · 미니뷰 닫아 둔 채 · 리나의 점수 대사 중에 저장 → 불러오기(PM_PTS=d = P-39) · 짓 reload3 → 튜토리얼 끝의 저장을 남김
//     ㉯ 1배속: 그 저장 → 끝 주 · 미니뷰 열어 둔 채(PM_MINI=1) · 걸음을 잼(짓 trace · 1배속 60초 + 2배속 45초) — ㉰ · ㉱와 함께 돎
//     ㉰ 월말 바로 앞의 저장을 만듦(7주 551박자 · FT0007을 그때까지 막아 둠) → ㉱ 안내가 걸린 채 월말 결산이 옴(P-40) — 갈래 아홉을 둘씩: FT0007 「시설」(저절로 · 안 걸리면 상태를 넣어 한 번 더) · FT0012 「리퀘스트」 · FT0020 「모험가」 · FT0018 「마을」(이 셋은 대사 뒤의 상태를 넣음) · 집무실 → 수수료 · 소재 관리(안내의 상태를 넣음) · FT0014 계약(한 사람의 애착 · 성공 수를 올려 저절로) · FT0017 부상(한 사람을 다치게 해 저절로) · FT0010 장부(저절로)
//       (12-09 넘김 글 10-21: 결정 42-207 「덮개가 떠 있는 동안 시간이 섬」이 지어지면 갈래마다 「월말이 오지 않음(시간이 섬)」으로 나와야 함)
//       (12-09 넘김 글 10-22: 그 판(67절)에서는 갈래마다 「덮개 동안 0박자(시간이 섬) → 따라 누르면 끝남 → 그 뒤 월말 결산이 열림: 덮개 밑 아니오 · 닫기가 가려짐 아니오 · 닫기로 닫힘 예」로 나옴 — 여러 걸음 안내(계약 · 부상 · 장부)가 월말과 같은 박자에 걸리면 결산이 먼저 덮개 없이 열리고 닫은 뒤에 안내가 이어짐 = 「안 막힘」. 걸음의 줄에 「걷는 빠르기 그대로 · 정말 뜀」을 가름)
//   나오는 것: <폴더>/all.md(표) · all.json(값) · 벌마다 <폴더>/<이름>/log.json과 그림 · <폴더>/<이름>.out
//   표의 값(10-21에 더한 셋): 덮개가 떠 있는 동안 흐른 박자(안내마다 · FIN의 dim) · P-40 갈래 아홉 · 끝 장면의 글(P-41 — 성공인 원정에서 「의뢰 성공!」이 뜬 수 / 끝 장면의 수 · 「후퇴」가 뜬 수 · 글이 보인 초)
//   표의 값: 콘솔 오류 · 「화면이 굳음」 · 「시간이 안 흐름」 · 멈춤 · p4(닫아 둔 채 · 열어 둔 채) · 걸음(처음 보이는 때의 늦음 · 30px 넘게 뜀 · 건너뛴 다리) · P-40(결산이 덮개 밑에서 열림 · 닫기가 가려짐) · 점수 안내 동안 흐른 박자 · P-39(대사 중 저장 → 불러옴 뒤 안내가 다시 걸리는가) · 그 밖의 BUG? 줄
//   PMA_Q=v7=1: 주소에 ?ten=1 대신 그것을 붙임(V7의 새 게임 — 12-10 넘김 글 10-24) · PMA_DEV=plan+reload3: ㉮의 짓(기본 reload3) · PMA_ONLY=A: ㉮만 돌리고 표를 지음
//   PMA_SKIP=A: ㉮를 다시 돌리지 않고 <폴더>에 있는 것을 씀(㉯ · ㉰ · ㉱만 다시). ㉱에서 FT0007이 저절로 걸리지 않으면(상황 안내는 한 주에 하나라 때가 안 맞을 수 있음) 대사 뒤의 상태를 넣어 한 번 더 돎
//   걸리는 시간 [어림 · 2코어]: 끝 주 8 → 14분쯤 · 끝 주 25 → 35 ~ 45분(㉯의 1배속이 한 주에 30초)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const [,, URL0, OUT0, ENDW0 = '25', SEED0 = '8101', W0 = '1280'] = process.argv;
if (!URL0 || !OUT0) { console.log('쓰임: node play_monkey_all.js <시험 사본의 index.html> <찍을 폴더> [끝 주=25] [씨앗=8101] [가로=1280]'); process.exit(1); }
const OUT = path.resolve(OUT0), ENDW = +ENDW0, SEED = +SEED0, QS = process.env.PMA_Q || 'ten=1', URL = path.resolve(URL0.split('?')[0]) + '?' + QS, PM = path.join(__dirname, 'play_monkey.js'), T0 = Date.now();
fs.mkdirSync(OUT, { recursive: true });
const say = m => console.log('[' + ((Date.now() - T0) / 60000).toFixed(1) + '분] ' + m);
const run = (name, devs, endw, seed, save, min, env) => new Promise(res => { const t0 = Date.now(), dir = path.join(OUT, name), out = fs.createWriteStream(path.join(OUT, name + '.out'));
  say(name + ' 시작 (' + devs + ' · ' + endw + '주까지 · ' + min + '분 안)'); const c = spawn(process.execPath, [PM, URL, dir, devs, String(endw), String(seed), save, String(min), W0], { env: Object.assign({}, process.env, env) }); c.stdout.pipe(out); c.stderr.pipe(out);
  const kill = setTimeout(() => { try { c.kill('SIGKILL'); } catch (e) { /* 지나감 */ } }, (min + 1.5) * 60000);
  c.on('close', code => { clearTimeout(kill); let L = null; try { L = JSON.parse(fs.readFileSync(path.join(dir, 'log.json'), 'utf8')); } catch (e) { L = null; } say(name + ' 끝 (' + ((Date.now() - t0) / 60000).toFixed(1) + '분' + (L ? '' : ' · log.json 없음 — ' + name + '.out을 볼 것') + ')'); res({ name, code, min: +((Date.now() - t0) / 60000).toFixed(1), log: L, dir }); }); });
const fin = r => r && r.log ? (r.log.ev.filter(e => e.k === 'FIN').pop() || {}) : {};
const bugsOf = r => { const o = {}; if (r && r.log) for (const b of r.log.bugs || []) o[b.kind] = (o[b.kind] || 0) + 1; return o; };
const cnt = (r, re) => { const b = bugsOf(r); return Object.keys(b).filter(k => re.test(k)).reduce((n, k) => n + b[k], 0); };
const rd = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
(async () => {
  const saveA = path.join(OUT, 'save_tut_end.json'), SKIP = (process.env.PMA_SKIP || '').split(','), old = n => { const dir = path.join(OUT, n), L = rd(path.join(dir, 'log.json')); say(n + ' — 앞에 돌린 것을 그대로 씀(PMA_SKIP)'); return { name: n, code: 0, min: null, log: L, dir }; };
  const minA = Math.round(6 + Math.max(0, ENDW - 4) * 0.7 + 3);
  if (!SKIP.includes('A')) { try { fs.unlinkSync(saveA); } catch (e) { /* 없음 */ } }
  const A = SKIP.includes('A') ? old('A_4x') : await run('A_4x', process.env.PMA_DEV || 'reload3', ENDW, SEED, saveA, minA, { PM_MOVE: '1', PM_PTS: 'd' });
  let B = null, C = null, D = null; const BRES = [];
  if (!fs.existsSync(saveA)) say('튜토리얼 끝의 저장이 없음 — ㉯ · ㉰ · ㉱를 돌리지 못함');
  else if (process.env.PMA_ONLY === 'A') say('PMA_ONLY=A — ㉯ · ㉰ · ㉱는 돌리지 않음');
  else { const cp = n => { const f = path.join(OUT, 'save_' + n + '.json'); fs.copyFileSync(saveA, f); return f; }, pre = path.join(OUT, 'save_pre_month.json'); try { fs.unlinkSync(pre); } catch (e) { /* 없음 */ }
    const minB = Math.round(3 + Math.max(0, ENDW - 4) * 0.6 + 2);
    const pB = run('B_1x', 'trace+idle', ENDW, SEED + 1, cp('B'), minB, { PM_SP: '1', PM_MINI: '1', PM_TRSP: '1,2', PM_TRACE: '60', PM_TRACEW: '5' });
    const pCD = (async () => { C = await run('C_pre_month', 'idle', 10, SEED + 2, cp('C'), 4, { PM_MSIT: 'save', PM_MSAVE: pre }); if (!fs.existsSync(pre)) { say('월말 앞의 저장이 없음 — ㉱를 돌리지 못함'); return; } const cpD = n => { const f = path.join(OUT, 'save_' + n + '.json'); fs.copyFileSync(pre, f); return f; };
      const BR = [['FT0007 시설', 'nat', 'FT0007', {}], ['FT0012 리퀘스트', 'sit', 'FT0012:[data-pop="req"]', {}], ['FT0020 모험가', 'sit', 'FT0020:[data-pop="advs"]', {}], ['FT0018 마을', 'sit', 'FT0018:[data-act="town"]', {}], ['집무실 → 수수료', 'guide', 'board', {}], ['소재 관리', 'guide', 'mats', {}], ['FT0014 계약', 'nat', 'FT0014', { PM_MATTACH: '1' }], ['FT0017 부상', 'nat', 'FT0017', {}], ['FT0010 장부', 'nat', 'FT0010', {}]];
      const one = async i => { const [label, k, arg, env] = BR[i], nm = 'b' + i; let r = await run('D' + i + '_' + k + '_' + arg.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 18), 'idle', 40, SEED + 10 + i, cpD('D' + i), 3.4, Object.assign({ PM_MK: k, PM_MARG: arg, PM_MORD: 'B', PM_MNAME: nm }, env)), m = rd(path.join(r.dir, 'msit_' + nm + '.json')), put = k !== 'nat';
        if (i === 0 && (!m || !m['겹친 때 걸려 있던 안내'])) { say('FT0007이 저절로는 월말 앞에 걸리지 않음 → 대사 뒤의 상태를 넣어 다시(시험에서만)'); r = await run('D0_put', 'idle', 40, SEED + 9, cpD('D0p'), 3.4, { PM_MK: 'sit', PM_MARG: 'FT0007:[data-pop="fac"]', PM_MORD: 'B', PM_MNAME: nm }); m = rd(path.join(r.dir, 'msit_' + nm + '.json')); put = true; }
        BRES[i] = { label, put, m, run: r }; if (i === 0) { D = r; D.put = put ? 1 : 0; D.m = m; } };
      let next = 0; const worker = async () => { while (next < BR.length) { const i = next++; await one(i); } }; await Promise.all([worker(), worker()]); })();
    B = await pB; await pCD; }
  // ── 표 ──
  const fA = fin(A), fB = fin(B), p4 = f => f.p4 ? `${f.p4['돌아온 사람이 로비에 보인 건(사람)']}건(원정 ${f.p4['그 원정 수']} · 도구가 센 끝난 원정 ${f.p4['끝난 원정 수']}) · 열린 미니뷰가 그리던 것 ${(f.p4['그 가운데 미니뷰가 열려 그 원정을 그리던 건(사람 · 원정)'] || [0, 0]).join('사람 · 원정 ')} · 가장 길게 ${f.p4['가장 길게(초)']}초` : '—';
  const tr = sp => { const t = B ? rd(path.join(B.dir, 'trace_' + sp + 'x.sum.json')) : null; if (!t) return '돌려 보지 못함'; const v = t['다리가 화면에 처음 보이는 때'] || {}, lg = v['규칙의 시작(t0)보다 늦음(박자) 가운데 · 가장 작은 · 가장 큰']; const J = t['한 장면에 30px 넘게 뜀'] || {}, jj = t['다리와 다리 사이'] || {}, dt = t['장면 사이(ms) 가운데 · 95% · 가장 긴'] || []; return `다리 ${v.n} · 늦음 ${lg ? lg[0] + '박자(' + lg[1] + ' ~ ' + lg[2] + ')' : '—'} · 처음 보일 때 30px 넘게 뜀 ${v['처음 보일 때 30px 넘게 뜀']}(걷는 빠르기 그대로 ${v['그 가운데 걷는 빠르기 그대로(박자마다 90px 아래)']}) · 건너뛴 다리 ${v['이미 끝난 채 보임(걷는 모습 없이 건너뜀)']} · 한 장면에 30px 넘게 뜀 ${J.n}(걷는 빠르기 그대로 ${J['걷는 빠르기 그대로(박자마다 90px 아래)']} · 정말 뜀 ${J['정말 뜀']}) · 다리 사이에 0.1초 넘게 섬 ${jj['0.1초 넘게 선 것']}/${jj.n} · 장면 사이 ${dt[0]}ms · ${t.sec}초 잼`; };
  const pt = r => { if (!r || !r.log) return '돌려 보지 못함'; const e = r.log.ev.filter(x => x.k === 'ptime' && x.what === '점수 안내가 끝남'); return e.length ? e.map(x => x['안내 동안 흐른 박자'] + '박자(' + x.sec + '초)').join(' · ') : '안내가 끝까지 가지 않음(또는 걸리지 않음)'; };
  const p39 = (() => { if (!A || !A.log) return '돌려 보지 못함'; const e = A.log.ev.filter(x => x.k === 'ptime' && x.what === '점수 안내 가운데 불러온 뒤 20초').pop(); return e ? (e['안내가 다시 걸렸나'] ? '다시 걸림' : '다시 걸리지 않음') + ' · 시간 ' + (e.state && e.state.pause ? '선 채' : '흐름') : '그 때를 맞추지 못함(대사 중 저장이 안 일어남)'; })();
  const ms = D ? D.m : null, yn = v => v === true ? '예' : v === false ? '아니오' : '—', p40 = !ms ? '돌려 보지 못함' : !ms['겹친 때 걸려 있던 안내'] ? '안내가 걸리지 않아 겹치지 않음' : `${D.put ? '(대사 뒤의 상태를 넣음) ' : '(저절로) '}결산이 덮개 밑에서 열림 ${yn(ms['결산이 덮개 밑에서 열림'])} · 닫기가 가려짐 ${yn(ms['닫기가 덮개에 가려짐'])} · 닫기로 닫힘 ${yn(ms['닫기를 누르면 닫힘'])} · Esc로 닫힘 ${yn(ms['Esc로 닫힘'])} · 따라 누르면 풀림 ${yn(!(ms['가리킨 곳을 따라 누른 뒤(스물네 걸음까지) 덮개 · 안내'] || [1])[0])}`;
  const dimS = f => { const d = f.dim; if (!d) return '—'; const L = (d.list || []).filter(c => c['덮개 동안 박자'] > 0 || c['걸려 있던 동안 박자'] > 0); return `안내 ${d['안내의 수']} · 덮개가 뜬 채 박자가 흐른 안내 ${d['덮개가 떠 있는 동안 박자가 흐른 안내']} · 모두 ${d['덮개가 떠 있는 동안 흐른 박자(모두 더해)']}박자 · 끝난 뒤 다시 흐르기까지 가장 길게 ${d['끝난 뒤 다시 흐르기까지(초) 가장 긴'] == null ? '—' : d['끝난 뒤 다시 흐르기까지(초) 가장 긴'] + '초'}` + (L.length ? ' — ' + L.slice(0, 6).map(c => `${c['안내']}(${c.week}주): 덮개 ${c['덮개 초']}초에 ${c['덮개 동안 박자']}박자 · 걸려 있던 ${c['걸려 있던 초']}초에 ${c['걸려 있던 동안 박자']}박자`).join(' ; ') : ''); };
  const verdict = b => { if (!b) return '?'; const m = b.m, tag = b.label + (b.put ? '(넣음)' : '(저절로)'); if (!m) return tag + ' 돌려 보지 못함'; const pend = m['겹친 때 걸려 있던 안내'], s0 = (m.steps || []).find(x => x.what === '겹친 때') || {}, st0 = (m.steps || [])[0] || {};
    if (!pend) return tag + ' 안내가 걸리지 않음'; if (!m['결산이 열렸나'] && (m['덮개가 떠 있는 동안 월말이 오지 않음(시간이 섬)'] || m['안내가 끝난 뒤 저절로 열린 책'] !== undefined)) { const au = m['안내가 끝난 뒤 저절로 열린 책'], f2 = m['가리킨 곳을 따라 누른 뒤(스물네 걸음까지) 덮개 · 안내'] || []; return tag + ` 덮개 동안 ${m['덮개가 뜬 뒤 겹친 때까지 흐른 박자']}박자(${m['덮개가 떠 있는 동안 월말이 오지 않음(시간이 섬)'] ? '8초 동안 그대로 — 시간이 섬' : '덮개가 뜨자 곧 따라 누름'} · ${s0.tick}박자) → 따라 누르면 ${f2[0] || f2[1] ? '남음(' + (f2[1] || '덮개') + ')' : '끝남'} → ` + (au ? `그 뒤 ${m['그때의 박자']}박자에 「${au === 'ledger' ? '월말 결산' : au}」이 열림: 덮개 밑 ${yn(m['그때 덮개'])} · 닫기가 가려짐 ${yn(m['그때 닫기가 가려짐'])} · 닫기로 닫힘 ${yn(m['그 책이 닫기로 닫힘'])}${m['저절로 열린 책 위에 이름 창이 뜸'] ? ' · (그 책 위에 이름 창이 떠 먼저 넘김)' : ''}${m['닫은 뒤 이어서 열린 책'] ? ' · 닫자 「' + m['닫은 뒤 이어서 열린 책'] + '」이 이어서 열림' : ''}` : '44초 안에 저절로 열린 책 없음'); }   /* 67절(42-207)의 판: 덮개 동안 시간이 서고, 결산은 안내가 끝난 뒤에 열림 */ if (!m['결산이 열렸나']) return tag + (s0.hist === st0.hist && Math.abs((s0.tick || 0) - (st0.tick || 0)) < 3 ? ' 월말이 오지 않음(시간이 섬 ' + s0.tick + '박자)' : ' 결산이 열리지 않음');
    const blocked = m['결산이 덮개 밑에서 열림'] && m['닫기가 덮개에 가려짐'] && m['닫기를 누르면 닫힘'] === false && m['Esc로 닫힘'] === false, f = m['가리킨 곳을 따라 누른 뒤(스물네 걸음까지) 덮개 · 안내'] || [];
    return tag + (blocked ? ' 막힘' : m['결산이 덮개 밑에서 열림'] ? ' 반쯤(덮개 밑에서 열리나 닫힘)' : ' 안 막힘') + (f.length ? (f[0] || f[1] ? ' → 따라 눌러도 남음' : ' → 따라 누르면 풀림') : ''); };
  const p41 = f => { const q = f.p4; if (!q || q['열린 미니뷰로 끝 장면을 본 원정'] == null) return '—'; const ok = q['규칙으로는 성공인 원정 · 그 가운데 「후퇴 · 실패」 글이 뜬 것'] || [null, null]; return `끝 장면 ${q['열린 미니뷰로 끝 장면을 본 원정']}(성공인 원정 ${ok[0]}) · 「의뢰 성공!」이 뜬 것 ${q['그 가운데 「성공」 글이 뜬 것']} · 성공인데 「후퇴」가 뜬 것 ${ok[1]} · 끝 장면이 보인 초(가운데) ${q['끝 장면이 보인 초(가운데)']} · 「성공」 글이 보인 초(가운데) ${q['「성공」 글이 보인 초(가운데 · 뜬 원정만)'] == null ? '—' : q['「성공」 글이 보인 초(가운데 · 뜬 원정만)']} · 처음 뜬 때 ${q['「성공」 글이 처음 뜬 때(끝 박자가 시작된 뒤 · 박자 · 가운데)'] == null ? '—' : '끝 박자의 ' + q['「성공」 글이 처음 뜬 때(끝 박자가 시작된 뒤 · 박자 · 가운데)'] + '박자째'} · 0.6초만큼 안 보인 원정 ${q['「성공」 글이 0.6초만큼 안 보인 원정']} · 실패인 원정 ${q['규칙으로는 실패인 원정']}` + ((q['실패인 원정의 끝 장면(까닭 · 뜬 글과 초)'] || []).length ? ' — ' + q['실패인 원정의 끝 장면(까닭 · 뜬 글과 초)'].map(v => `${v.why}: ${v['글']}${v['틀린 글(성공)'] ? ' (틀림: 성공 글)' : ''}`).join(' ; ') : '(실패 · 전멸 · 기한 넘김의 끝 장면은 나오지 않음)'); };
  const planS = f => { const q = f.plan; if (!q) return '— (편성이 꺼진 판)'; return `리나의 편성 안내 ${q['편성 안내가 걸린 횟수']}번(${(q['걸린 때'] || []).map(e => e.week + '주 ' + e.tick + '박자').join(' · ') || '—'}) · 편성을 바꿈 ${q['편성을 바꾼 횟수']}번 · 편성 줄이 다섯 ${q['편성 줄이 다섯'] ? '예' : '아니오'} · 막힌 + 의 까닭이 뜸 ${q['막힌 + 의 까닭이 뜸']} · 주 바뀜 뒤 ${q['주 바뀜 뒤에 본 수']}번 가운데 칸 수와 같음 ${q['칸 수와 같음']} · 모자람 ${q['모자란 주']} · 잡힘 · 가는 중만 남아 넘음 ${q['넘는 주 — 잡힘 · 가는 중만 남아서']} · 게시판에도 남음 ${q['넘는데 게시판에도 남은 주']}`; };
  const raidS = f => { const q = f.raid; if (!q) return '— (작은 침공이 꺼진 판)'; const c = q.card || {}, F = q.fights || []; return `리나의 침공 안내 ${q['침공 안내가 걸린 횟수']}번 · 예고의 줄 ${c['「다음 목표」의 침공 줄'] ? '보임' : '안 보임'} · 침공 카드 ${c['침공 카드'] ? '보임' : '안 보임'} · 대비 의뢰의 빈 칸 ${c['빈 칸'] == null ? '—' : c['빈 칸']} · 정찰 ${(q.scouts || []).length}번(금고 −30G ${(q.scouts || []).filter(x => x['금고 −30G']).length}) · 정찰 뒤 본 것 ${(q.shown || []).map(x => '단계 ' + x['단계'] + (x['카드에 이름이 보임'] ? ' 이름 보임' : ' 이름 안 보임')).join(' / ') || '—'} · 방어전 ${F.length}번` + F.map(x => ` [${x.week}주 ${x.result ? x.result.name + ' ' + ({ full: '완승', narrow: '신승', lose: '피해' }[x.result.kind] || '') : '?'} · 정비 창 ${x.rest.length}번 · 받은 것 = 금고 ${x['받은 것 = 금고의 바뀜'] ? '예' : '아니오'} · 인구 ${x['잃은 것 = 인구의 바뀜'] ? '예' : '아니오'} · ${x['걸린 초']}초]`).join(''); };
  const growS = f => { const q = f.grow; if (!q) return '— (성장이 꺼진 판)'; const C = q.checks || []; return `나눌 점수가 생긴 레벨 ${q['나눌 점수가 생긴 레벨'] || '—'} (3 · 6 · 9 밖 ${q['3 · 6 · 9 밖']}) · 머리 위 한 줄 ${q['머리 위 한 줄이 걸린 수']}번 · 명부 · 카드를 연 수 ${C.length} · 발달 방향의 합 ${C.map(c => c['합']).join(' / ') || '—'} · 카드의 꼬리표 = 규칙 ${C.filter(c => c['꼬리표 = 규칙']).length} / ${C.filter(c => c['꼬리표 = 규칙'] != null).length}`; };
  const other = r => { const b = bugsOf(r), k = Object.keys(b).filter(x => !/화면이 굳음|시간이 안 흐름|P-4\)/.test(x)); return k.length ? k.map(x => x + ' ' + b[x]).join(' / ') : '없음'; };
  const col = (r, f) => !r ? '돌려 보지 못함' : !r.log ? '끝까지 못 감(log.json 없음)' : f(r);
  const rows = [
    ['끝난 주 · 걸린 시간', col(A, r => `${fA.week}주 · ${r.min == null ? '앞에 돌린 것' : r.min + '분'}`), col(B, r => `${fB.week}주 · ${r.min == null ? '앞에 돌린 것' : r.min + '분'}`)],
    ['콘솔 오류', col(A, r => (r.log.errs || []).length), col(B, r => (r.log.errs || []).length)],
    ['「화면이 굳음」', col(A, r => cnt(r, /화면이 굳음/)), col(B, r => cnt(r, /화면이 굳음/))],
    ['「시간이 안 흐름」 · 멈춤', col(A, r => cnt(r, /시간이 안 흐름/) + ' · ' + (fA.stalls != null ? fA.stalls : '—')), col(B, r => cnt(r, /시간이 안 흐름/) + ' · ' + (fB.stalls != null ? fB.stalls : '—'))],
    ['p4 — 미니뷰가 그리는데 로비에 보임', '(닫아 둔 채) ' + col(A, () => p4(fA)), '(열어 둔 채) ' + col(B, () => p4(fB))],
    ['걸음 1배속 (P-38)', '—', tr(1)], ['걸음 2배속 (P-38)', '—', tr(2)],
    ['점수 안내 동안 흐른 박자', pt(A), pt(B)],
    ['P-39 — 리나의 대사 중 저장 → 불러옴', p39, '—'],
    ['P-40 — FT0007이 걸린 채 월말 결산', p40, '—'],
    ['덮개가 떠 있는 동안 흐른 박자 (10-21)', col(A, () => dimS(fA)), col(B, () => dimS(fB))],
    ['P-40 갈래 아홉 × 월말 결산 (10-21)', BRES.length ? BRES.map(verdict).join(' / ') : '돌려 보지 못함', '—'],
    ['끝 장면의 글 — P-41 (10-21)', '(닫아 둔 채라 보지 않음)', col(B, () => p41(fB))],
    ['V7 의뢰 편성 (주소에 v7=1일 때)', col(A, r => planS(fA)), col(B, r => planS(fB))],
    ['V7 작은 침공 (주소에 v7=1일 때)', col(A, r => raidS(fA)), col(B, r => raidS(fB))],
    ['V7 성장 (주소에 v7=1일 때)', col(A, r => growS(fA)), col(B, r => growS(fB))],
    ['그 밖의 BUG? 줄', col(A, other), col(B, other)]];
  const md = ['| 볼 것 | ㉮ 4배속 · 새 게임 → 튜토리얼 → ' + ENDW + '주 · 옮기는 손 | ㉯ 1배속 · 튜토리얼 끝의 저장 → ' + ENDW + '주 |', '| --- | --- | --- |'].concat(rows.map(r => '| ' + r.join(' | ') + ' |')).join('\n');
  fs.writeFileSync(path.join(OUT, 'all.md'), md + '\n'); fs.writeFileSync(path.join(OUT, 'all.json'), JSON.stringify({ url: URL, endw: ENDW, seed: SEED, min: +((Date.now() - T0) / 60000).toFixed(1), rows, branches: BRES.map(b => b && ({ label: b.label, put: b.put, verdict: verdict(b) })), runs: [A, B, C].concat(BRES.map(b => b && b.run)).filter(Boolean).map(r => ({ name: r.name, min: r.min, ok: !!r.log, bugs: bugsOf(r), errs: r.log ? (r.log.errs || []).length : null })) }, null, 1));
  console.log('\n' + md + '\n'); say('끝 — ' + path.join(OUT, 'all.md'));
})();
