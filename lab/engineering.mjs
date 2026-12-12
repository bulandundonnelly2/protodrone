import {references} from './references.mjs';

// Display dimensions are mm. Calculations use SI, except for tabulated rpm.
export const defaults = {mass: 850, diameter: 9, rpm: 4600, density: 1.225, spacing: 280};
export const limits = {
  mass: [250, 2000, 10], diameter: [9, 10, 1], rpm: [2000, 7500, 50],
  density: [0.9, 1.3, 0.005], spacing: [220, 340, 2]
};
export const gravity = 9.80665, soundSpeed = 340.3, viscosity = 1.81e-5;
export const transversePitch = 340;
export function coefficients(rows, rpm) {
  if (rpm < rows[0][0] || rpm > rows.at(-1)[0]) return null;
  const hi = rows.findIndex(r => r[0] >= rpm);
  if (hi < 0) return null;
  const a = rows[Math.max(0, hi - 1)], b = rows[hi];
  const t = hi ? (rpm-a[0])/(b[0]-a[0]) : 0;
  return {ct: a[1] + t*(b[1]-a[1]), cp: a[2] + t*(b[2]-a[2])};
}

export function operatingPoint({diameter, density, rpm}) {
  const ref = references[diameter], D = diameter * .0254, n = rpm/60;
  const c = coefficients(ref.rows, rpm);
  if (!c) return null;
  return {...c, rpm, thrust: c.ct*density*n**2*D**4, power: c.cp*density*n**3*D**5};
}

export function hover(inputs) {
  const {mass, diameter, density, rpm, spacing} = inputs;
  const ref = references[diameter], D = diameter * .0254;
  const weight = mass * .001 * gravity, required = weight/4;
  const area = 4 * Math.PI * (D/2)**2, loading = weight/area;
  const gap = Math.min(spacing, transversePitch) - D*1000;
  const tip = Math.PI*D*rpm/60;
  const chord75 = D/2 * ref.stations.find(s => s[0] === .75)[1];
  const re75 = density * tip * .75 * chord75 / viscosity;
  const reference = operatingPoint(inputs);
  const samples = ref.rows.map(([rpm]) => operatingPoint({...inputs,rpm}));
  // Invert the monotonic isolated-propeller thrust curve only inside its measured domain.
  let match = null;
  if (samples[0].thrust <= required && required <= samples.at(-1).thrust) {
    let low = samples[0].rpm, high = samples.at(-1).rpm;
    for (let i = 0; i < 36; ++i) {
      const mid = (low+high)/2;
      if (operatingPoint({...inputs,rpm:mid}).thrust < required) low = mid;
      else high = mid;
    }
    match = operatingPoint({...inputs, rpm:(low+high)/2});
  }
  return {weight, required, area, loading, gap, tip, mach:tip/soundSpeed, chord75, re75,
    ideal:gap>0 ? weight*Math.sqrt(loading/(2*density)) : null,
    reference, samples, match};
}

// Separate sensitivity study on flat samples. This never changes the mass in the
// fixed-mass propeller comparison, and does not estimate complete assembly mass.
export const stockDefaults={thickness:3,density:1.2};
export const stockLimits={thickness:[.5,6,.25],density:[.5,3,.05]};
export function flatStock(inputs,stock,baseline,edited){
  const cm2=(m)=>m.dragonfly[0][1]+m.honeycomb[0][1];
  const factor=stock.thickness/10*stock.density;
  const removed=(cm2(baseline)-cm2(edited))*factor;
  const original=cm2(baseline)*factor;
  const mass=inputs.mass-removed;
  const control=hover(inputs).ideal;
  const plausible=inputs.mass>original;
  const power=plausible?hover({...inputs,mass}).ideal:null;
  return {original,removed,mass,control,power,plausible};
}
