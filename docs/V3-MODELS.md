# V3 modelling notes

Use the [V2 model specification](MODEL.md) for the inherited linear solver, reference directions, graphs, original meter, protection and constant-resistance lighting. V3 extends that implementation in place.

## Resistance

The editor stores Ω. Unit changes shift decimal exponents and preserve the electrical value. Numerical entry accepts 0.01 Ω through 10⁹ Ω. The logarithmic slider reports four significant digits with nearby preferred values. Enter a number for finer resolution. Exact band representability is checked using the shortest round-trip decimal digits of the stored JavaScript number. The four-band minimum with a nonzero leading digit and silver multiplier is 0.1 Ω. Five bands start at 1 Ω. Smaller or over-precision values remain in the solver with no false stripes. Nearest-value changes require a button press.

An integer hash of the scene seed and part ID sets the optional deviation. The result persists. Manual resistance spans extend to 2 GΩ. Meter prefixes include µA and nA. In real voltage mode 10 MΩ still loads high-impedance networks. The virtual ohmmeter uses a mathematical 1 mA test without imposing a physical compliance limit. The equivalent tool temporarily excludes the selected meter, reduces parallel and unbranched series elements and reports the nodal result for a bridge.

## Ratings, heat and failures

For an enabled ohmic nameplate R = Vᵣ²/Pᵣ. A calibrated filament reaches its nominal hot resistance at 1825 °C. Linear coefficient 0.0045 K⁻¹, loss coefficient Pᵣ/1800 and heat capacity 0.5 times that coefficient set a stable rated point. The legacy filament retains its original constants. The optional damage rate in s⁻¹ is max(0,s−1)²/8, with s = P/Pᵣ for the teaching lamp and s = (T−25)/1800 for the filament. Subthreshold stress decays with a 4 s time constant. The threshold timestamp is interpolated within the last step. Topology changes at that step boundary. The contact stays open until replacement.

The heater uses the exponential solution with fixed C and constant resistivity. Zero cooling gives ΔT = PΔt/C. Copper and nichrome use 1.72 × 10⁻⁸ and 1.00 × 10⁻⁶ Ω m at 20 °C, rounded teaching values drawn from the [OpenStax college physics tables](https://openstax.org/books/college-physics-2e/pages/20-3-resistance-and-resistivity) and [university physics tables](https://openstax.org/books/university-physics-volume-2/pages/9-3-resistance-and-resistivity). Area uses mm² and length uses metres. The thermal map is false colour. All clip values in src/materials.ts describe particular illustrative two-contact specimens. Liquid cells use a fixed effective resistance and omit electrode chemistry.

The delayed fuse and breaker integrate (|I|/rating − 1)² above rating, or 30 s⁻¹ from five times rated current. The accumulator clears below threshold. A separate fuse-link temperature proxy uses normalized squared current capped at 200, C = 0.05 and k = 0.02. It does not add hidden series impedance. Default V2 fuses and meter fuses keep the 0.2 s rule. Ideal-source contradictions block damage on the invalid island. A piecewise-linear LED iterates conducting and blocking branches. No avalanche breakdown or semiconductor heating is modelled.

## Fields and mechanisms

The map uses 20 world units per cm. Wire cross-sections follow signed conventional current. The permanent field approximates a paired set of opposite faces with offsets matching the two shapes. Each face contributes a signed displacement scaled by 2500 × strength / (distance² + 400)^(3/2). The two faces form one bounded, qualitative magnet. The central solenoid approximation is used within 22 world units of centre. Exterior coil contours use the softened paired-face model. The optional Earth field adds 20 µT upward. Compass easing is illustrative. Attraction and clip counts are qualitative.

The bell follows a first-order magnetic pull toward min(1, |I|/0.4 A) with 55 ms time constant. The armature opens at 0.75, closes below 0.22 and can switch once per step. The motor has kₑ = kₜ = 0.05 in SI units, J = 0.002 kg m² and viscous coefficient 0.0002 N m s/rad. The load opposes rotation and cannot start a stopped shaft. Shaft power is opposing torque times speed magnitude. Winding heat tracks I²R separately. There is no inductive switching transient.

Finite cells use a constant emf until delivered ampere-hours reach capacity. Reverse charge is flagged and never credited. A series pack shares discharge current and per-cell capacity. The cost projection multiplies present power by hypothetical hours. It assumes unchanged operation, with no prediction of future depletion or failure. The accumulated reading uses simulation time.
