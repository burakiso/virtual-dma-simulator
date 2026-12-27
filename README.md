# Virtual DMA Simulator

**ME455 – Manufacturing of Polymeric Structures · Fall 2026–2027 · Term Project 2.3**
**Group 2:** Hasan Burak Erbatur, Mardan Gulubayli

An interactive virtual dynamic mechanical analysis (DMA) laboratory. It shows how a polymer responds to a small sinusoidal strain, using spring–dashpot models (Maxwell, Kelvin–Voigt and the standard linear solid). The user changes the loading frequency, relaxation time and moduli, and the application updates the following:

- storage modulus **E′**, loss modulus **E″**, loss factor **tan δ**, phase angle **δ**, stress amplitude and energy dissipated per cycle
- an animated spring–dashpot schematic, driven by the calculated strain split between spring and dashpot
- time-domain strain and stress curves with the phase lag marked
- the σ–ε hysteresis loop, whose area is the dissipated energy
- a frequency sweep of E′, E″ and tan δ with the analytic peak locations marked
- a side-by-side comparison of two stored cases (A and B)
- **8 material presets** (PC, PMMA, PP, LDPE, natural rubber, butyl rubber, a tyre tread compound and silly putty)
- **4 engineering use cases** that load a ready-made A/B comparison with an explanation

![screenshot](docs/screenshot.png)

## Running the model

No installation or build step is needed.

1. Download or clone this repository.
2. Open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari), on a computer, tablet or phone. The file is self-contained and works offline, so it can also be opened on its own, without the rest of the folder.

Keyboard shortcuts: `Space` play/pause · `1`–`4` frequency presets · `A` / `B` store the current state as case A / B.

## Repository contents

| File | Purpose |
|---|---|
| `index.html` | Interactive application: user interface, plots and animation (contains an inlined copy of `model.js`) |
| `model.js` | Calculation core: complex modulus, indicators, frequency sweep, analytic peaks, RK4 time integration, material presets and use cases |
| `tests/verify.js` | Verification script for the calculation core |
| `tools/sweep.js` | Command-line frequency sweep that writes CSV |
| `tools/inline-model.js` | Copies `model.js` into `index.html`; run it after editing `model.js` |
| `data/example_sweep_sls.csv` | Precomputed sweep for the reference case below |

## Model

A sinusoidal strain ε(t) = ε₀ sin ωt (ω = 2πf) is imposed. At steady state the stress is

σ(t) = ε₀ [ E′(ω) sin ωt + E″(ω) cos ωt ] = σ₀ sin(ωt + δ),  tan δ = E″/E′.

With relaxation time τ = η/E₁ and x = ωτ:

| Model | Arrangement | E′(ω) | E″(ω) |
|---|---|---|---|
| Maxwell | spring E₁ in series with dashpot η | E₁x²/(1+x²) | E₁x/(1+x²) |
| Kelvin–Voigt | spring E₁ in parallel with dashpot η | E₁ | E₁x |
| Standard linear solid (Zener) | spring E∞ in parallel with a Maxwell arm (E₁, η) | E∞ + E₁x²/(1+x²) | E₁x/(1+x²) |

Derived quantities:

- energy dissipated per cycle W = π ε₀² E″ (area of the σ–ε ellipse)
- for the SLS, E″ peaks at ωτ = 1 with value E₁/2
- for the SLS, tan δ peaks at the lower frequency ωτ = √(E∞/(E∞+E₁))

Units: modulus in MPa, time in s, frequency in Hz, energy density in kJ/m³.

### Assumptions

- Linear viscoelasticity: small strain, superposition holds. Only the steady-state response is evaluated; start-up transients are excluded.
- A single relaxation time and isothermal conditions: no temperature dependence and no self-heating.
- Homogeneous uniaxial deformation. Specimen inertia and instrument compliance are neglected.
- Parameters are illustrative, not fitted to a specific commercial polymer. The default E∞ = 10 MPa and E∞ + E₁ = 1000 MPa give a rubbery/glassy modulus ratio of about 100, which is typical of amorphous polymers.

### Calculated vs. schematic content

All numbers, curves, the hysteresis loop and the frequency sweep are **calculated** from the closed-form expressions above. The spring–dashpot drawing is a **schematic**: element extensions follow the calculated spring/dashpot strain split, but displacements are exaggerated. Animation time is normalised by default (one cycle = 3 s on screen), and a readout under the drawing states the slow-motion or time-lapse factor (e.g. "3,000× slower than real time" at 1 kHz). A **Real time** option is available between 0.05 and 5 Hz; outside that range a ~60 fps screen would show stuttering or stroboscopic (frozen or reversed) motion, so the app falls back to normalised time and says so.

### Limitations

- Real polymers have a spectrum of relaxation times, so their transitions are much broader than the single-τ prediction. A generalised Maxwell (Prony series) model is needed for quantitative fitting.
- Temperature is not modelled. Real DMA usually sweeps temperature; time–temperature superposition (WLF/Arrhenius shift of τ) would be required to connect the two.
- Non-linear behaviour at large strain is not represented.
- The Maxwell model cannot describe a solid (E′ → 0 at low frequency), and the Kelvin–Voigt model has no glassy limit (E″ grows without bound). These limitations are shown in the application on purpose.

## Material presets

A model with a single relaxation time cannot follow a real polymer over many decades of frequency. Each preset is therefore **calibrated at one reference point**, at room temperature. E∞, E₁ and τ are chosen so that:

- E′ and tan δ at the reference frequency equal typical order-of-magnitude values for that polymer class
- the height of the tan δ peak is of typical DMA magnitude (about 0.15–2)

These are illustrative values, not datasheet data. When the frequency is moved more than 10× away from the reference point, the application shows a warning: the trend is still physical, but the numbers are no longer reliable.

| Preset | Model | E∞ [MPa] | E₁ [MPa] | τ [s] | Reference | E′ [MPa] | tan δ |
|---|---|---|---|---|---|---|---|
| Polycarbonate (PC) | SLS | 154.5 | 2146 | 14.85 | 1 Hz | 2300 | 0.01 |
| PMMA | SLS | 276.1 | 2736 | 2.408 | 1 Hz | 3000 | 0.06 |
| Polypropylene (PP) | SLS | 1484 | 516.9 | 0.02861 | 1 Hz | 1500 | 0.06 |
| LDPE | SLS | 245.9 | 157.5 | 0.02594 | 1 Hz | 250 | 0.10 |
| Natural rubber (NR) | SLS | 2.0 | 33.88 | 4.697×10⁻⁴ | 1 Hz | 2.0 | 0.05 |
| Butyl rubber (IIR) | SLS | 3.925 | 34.30 | 7.441×10⁻³ | 1 Hz | 4.0 | 0.40 |
| Tyre tread (conceptual) | SLS | 7.976 | 38.51 | 2.647×10⁻⁴ | 15 Hz | 8.0 | 0.12 |
| Silly putty (conceptual) | Maxwell | – | 0.6 | 0.5 | – | – | – |

The calibration itself shows a limitation of the single-τ model. With a realistic glassy/rubbery modulus ratio (~1000), the model predicts tan δ peaks of 10–16, while real polymers show about 1–2. The presets keep the peak realistic, so the effective E₁ of the elastomers is far below a true glassy modulus. Real polymers need a spectrum of relaxation times (Prony series) for this reason.

## Use cases

Each use case loads two operating points as case A and case B and shows a short explanation. `tests/verify.js` checks that the model actually produces the outcome each use case describes.

| Use case | A | B | What it shows |
|---|---|---|---|
| Silly putty: bounce or flow? | 0.01 Hz pull | 50 Hz impact | Same material is liquid-like (tan δ ≫ 1) or solid-like (tan δ ≪ 1) depending on loading time scale |
| Vibration pad: NR vs. butyl | NR, 1 Hz | butyl, 1 Hz | Butyl dissipates ~16× more energy per cycle, so it is used for damping mounts |
| Stiff housing vs. flexible film: PC vs. LDPE | PC, 1 Hz | LDPE, 1 Hz | Glassy PC is ~9× stiffer and nearly purely elastic |
| Tyre tread: rolling vs. grip (conceptual) | 15 Hz | 1 kHz | Low tan δ at wheel-rotation frequency (low rolling resistance), high tan δ at road-texture frequency (grip) |

## Software dependencies

- **To run the application:** a modern web browser only. There are no external libraries and no internet connection is required.
- **To run the verification and CSV tools (optional):** [Node.js](https://nodejs.org) 16 or newer. No npm packages are needed.

## Reproducing one example

**Reference case:** standard linear solid with E∞ = 10 MPa, E₁ = 990 MPa, τ = 0.01 s and ε₀ = 0.5 %. These are the application's default values (**Reset** button).

1. Open `index.html` and make sure **SLS** is selected.
2. Press preset **1 · Slow (rubbery)**, then **Store as case A**.
3. Press preset **4 · Fast (glassy)**, then **Store as case B**.
4. Press preset **3 · E″ peak, ωτ = 1**.

The comparison table should show:

| Quantity | Case A (slow) | Case B (fast) | Current (ωτ = 1) |
|---|---|---|---|
| f [Hz] | 0.016 | 1000 | 15.92 |
| ωτ | 0.001 | 62.83 | 1.00 |
| E′ [MPa] | 10.00 | 999.7 | 505.0 |
| E″ [MPa] | 0.990 | 15.75 | 495.0 |
| tan δ | 0.099 | 0.016 | 0.980 |
| δ [°] | 5.7 | 0.9 | 44.4 |
| Energy lost per cycle [kJ/m³] | 0.078 | 1.24 | 38.88 |

**Physical interpretation:** At low frequency the dashpot relaxes in every cycle, so only E∞ carries load (rubbery plateau). At high frequency the dashpot cannot move, so E∞ + E₁ act together (glassy plateau). In both limits very little energy is dissipated. Near ωτ = 1 the chains only partly keep up with the loading, so E″ and the hysteresis loop area reach their maximum.

The same sweep can be produced from the command line:

```bash
node tools/sweep.js sls 10 990 0.01 0.01 10000 61 > data/example_sweep_sls.csv
```

## Verification

```bash
node tests/verify.js
```

The script runs 48 checks, all of which pass:

- the rubbery and glassy plateaus are reached
- E″ peaks at ωτ = 1 with value E₁/2
- the tan δ peak found by a numerical sweep matches the analytic location √(E∞/(E∞+E₁))
- the numerically integrated σ–ε loop area equals π ε₀² E″
- for all three models, the closed-form E′ and E″ agree with a direct fourth-order Runge–Kutta integration of the model's differential equation (relative error below 10⁻⁹)
- every material preset reproduces its calibration targets (E′ and tan δ within 1 %)
- every use case produces the physical outcome it describes
- the calculation core inlined in `index.html` is identical to `model.js`


## References

- J. D. Ferry, *Viscoelastic Properties of Polymers*, 3rd ed., Wiley, 1980.
- K. P. Menard, N. R. Menard, *Dynamic Mechanical Analysis: A Practical Introduction*, 3rd ed., CRC Press, 2020.
- T. A. Osswald, G. Menges, *Materials Science of Polymers for Engineers*, 3rd ed., Hanser, 2012.
