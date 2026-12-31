# ProtoDrone

A biomimicry lab and editable drone concept studio for designers, biologists and engineers.

## Combine biological features in Design Studio

Start in **Design Studio → Adaptation bank**. Choose **Start editable quad** on a blank canvas, or open a Studio-generated quad with its original motor layout. Add a studied Lab reference from the bank, or analyse another photograph in Inspire and choose **Pin selected opportunities to bank**. You can return to the reference search without losing your shortlist.

- Preview a feature to compare the accepted plan and its proposed component. Use the influence slider, inspect the geometry warnings, and apply only the highlighted component. Try Dragonfly (arms), Barn owl (propellers), Kingfisher (fuselage) and Honeycomb (battery cover) on the same quad.
- An applied card offers **Adjust / remove**. Set its influence independently; **Preview original** restores that component's exact pre-adaptation curves when accepted. Other components stay unchanged. Undo and redo work on applied geometry; project files retain the pinned references, layer records, and original component curves.
- Only one managed adaptation can occupy a component at once. Remove that layer before applying another trait to the same part. If you manually edit a managed component, the bank won't silently overwrite those edits; undo them before adjusting or removing the layer. Unsupported mechanisms remain research-only rather than inventing a physical result.
- This first release works with generated X/H Studio quadcopters whose motor geometry still matches the accepted scaffold. Arbitrary freehand sketches and imported Lab models are not silently converted; the Lab already offers its own combined studies. Rebuild the wireframe after applying a change. Geometry screening is not evidence of flight, acoustic, structural, or aerodynamic performance.

## Follow a biological idea into a design

1. Select **Dragonfly → Trace adaptation**. Watch the lines emerge on a generated study of wing veins, then compare the pattern with the editable arm rails and braces. Expand **Original photos & research** to inspect the real subject and its sources.
2. Open **Experiment** at six cells per arm. Choose **Set current B as A**, then select ten cells on the plot. Compare the stock estimate and the thinnest web together. The initial A removes the selected adaptation while retaining other pinned features. The plot samples the selected parameter with the others held fixed.
3. In **Checks**, try a 3 mm minimum web. This is an example threshold for exploring the design. Choose the warning to highlight the affected part. **Component masses** takes user-entered values in grams. Enter a drawing scale for uncalibrated Studio sketches.
4. Use **Record test results** for physical measurements and conditions. Export CSV or transfer the study to Studio and save the project. Up to 80 readings are retained, with a plan identifier and the settings at the time of entry. **Present → Explode** separates copies of the rendered components and labels them during rotation.
5. Choose **Apply to Lab**, then **Edit in Studio**. In Studio, open **Design checks** or **Review in Biomimicry Lab → Experiment**. Preview independent part sizes and saved reference influences. **Apply to sketch** creates an undoable change. Rebuild the wireframe after changing geometry. Closing a preview keeps the existing geometry. Measurements and check settings stay in the project.

## Try a design review

1. Start with the **Dragonfly**. Open **Detail** and change the number of cells in each arm. Switch to **Baseline** to see the same arm before removing material.
2. Pin the dragonfly with **+**. Select **Barn owl** to add serrated leading edges to the same airframe. Inspect the feather research and rotor tests under **Research & evidence**.
3. Open **Engineering review**. Compare the outlines and check the flat-sheet mass sensitivity. In **Hover analysis**, vary the operating point and inspect the equations. The chart uses unmodified reference propellers.
4. Write acceptance criteria in **Test plan**. Export a printable HTML study and the reference sweep CSV.
5. Choose **Edit in studio** to make an editable snapshot. Use Technology Lens to trace the study back to the relevant curves and research. Save the project to preserve the geometry, source photographs, settings and notes.

The lab is a controlled starting point. Studio edits do not retroactively alter its calculations. Reopening a saved project restores the initial lab parameters as well as the edited studio geometry. Opening a new study over an existing project asks before replacing it.

## Recreate or change the example in Studio

1. Start in **Design studio** on a blank canvas. Open **Components**, choose **Lattice quad**, set **Cells per arm** to **6** and select **Insert**. These are the same 47 editable paths and the same mesh builder used by the Dragonfly example. To include its photo, reference links and study settings, start with **Edit in studio** from the Lab instead.
2. Try **Swept wing**, **Enclosed body** or **Open frame** on a fresh canvas, or place individual parts from the same menu. Layouts and parts work locally. Each part can be moved, rotated, scaled, mirrored, duplicated and removed. Shift-drag a path to move it separately. Drag the handles to edit an outline. Select a pusher pod or ducted fan to change its blade count.
3. Select **Create wireframe** and **Create solid sculpt**. In Sculpt and Lab review, the **Components** switch appears when the sketch supports extra fittings. Turn it off to inspect the underlying form. Use **Edit sketch** to change the source geometry and rebuild. Saving a project preserves both the editable curves and the display choice.

Recognised symbols from older generated sketches can show these fittings too. Unlabelled freehand curves retain their original interpretation. Fittings such as motor internals, lens rings and hatch fasteners are visual details of their parent part. They are generated together and cannot be adjusted individually. OBJ includes the visible fittings. DXF and review measurements use the underlying geometry. Check clearances, attachments and physical performance separately before making decisions about construction.

## Review your own model

1. In Design Studio, accept a generated sketch or open a saved project. At Sculpt or Skin, choose **Review in Biomimicry Lab**. You can also open the review from an accepted sketch. On devices without WebGL, Studio and Lab use the same model with software rendering. Highlights are approximate, cast shadows are omitted and rotation may be slower. The SVG plan is still available if a canvas renderer cannot start.
2. Choose a trait to switch between the original photographs and see associated curves or surfaces. **Detail** isolates those links. Turn **Highlight links** off to see the original finish. An unlinked trait has no attributed geometry.
3. Choose **Reference & links** to mark a point on the full photo or select plan curves and save manual associations. Photo marks, path links and test notes are part of the Studio project.
4. Compare the current shape and **Baseline**. The influence slider previews a variation, leaving the accepted geometry unchanged. New sketches retain their displacement from the initial scaffold. Earlier files can compare separable details or use a clearly labelled curve comparison when the original displacement is unavailable.
5. Open **Engineering review** for same-scale plans and whole-model measurements. Enter an assumed width for the accepted design to apply one scale to both shapes. Export a self-contained HTML report with that scale and the active comparison.
6. **Return to studio** restores the same editing stage. Save the project before closing or refreshing. Opening the review keeps your model and photo on this device.

### Choose a reference in Studio

**Find best views** shows at most three Commons photographs. The browser compares contrast, detail and similarity. By default **Check public previews with Gemini** sends a sheet of up to twelve public thumbnails and the search terms for visual review. Switch it off for local ranking. No uploaded photograph goes into this search. An empty visual review leaves the list empty. A service failure shows local picks.

To change subjects, type a new search and press **Enter** or **Find best views**. Typing cancels the previous search. **Back to current photo** restores the previous selection and its analysis. During a review, **Show local picks now** displays the browser’s shortlist immediately. Studio also uses that shortlist if the review takes longer than nine seconds.

### Trace an adaptation

1. Choose **Trace adaptation** in the Lab, or choose a trait in **Review in Biomimicry Lab** and open **Trace adaptation**. On first use for that feature, Gemini receives the subject, feature and camera angle to make a single realistic study. For a manual project, name the subject and feature first. The original photos, credits and observations are in **Original photos & research**. A generated study is an illustration and may contain anatomical errors.
2. **Observe** opens on the complete study. A separate analysis locates the chosen feature on those exact pixels. **Trace** follows its visible edges and **Abstract** lifts the outline away from the image. In **Apply**, the linked sketch curves appear first, followed by the model or plan. **Compare outlines** is available for a credible match. Playback leaves the sketch unchanged.
3. **Pause** and **Resume** hold your place. Opening **Original photos & research** pauses the sequence. **Replay** uses the saved image and lines. With reduced motion, use **Next** to advance through still frames, including the linked curves before the whole design.
4. **Try again** retries a failed image request. **Retry trace** checks the same image when the edge is unclear. **Change view** generates a replacement only after you submit the form. If the new view fails, choose **Keep previous view** to restore your work.
5. In **Edit trace**, drag an existing point, or focus the image and use Space to cycle through points and arrow keys to adjust them. **Draw line** accepts up to eight strokes. Use arrows and Space to add points and Enter to finish a stroke. **Undo** reverses one change and **Reset** restores the lines from when you opened the editor. **Save trace** updates the current study. Save the Studio project to keep the most recent 24 studies across sessions.
6. For a trait with a separately stored shape change, **Compare A** previews the selected change at zero influence. A component size control uses the accepted size as its baseline. These comparisons describe geometry only.

The projected area is the union of orthographic mesh triangles over 640 rows. It includes the modelled parts and excludes construction lines and empty rotor circles. Linked curve lengths are sampled from the plan separately. These are concept geometry checks. Physical performance requires independent validation.

### Checking a new Trace design

Run `node --test` for the offline suite. The synthetic tail and flipper cases measure both directions against known edges. For a visual check, create a fresh Studio sketch and accept it before entering Trace. Repeat with a cat tail, paired seal hind flippers and a seal body arch. Check the first two on three independent studies each. Reject missing tips, wrong parts and strokes crossing water even if the average alignment looks good. Compare against independently marked edges. At least 95% of samples on each line should lie within 1% of the shorter image dimension in both directions.

For local timing, run `document.addEventListener('protodrone:trace', e => console.log(e.detail))` before opening Trace. The events report the feature, study revision and elapsed milliseconds. Delay generation by 12 seconds, then delay analysis. Check the slow status, image, strokes, abstraction, linked curves and final reveal in that order. Retry a failed trace, switch features during a request and reopen an edited project. Confirm no extra generation on replay, resume or cached reopen.

## Local development

Serve the repository over HTTP with `python3 -m http.server 8000`. The lab, project files and 3D view work without API keys or build steps. Use `/#studio` to start in the existing studio. Remote photo discovery needs network access. For new AI studies, run the Vercel functions with a server-side `GEMINI_API_KEY` that has image generation access. `GEMINI_IMAGE_MODEL` optionally selects the image model and `GEMINI_MODEL` selects the analysis model. Generating or rechecking a study may incur API charges. The study endpoint limits new renders to four per IP address per minute per function instance. With no service, saved studies remain usable and originals stay unmarked.

Run `node --test tests/*.test.mjs` to test the mathematics, input limits, sketch budgets and Three.js reconstruction. Use a current Node.js release. No npm install is required.

## Virtual Testing Lab — assumed and not verified

The animated Virtual Testing Lab is an educational, analytical scenario tool, not a computational fluid dynamics (CFD) simulation, physical wind tunnel, structural solver or flight validation. Every performance result is marked unverified, including in saved runs and HTML, CSV and JSON exports. Legacy saved runs should be rerun.

- Quantitative performance is supported only for a generated four-rotor design with recognised motor stations or a conventional fixed wing with measured-in-model wing planform. Other configurations are visual previews only. Geometry is assumed to use millimetres; component show/hide settings do not change the projection used in estimates.
- Drag and dynamic pressure use simplified equations; fixed-wing drag uses a parabolic drag polar and adjustable span efficiency and maximum lift coefficient. The fixed-wing model suppresses level-flight/endurance estimates below estimated stall. Coefficients are assumptions, not inferred from a biomimetic shape or validated by a wind tunnel.
- Quadrotor power uses ideal independent-disk momentum theory, with an entered effective efficiency and auxiliary demand. Disk overlap suppresses the independent-rotor power and payload calculations. Actual propeller losses, interactions and attitude are unresolved.
- Payload uses an optional continuous thrust entered for the selected condition, with an adjustable scenario reserve (20% by default, not a safety recommendation). If thrust is unknown, payload is unavailable and endurance is conditional. Side gust is a force estimate, not an aircraft motion or stability simulation. Arm moment is a centre-to-motor proxy, not a structural assessment.
- References: [NASA drag equation and induced drag](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/modern-drag-equation/), [NASA lift equation](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/). The mathematical tests check equations and boundary handling, not performance against physical measurements.

## What the numbers mean

- The checks use the current plan. Clearance is the nearest centre distance minus the two envelope radii, using the larger semi-axis of each tagged rotor or duct ring. Attachment screening looks for chains of touching or overlapping projected outlines from the body to other recognised parts, using hubs for drive assemblies. Untagged curves and height differences need separate review.
- The web measurement is the shortest edge distance between an accepted cut-out and its outer boundary or another cut-out. The 2 mm starting threshold is editable. Estimated stock removed equals projected cut area × assumed sheet thickness × stock density, with matching units. It excludes fittings, bevels, membranes and local reinforcement.
- The estimated plan mass centre weights the bounding-box centres of the groups with entered masses. Missing entries leave a partial estimate. The sketch centre is the origin and positive Y points up. These geometry checks cannot validate flight, strength, manufacturing tolerances or stability.

- The four parametric studies change the actual curves used in the plan, 3D view, editable studio and geometry comparisons. The lab starts with one drawing unit per millimetre. Studio exports retain the existing unitless convention. Verify scale before using an export elsewhere.
- The flat-sheet scenario estimates the effect of removed area at the specified gauge and material density. It is separate from the fixed-mass hover comparison. It omits joints, fasteners, reinforcements, stiffness and manufacturing constraints.
- Hover estimates use equal rotor loading and ideal momentum theory. Zero or negative plan clearance suppresses the independent-disc power result. Static thrust and shaft power use linear interpolation of measured coefficients at the chosen rpm, without extrapolation.
- The [UIUC Propeller Database, Volume 1](https://m-selig.ae.illinois.edu/props/volume-1/propDB-volume-1.html) supplies the two static sweeps and geometry stations. See [Brandt and Selig, AIAA 2011-1255](https://m-selig.ae.illinois.edu/pubs/BrandtSelig-2011-AIAA-Paper-2011-1255-LRN-Propellers.pdf). Each source URL is stored alongside its data in `lab/references.mjs`. See also the [ETH Zürich hover model](https://asl.ethz.ch/content/dam/ethz/special-interest/mavt/robotics-n-intelligent-systems/asl-dam/documents/lectures/robot_dynamics/2015_L7_Propeller_Analysis_and_Dynamic_Modeling.pdf).
- The modified drone has no measured performance data. The reference curves do not model the serrations, body, installation or rotor interactions. The blade root and section are illustrative. Drag, strength, sound and flight readiness require separate validation.

## Research and image credits

The photographs are real Wikimedia Commons references. They were resized and converted to WebP. Display crops use CSS. Each image retains its listed licence. The photos illustrate the organisms. Mechanisms and transfer limits come from the cited research.

| Study | Original photograph and credit | Research |
| --- | --- | --- |
| Dragonfly | [Hydrobasileus croceus 00374](https://commons.wikimedia.org/wiki/File:Hydrobasileus_croceus_00374.jpg) by Vengolis · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Wing microjoints](https://doi.org/10.1098/rsos.150610) |
| Barn owl | [Barn Owl in Flight1](https://commons.wikimedia.org/wiki/File:Barn_Owl_in_Flight1.jpg) by Charlie Marshall · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [Feather structure](https://doi.org/10.1111/j.1469-7580.2011.01384.x) and [rotor experiments](https://doi.org/10.1016/j.ast.2021.106669) |
| Kingfisher | [Alcedo atthis](https://commons.wikimedia.org/wiki/File:Alcedo_atthis_-_Riserve_naturali_e_aree_contigue_della_fascia_fluviale_del_Po.jpg) by Luca Casale · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Bill morphology and water entry](https://doi.org/10.1098/rsif.2019.0125) |
| Honeycomb | [Western honey bee on a honeycomb](https://commons.wikimedia.org/wiki/File:Western_honey_bee_on_a_honeycomb.jpg) by Matthew T Rader · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [Comb construction](https://doi.org/10.1007/s00359-023-01632-y) |

The bundled browser assets include [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) and the Latin variable [Inter](https://github.com/rsms/inter) font distributed by Fontsource. Licence texts are in `assets/vendor/`.
