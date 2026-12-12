export const studies={
  dragonfly:{
    name:'Dragonfly', latin:'Hydrobasileus croceus', topic:'Lightweight design', detail:'arm',
    feature:'Wing veins', anchor:[.69,.372], position:'50% 42%',
    alt:'Dragonfly with wings spread against green leaves. Fine cross-veins connect the longer veins.',
    credit:'Vengolis', file:'Hydrobasileus_croceus_00374.jpg',
    observation:'Long veins and short cross-veins divide a dragonfly’s wing into cells. The joints help control where it bends.',
    part:'Lattice arms', proposal:'Open up the four arms between diagonal ribs. How much material can you remove before the frame flexes too far?',
    evidence:'Numerical models of dragonfly wings show that the arrangement of flexible and rigid vein joints affects deformation. The photo shows the network. Joint stiffness comes from the study.',
    transfer:'The long veins become rails and the cross-veins become diagonal braces. The model treats joints as rigid and omits the membrane and corrugation.',
    limit:'Openings reduce projected area, but thin joints can concentrate stress. Out-of-plane bending, torsion and motor vibration may govern the design.',
    metric:'Sum the areas of the four arm outlines and subtract the triangular openings. This plan area excludes the motor housings and ignores bevels. Mass stays fixed in the hover comparison.',
    test:'Compare a solid arm, a lattice arm and an equal-mass tube of the same material and span. Measure tip deflection under identical transverse loads, twist under torque and the first natural frequency.',
    decision:'Keep the lattice only if it saves mass within the deflection and twist limits defined for the payload. Check the modal response against motor and blade-passing frequencies.',
    papers:[['Dragonfly vein joints and wing deformation · 2016','10.1098/rsos.150610']]
  },
  owl:{
    name:'Barn owl', latin:'Tyto alba', topic:'Noise reduction', detail:'blade',
    feature:'Leading edge', anchor:[.704,.225], position:'50% 44%',
    alt:'A barn owl in flight with the outer wing and pale primary feathers visible.',
    credit:'Charlie Marshall', file:'Barn_Owl_in_Flight1.jpg', by:true,
    observation:'The outer feathers of a barn owl’s wing have a comb along the leading edge. It changes how air meets the wing.',
    part:'Serrated blades', proposal:'Vary the waves along each blade’s leading edge. Can the rotor run more quietly at the same thrust?',
    evidence:'Microscopy reveals a curved three-dimensional comb on the primary feathers. Isolated rotor tests in forward flight found lower noise at matched thrust for the serrations tested, with a thrust penalty at equal rpm.',
    transfer:'The blade plan uses a sinusoidal edge from 30% to 95% of the radius, with a wavelength of 5% of the radius. Diagonally opposite rotors share a handedness. The comb itself is too fine to see in this photograph.',
    limit:'A planar wave omits feather flexibility and the airfoil section. Rotor speed, tip shape and inflow can all change the result. The reference coefficients only describe the unmodified propeller.',
    metric:'Measure the sampled leading edge between 15% and 100% radius on one blade. Compute projected area from the closed outline including the root. Twelve intervals per wave approximate the edge length.',
    test:'Compare an unmodified rotor with each variant at equal thrust, holding inflow and microphone locations fixed. Record calibrated spectra, broadband level, blade-passing tones and shaft power.',
    decision:'Look for a repeatable noise reduction beyond measurement uncertainty at multiple angles. Reject a change that exceeds the agreed power budget.',
    papers:[['Barn owl feather geometry · 2011','10.1111/j.1469-7580.2011.01384.x'],['Serrated rotor tests in forward flight · 2021','10.1016/j.ast.2021.106669']]
  },
  kingfisher:{
    name:'Kingfisher', latin:'Alcedo atthis', topic:'Aerodynamics', detail:'hull',
    feature:'Bill taper', anchor:[.355,.467], position:'50% 45%',
    alt:'Common kingfisher lifting its pointed bill from the water.',
    credit:'Luca Casale', file:'Alcedo_atthis_-_Riserve_naturali_e_aree_contigue_della_fascia_fluviale_del_Po.jpg',
    observation:'A diving kingfisher enters water bill first. The narrow tip gradually widens towards the head.',
    part:'Tapered fairing', proposal:'Stretch the nose around the camera housing. Would a gentler taper reduce drag in forward flight?',
    evidence:'Researchers compared bill shapes across 71 species and tested printed beak models during water entry. Their evidence concerns the air–water interface. It does not establish a benefit in steady airflow.',
    transfer:'The taper runs from a 96 mm shoulder to a 14 mm tip. The camera moves with the nose. Only the plan outline is dimensioned here.',
    limit:'A longer fairing adds wetted area and could shift the centre of gravity. Rotor wake and body pitch can outweigh any reduction in pressure drag.',
    metric:'Measure the axial distance from shoulder to tip. The mean half-angle is atan((shoulder width − tip width) / (2 × length)). This secant angle describes the plan view.',
    test:'Compare equal-width fairings on a force balance at matched airspeed, body pitch and yaw. Record drag and pitching moment, then repeat with representative rotor inflow.',
    decision:'Select the taper only if the drag reduction exceeds uncertainty across the mission speeds and leaves sufficient camera coverage and trim margin.',
    papers:[['Kingfisher bill shape and water entry · 2019','10.1098/rsif.2019.0125']]
  },
  honeycomb:{
    name:'Honeycomb', latin:'Apis mellifera', topic:'Structural strength', detail:'deck',
    feature:'Shared walls', anchor:[.656,.372], position:'50% 44%',
    alt:'A honeybee crossing a regular grid of golden wax cells.',
    credit:'Matthew T Rader', file:'Western_honey_bee_on_a_honeycomb.jpg',
    observation:'Honeybees build adjacent hexagonal cells with shared walls. A little wax encloses many separate spaces.',
    part:'Cellular panel', proposal:'Replace a solid top panel with a hexagonal web. How thin can the walls be while protecting the electronics?',
    evidence:'Comb-building experiments show how bees position adjacent cells using local features in the wax. Regular cells share walls. Strength under aircraft loads was outside that study.',
    transfer:'A 17 mm cell pitch sets a repeating hexagonal pattern in the removable deck. Changing wall width changes the open area while preserving the outer footprint.',
    limit:'This is a perforated cover. A sandwich panel would also require a core, face sheets and bonded interfaces. Open cells may admit debris or weaken fastener regions.',
    metric:'Subtract the regular hexagonal cut-outs from the clipped rectangular outline. Open fraction is the removed area divided by the original panel area. No mass or strength is inferred.',
    test:'Compare solid, circular-hole and hexagonal panels with the same supports and thickness. Weigh each specimen and measure centre deflection and permanent set at the same load.',
    decision:'Choose the lightest cover that meets the agreed limits for deflection, fastener pull-through and debris protection. Test several samples per pattern.',
    papers:[['How bees position new comb cells · 2023','10.1007/s00359-023-01632-y']]
  }
};
for(const [key,s] of Object.entries(studies)){
  s.photo='assets/specimens/'+key+'.webp';
  s.url='https://commons.wikimedia.org/wiki/File:'+s.file;
  s.license=s.by?'CC BY 2.0':'CC BY-SA 4.0';
  s.licenseURL='https://creativecommons.org/licenses/'+(s.by?'by/2.0/':'by-sa/4.0/');
}
