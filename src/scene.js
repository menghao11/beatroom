import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { drums } from './lessons.js';
import { createVenue } from './venue.js';

export function createStudio(host, markerLayer, loading, hitDrum) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias:true });
  } catch {
    loading.textContent = '当前设备无法显示 3D 鼓组，仍可使用键盘或下方键位演奏。';
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#201529');
  scene.fog = new THREE.FogExp2('#21152d', .082);
  const camera = new THREE.PerspectiveCamera(48, 1, .045, 28);
  const view = { yaw:0, pitch:0 };
  let studio;
  let room;
  let venue;
  let onStage = false;
  scene.add(new THREE.HemisphereLight('#d5baff','#32203e',2.35));
  function light(color, intensity, position, shadow = false) {
    const lamp = new THREE.DirectionalLight(color,intensity);
    lamp.position.set(...position);
    lamp.castShadow = shadow;
    if (shadow) {
      lamp.shadow.mapSize.set(1024,1024);
      Object.assign(lamp.shadow.camera,{left:-3,right:3,top:3,bottom:-3,far:12});
      lamp.shadow.normalBias = .018;
    }
    scene.add(lamp);
  }
  light('#ffe6cf',3.0,[-3,5,3],true);
  light('#b575ff',2.1,[4,2,-4]);
  light('#b4b9fb',.8,[1,1,3]);
  const glow = new THREE.PointLight('#914cff',18,8,2);
  glow.position.set(0,1.8,-3.1);
  scene.add(glow);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const requested = new Map();
  const parts = new Map();
  const markers = new Map();
  const projected = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  let width = 1;
  let height = 1;
  let drag;

  for (const drum of drums) {
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'marker';
    marker.setAttribute('aria-label', drum.label + ' ' + drum.key);
    marker.style.setProperty('--drum', drum.color);
    marker.innerHTML = `<kbd>${drum.key}</kbd><span>${drum.label}</span>`;
    marker.addEventListener('click', () => hitDrum(drum.id));
    marker.hidden = true;
    markerLayer.append(marker);
    markers.set(drum.id, marker);
  }

  new GLTFLoader().load(import.meta.env.BASE_URL + 'models/drum-studio.glb', result => {
    studio = result.scene;
    scene.add(studio);
    room = studio.getObjectByName('Studio');
    if (room) room.visible = !onStage;
    for (const drum of drums) {
      const part = studio.getObjectByName(drum.object);
      if (!part) continue;
      part.traverse(object => { object.userData.drum = drum.id; });
      parts.set(drum.id, part);
    }
    studio.traverse(object => {
      if (!object.isMesh) return;
      object.castShadow = Boolean(object.userData.drum) || object.parent.name === 'Sticks';
      object.receiveShadow = true;
    });
    loading.hidden = true;
  }, undefined, error => {
    console.error(error);
    loading.textContent = '鼓组加载失败，仍可使用键盘或下方键位演奏。';
  });

  new ResizeObserver(() => {
    width = Math.max(1,host.clientWidth);
    height = Math.max(1,host.clientHeight);
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.clamp(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(44/2)) / Math.min(1,camera.aspect/1.92)) * 180 / Math.PI, 44, 77);
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
  }).observe(host);

  function beat(now) {
    camera.position.set(view.yaw * .21, 2.12 + view.pitch * .22, 2.55);
    lookAt.set(view.yaw, (onStage ? 1.12 : .79) + view.pitch, -.63);
    if (onStage) venue.update(now);
    camera.lookAt(lookAt);
    camera.updateMatrixWorld();
    if (studio) {
      for (const drum of drums) {
        const marker = markers.get(drum.id);
        const impulse = Math.max(0,1-(now-(requested.get(drum.id) ?? -Infinity))/240);
        const part = parts.get(drum.id);
        if (part) part.position.y = Math.sin(impulse * Math.PI * 3) * impulse * .019;
        const position = new THREE.Vector3(...drum.position);
        if (drum.id === 'kick') position.set(.05,.56,-.22);
        if (drum.id === 'snare') position.z += .07;
        projected.copy(position).project(camera);
        const x=(projected.x+1)*width*.5;
        const y=(1-projected.y)*height*.5;
        marker.hidden = projected.z > 1 || x < 22 || x > width-22 || y < 18 || y > height-18;
        marker.style.left = x + 'px';
        marker.style.top = y + 'px';
        marker.classList.toggle('hit',impulse > 0);
      }
    }
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(beat);
  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id:event.pointerId, x:event.clientX, y:event.clientY, yaw:view.yaw, pitch:view.pitch, moved:false };
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX-drag.x;
    const dy = event.clientY-drag.y;
    drag.moved ||= Math.hypot(dx,dy) > 6;
    if (!drag.moved) return;
    view.yaw = THREE.MathUtils.clamp(drag.yaw - dx*.005,-1.5,1.5);
    view.pitch = THREE.MathUtils.clamp(drag.pitch + dy*.004,-.62,.65);
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const click = !drag.moved;
    drag = null;
    if (!click || !studio) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set((event.clientX-rect.left)/width*2-1, 1-(event.clientY-rect.top)/height*2);
    raycaster.setFromCamera(pointer,camera);
    const hit = raycaster.intersectObjects([...parts.values()],true)[0];
    if (hit) hitDrum(hit.object.userData.drum);
  });
  return {
    setStage(active) {
      onStage = active;
      if (active && !venue) {
        venue = createVenue();
        scene.add(venue.group);
      }
      if (venue) venue.group.visible = active;
      if (room) room.visible = !active;
      scene.background.set(active ? '#120f22' : '#201529');
      scene.fog.color.set(active ? '#16142a' : '#21152d');
      this.reset();
    },
    setPlaying(playing) { venue?.setPlaying(playing); },
    celebrate() { if (onStage) venue.cheer(performance.now()); },
    hit(id) { requested.set(id,performance.now()); },
    cue(ids) { for (const [id, marker] of markers) marker.classList.toggle('cue',ids.includes(id)); },
    reset() { view.yaw = 0; view.pitch = 0; }
  };
}
