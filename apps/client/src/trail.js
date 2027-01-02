import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

const {sin,cos,PI}=Math;
const path=d=>1.55*sin(d*.32)+.48*sin(d*.53);
const valley=d=>T.MathUtils.smoothstep(d,9,18);
const height=(x,d)=>{
  const bank=Math.max(0,Math.abs(x-path(d))-1.18);
  return -.1*Math.max(0,d-17)+(1-.58*valley(d))*Math.min(bank*bank*.12,bank*.45)*(1+.46*sin(x*.6+d*.44)+.27*cos(d*.75));
};

function walker(scene) {
  const root=new T.Group();
  scene.add(root);
  function part(parent,shape,color,x,y,z) {
    const mesh=new T.Mesh(shape,new T.MeshLambertMaterial({color,flatShading:true}));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  const dark=0x30353a, coat=0xd16a29, wool=0xffba45;
  const torso=new T.Group();
  torso.position.y=.91;
  root.add(torso);
  const round=(parent,w,h,depth,r,color,x,y,z)=>
    part(parent,new RoundedBoxGeometry(w,h,depth,3,r),color,x,y,z);
  round(torso,.45,.64,.33,.135,coat,0,.26,0);
  round(torso,.46,.11,.345,.045,0xae4824,0,.02,0);
  // Soft cap, ribbed cuff and a loose, striped scarf.
  part(torso,new T.SphereGeometry(.168,18,12),0x462619,0,.75,0).scale.y=1.15;
  part(torso,new T.SphereGeometry(.184,24,16),wool,0,.84,.014);
  part(torso,new T.CylinderGeometry(.195,.19,.094,36),wool,0,.8,.01);
  for(let i=0;i<32;i++){
    const angle=2*PI*i/32;
    part(torso,new T.CapsuleGeometry(.013,.065,3,6),0xffc565,.187*cos(angle),.8,.01+.187*sin(angle));
  }
  part(torso,new T.DodecahedronGeometry(.069,1),0xffdfa1,0,1.038,.04);
  round(torso,.48,.15,.43,.075,0x982c1f,0,.579,0);
  const scarf=round(torso,.1,.38,.059,.024,0xb52d1e,-.232,.411,.185);
  for(const y of [-.13,-.09]) round(scarf,.103,.017,.061,.006,0xffbb65,0,y,0);
  for(let i=0;i<5;i++) part(scarf,new T.CylinderGeometry(.006,.009,.06),0xb12e1e,i*.018-.036,-.2,0);
  // Leather satchel, brass clasps and rolled blanket.
  round(torso,.38,.43,.2,.065,0x794022,0,.292,.213);
  round(torso,.37,.17,.08,.033,0xa86030,0,.398,.303);
  round(torso,.24,.123,.065,.025,0x98502a,0,.17,.32);
  for(const side of [-1,1]){
    round(torso,.034,.186,.021,.006,0x552b1c,side*.116,.38,.348);
    round(torso,.047,.037,.016,.004,0xf5b548,side*.116,.333,.363);
  }
  const blanket=part(torso,new T.CylinderGeometry(.072,.072,.475,18),0x55766a,0,.075,.288);
  blanket.rotation.z=PI/2;
  for(const side of [-1,1]) part(blanket,new T.CylinderGeometry(.075,.075,.033,16),0x4c291b,0,side*.142,0);
  const limbs=[-1,1].map(side=>{
    const joint=(parent,x,y)=>{
      const group=new T.Group();
      group.position.set(x,y,0);
      parent.add(group);
      return group;
    };
    const thigh=joint(root,side*.105,.9), calf=joint(thigh,0,-.435);
    const arm=joint(torso,side*.242,.505), wrist=joint(arm,0,-.305);
    part(thigh,new T.CylinderGeometry(.102,.079,.46,10),dark,0,-.21,0);
    part(calf,new T.CylinderGeometry(.081,.063,.43,10),dark,0,-.195,0);
    round(calf,.16,.15,.28,.045,0x60301b,0,-.39,-.056);
    round(calf,.17,.039,.285,.015,0x261e1c,0,-.45,-.056);
    part(calf,new T.CylinderGeometry(.08,.08,.075,12),0xe8c18d,0,-.288,0);
    part(arm,new T.CapsuleGeometry(.091,.205,4,10),coat,0,-.12,0);
    part(wrist,new T.CylinderGeometry(.083,.067,.28,12),coat,0,-.126,0);
    part(wrist,new T.SphereGeometry(.059,9,8),0x8b543b,0,-.294,0);
    return {side,thigh,calf,arm,wrist};
  });
  return (d,phase,rest)=>{
    torso.rotation.y=.104*sin(phase)*(1-rest);
    torso.rotation.z=.028*cos(phase)*(1-rest);
    scarf.rotation.z=-.26-.16*sin(phase+.4)*(1-rest);
    torso.rotation.x=-.08*(1-rest);
    root.position.set(path(d),-.003-.027*(1-cos(phase*2))*(1-rest),-d);
    root.rotation.y=-Math.atan((path(d+.05)-path(d-.05))*10);
    for(const {side,thigh,calf,arm,wrist} of limbs) {
      const stride=side*sin(phase)*(1-rest);
      const bend=.12+.72*Math.max(0,side*cos(phase))*(1-rest);
      thigh.rotation.x=.36*stride+bend*.5;
      calf.rotation.x=-bend;
      arm.rotation.x=-.32*stride-.09;
      wrist.rotation.x=.25;
    }
  };
}

export function createTrail(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(48,1,.08,160);
  scene.background=new T.Color(0xffedd0);
  scene.fog=new T.FogExp2(0xffebca,.036);
  scene.add(new T.HemisphereLight(0xfff7dd,0xffdbb7,1.72));
  const light=new T.DirectionalLight(0xffefd3,2);
  light.position.set(-6,8,-5);
  scene.add(light);
  let seed=713;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const sun=new T.Mesh(new T.CircleGeometry(9,80),new T.MeshBasicMaterial({color:0xffb332,fog:false}));
  sun.position.set(1,13,-84);
  scene.add(sun);
  for (let i=1;i<=5;i++) {
    const halo=new T.Mesh(new T.CircleGeometry(9+i*2.1,72),
      new T.MeshBasicMaterial({color:0xffcf50,transparent:true,opacity:.095,fog:false,depthWrite:false}));
    halo.position.set(1,13,-84-i*.1);
    scene.add(halo);
  }
  // Layered ridgelines, trail and pines share one vertex-coloured mesh.
  const positions=[],colors=[];
  function triangle(a,b,c,color) {
    positions.push(...a,...b,...c);
    for(let n=0;n<3;n++) colors.push(color.r,color.g,color.b);
  }
  function strip(a,b,c,d,color) {
    triangle(a,b,c,color);
    triangle(c,b,d,color);
  }
  for(let layer=0;layer<4;layer++) {
    const z=-71+layer*10;
    const tone=new T.Color([0xe4bc82,0xbea37d,0x9d996d,0x778261][layer]);
    let prev=0;
    for(let x=-110;x<=110;x++) {
      const y=6-layer*1.7+Math.min(10,Math.abs(x)*.42)+1.6*sin(x*.19+layer*2)+.85*cos(x*.31+layer)+random()*.7;
      strip([x-1,-3,z],[x-1,prev,z],[x,-3,z],[x,y,z],tone);
      prev=y;
    }
  }
  function flush(fog) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog})));
    positions.length=colors.length=0;
  }
  flush(false);
  let prev;
  for(let row=0;row<=176;row++) {
    const d=row*.25-5;
    const points=[];
    for(let col=-35;col<=35;col++) {
      const offset=col*.57+(random()-.5)*.14;
      const x=path(d)+offset;
      points.push([x,height(x,d),-d]);
      const i=col+35;
      if(!prev || !i) continue;
      const onPath=col>=-1 && col<=2;
      const tone=new T.Color(onPath?0xf0d3a0:0x898c56).lerp(new T.Color(onPath?0xffdd92:0xc1b955),valley(d)).multiplyScalar(.86+.11*random()+.075*sin(d*2+x));
      strip(prev[i-1],prev[i],points[i-1],points[i],tone);
    }
    prev=points;
  }
  for(let n=0;n<530;n++) {
    const d=random()*36-2;
    const x=path(d)+(random()<.5?1:-1)*(2.65+random()*17);
    const y=height(x,d);
    const opening=valley(d);
    if(Math.abs(x-path(d))<opening*9 && d<29) continue;
    const h=(1.1+random()*4.7)*(1-.63*opening);
    const green=new T.Color([0x153b30,0x2a4934,0x35553b,0x244638][n%4]);
    for(let tier=0;tier<8;tier++) {
      const radius=h*(.19-tier*.017);
      const base=y+h*(.08+tier*.096);
      const ring=[];
      for(let j=0;j<16;j++) {
        const r=radius*(j%2?.65:1);
        ring.push([x+r*cos(j*PI/8),base+random()*.095*h,-d+r*sin(j*PI/8)]);
      }
      for(let j=0;j<16;j++)
        triangle(ring[j],ring[(j+1)%16],[x,base+h*(.32-tier*.01),-d],green.clone().multiplyScalar(.6+.6*random()+tier*.04));
    }
  }
  for(let i=0;i<6600;i++) {
    const d=random()*27-3;
    const x=path(d)+(i%2?1:-1)*(1.1+random()*6);
    const y=height(x,d);
    if(d>10 && i%5===0) {
      const tip=y+.15+random()*.17;
      const bloom=new T.Color([0xfffcdb,0xffbd32,0xf47734][i%3]);
      triangle([x-.01,y-.02,-d],[x+.01,y-.02,-d],[x,tip,-d],new T.Color(0x5f712f));
      strip([x-.055,tip,-d],[x,tip+.047,-d],[x,tip-.044,-d],[x+.055,tip,-d],bloom);
    }
    triangle([x-.03,y-.03,-d],[x+.03,y-.03,-d],[x+.08,y+random()*.23,-d],new T.Color(i%4?0x596435:0xdba954));
  }
  flush(true);
  const walk=walker(scene);
  const shadow=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x573716,opacity:.3,transparent:true}));
  shadow.rotation.x=-PI/2;
  shadow.scale.set(.34,.69,1);
  scene.add(shadow);
  let width,heightPx;
  return {
    draw(progress,w,h) {
      if(w!==width||h!==heightPx) {
        width=w; heightPx=h;
        renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
        renderer.setSize(w,h,false);
        camera.aspect=w/h;
        camera.updateProjectionMatrix();
      }
      const arrival=T.MathUtils.smoothstep(progress,.57,1);
      const rest=T.MathUtils.smoothstep(progress,.94,1);
      const d=16*(progress-.03*rest);
      scene.fog.density=.043-.021*arrival;
      scene.background.set(0xffebd2).lerp(new T.Color(0xffe1a3),arrival);
      sun.material.color.set(0xde6a31).lerp(new T.Color(0xfff2a0),arrival);
      light.intensity=1.65+arrival*1.4;
      walk(d,(d+.18*sin(.64*d))*PI/.62,rest);
      shadow.position.set(path(d),.014,-d+.05);
      camera.position.set(path(d)*.78,2.04+arrival*1.03,5.15-d+arrival*1.72);
      camera.lookAt(path(d)*.8,1.12+arrival*.69,-d-3.4);
      renderer.render(scene,camera);
    },
    dispose() {
      scene.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose();});
      renderer.dispose();
    }
  };
}
