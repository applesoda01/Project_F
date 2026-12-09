// 통째로 한 벌 (12-09 · 넘김 글 10-19 나 · 개발 2호) — play_monkey.js를 네 번 차례로 불러 표 하나로 묶음. 도구일 뿐: 게임 파일 · 설정 · 기준은 건드리지 않음. 시험 사본에서만 돌림
//   쓰임: NODE_PATH=<playwright가 있는 곳> node prototype/tools/dev/play_monkey_all.js <시험 사본의 index.html> <찍을 폴더> [끝 주=25] [씨앗=8101] [가로=1280]
//     (시험 사본 = play_monkey.js 머리말의 사본 — main.js에 __s · __sp · __spd · __save · __seed 고리를 넣은 것. 주소의 ?ten=1은 이 묶음이 붙임)
//   도는 것:
//     ㉮ 4배속: 새 게임(?ten=1) → 튜토리얼 → 끝 주 · 마우스를 옮기는 손(PM_MOVE=1) · 미니뷰 닫아 둔 채 · 리나의 점수 대사 중에 저장 → 불러오기(PM_PTS=d = P-39) · 짓 reload3 → 튜토리얼 끝의 저장을 남김
//     ㉯ 1배속: 그 저장 → 끝 주 · 미니뷰 열어 둔 채(PM_MINI=1) · 걸음을 잼(짓 trace · 1배속 60초 + 2배속 45초) — ㉰ · ㉱와 함께 돎
//     ㉰ 월말 바로 앞의 저장을 만듦(7주 551박자 · FT0007을 그때까지 막아 둠) → ㉱ FT0007(「시설」)이 걸린 채 월말 결산이 옴(P-40)
//   나오는 것: <폴더>/all.md(표) · all.json(값) · 벌마다 <폴더>/<이름>/log.json과 그림 · <폴더>/<이름>.out
//   표의 값: 콘솔 오류 · 「화면이 굳음」 · 「시간이 안 흐름」 · 멈춤 · p4(닫아 둔 채 · 열어 둔 채) · 걸음(처음 보이는 때의 늦음 · 30px 넘게 뜀 · 건너뛴 다리) · P-40(결산이 덮개 밑에서 열림 · 닫기가 가려짐) · 점수 안내 동안 흐른 박자 · P-39(대사 중 저장 → 불러옴 뒤 안내가 다시 걸리는가) · 그 밖의 BUG? 줄
//   PMA_SKIP=A: ㉮를 다시 돌리지 않고 <폴더>에 있는 것을 씀(㉯ · ㉰ · ㉱만 다시). ㉱에서 FT0007이 저절로 걸리지 않으면(상황 안내는 한 주에 하나라 때가 안 맞을 수 있음) 대사 뒤의 상태를 넣어 한 번 더 돎
//   걸리는 시간 [어림 · 2코어]: 끝 주 8 → 12분쯤 · 끝 주 25 → 35 ~ 45분(㉯의 1배속이 한 주에 30초)
const { spawn } = require('child_process'), fs = require('fs'), path = require('path');
const [,, URL0, OUT0, ENDW0 = '25', SEED0 = '8101', W0 = '1280'] = process.argv;
if (!URL0 || !OUT0) { console.log('쓰임: node play_monkey_all.js <시험 사본의 index.html> <찍을 폴더> [끝 주=25] [씨앗=8101] [가로=1280]'); process.exit(1); }
const OUT = path.resolve(OUT0), ENDW = +ENDW0, SEED = +SEED0, URL = path.resolve(URL0.split('?')[0]) + '?ten=1', PM = path.join(__dirname, 'play_monkey.js'), T0 = Date.now();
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
  const A = SKIP.includes('A') ? old('A_4x') : await run('A_4x', 'reload3', ENDW, SEED, saveA, minA, { PM_MOVE: '1', PM_PTS: 'd' });
  let B = null, C = null, D = null;
  if (!fs.existsSync(saveA)) say('튜토리얼 끝의 저장이 없음 — ㉯ · ㉰ · ㉱를 돌리지 못함');
  else { const cp = n => { const f = path.join(OUT, 'save_' + n + '.json'); fs.copyFileSync(saveA, f); return f; }, pre = path.join(OUT, 'save_pre_month.json'); try { fs.unlinkSync(pre); } catch (e) { /* 없음 */ }
    const minB = Math.round(3 + Math.max(0, ENDW - 4) * 0.6 + 2);
    const pB = run('B_1x', 'trace+idle', ENDW, SEED + 1, cp('B'), minB, { PM_SP: '1', PM_MINI: '1', PM_TRSP: '1,2', PM_TRACE: '60', PM_TRACEW: '5' });
    const pCD = (async () => { C = await run('C_pre_month', 'idle', 10, SEED + 2, cp('C'), 4, { PM_MSIT: 'save', PM_MSAVE: pre }); if (!fs.existsSync(pre)) { say('월말 앞의 저장이 없음 — ㉱를 돌리지 못함'); return; } const cpD = n => { const f = path.join(OUT, 'save_' + n + '.json'); fs.copyFileSync(pre, f); return f; };
      D = await run('D_p40', 'idle', 40, SEED + 3, cpD('D'), 2.6, { PM_MK: 'nat', PM_MARG: 'FT0007', PM_MORD: 'B', PM_MNAME: 'ft7' }); const m1 = rd(path.join(D.dir, 'msit_ft7.json'));
      if (!m1 || !m1['겹친 때 걸려 있던 안내']) { say('FT0007이 저절로는 월말 앞에 걸리지 않음 → 대사 뒤의 상태를 넣어 다시(시험에서만)'); D = await run('D_p40_put', 'idle', 40, SEED + 4, cpD('D2'), 2.6, { PM_MK: 'sit', PM_MARG: 'FT0007:[data-pop="fac"]', PM_MORD: 'B', PM_MNAME: 'ft7' }); D.put = 1; } })();
    B = await pB; await pCD; }
  // ── 표 ──
  const fA = fin(A), fB = fin(B), p4 = f => f.p4 ? `${f.p4['돌아온 사람이 로비에 보인 건(사람)']}건(원정 ${f.p4['그 원정 수']} · 도구가 센 끝난 원정 ${f.p4['끝난 원정 수']}) · 열린 미니뷰가 그리던 것 ${(f.p4['그 가운데 미니뷰가 열려 그 원정을 그리던 건(사람 · 원정)'] || [0, 0]).join('사람 · 원정 ')} · 가장 길게 ${f.p4['가장 길게(초)']}초` : '—';
  const tr = sp => { const t = B ? rd(path.join(B.dir, 'trace_' + sp + 'x.sum.json')) : null; if (!t) return '돌려 보지 못함'; const v = t['다리가 화면에 처음 보이는 때'] || {}, lg = v['규칙의 시작(t0)보다 늦음(박자) 가운데 · 가장 작은 · 가장 큰']; return `다리 ${v.n} · 늦음 ${lg ? lg[0] + '박자(' + lg[1] + ' ~ ' + lg[2] + ')' : '—'} · 30px 넘게 뜀 ${v['처음 보일 때 30px 넘게 뜀']} · 건너뛴 다리 ${v['이미 끝난 채 보임(걷는 모습 없이 건너뜀)']} · ${t.sec}초 잼`; };
  const pt = r => { if (!r || !r.log) return '돌려 보지 못함'; const e = r.log.ev.filter(x => x.k === 'ptime' && x.what === '점수 안내가 끝남'); return e.length ? e.map(x => x['안내 동안 흐른 박자'] + '박자(' + x.sec + '초)').join(' · ') : '안내가 끝까지 가지 않음(또는 걸리지 않음)'; };
  const p39 = (() => { if (!A || !A.log) return '돌려 보지 못함'; const e = A.log.ev.filter(x => x.k === 'ptime' && x.what === '점수 안내 가운데 불러온 뒤 20초').pop(); return e ? (e['안내가 다시 걸렸나'] ? '다시 걸림' : '다시 걸리지 않음') + ' · 시간 ' + (e.state && e.state.pause ? '선 채' : '흐름') : '그 때를 맞추지 못함(대사 중 저장이 안 일어남)'; })();
  const ms = D ? rd(path.join(D.dir, 'msit_ft7.json')) : null, yn = v => v === true ? '예' : v === false ? '아니오' : '—', p40 = !ms ? '돌려 보지 못함' : !ms['겹친 때 걸려 있던 안내'] ? '안내가 걸리지 않아 겹치지 않음' : `${D.put ? '(대사 뒤의 상태를 넣음) ' : '(저절로) '}결산이 덮개 밑에서 열림 ${yn(ms['결산이 덮개 밑에서 열림'])} · 닫기가 가려짐 ${yn(ms['닫기가 덮개에 가려짐'])} · 닫기로 닫힘 ${yn(ms['닫기를 누르면 닫힘'])} · Esc로 닫힘 ${yn(ms['Esc로 닫힘'])} · 따라 누르면 풀림 ${yn(!(ms['가리킨 곳을 따라 누른 뒤(열여섯 걸음까지) 덮개 · 안내'] || [1])[0])}`;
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
    ['그 밖의 BUG? 줄', col(A, other), col(B, other)]];
  const md = ['| 볼 것 | ㉮ 4배속 · 새 게임 → 튜토리얼 → ' + ENDW + '주 · 옮기는 손 | ㉯ 1배속 · 튜토리얼 끝의 저장 → ' + ENDW + '주 |', '| --- | --- | --- |'].concat(rows.map(r => '| ' + r.join(' | ') + ' |')).join('\n');
  fs.writeFileSync(path.join(OUT, 'all.md'), md + '\n'); fs.writeFileSync(path.join(OUT, 'all.json'), JSON.stringify({ url: URL, endw: ENDW, seed: SEED, min: +((Date.now() - T0) / 60000).toFixed(1), rows, runs: [A, B, C, D].filter(Boolean).map(r => ({ name: r.name, min: r.min, ok: !!r.log, bugs: bugsOf(r), errs: r.log ? (r.log.errs || []).length : null })) }, null, 1));
  console.log('\n' + md + '\n'); say('끝 — ' + path.join(OUT, 'all.md'));
})();
