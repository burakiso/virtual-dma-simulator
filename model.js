/*
 * model.js — Virtual DMA Simulator, calculation core
 *
 * Steady-state response of linear spring–dashpot models to a sinusoidal
 * strain  ε(t) = ε0 · sin(ωt).  All results here are CALCULATED from the
 * closed-form complex modulus E*(ω) = E'(ω) + i E''(ω).
 *
 * Units used throughout:  modulus [MPa], time [s], frequency [Hz],
 * strain [-] (dimensionless, e.g. 0.005 = 0.5 %), energy density [MJ/m³]
 * (1 MPa × 1 strain = 1 MJ/m³).
 *
 * Works both in the browser (window.DMA) and in Node (require('./model.js')).
 */
(function (root) {
  'use strict';

  var MODELS = {
    maxwell: {
      name: 'Maxwell',
      description: 'Spring E1 in series with a dashpot (η = E1·τ). Behaves as a viscoelastic liquid.'
    },
    kelvin: {
      name: 'Kelvin–Voigt',
      description: 'Spring E1 in parallel with a dashpot (η = E1·τ). Behaves as a viscoelastic solid without a glassy limit.'
    },
    sls: {
      name: 'Standard linear solid (Zener)',
      description: 'Equilibrium spring E∞ in parallel with a Maxwell arm (spring E1 + dashpot η = E1·τ).'
    }
  };

  /**
   * Complex modulus of the selected model.
   * p = { model, Einf, E1, tau, f }
   * returns { Ep, Epp } in MPa
   */
  function complexModulus(p) {
    var w = 2 * Math.PI * p.f;
    var x = w * p.tau; // ωτ, the dimensionless frequency
    var Ep, Epp;
    switch (p.model) {
      case 'maxwell':
        Ep = p.E1 * x * x / (1 + x * x);
        Epp = p.E1 * x / (1 + x * x);
        break;
      case 'kelvin':
        Ep = p.E1;
        Epp = p.E1 * x; // = η·ω
        break;
      case 'sls':
        Ep = p.Einf + p.E1 * x * x / (1 + x * x);
        Epp = p.E1 * x / (1 + x * x);
        break;
      default:
        throw new Error('Unknown model: ' + p.model);
    }
    return { Ep: Ep, Epp: Epp };
  }

  /**
   * Full set of engineering indicators for one operating point.
   * p = { model, Einf, E1, tau, f, eps0 }
   */
  function analyze(p) {
    var m = complexModulus(p);
    var w = 2 * Math.PI * p.f;
    var x = w * p.tau;
    var Emag = Math.hypot(m.Ep, m.Epp);
    var delta = Math.atan2(m.Epp, m.Ep); // phase angle [rad], 0…π/2
    var sigma0 = Emag * p.eps0;          // stress amplitude [MPa]
    return {
      omega: w,
      wt: x,
      Ep: m.Ep,
      Epp: m.Epp,
      Emag: Emag,
      tanDelta: m.Epp / m.Ep,
      delta: delta,
      deltaDeg: delta * 180 / Math.PI,
      sigma0: sigma0,
      // Energy dissipated per cycle = area of the σ–ε ellipse  [MJ/m³]
      Wloss: Math.PI * p.eps0 * p.eps0 * m.Epp,
      // Peak elastic energy stored during a cycle               [MJ/m³]
      Wstored: 0.5 * p.eps0 * p.eps0 * m.Ep,
      regime: regime(p, x)
    };
  }

  function regime(p, x) {
    var model = p.model;
    if (model === 'maxwell') {
      if (x < 0.1) return 'Liquid-like: dashpot flows, almost no stored energy';
      if (x > 10) return 'Solid-like: dashpot locked, spring carries the load';
      return 'Transition: high energy dissipation';
    }
    if (model === 'kelvin') {
      if (x < 0.1) return 'Spring-dominated: nearly elastic response';
      if (x > 10) return 'Dashpot-dominated: stress leads strain by almost 90°';
      return 'Mixed spring/dashpot response';
    }
    // SLS: the transition is centred between the tan δ peak and the E'' peak
    var xTan = Math.sqrt(p.Einf / (p.Einf + p.E1));
    if (x < xTan / 10) return 'Rubbery (relaxed): only E∞ carries the load';
    if (x > 10) return 'Glassy (unrelaxed): dashpot locked, E∞ + E1 act together';
    return 'Transition: chains partly keep up, high energy loss';
  }

  /** Strain, stress and the internal split of the arm at time t [s]. */
  function timeState(p, a, t) {
    var wt = a.omega * t;
    var eps = p.eps0 * Math.sin(wt);
    var sigma = p.eps0 * (a.Ep * Math.sin(wt) + a.Epp * Math.cos(wt));
    var split = armSplit(p, a, wt);
    return { eps: eps, sigma: sigma, epsSpring: split.spring, epsDashpot: split.dashpot };
  }

  /**
   * How the total strain divides between the spring and the dashpot of the
   * viscous arm (used only to animate the schematic, but computed exactly).
   * Maxwell / SLS arm: ε_spring = iωτ/(1+iωτ)·ε ,  ε_dashpot = 1/(1+iωτ)·ε
   * Kelvin–Voigt: both elements see the full strain.
   */
  function armSplit(p, a, phase) {
    if (p.model === 'kelvin') {
      var e = p.eps0 * Math.sin(phase);
      return { spring: e, dashpot: e };
    }
    var x = a.wt;
    // ε_d amplitude/phase: 1/(1+ix) = (1 - ix)/(1+x²)
    var dAmp = 1 / Math.sqrt(1 + x * x);
    var dPh = -Math.atan(x);
    // ε_s = ε - ε_d
    var eps = p.eps0 * Math.sin(phase);
    var ed = p.eps0 * dAmp * Math.sin(phase + dPh);
    return { spring: eps - ed, dashpot: ed };
  }

  /** Frequency sweep on a log grid. Returns arrays. */
  function sweep(p, fMin, fMax, n) {
    var out = { f: [], Ep: [], Epp: [], tanDelta: [] };
    var l0 = Math.log10(fMin), l1 = Math.log10(fMax);
    for (var i = 0; i < n; i++) {
      var f = Math.pow(10, l0 + (l1 - l0) * i / (n - 1));
      var m = complexModulus(Object.assign({}, p, { f: f }));
      out.f.push(f);
      out.Ep.push(m.Ep);
      out.Epp.push(m.Epp);
      out.tanDelta.push(m.Epp / m.Ep);
    }
    return out;
  }

  /** Analytic peak locations (frequency in Hz), null when no peak exists. */
  function peaks(p) {
    var r = { lossModulus: null, tanDelta: null };
    if (p.model === 'maxwell' || p.model === 'sls') {
      r.lossModulus = 1 / (2 * Math.PI * p.tau);                 // ωτ = 1
    }
    if (p.model === 'sls') {
      r.tanDelta = Math.sqrt(p.Einf / (p.Einf + p.E1)) / (2 * Math.PI * p.tau); // ωτ = √(E∞/(E∞+E1))
    }
    return r;
  }

  /**
   * Independent check: integrate the model's differential equation in time
   * (RK4) until steady state and extract E' and E'' by Fourier projection.
   *   SLS / Maxwell:  σ = E∞ ε + σa,   dσa/dt = E1 dε/dt − σa/τ
   *   Kelvin–Voigt:   σ = E1 ε + E1 τ dε/dt
   */
  function timeIntegrate(p, cycles, stepsPerCycle) {
    // Run long enough for the start-up transient (decays like e^(−t/τ)) to vanish
    cycles = Math.max(cycles || 40, Math.ceil(15 * p.tau * p.f));
    stepsPerCycle = stepsPerCycle || 2000;
    var w = 2 * Math.PI * p.f, T = 1 / p.f, h = T / stepsPerCycle;
    var Einf = p.model === 'sls' ? p.Einf : 0;
    var epsDot = function (t) { return p.eps0 * w * Math.cos(w * t); };
    var sa = 0, t = 0, sIn = 0, sOut = 0;
    var N = cycles * stepsPerCycle;
    var f = function (tt, s) { return p.E1 * epsDot(tt) - s / p.tau; };
    for (var k = 0; k < N; k++) {
      var sigma;
      if (p.model === 'kelvin') {
        sigma = p.E1 * p.eps0 * Math.sin(w * t) + p.E1 * p.tau * epsDot(t);
      } else {
        sigma = Einf * p.eps0 * Math.sin(w * t) + sa;
        var k1 = f(t, sa), k2 = f(t + h / 2, sa + h * k1 / 2),
            k3 = f(t + h / 2, sa + h * k2 / 2), k4 = f(t + h, sa + h * k3);
        sa += h * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
      }
      // Project the last cycle onto sin and cos (rectangle rule over 1 period)
      if (k >= N - stepsPerCycle) {
        sIn += sigma * Math.sin(w * t) * h;
        sOut += sigma * Math.cos(w * t) * h;
      }
      t += h;
    }
    return { Ep: (2 / T) * sIn / p.eps0, Epp: (2 / T) * sOut / p.eps0 };
  }

  /*
   * Material presets.
   * A single-relaxation-time model cannot follow a real polymer over many
   * decades of frequency, so each preset is calibrated at ONE reference point
   * (fRef, room temperature): E∞, E1 and τ are chosen so that
   *   – E′(fRef) and tan δ(fRef) equal typical handbook-level values, and
   *   – the height of the tan δ peak is of typical DMA magnitude (≈0.15–2).
   * The values are order-of-magnitude illustrations, not datasheet data.
   * Away from fRef (roughly outside fRef/10 … 10·fRef) the trends are only
   * qualitative; the application warns about this.
   */
  var MATERIALS = [
    { id: 'pc', name: 'Polycarbonate (PC)', group: 'Glassy amorphous thermoplastic',
      model: 'sls', Einf: 154.5, E1: 2146, tau: 14.85, fRef: 1, target: { Ep: 2300, tanDelta: 0.01 },
      note: 'Well below its Tg (~150 °C): stiff, glassy, very little damping.' },
    { id: 'pmma', name: 'PMMA (acrylic)', group: 'Glassy amorphous thermoplastic',
      model: 'sls', Einf: 276.1, E1: 2736, tau: 2.408, fRef: 1, target: { Ep: 3000, tanDelta: 0.06 },
      note: 'Glassy (Tg ~105 °C) but with noticeable damping from secondary (β) motions.' },
    { id: 'pp', name: 'Polypropylene (PP)', group: 'Semicrystalline thermoplastic',
      model: 'sls', Einf: 1484, E1: 516.9, tau: 0.02861, fRef: 1, target: { Ep: 1500, tanDelta: 0.06 },
      note: 'Amorphous phase is above Tg (~0 °C); crystals keep the modulus high, so E∞ is large.' },
    { id: 'ldpe', name: 'Low-density polyethylene (LDPE)', group: 'Semicrystalline thermoplastic',
      model: 'sls', Einf: 245.9, E1: 157.5, tau: 0.02594, fRef: 1, target: { Ep: 250, tanDelta: 0.10 },
      note: 'Soft, flexible film material; low crystallinity gives a modest modulus.' },
    { id: 'nr', name: 'Natural rubber (NR)', group: 'Elastomer',
      model: 'sls', Einf: 2.0, E1: 33.88, tau: 4.697e-4, fRef: 1, target: { Ep: 2.0, tanDelta: 0.05 },
      note: 'Far above Tg (~−70 °C): soft and highly elastic, returns most of the energy.' },
    { id: 'iir', name: 'Butyl rubber (IIR)', group: 'Elastomer',
      model: 'sls', Einf: 3.925, E1: 34.30, tau: 7.441e-3, fRef: 1, target: { Ep: 4.0, tanDelta: 0.40 },
      note: 'Damping elastomer: slow chain motion gives high tan δ at room temperature.' },
    { id: 'tread', name: 'Tyre tread compound (conceptual)', group: 'Elastomer',
      model: 'sls', Einf: 7.976, E1: 38.51, tau: 2.647e-4, fRef: 15, target: { Ep: 8.0, tanDelta: 0.12 },
      note: 'Illustrative filled rubber, calibrated at 15 Hz (wheel rotation at ~100 km/h).' },
    { id: 'putty', name: 'Silly putty (conceptual)', group: 'Viscoelastic liquid',
      model: 'maxwell', Einf: 10, E1: 0.6, tau: 0.5, fRef: null, target: null,
      note: 'Maxwell liquid with τ ≈ 0.5 s: bounces when hit, flows when left alone. Approximate values.' }
  ];

  function material(id) {
    for (var i = 0; i < MATERIALS.length; i++) if (MATERIALS[i].id === id) return MATERIALS[i];
    return null;
  }

  /*
   * Use cases: two operating points (A and B) that tell an engineering story.
   * `check` states the expected physical outcome; tests/verify.js confirms it.
   */
  var USE_CASES = [
    { id: 'putty', title: 'Silly putty: bounce or flow?',
      A: { material: 'putty', f: 0.01, label: 'slow pull (0.01 Hz)' },
      B: { material: 'putty', f: 50, label: 'impact / bounce (50 Hz)' },
      look: 'Compare tan δ and E′ of A and B. The loops are normalised by σ₀ so their shapes can be compared: a near-circle means liquid-like, a thin line means solid-like.',
      normaliseLoops: true,
      physics: 'In a slow pull (ωτ ≪ 1) the dashpot has time to flow, so almost all energy is dissipated (tan δ ≫ 1) and the material behaves like a liquid. In an impact (ωτ ≫ 1) the dashpot cannot move and the spring carries the load, so the putty stores the energy and bounces back (tan δ ≪ 1). The same material changes from liquid-like to solid-like only because the time scale of loading changes.',
      validity: 'Conceptual Maxwell parameters; trend is physical, numbers are approximate.',
      check: function (a, b) { return a.tanDelta > 1 && b.tanDelta < 0.1 && b.Ep > 100 * a.Ep; } },
    { id: 'damping', title: 'Vibration pad: natural rubber vs. butyl rubber',
      A: { material: 'nr', f: 1, label: 'natural rubber, 1 Hz' },
      B: { material: 'iir', f: 1, label: 'butyl rubber, 1 Hz' },
      look: 'Compare the phase angle δ and the energy lost per cycle. Look at the loop areas.',
      physics: 'Both are soft rubbers with similar E′, but butyl has much slower chain dynamics at room temperature, so its stress leads the strain by a larger angle. The loop is fatter and about 16× more energy per cycle is turned into heat. That is why butyl is used for damping pads and engine mounts, while natural rubber is used where elastic rebound is wanted (springs, rubber bands).',
      validity: 'Both materials compared at their 1 Hz calibration point (valid comparison).',
      check: function (a, b) { return b.Wloss > 5 * a.Wloss && b.deltaDeg > a.deltaDeg; } },
    { id: 'stiffness', title: 'Stiff housing vs. flexible film: PC vs. LDPE',
      A: { material: 'pc', f: 1, label: 'polycarbonate, 1 Hz' },
      B: { material: 'ldpe', f: 1, label: 'LDPE, 1 Hz' },
      look: 'Compare E′ and the stress σ₀ needed to reach the same strain. Compare tan δ.',
      physics: 'PC is a glassy amorphous polymer far below its Tg: chain segments are frozen, so it is about 9× stiffer and almost purely elastic (δ ≈ 0.6°). LDPE has a rubbery amorphous phase held together by crystals, so it is much softer and damps more. This is why PC is chosen for rigid housings and helmets, and LDPE for films and squeeze bottles.',
      validity: 'Both materials compared at their 1 Hz calibration point (valid comparison).',
      check: function (a, b) { return a.Ep > 5 * b.Ep && b.tanDelta > a.tanDelta; } },
    { id: 'tyre', title: 'Tyre tread: rolling resistance vs. wet grip',
      A: { material: 'tread', f: 15, label: 'wheel rotation (15 Hz)' },
      B: { material: 'tread', f: 1000, label: 'road-texture deformation (1 kHz)' },
      look: 'Compare tan δ at the two frequencies.',
      physics: 'Each wheel rotation deforms the tread once (about 15 Hz at 100 km/h); energy lost there is rolling resistance, so low tan δ is wanted. Small road-surface asperities deform the tread at much higher frequencies, where energy dissipation produces grip, so high tan δ is wanted. A good tread compound has low tan δ at low frequency and high tan δ at high frequency, which the model reproduces.',
      validity: 'Conceptual compound. Real grip frequencies reach 10⁴–10⁶ Hz and the single-τ model exaggerates the frequency dependence; read the direction of the trade-off, not the numbers.',
      check: function (a, b) { return b.tanDelta > 3 * a.tanDelta; } }
  ];

  /** Full parameter set for one side (A or B) of a use case. */
  function useCasePoint(side, eps0) {
    var m = material(side.material);
    return { model: m.model, Einf: m.Einf, E1: m.E1, tau: m.tau, f: side.f, eps0: eps0, material: m.id };
  }

  var api = {
    MODELS: MODELS,
    MATERIALS: MATERIALS,
    USE_CASES: USE_CASES,
    material: material,
    useCasePoint: useCasePoint,
    complexModulus: complexModulus,
    analyze: analyze,
    timeState: timeState,
    sweep: sweep,
    peaks: peaks,
    timeIntegrate: timeIntegrate
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DMA = api;
})(typeof window !== 'undefined' ? window : this);
