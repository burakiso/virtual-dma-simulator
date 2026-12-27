/*
 * Verification of the calculation core.  Run:  node tests/verify.js
 *
 * 1. Limiting behaviour (rubbery / glassy plateaus).
 * 2. Analytic peak locations of E'' and tan δ.
 * 3. Energy per cycle equals the numerically integrated σ–ε loop area.
 * 4. Closed-form E', E'' agree with a direct time integration (RK4) of the
 *    model's differential equation.
 */
const DMA = require('../model.js');

let pass = 0, fail = 0;
function check(name, got, want, relTol) {
  const err = Math.abs(got - want) / Math.max(Math.abs(want), 1e-12);
  const ok = err <= relTol;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(58)} got ${fmt(got)}  expected ${fmt(want)}  (rel. err ${err.toExponential(1)})`);
  ok ? pass++ : fail++;
}
const fmt = v => (Math.abs(v) >= 1e4 || Math.abs(v) < 1e-3) ? v.toExponential(4) : v.toFixed(4);

const base = { model: 'sls', Einf: 10, E1: 990, tau: 0.01, eps0: 0.005 };
const fAt = wt => wt / (2 * Math.PI * base.tau);

console.log('\n1) Limits of the standard linear solid');
check("SLS E' at ωτ = 1e-4 → E∞ (rubbery plateau)", DMA.analyze({ ...base, f: fAt(1e-4) }).Ep, base.Einf, 1e-4);
check("SLS E' at ωτ = 1e4 → E∞ + E1 (glassy plateau)", DMA.analyze({ ...base, f: fAt(1e4) }).Ep, base.Einf + base.E1, 1e-4);
check("SLS E'' at ωτ = 1 equals E1/2", DMA.analyze({ ...base, f: fAt(1) }).Epp, base.E1 / 2, 1e-12);
check("Maxwell E' at ωτ = 1e-4 ≈ E1·(ωτ)² → 0 (liquid)", DMA.analyze({ ...base, model: 'maxwell', f: fAt(1e-4) }).Ep, base.E1 * 1e-8, 1e-6);
check("Kelvin–Voigt tan δ equals ωτ", DMA.analyze({ ...base, model: 'kelvin', f: fAt(3) }).tanDelta, 3, 1e-12);

console.log('\n2) Peak locations (dense numerical sweep vs. analytic formula)');
function numericPeak(p, key) {
  const s = DMA.sweep(p, 1e-3, 1e5, 40001);
  let iMax = 0;
  s[key].forEach((v, i) => { if (v > s[key][iMax]) iMax = i; });
  return s.f[iMax];
}
const pk = DMA.peaks(base);
check("SLS E'' peak frequency  [Hz]  (ωτ = 1)", numericPeak(base, 'Epp'), pk.lossModulus, 1e-3);
check("SLS tan δ peak frequency [Hz]  (ωτ = √(E∞/(E∞+E1)))", numericPeak(base, 'tanDelta'), pk.tanDelta, 1e-3);
check("SLS tan δ peak lies BELOW the E'' peak (ratio)", pk.tanDelta / pk.lossModulus, Math.sqrt(base.Einf / (base.Einf + base.E1)), 1e-12);

console.log('\n3) Energy dissipated per cycle = σ–ε loop area');
for (const wt of [0.1, 1, 10]) {
  const p = { ...base, f: fAt(wt) };
  const a = DMA.analyze(p);
  const N = 20000, T = 1 / p.f;
  let area = 0, prev = DMA.timeState(p, a, 0);
  for (let i = 1; i <= N; i++) {
    const s = DMA.timeState(p, a, i * T / N);
    area += 0.5 * (s.sigma + prev.sigma) * (s.eps - prev.eps); // ∮ σ dε
    prev = s;
  }
  check(`Loop area vs. π·ε0²·E''   at ωτ = ${wt}`, area, a.Wloss, 1e-6);
}

console.log('\n4) Closed form vs. RK4 time integration of the differential equation');
for (const model of ['sls', 'maxwell', 'kelvin']) {
  for (const wt of [0.2, 1, 5]) {
    const p = { ...base, model, f: fAt(wt) };
    const exact = DMA.analyze(p);
    const num = DMA.timeIntegrate(p);
    check(`${model.padEnd(7)} E'  at ωτ = ${wt}`, num.Ep, exact.Ep, 2e-3);
    check(`${model.padEnd(7)} E'' at ωτ = ${wt}`, num.Epp, exact.Epp, 2e-3);
  }
}

console.log('\n5) Material presets reproduce their calibration targets');
for (const m of DMA.MATERIALS) {
  if (!m.target) continue;
  const a = DMA.analyze({ ...m, f: m.fRef, eps0: 0.005 });
  check(`${m.name}: E' at ${m.fRef} Hz [MPa]`, a.Ep, m.target.Ep, 0.01);
  check(`${m.name}: tan δ at ${m.fRef} Hz`, a.tanDelta, m.target.tanDelta, 0.01);
}

console.log('\n6) Use cases show the physical outcome they claim');
for (const u of DMA.USE_CASES) {
  const a = DMA.analyze(DMA.useCasePoint(u.A, 0.005)), b = DMA.analyze(DMA.useCasePoint(u.B, 0.005));
  const ok = u.check(a, b);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${u.title.padEnd(58)} A: tan δ ${fmt(a.tanDelta)}, E' ${fmt(a.Ep)}  B: tan δ ${fmt(b.tanDelta)}, E' ${fmt(b.Ep)}`);
  ok ? pass++ : fail++;
}

console.log('\n7) index.html runs the same calculation core as model.js');
{
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const m = html.match(/<script id="dma-model">\n([\s\S]*?)\n<\/script>/);
  const src = fs.readFileSync(path.join(__dirname, '..', 'model.js'), 'utf8').trim();
  const same = !!m && m[1] === src;
  console.log(`${same ? 'PASS' : 'FAIL'}  Inlined model in index.html is identical to model.js` +
              (same ? '' : '   → run: node tools/inline-model.js'));
  same ? pass++ : fail++;
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
