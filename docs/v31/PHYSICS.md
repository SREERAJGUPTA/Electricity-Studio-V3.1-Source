# V3.1 electrical and thermal models

The original [DC reference](../MODEL.md) and [V3 models](../V3-MODELS.md) still describe the legacy apparatus. This note covers the V3.1 extensions. The advanced supply, melting link and temperature models are exclusively for virtual experiments. These illustrative parameters cannot specify protection for real equipment.

## Sources and sign conventions

The adjustable supply stores a nonnegative magnitude and a single polarity flag. Positive voltage means V(A) − V(B) is positive. Positive current enters A. A source delivering power has negative absorbed power. Its output scope reverses the sign of current and power so they read positive into a resistive load. DC settings cover 0 to 24 V in classroom mode and −1000 to +1000 V in advanced mode. AC amplitude is 0 to 1000 V RMS and frequency is 0.1 to 1000 Hz. The existing regulated current source retains its current target and compliance voltage.

For an AC source with orientation s = ±1 and phase φ in radians,

- v(t) = s √2 Vᵣₘₛ sin(φ + 2πft)
- Vₚ = √2 Vᵣₘₛ and Vₚₚ = 2 Vₚ
- For a resistor, i(t) = v(t)/R and p(t) = i(t)²R.

Each simulation interval advances the stored phase in degrees. Changing frequency leaves the current phase intact. Pausing preserves phase, and explicit scrubbing selects a new phase. At 12 V RMS across 6 Ω, voltage peaks at 16.97056 V, spans 33.94113 V and drives 2 A RMS. The mean power is 24 W. At 50 Hz, current changes sign every 10 ms and power repeats every 10 ms. See [OpenStax on AC power](https://openstax.org/books/university-physics-volume-2/pages/15-4-power-in-an-ac-circuit).

## Solving and measurements

The network solver uses modified nodal analysis with a separate reference for each connected island. A topology cache compares pin identifiers, ordered endpoints, branch identities and stamp types. Its four entries cover repeated topology states such as an LED conducting or blocking. Partial-pivot LU factors are reused only when every matrix coefficient matches. Each result is checked against the original rows, with a residual limit of 10⁻¹⁰ + 10⁻⁹ times the sum of absolute terms including the right-hand side. Singular or incompatible islands report errors.

The current of an ideal lead comes from node balance when unique. Ideal loops with undetermined sharing retain indeterminate currents. Add physical resistance to resolve sharing. A numerical regression with a 1.72 µΩ lead in series with a 1 GΩ load exposed loss of precision in the subtraction of nearby node potentials. That subtraction gave 1.0327656 nA for a 1 V source. Finite impedances below 0.01 Ω now use an explicit current unknown with a voltage constraint. The fixture requires 1 nA within 1 pA and checks lead power as well.

At a fixed component state, the linear path solves for DC plus two orthogonal responses at each distinct frequency. Equal-frequency sources add coherently. AC-only RMS is derived directly from these responses so a small signal atop a large DC offset stays measurable. True RMS includes the DC component. A signed mean, instantaneous reading and both RMS modes are available for voltage and current. DC mean retains polarity, while RMS is nonnegative.

- The limited current meter retains its 10 A protection. Extended virtual mode permits readings to 200 kA or 2 kV and bypasses the current fuse. A manual range can still show OL. An already tripped meter requires repair.
- The virtual resistance ranges extend to 2 GΩ. Real voltage mode places 10 MΩ across the probes and real current mode includes the existing 0.05 Ω shunt.
- Open or floating readings and unsupported configurations retain diagnostics. The meter test stimulus for resistance remains independent of the active voltage source.
- The scope evaluates voltage, current and power at chosen time offsets with the current temperature, shaft velocity and contacts held fixed. It shows the response at that state. Future mechanical changes and failures can change the trace.

## Time resolution and limits

For a single frequency on a linear static circuit, the engine integrates the DC, fundamental and second-harmonic power terms over the actual simulation interval. This includes fractional cycles. For diodes and current regulators, cycle measurements use the conducting or blocking network at midpoint samples. The sample count doubles from 64 to at most 1024 until changes in power and RMS meet a 0.04% relative threshold plus 10⁻¹¹ absolute. The application warns if that limit is reached. For a static nonlinear circuit with one AC supply and no timed switching or limited ammeter, complete periods reuse those measurements. The remaining fraction is time-resolved.

Mechanical and temperature-dependent loads evolve in the time domain. The nominal maximum step is 1/240 s for evolving loads. Nonlinear and switching AC normally use at least 64 samples per cycle. Smooth fast sinusoidal forcing uses 12–64 with a separate local step limiter based on a 1% estimated change in temperature-dependent resistance. The simulation clock supplies the elapsed time regardless of the display refresh rate. DC teaching fuse events are located analytically. AC crossings use 34 bisection iterations within the integration interval. After opening a fuse, the remaining interval is solved on the changed network.

Multiple frequencies have long-time RMS for linear circuits. With nonlinear elements the displayed statistics cover one period of the lowest frequency. Widely separated or incommensurate inputs can require longer windows than this teaching model provides. Ordinary switches and legacy protection still follow the discrete simulation clock. Inductive transients, reactive components, arcs, semiconductor junction heating and mains phenomena are outside the model. No claim is made about real-time performance for every combination of high-frequency sources and large nonlinear circuits.

## Leads, resistors and thermal fuses

Ideal leads have zero power loss. A physical lead uses ρL/A with length in metres and cross-sectional area entered in mm². The geometry only follows the drawn path when explicitly linked. Lead and resistor heating use i²R. For the fixed resistor the reference is its nominal or selected tolerance value. The temperature coefficient α applies as R(T) = R₂₅ [1 + α(T − 25)]. The fixed resistor starts with α = 0. Lead resistivities are rounded teaching values treated as reference values at ambient temperature.

With constant power over one accepted step, C in J/K, cooling k in W/K and ambient 25 °C,

- T₁ = T₀ + [P/k − (T₀ − 25)] [1 − exp(−k Δt/C)] for k > 0.
- T₁ = T₀ + P Δt/C for k = 0.

The exponential update uses expm1 for short steps. Positive heating accumulates in joules. Opening the circuit stops energy input, while stored heat decays. An ordinary thermal map uses false colour. Large simulated temperatures extend beyond the valid material range of this linear teaching law.

For a teaching fuse the link resistance is finite. The thermal dose D in A²s obeys dD/dt = i² − λD. Temperature rise is D R_link / C. With positive cooling the rate λ = max(k/C, 1.01 I_rated² / D_melt) prevents a healthy continuous rated current from eventually melting the link. Explicit zero cooling isolates the short-pulse I²t experiment, with no heat loss and no sustained-load guarantee. At D = D_melt, a latched gap opens and the event stores time, pre-trip current, voltage and cause. At 4 A with 16 A²s and zero cooling, the link opens in exactly 1 s. A short pulse can survive and a cooled link can restart below the threshold. Replacement resets dose and temperature. Legacy fuses retain their earlier timing models. See the [Littelfuse Fuseology guide](https://m.littelfuse.com/~/media/electronics/product_catalogs/littelfuse_fuseology_selection_guide.pdf%20.pdf#page=8) for the distinction between pulse energy and real fuse selection.

## Reproduction

Run `npx tsx --test tests/physics31.test.ts` for the focused suite or `npm test` for all engine tests. The focused suite checks the voltage and current limits, sign conventions, 50 Hz waveform and 1 kHz frequency changes, AC ripple on DC, mixed-source superposition, finite leads and cooling, dose and parallel isolation, topology edits, nonlinear LED operation and the evolving-resistance model. It compares partial-cycle power against 24,000 independent time samples at each of three frequencies and three display rates. A second fixture compares 1 kHz LED energy and filament energy and temperature against 100,000 independent substeps within 0.1%.
