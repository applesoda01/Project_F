/* 시안 꾸밈: 책의 책갈피 · 오각형 그래프 (개선 2026-12-18) */
(function () {
  var CH = [['의뢰', '#8e2f3a'], ['리퀘스트', '#2f7f7a'], ['모험가', '#b38a26'], ['시설', '#566d84'], ['음식', '#b0612e'], ['경영', '#66763a']];
  document.querySelectorAll('.bk[data-ch]').forEach(function (b) {
    var ch = b.dataset.ch, subs = (b.dataset.subs || '').split(',').filter(Boolean), on = b.dataset.sub;
    var h = '<div class="tabs">' + CH.map(function (c) { return '<span class="' + (c[0] === ch ? 'on' : '') + '" style="--bm:' + c[1] + '">' + c[0] + '</span>'; }).join('') + '</div><div class="rb">닫기</div>';
    if (subs.length) h += '<div class="subs">' + subs.map(function (s) { var nw = s[0] === '*', n = nw ? s.slice(1) : s; return '<span class="' + (n === on ? 'on' : '') + (nw ? ' nw' : '') + '">' + n + '</span>'; }).join('') + '</div>';
    b.insertAdjacentHTML('afterbegin', h);
  });
  var COL = ['#c0453a', '#3d8b4a', '#3a6fb0', '#8a5ab0', '#c98a2e'], NM = ['힘', '민첩', '지력', '정신', '기교'];
  function xy(i, r, cx, cy) { var a = -Math.PI / 2 + i * 2 * Math.PI / 5; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function poly(vals, max, cx, cy, R) { return vals.map(function (v, i) { var p = xy(i, R * Math.min(1.22, v / max), cx, cy); return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  document.querySelectorAll('svg.rad').forEach(function (s) {
    var d = s.dataset, max = +d.max || 100, lab = d.lab !== '0', W = lab ? 268 : 164, H = lab ? 204 : 156, cx = W / 2, cy = lab ? 108 : 84, R = lab ? 68 : 74;
    var num = function (k) { return d[k] ? d[k].split(',').map(Number) : null; }, h = '';
    s.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    for (var k = 4; k >= 1; k--) h += '<polygon points="' + poly([1, 1, 1, 1, 1].map(function () { return max * k / 4; }), max, cx, cy, R) + '" fill="' + (k === 4 ? '#fffaf0' : 'none') + '" stroke="#cdb994" stroke-width="' + (k === 4 ? 1.2 : .7) + '"/>';
    for (var i = 0; i < 5; i++) { var e = xy(i, R, cx, cy); h += '<line x1="' + cx + '" y1="' + cy + '" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '" stroke="#cdb994" stroke-width=".7"/>'; }
    var p = num('p'), b = num('b'), w = num('w'), v = num('v'), g = num('g'), dl = d.d ? d.d.split(',') : null, hi = d.hi != null && d.hi !== '' ? +d.hi : -1;
    if (hi >= 0) { var he = xy(hi, R * 1.06, cx, cy); h += '<line x1="' + cx + '" y1="' + cy + '" x2="' + he[0].toFixed(1) + '" y2="' + he[1].toFixed(1) + '" stroke="#a33343" stroke-width="2" stroke-dasharray="3 3"/><circle cx="' + he[0].toFixed(1) + '" cy="' + he[1].toFixed(1) + '" r="4.2" fill="none" stroke="#a33343" stroke-width="1.6"/>'; }
    if (p) h += '<polygon points="' + poly(p, max, cx, cy, R) + '" fill="rgba(201,150,62,.13)" stroke="#8a6f4f" stroke-width="1.3" stroke-dasharray="4 3"/>';
    if (w) h += '<polygon points="' + poly(w, max, cx, cy, R) + '" fill="none" stroke="#a33343" stroke-width="1.5" stroke-dasharray="2 3"/>';
    if (g) h += '<polygon points="' + poly(g, max, cx, cy, R) + '" fill="rgba(224,178,58,.28)" stroke="#d09a1c" stroke-width="1.6"/>';
    if (v) { h += '<polygon points="' + poly(v, max, cx, cy, R) + '" fill="rgba(168,64,28,.30)" stroke="#a8401c" stroke-width="2" stroke-linejoin="round"/>';
      if (b) h += '<polygon points="' + poly(b, max, cx, cy, R) + '" fill="none" stroke="#2f2218" stroke-width="1.7" stroke-dasharray="5 3" stroke-linejoin="round"/>';
      v.forEach(function (x, i) { var q = xy(i, R * Math.min(1.22, x / max), cx, cy); h += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="2.6" fill="' + COL[i] + '" stroke="#fffaf0" stroke-width="1"/>'; }); }
    if (lab) { var show = d.show ? d.show.split(',') : (v || []); var sfx = d.sfx || '', pre = d.pre || '';
      for (var j = 0; j < 5; j++) { var t = xy(j, R + (j === 0 ? 13 : 19), cx, cy), an = j === 0 ? 'middle' : j < 3 ? 'start' : 'end', dx = j === 0 ? 0 : j < 3 ? -6 : 6;
        h += '<text x="' + (t[0] + dx).toFixed(1) + '" y="' + (t[1] + (j === 0 ? -6 : 0)).toFixed(1) + '" text-anchor="' + an + '" font-size="11.5" font-weight="700" fill="' + COL[j] + '">' + NM[j] + (show.length ? '<tspan fill="#3b2a1e" dx="4">' + pre + show[j] + sfx + '</tspan>' : '') + '</text>';
        if (dl) { var z = +dl[j] === 0; h += '<text x="' + (t[0] + dx).toFixed(1) + '" y="' + (t[1] + (j === 0 ? -6 : 0) + (j === 0 ? 0 : 13)).toFixed(1) + '" text-anchor="' + (j === 0 ? 'start' : an) + '" ' + (j === 0 ? 'dx="26" ' : '') + 'font-size="11" font-weight="700" fill="' + (z ? '#9a8f80' : '#3f7a2c') + '">' + (z ? '±0' : '+' + dl[j]) + '</text>'; } } }
    s.innerHTML = h;
  });
  /* 성장세 아이콘: <i class="gi" data-g="5|4|3|2|1"> 급성장 · 빠름 · 성장 · 더딤 · 정체 */
  var GI = {
    5: '<g fill="none" stroke="#2a6420" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5L8 2L13 5.5"/><path d="M3 10L8 6.5L13 10"/><path d="M3 14.5L8 11L13 14.5"/></g>',
    4: '<g fill="none" stroke="#3f7a2c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5L8 4L13 7.5"/><path d="M3 12.5L8 9L13 12.5"/></g>',
    3: '<g fill="none" stroke="#6b8a3c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10L8 6L13 10"/></g>',
    2: '<g fill="none" stroke="#b07a1e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2.2 2.2"><path d="M3 10L8 6L13 10"/></g>',
    1: '<path d="M3.5 8H12.5" fill="none" stroke="#9a8f80" stroke-width="2.5" stroke-linecap="round"/>'
  };
  document.querySelectorAll('i.gi').forEach(function (e) { e.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true">' + (GI[e.dataset.g] || '') + '</svg>'; });
})();
