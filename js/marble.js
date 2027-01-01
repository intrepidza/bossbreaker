// The floor of Orrun's hall: worn, polished marble with old, tarnished gold let into it.
// HALL_FLOOR picks it: 'new' (this file) or 'original' (floorMap() in hall.js). index.html?floor=new or ?floor=original shows either for one visit.
// The slabs, joints and gold lines are worked out for every dot on the screen, so they stay sharp however near the camera comes; two small pictures (drawn by dev/floormake.js) give the veins, scratches, cracks and blood.
// Looks only: nothing in the fight reads any of this, so saved replays play as before.
import * as T from 'three';

export const HALL_FLOOR = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('floor')) || 'new';
// gold: its colour, kept dull so it is never taken for an orange warning; shine and gleam: the brightest a reflection and a glint of lamp or sun may get, so that warnings stay the brightest thing on the floor; grey: how much of its colour a reflection loses; lift: how pale the stone is, the gold, cracks and blood left as they are; rim: what part of the reflection remains near the step, where it is seen at a slant and would wash the stone out; dusk: how much darker the stone gets towards there
const LOOK = { gold: [.126, .087, .035], shine: .42, gleam: .1, grey: .4, mirror: 2.6, lift: 1.35, rim: .3, dusk: .48 };

export const DAY = HALL_FLOOR === 'original' ? 13 : 16; // strength of the sun through the windows: a little more for the marble, which is darker than the first floor

// a picture that is plain until it has been fetched. Only what is in it changes then, so nothing has to be made anew in the middle of a fight
function picture(name, plain, wrap) {
  const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.fillStyle = plain; x.fillRect(0, 0, 1, 1); const t = new T.Texture(c); t.wrapS = t.wrapT = wrap; t.anisotropy = 8; t.needsUpdate = true;
  const i = new Image(); i.src = `img/${name}.webp`; i.decode().then(() => { t.dispose(); t.image = i; t.needsUpdate = true; }).catch(() => { }); return t;
}
const f = v => v.toFixed(3);

// cold(): how far the hall has turned to the dead kings' light (hall.js), asked for once the shader is made
export function marble(RIM, cold) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); m.userData.mirror = !matchMedia('(pointer: coarse)').matches; // light.js gives it the hall to reflect; phones and tablets do without, as they do without the glow
  const U = { stone: { value: picture('hall_floor_stone', 'rgb(150,26,70)', T.RepeatWrapping) }, marks: { value: picture('hall_floor_marks', 'rgb(0,0,90)', T.ClampToEdgeWrapping) }, lift: { value: LOOK.lift } }; m.userData.lift = U.lift;
  m.customProgramCacheKey = () => 'hall marble';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { chill: cold() }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vF;').replace('#include <project_vertex>', '#include <project_vertex>\nvF=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vF; uniform sampler2D stone,marks; uniform float chill,lift; float fRough; vec2 fTilt;
      float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
      // how much of a dot a line of half width w covers, d away from its middle; e: size of the dot
      float ink(float d,float w,float e){ return clamp((w-d)/e+.5,0.,1.)*min(1.,2.*w/e+.15); }
      float side(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,l=b-a; return length(q-l*clamp(dot(q,l)/dot(l,l),0.,1.)); }
      // distance to the royal crown: below nought inside it
      float crown(vec2 p){ p.x=abs(p.x); vec2 a=vec2(0.,1.4),b=vec2(.875,-.035),c=vec2(1.89,.79),d=vec2(1.75,-.96); float m=min(min(side(p,a,b),side(p,b,c)),min(side(p,c,d),side(p,d,vec2(0.,-.96)))); float top=p.x<.875?mix(a.y,b.y,p.x/.875):mix(b.y,c.y,(p.x-.875)/1.015); bool in_=p.y>-.96&&p.y<top&&p.x<mix(1.75,1.89,(p.y+.96)/1.75); return in_?-m:m; }`)
      .replace('#include <map_fragment>', `
      { vec2 p=vF.xz; float r=length(p), an=atan(p.y,p.x), e=max(length(dFdx(p)),length(dFdy(p))), er=max(fwidth(r),1e-4); vec2 out_=p/max(r,1e-3), along=vec2(-out_.y,out_.x);
        vec3 k=texture2D(marks,vec2(p.x,-p.y)/${f(RIM * 2)}+.5).rgb; float k2=texture2D(marks,vec2(p.x-.03,-p.y-.012)/${f(RIM * 2)}+.5).g;
        // which slab: six rings of them, and a narrow border of small blocks outside each gold ring
        float a=0.,b=2.9,n=8.,j=0.; if(r>13.8){a=13.8;b=16.4;n=48.;j=5.;}else if(r>11.2){a=11.2;b=13.8;n=40.;j=4.;}else if(r>8.4){a=8.4;b=11.2;n=32.;j=3.;}else if(r>5.6){a=5.6;b=8.4;n=24.;j=2.;}else if(r>2.9){a=2.9;b=5.6;n=16.;j=1.;}
        float odd=mod(j,2.), band=0.; if(j==1.||j==3.){ if(r<a+.42){b=a+.42;n*=3.;band=1.;} else a+=.42; } if(j==5.){ if(r>15.4){a=15.4;n*=2.;band=1.;} else b=15.4; }
        float c=(an/6.2831853+1.)*n-odd*.5, i=floor(c), id=mod(i,n)+j*61.+band*400., q=h1(id+.37), q2=h1(id*1.7+3.1), q3=h1(id*2.3+7.7), da=(.5-abs(c-i-.5))*6.2831853/n*r, dr=min(r-a,b-r), kind=mod(i+j,2.);
        if(j==0.){ // the seal: a dark round with a star of sixteen points in paler stone about it
          float w=abs(fract(an/6.2831853*16.)-.5)*2., star=mix(2.62,2.12,w); float s=(r-star)*.72; kind=s>0.?0.:1.; id=s>0.?900.+floor((an/6.2831853+1.)*16.+.5):950.; q=h1(id+.37); q2=h1(id*1.7+3.1); q3=h1(id*2.3+7.7); dr=min(abs(s),2.9-r); da=s>0.?(1.-w)*.196*r:9.; }
        // the stone itself, each slab cut from another part of the block and turned its own way
        float t=q*6.2831853; mat2 T=mat2(cos(t),sin(t),-sin(t),cos(t)); float z=band>.5?.55:.36; vec3 v=textureGrad(stone,T*p*z+vec2(q2,q3)*7.,T*dFdx(p)*z,T*dFdy(p)*z).rgb;
        vec3 pale=mix(vec3(.066,.060,.053),vec3(.050,.050,.050),q3)*(.25+1.25*v.r*v.r*1.5), dark=vec3(.0085,.0092,.0105)+vec3(.150,.142,.128)*v.g*v.g*.9+vec3(.012)*v.g, green=vec3(.011,.0155,.0138)+vec3(.070,.082,.072)*v.g*v.g+vec3(.013,.0165,.0142)*v.r;
        vec3 col=band>.5?(kind>.5?green:pale*.8):(kind>.5?dark:pale); col*=(.82+.36*q2)*lift;
        float worn=clamp(k.b*.9+v.b*.35-.2,0.,1.); col=mix(col,vec3(dot(col,vec3(.35)))+vec3(.006,.0055,.0045),worn*.38); // scuffed stone is paler and greyer
        fRough=mix(.16,.52,worn)+.3*v.b*v.b+q*.05; fTilt=(vec2(q2,q3)-.5)*.014+(vec2(v.b,v.r)-.5)*.012;
        // joints: a fine dark line, its edges rounded by feet
        float d=min(da,dr), line=ink(d,.007+.006*k.b,e), lip=(1.-smoothstep(.006,.034,d))*(1.-smoothstep(.01,.05,e)); fTilt+=(da<dr?along*sign(c-i-.5):out_*sign(r-(a+b)*.5))*lip*.16; col*=1.-.25*(1.-smoothstep(0.,.16,d))*k.b; 
        // gold: three rings, eight spokes and the crown. Trodden thin, lost in places, black in the corners
        float sp=abs(fract(an/6.2831853*8.)-.5)*6.2831853/8.*r, g=ink(abs(r-2.9),.05,er), gd=abs(r-2.9); float g2=ink(abs(r-8.4),.05,er), g3=ink(abs(r-15.4),.075,er); g=max(g,max(g2,g3)); gd=min(gd,min(abs(r-8.4),abs(r-15.4)));
        if(r>2.9&&r<8.4){ float s=ink(sp,.026,e); g=max(g,s); gd=min(gd,sp+.02); }
        float cr=9.; if(r<2.2){ cr=crown(vec2(p.x,p.y+.1)); float s=clamp(.5-cr/e,0.,1.), cut=ink(abs(cr+.085),.012,e); g=max(g,s*(1.-cut*.8)); gd=min(gd,abs(cr)+.03); }
        float gone=smoothstep(.98,1.16,v.r*.7+v.b*.5+k.b*.55); float au=g*(1.-gone); line=max(line*(1.-au),g*gone*.6);
        vec3 gold=vec3(${LOOK.gold.map(f)})*(.45+.75*v.r)*(1.-.45*k.b); gold=mix(gold,vec3(.025,.021,.014),smoothstep(.35,.75,v.b+k.b*.35)*.75); col=mix(col,gold,au); fRough=mix(fRough,.5+.2*v.b,au);
        float rimmed=(1.-smoothstep(.0,.03,abs(gd-.055)))*(1.-au); col*=1.-.35*rimmed*(1.-smoothstep(.02,.06,e));
        // cracks and chips, their far edge catching the light
        float ck=smoothstep(.25,.7,k.g); col=mix(col,vec3(.0045,.004,.0035),ck*.88); col+=vec3(.03,.028,.024)*clamp(k2-k.g,0.,1.)*(1.-ck); line=max(line,ck*.9); fTilt+=vec2(.10,.04)*(k2-k.g);
        col=mix(col,vec3(.0032,.0028,.0024),line*.92); fRough=mix(fRough,.95,line);
        // old blood, browned and dull, thicker in the joints
        float bl=clamp(k.r*(.8+.5*v.r)+k.r*line*.4,0.,1.); col=mix(col,mix(vec3(.046,.0054,.0036),vec3(.027,.0030,.0021),k.r),bl*.9); fRough=mix(fRough,.46,bl);
        col*=1.-${f(LOOK.dusk)}*smoothstep(8.2,16.35,r); // darker towards the step
        diffuseColor.rgb=col; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(fRough,.16,1.);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vec3(fTilt.x,1.,fTilt.y)),0.)).xyz);')
      .replace('#include <envmap_physical_pars_fragment>', `#include <envmap_physical_pars_fragment>
      #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
      // the hall as seen in the floor. The picture was taken from the middle of the room, so the ray is followed to the wall it meets and looked up from there: each window then lies where it should
      vec3 hallIn(vec3 view,vec3 nor,float ro){ vec3 d=inverseTransformDirection(normalize(mix(reflect(-view,nor),nor,ro*ro)),viewMatrix); d.y=max(d.y,.01); vec3 lo=vec3(-23.,-1.,-27.),hi=vec3(23.,17.,29.), q=max((hi-vF)/d,(lo-vF)/d); vec3 at=vF+d*min(q.x,min(q.y,q.z))-vec3(0.,1.7,0.); vec3 c=textureCubeUV(envMap,normalize(at),ro*.7).rgb; return c*smoothstep(.0,.55,max(c.r,max(c.g,c.b)))*envMapIntensity; /* windows and flames show; the dim walls between them would only lie over the stone like mist */ }
      #endif`)
      .replace('#include <lights_fragment_maps>', `#if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
        { vec3 c=hallIn(geometryViewDir,geometryNormal,material.roughness)*${f(LOOK.mirror)}*mix(1.,${f(LOOK.rim)},smoothstep(4.,11.5,length(vF.xz))); c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),${f(LOOK.grey)}); c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(.45,.85,1.05),chill*.85); /* the picture was taken by warm light */ radiance+=c; }
      #endif`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 c=reflectedLight.directSpecular;
        #if NUM_DIR_LIGHTS > 1
        // the second of these is the faint blue light that picks out the fighters' edges: nothing stands where it comes from, so the floor must not mirror it
        c=max(c-saturate(dot(geometryNormal,directionalLights[1].direction))*directionalLights[1].color*BRDF_GGX(directionalLights[1].direction,geometryViewDir,geometryNormal,material),vec3(0.));
        #endif
        c=mix(c,dot(c,vec3(.3,.5,.2))*mix(vec3(1.3,.93,.52),vec3(.62,.95,1.1),chill),.75); c*=mix(1.,.45,smoothstep(6.,13.,length(vF.xz))); /* the lamps are deep orange: their glint is made the colour of old ivory */ reflectedLight.directSpecular=c/(1.+max(c.r,max(c.g,c.b))/${f(LOOK.gleam)}); c=reflectedLight.indirectSpecular; reflectedLight.indirectSpecular=c/(1.+max(c.r,max(c.g,c.b))/${f(LOOK.shine)}); }`); };
  return m;
}
