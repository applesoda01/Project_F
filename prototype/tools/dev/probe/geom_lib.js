// dumps descendants of given selectors relative to a root
module.exports = async (p, root, sels) => p.evaluate(([root, sels]) => { const r0 = document.querySelector(root); if (!r0) return null; const o = r0.getBoundingClientRect(); const R = e => { const r = e.getBoundingClientRect(); return [+(r.left - o.left).toFixed(1), +(r.top - o.top).toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)]; };
  const out = {}; for (const s of sels) out[s] = [...r0.querySelectorAll(s)].slice(0, 6).map(R); return out; }, [root, sels]);
