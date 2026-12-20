# Electricity Studio V3.1

## A five-minute tour

1. Start with the familiar open switch. Close the blade. Follow the arrows, then choose **Electron flow**. The markers travel in opposite directions. Visual speed uses a bounded logarithmic scale to keep small currents visible. The meter supplies the quantitative reading.
2. Open **Experiments and exports → Blank bench**. Click a tray tile, drag its picture, or focus it and press Enter. Continue placing parts. Tap two terminals to wire them. Click a component body or focus it and press Enter to inspect it. On phones drag the thumbnail and swipe the caption to scroll. Escape closes the sheet.
3. Select a resistor. Enter 990 Ω. Hold **+** and watch the units, bands and current. Undo once to restore 990 Ω. The numerical box accepts exponent notation. Select Ω, kΩ, MΩ or GΩ to rescale entry. Try 237 Ω in the five-band reader. An exact custom value remains active when standard stripes cannot encode it.
4. Drag empty space or use Space with a drag. Pinch or use the mouse wheel to zoom. Use **Fit circuit** to recover a distant part, or select it and use **Centre selection**. Press **F** for an immersive bench. Press F or Escape, or tap the upper centre edge, to leave.
5. Open **Investigations → Ohm’s law · live lab**. Use the brass ticks as the 3 V, 30 mA and 100 Ω baseline. Change to 6 V, then 200 Ω. Choose **Find → V** and target 25 mA while R is 200 Ω. Tap the equation symbols. Use **Graph & table** for a five-point sweep, arrow-key cursor and CSV. With R = 100 Ω and a 1 V step the slope is 100 Ω. Swap axes to see 0.010 S. Choose a resistance sweep for the inverse curve. Teacher mode hides the fitted answer and worked solutions. The return arrow restores the preceding bench within this tab.
6. In **Resistance of a wire**, double the length, then restore it and double the diameter. The transverse and longitudinal scales are independent. Applying the wire uses its computed reference resistance and optional temperature coefficient. Choose **Use this wire on my bench** to insert its equivalent resistor in the prior experiment.

## Ready-to-open experiments

Use the file menu to import a JSON file from [samples/v31](../../samples/v31). Export your current work first. These are entirely virtual experiments.

- **ohm.json** starts the two-meter laboratory. Choose the fixed resistor or filament. Record temperature and wait for settling when appropriate. V/I uses a single operating point. The change in V divided by the change in I between neighbouring points approximates a local slope.
- **sine-12V.json** starts at 12 V RMS and 50 Hz. Select the Supply and open the scope. Compare the solid voltage, dashed current and dotted power curves. Move the time cursor, change trigger or timebase, or scrub phase to pause at one instant. Slow cycle makes reversals visible. The fast ↔ symbol indicates alternating current. Select a meter for instantaneous, signed mean, AC-only RMS or total true RMS readings.
- **one-nanoamp.json** uses 1 V across 1 GΩ. The 10 MΩ input of a real-mode voltmeter can appreciably load a circuit. Compare the upstream ammeter before and after enabling real components.
- **physical-lead.json** includes 0.5 Ω of lead resistance. The 2 A current produces 2 W in this lead and deposits 20 J in 10 simulated seconds. Select the return lead. Its declared length stays constant unless you explicitly link it to the path, at 2000 world units per metre.
- **melting-link.json** opens the upper branch at 1 s. Reset to repeat. With cooling set to zero this is a short-pulse demonstration. The lower 6 Ω branch continues to carry 1 A. Select the melted link to inspect the stored pre-trip current. Lower the simulated supply before replacing the fuse.

## Files and recovery

JSON saves the editable circuit and model state. Component extensions default to their legacy behaviours when absent. The camera is stored separately in the current browser. The lab return point is session-local. Export captured data as CSV before leaving a trial. Project files that use the new behaviours require V3.1 for correct interpretation.

The backup [V3-before-31.zip](../../checkpoints/V3-before-31.zip) preserves the original source and distribution. To roll back, extract it in an empty folder and serve its dist folder separately. Preserve both your V3.1 export and the original V3 experiments. For a previously authorised deployment, restore the entire previous distribution on its existing path, then check for updates online. Do not clear browser storage to refresh application assets.

See [the compliance report](COMPLIANCE.md) for checks, limitations and release commands. The [physics notes](PHYSICS.md) explain solver tolerances and model limits.