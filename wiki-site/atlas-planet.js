/* Shared spherical geometry and plate kinematics for the planetary atlases. */
'use strict';
globalThis.AtlasPlanet=(()=>{
  const radians=Math.PI/180;
  const number=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
  const cross=(a,b)=>[
    a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0],
  ];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];

  function from(catalogue,id) {
    const profile=catalogue.planets[id];
    if(!profile||![catalogue.earthRadiusKm,profile.radiusEarth,profile.ageGyr,profile.surfaceGravityEarth]
      .every(value=>Number.isFinite(value)&&value>0)||!profile.tectonics?.summary) {
      throw new Error('Invalid planetary profile: '+id);
    }
    const t=profile.tectonics;
    if(t.boundaryModel==='kinematic_hypothesis' &&
       (!(t.minimumRelativeSpeedMmPerYear>0)||!(t.shearDominanceRatio>0)||!Number.isFinite(t.referenceSpinMmPerYear))) {
      throw new Error('Invalid plate kinematics: '+id);
    }
    const surface=profile.surface;
    if(surface&&(!(surface.landFraction>0&&surface.landFraction<1)||
       !(surface.oceanMeanDepthM>0&&surface.oceanMeanDepthM<=surface.oceanMaximumDepthM))) {
      throw new Error('Invalid sea constraints: '+id);
    }
    const radiusKm=catalogue.earthRadiusKm*profile.radiusEarth;
    return {
      ...profile,
      radiusKm,
      minKmPerPixel: profile.minKmPerPixel ?? catalogue.minKmPerPixel ?? 0.5,
      arcKm: degrees=>radiusKm*degrees*radians,
      tectonicLabel: 'Возраст ≈ '+number.format(profile.ageGyr)+' млрд лет · радиус ≈ '+
        number.format(Math.round(radiusKm))+' км',
    };
  }

  // r is a unit surface vector. The result is Ω times radius in mm/year.
  // A single tangential velocity leaves the component parallel to r free.
  function scaledRotation(r,eastVector,northVector,east,north,radialSpin) {
    const velocity=eastVector.map((e,i)=>e*east+northVector[i]*north);
    return cross(r,velocity).map((value,i)=>value+radialSpin*r[i]);
  }

  function boundaryRates(a,b,r,normal,thresholds) {
    const velocity=cross(subtract(b,a),r);
    const opening=dot(velocity,normal), shear=dot(velocity,cross(r,normal));
    const speed=Math.hypot(...velocity);
    const type=speed<thresholds.minimumRelativeSpeedMmPerYear?4:
      Math.abs(opening)<Math.abs(shear)*thresholds.shearDominanceRatio?3:
      opening>0?1:2;
    return {type,normal:opening,shear,speed};
  }

  return {from,scaledRotation,boundaryRates,dot,subtract};
})();
