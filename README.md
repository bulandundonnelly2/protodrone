# ProtoDrone

A biomimicry lab and editable drone concept studio for designers, biologists and engineers.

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
6. **Return to studio** restores the same editing stage. Save the project before closing or refreshing. The review is a view of the open project and does not upload the model or call Gemini.

The projected area is the union of orthographic mesh triangles over 640 rows. It includes the modelled parts and excludes construction lines and empty rotor circles. Linked curve lengths are sampled from the plan separately. These are concept geometry checks. Physical performance requires independent validation.

## Local development

Serve the repository over HTTP with `python3 -m http.server 8000`. The lab, project files and 3D view work without API keys or build steps. Use `/#studio` to start in the existing studio. Remote photo discovery needs network access. AI features for new references require the existing Vercel function and its server-side Gemini configuration.

Run `node --test tests/*.test.mjs` to test the mathematics, input limits, sketch budgets and Three.js reconstruction. Use a current Node.js release. No npm install is required.

## What the numbers mean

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
