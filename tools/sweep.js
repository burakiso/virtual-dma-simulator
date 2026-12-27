/*
 * Command-line frequency sweep → CSV.
 *
 *   node tools/sweep.js [model] [Einf_MPa] [E1_MPa] [tau_s] [fmin_Hz] [fmax_Hz] [points]
 *
 * Example (the reference case in the README):
 *   node tools/sweep.js sls 10 990 0.01 0.01 10000 61 > data/example_sweep_sls.csv
 */
const DMA = require('../model.js');

const [model = 'sls', Einf = '10', E1 = '990', tau = '0.01',
       fmin = '0.01', fmax = '10000', n = '61'] = process.argv.slice(2);

const p = { model, Einf: +Einf, E1: +E1, tau: +tau };
const s = DMA.sweep(p, +fmin, +fmax, +n);

console.log(`# Virtual DMA Simulator sweep | model=${model} Einf=${Einf} MPa E1=${E1} MPa tau=${tau} s`);
console.log('f_Hz,omega_tau,E_storage_MPa,E_loss_MPa,tan_delta,phase_deg');
s.f.forEach((f, i) => {
  const wt = 2 * Math.PI * f * p.tau;
  const ph = Math.atan2(s.Epp[i], s.Ep[i]) * 180 / Math.PI;
  console.log([f, wt, s.Ep[i], s.Epp[i], s.tanDelta[i], ph].map(v => +v.toPrecision(6)).join(','));
});
