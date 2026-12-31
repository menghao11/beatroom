import * as THREE from 'three';

export function createVenue() {
  const group = new THREE.Group();
  const material = (color, emissive = 0) => new THREE.MeshStandardMaterial({ color, emissive:color, emissiveIntensity:emissive });
  const floor = material('#252033');
  const dark = material('#171225');
  const steel = material('#46425c');
  const pink = material('#ff4c92', 2);
  const blue = material('#5a9eff', 2);
  const mint = material('#d8ff7c', 2);
  const shirt = material('#b3a6be');
  const skin = material('#a67564');
  const hair = material('#241b35');
  const sphere = new THREE.IcosahedronGeometry(1,1);
  const cube = new THREE.BoxGeometry(1,1,1);
  const rod = new THREE.CylinderGeometry(.5,.5,1,8);
  const torso = new THREE.CylinderGeometry(.20,.26,.50,7);
  const performers = [];

  function mesh(parent, geometry, mat, x,y,z, sx,sy,sz) {
    const object = new THREE.Mesh(geometry,mat);
    object.position.set(x,y,z);
    object.scale.set(sx,sy,sz);
    parent.add(object);
    return object;
  }
  const box = (mat,x,y,z,sx,sy,sz,parent=group) => mesh(parent,cube,mat,x,y,z,sx,sy,sz);
  box(floor,0,-.1,.05,15,.2,6.35);
  box(pink,0,.01,-3.14,14,.03,.04);
  box(dark,0,-.61,-9,20,.18,12);
  box(dark,0,2,-14.6,22,9,.21);
  box(steel,0,-.21,-3.85,14,.16,.07);
  for (const side of [-1,1]) {
    box(steel,side*5,1.65,-3.5,.10,4.7,.10);
    for (let row=0;row<3;row++) {
      box(dark,side*3.3,.32+row*.58,-2.52,.63,.52,.4);
      box(row%2 ? pink : blue,side*3.3,.17+row*.58,-2.72,.44,.025,.015);
    }
    for (let row=0;row<7;row++) {
      box(side<0 ? blue : pink,side*(3.8+row*.42),.25,-11.7,.06,1.22,.09);
    }
  }
  box(steel,0,3.91,-3.5,10,.13,.15);
  for (let i=-3;i<=3;i++) {
    const bulb = i % 2 === 0 ? blue : pink;
    box(dark,i*1.3,3.70,-3.50,.29,.26,.28);
    mesh(group,sphere,bulb,i*1.3,3.62,-3.35,.11,.092,.07);
  }

  function player(role, x,z, outfit, instrument) {
    const body = new THREE.Group();
    group.add(body);
    body.position.set(x,.03,z);
    box(dark,-.12,.37,0,.19,.65,.23,body);
    box(dark,.13,.37,0,.19,.65,.23,body);
    box(steel,-.12,.08,-.05,.24,.11,.34,body);
    box(steel,.13,.08,-.05,.24,.11,.34,body);
    mesh(body,torso,outfit,0,.97,0,1.12,1.1,.86);
    mesh(body,sphere,skin,0,1.44,-.03,.153,.2,.144);
    mesh(body,sphere,hair,0,1.52,.037,.167,.15,.151);
    const arms = new THREE.Group();
    body.add(arms);
    arms.position.y = .98;
    mesh(arms,rod,outfit,-.28,-.045,-.12,.15,.36,.15).rotation.x = -.83;
    mesh(arms,rod,outfit,.26,0,-.16,.15,.34,.15).rotation.x = -.90;
    mesh(arms,sphere,skin,-.28,.105,-.27,.075,.075,.075);
    mesh(arms,sphere,skin,.26,.109,-.31,.075,.075,.075);
    if (role === 'singer') {
      mesh(body,rod,steel,0,.71,-.39,.024,1.31,.024);
      mesh(body,sphere,dark,0,1.38,-.34,.052,.067,.058);
      box(steel,0,.04,-.39,.37,.035,.29,body);
    } else {
      const guitar = new THREE.Group();
      guitar.position.set(-.13,-.03,-.32);
      guitar.rotation.z = role === 'bass' ? .65 : -.72;
      arms.add(guitar);
      mesh(guitar,sphere,instrument,0,-.03,0,.206,.26,.075);
      box(dark,0,.05,-.073,.14,.18,.025,guitar);
      box(steel,0,.37,0,.075,.55,.061,guitar);
      box(instrument,0,.66,0,.105,.135,.074,guitar);
    }
    performers.push({ body, arms, phase:performers.length*1.4 });
  }
  player('bass',-1.82,-2.0,material('#4f7caa'),blue);
  player('singer',.04,-2.68,material('#9a3d6c'),pink);
  player('guitar',1.82,-2.0,material('#6b518f'),mint);

  let seed = 34;
  function random() {
    seed = (1664525*seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const people = Array.from({ length:132 },(_,index) => ({
    x:(index % 12 - 5.5)*.61 + (random()-.5)*.45,
    z:-4.30 - Math.floor(index / 12)*.63 - random()*.26,
    y:-.60 + random()*.31 + Math.floor(index / 12)*.055,
    phase:random()*Math.PI*2,
    size:.86 + random()*.26,
    glow:random(),
  }));
  const clothes = new THREE.InstancedMesh(torso,shirt,people.length);
  const heads = new THREE.InstancedMesh(sphere,skin,people.length);
  const arms = new THREE.InstancedMesh(rod,shirt,people.length);
  const sticks = new THREE.InstancedMesh(rod,new THREE.MeshBasicMaterial({color:'#fff'}),people.length);
  const colors = ['#39bae4','#fb62b3','#c8fb69','#9474fe'];
  const outfits = ['#4a425b','#876489','#547391','#795174','#8c735e'];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i=0;i<people.length;i++) {
    color.set(outfits[i % outfits.length]);
    clothes.setColorAt(i,color);
    arms.setColorAt(i,color);
    color.set(colors[i % colors.length]);
    sticks.setColorAt(i,color);
  }
  for (const batch of [clothes,heads,arms,sticks]) {
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    batch.frustumCulled = false;
    group.add(batch);
  }

  const wash = new THREE.PointLight('#c963ff',42,11,2);
  wash.position.set(.1,2.7,-4);
  const rim = new THREE.PointLight('#60a5ff',56,12,2);
  rim.position.set(2,2.9,-7);
  group.add(wash,rim);
  let cheeringUntil = 0;
  let playing = false;

  function set(batch,index,x,y,z,sx,sy,sz,angle=0) {
    dummy.position.set(x,y,z);
    dummy.scale.set(sx,sy,sz);
    dummy.rotation.z = angle;
    dummy.updateMatrix();
    batch.setMatrixAt(index,dummy.matrix);
  }

  return {
    group,
    cheer(now) { cheeringUntil = now + 2700; },
    setPlaying(value) { playing = value; },
    update(now) {
      const seconds = now/1000;
      const reaction = Math.max(0,Math.min(1,(cheeringUntil-now)/900));
      const motion = playing ? 1 : .55;
      for (const [i,person] of people.entries()) {
        const { x,y,z,size,phase,glow } = person;
        const sway = Math.sin(seconds*(1.7+reaction*2.4)+phase);
        const lift = Math.abs(sway)*(.10+reaction*.23);
        const shoulder = y + .78*size + lift;
        set(clothes,i,x,shoulder,z,1*size,1.1*size,.75*size,sway*.12);
        set(heads,i,x,shoulder+.36*size,z,.127*size,.159*size,.128*size);
        const raised = glow < .44 + reaction*.58;
        const angle = sway*(.49+reaction*.73);
        const handX = x - Math.sin(angle)*.25 + .17*size;
        const handY = shoulder + (raised ? .40 : .04)*size;
        set(arms,i,handX,handY,z,.10*size,.43*size,.10*size,raised ? angle : -1.35);
        set(sticks,i,handX-Math.sin(angle)*.24,handY+.205,z,.031*size,raised ? (.23+reaction*.10)*size : 0,.031*size,angle);
      }
      for (const batch of [clothes,heads,arms,sticks]) batch.instanceMatrix.needsUpdate = true;
      for (const { body,arms:playerArms,phase } of performers) {
        body.rotation.z = Math.sin(seconds*3.4+phase)*.095*motion;
        playerArms.rotation.y = Math.sin(seconds*5.5+phase)*.16*motion;
      }
      wash.intensity = 44 + reaction*(27 + 11*Math.sin(seconds*8));
      rim.intensity = 53 + reaction*39;
    }
  };
}
