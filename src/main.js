import * as THREE from "three";
import { PointerLockControls } from "three/addons/controls/PointerLockControls.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { Ascii } from "./ascii.js";
import { EDGE, LANTERNS, POND, STONES, WATER, height, keepOut, random } from "./world.js";

const NIGHT = new THREE.Color(0x02040b);
const WARM = new THREE.Color(0xffa64d);
const EYE = 1.7;

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);
const ascii = new Ascii(renderer);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(NIGHT, 0.022);
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 500);
const clock = new THREE.Clock();
const shared = { time: { value: 0 } };

scene.add(new THREE.HemisphereLight(0x2c3a5c, 0x080c06, 0.45));
const moon = new THREE.DirectionalLight(0xb8c4e6, 0.55);
moon.position.set(-40, 60, -80);
scene.add(moon);

// sky with a moon, drawn far away and without fog
scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, fog: false, depthWrite: false,
  uniforms: { moon: { value: moon.position.clone().normalize() } },
  vertexShader: "varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `
    uniform vec3 moon; varying vec3 dir;
    void main() {
      vec3 c = mix(vec3(0.012, 0.02, 0.055), vec3(0.001, 0.002, 0.006), smoothstep(0.0, 0.35, dir.y));
      float m = dot(normalize(dir), moon);
      c += vec3(0.9, 0.93, 1.0) * (smoothstep(0.9985, 0.9989, m) * 1.2 + pow(max(m, 0.0), 200.0) * 0.08);
      gl_FragColor = vec4(c, 1.0);
    }`,
})));

{ // stars
  const rand = random(7), points = [];
  while (points.length < 600 * 3) {
    const v = new THREE.Vector3(rand() * 2 - 1, rand(), rand() * 2 - 1);
    if (v.length() < 1 && v.y > 0.08) points.push(...v.normalize().multiplyScalar(380).toArray());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0x39415e, size: 2, sizeAttenuation: false, fog: false })));
}

{ // ground
  const geometry = new THREE.PlaneGeometry(240, 240, 200, 200).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  geometry.computeVertexNormals();
  scene.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x16300f })));
}

// pond: a real mirror, rendered small because it ends up as text anyway
const pond = new Reflector(new THREE.CircleGeometry(POND.r + 1, 64), { textureWidth: 384, textureHeight: 384, color: 0x8899aa });
pond.rotateX(-Math.PI / 2);
pond.position.set(POND.x, WATER, POND.z);
scene.add(pond);

// stone lanterns with warm light
const stone = new THREE.MeshLambertMaterial({ color: 0x737880 });
const glow = new THREE.MeshBasicMaterial({ color: 0xffc070 });
for (const { x, z } of LANTERNS) {
  const lantern = new THREE.Group();
  const part = (geometry, y, material = stone) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    lantern.add(mesh);
  };
  part(new THREE.CylinderGeometry(0.42, 0.55, 0.3, 6), 0.15);
  part(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 6), 0.8);
  part(new THREE.BoxGeometry(0.8, 0.14, 0.8), 1.37);
  part(new THREE.BoxGeometry(0.46, 0.46, 0.46), 1.67, glow);
  part(new THREE.ConeGeometry(0.72, 0.42, 4).rotateY(Math.PI / 4), 2.11);
  part(new THREE.SphereGeometry(0.11, 8, 6), 2.37);
  const light = new THREE.PointLight(WARM, 30, 20, 1.6);
  light.position.y = 1.67;
  lantern.add(light);
  lantern.position.set(x, height(x, z) - 0.05, z);
  lantern.rotation.y = Math.atan2(x - POND.x, z - POND.z);
  scene.add(lantern);
}

// paper lanterns drifting on the water
const floating = [...Array(7)].map((_, i) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.42), new THREE.MeshBasicMaterial({ color: 0xffd890 }));
  scene.add(mesh);
  return { mesh, r: 2 + (i * 1.17) % 7.5, speed: 0.025 + 0.012 * (i % 3), start: i * 0.9 };
});

// standing stones; walking up to one shows its line
for (const { x, z } of STONES) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.9, 0.32), new THREE.MeshLambertMaterial({ color: 0x5b5f66 }));
  mesh.position.set(x, height(x, z) + 0.85, z);
  mesh.rotation.y = Math.atan2(x - POND.x, z - POND.z);
  scene.add(mesh);
}

{ // pines around the edge
  const rand = random(3), count = 170;
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 7, 7).translate(0, 3.2, 0),
    new THREE.MeshLambertMaterial({ color: 0x0f2218 }), count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, r = EDGE - 10 + rand() * 45, x = r * Math.cos(a), z = r * Math.sin(a), s = 0.7 + rand() * 0.9;
    trees.setMatrixAt(i, m.compose(new THREE.Vector3(x, height(x, z) - 0.3, z), new THREE.Quaternion(), new THREE.Vector3(s, s * (0.8 + rand() * 0.6), s)));
  }
  scene.add(trees);
}

const lanternPositions = LANTERNS.map(({ x, z }) => new THREE.Vector3(x, height(x, z) + 1.67, z));
const fogUniforms = { fogColor: { value: NIGHT }, fogDensity: { value: scene.fog.density } };

{ // grass: one blade shape, drawn many times, bent by the wind in the shader
  const rand = random(11), count = 60000, offsets = [], shapes = [];
  while (offsets.length < count * 3) {
    const x = (rand() * 2 - 1) * 62, z = (rand() * 2 - 1) * 62;
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.6 || Math.hypot(x, z) > 64) continue;
    offsets.push(x, height(x, z), z);
    shapes.push(rand() * Math.PI, 0.3 + rand() * 0.5, rand());
  }
  const blade = new THREE.InstancedBufferGeometry();
  blade.setAttribute("position", new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, -0.035, 0.5, 0, 0.035, 0.5, 0, 0, 1, 0], 3));
  blade.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  blade.setAttribute("offset", new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
  blade.setAttribute("shape", new THREE.InstancedBufferAttribute(new Float32Array(shapes), 3));
  blade.instanceCount = count;
  const grass = new THREE.Mesh(blade, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...shared, ...fogUniforms, lanterns: { value: lanternPositions }, warm: { value: WARM } },
    vertexShader: `
      uniform float time; uniform vec3 lanterns[${LANTERNS.length}];
      attribute vec3 offset, shape;
      varying float tip, depth; varying vec3 lit;
      void main() {
        tip = position.y;
        float c = cos(shape.x), s = sin(shape.x);
        vec3 p = vec3(position.x * c, position.y * shape.y, position.x * s);
        float wind = sin(time * 1.3 + offset.x * 0.21 + offset.z * 0.13) + 0.5 * sin(time * 2.9 + offset.x * 0.7);
        p.x += wind * 0.18 * tip * tip;
        p.z += 0.08 * tip * tip * sin(time + offset.z);
        vec3 world = offset + p;
        lit = vec3(0.0);
        for (int i = 0; i < ${LANTERNS.length}; i++) {
          float d = distance(world, lanterns[i]);
          lit += vec3(1.0, 0.6, 0.28) * 1.6 / (1.0 + d * d * 0.09);
        }
        vec4 view = modelViewMatrix * vec4(world, 1.0);
        depth = -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform vec3 fogColor; uniform float fogDensity;
      varying float tip, depth; varying vec3 lit;
      void main() {
        vec3 base = mix(vec3(0.02, 0.07, 0.015), vec3(0.12, 0.36, 0.07), tip);
        vec3 c = base * (0.5 + lit) + vec3(0.01, 0.02, 0.03) * tip;
        float fog = 1.0 - exp(-fogDensity * fogDensity * depth * depth);
        gl_FragColor = vec4(mix(c, fogColor, fog), 1.0);
      }`,
  }));
  grass.frustumCulled = false;
  scene.add(grass);
}

{ // fireflies
  const rand = random(5), count = 260, places = [];
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, r = 4 + rand() * 40, x = r * Math.cos(a), z = POND.z * 0.5 + r * Math.sin(a);
    places.push(x, Math.max(height(x, z), WATER) + 0.5 + rand() * 2.2, z, rand() * 100);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(places.filter((_, i) => i % 4 < 3), 3));
  geometry.setAttribute("seed", new THREE.Float32BufferAttribute(places.filter((_, i) => i % 4 === 3), 1));
  const flies = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time; attribute float seed; varying float glow;
      void main() {
        vec3 p = position + vec3(sin(time * 0.4 + seed), 0.5 * sin(time * 0.7 + seed * 2.0), cos(time * 0.3 + seed * 3.0)) * 1.4;
        glow = pow(max(0.0, sin(time * (0.8 + fract(seed) * 0.9) + seed)), 3.0);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 40.0 / -view.z;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      varying float glow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.4) * glow * smoothstep(0.5, 0.1, d) * 2.0, 1.0);
      }`,
  }));
  flies.frustumCulled = false;
  scene.add(flies);
}

/* ---------- walking ---------- */

const controls = new PointerLockControls(camera, document.body);
const intro = document.getElementById("intro"), caption = document.getElementById("caption");
const held = new Set();
const start = new URLSearchParams(location.search).get("at")?.split(",").map(Number); // x,z,turn,look for tests
camera.position.set(start?.[0] ?? -4, 0, start?.[1] ?? 9);
camera.rotation.set(start?.[3] ?? -0.08, start?.[2] ?? -0.25, 0, "YXZ");
let walked = 0;

intro.addEventListener("click", () => controls.lock());
controls.addEventListener("lock", () => intro.hidden = true);
controls.addEventListener("unlock", () => intro.hidden = false);
addEventListener("keydown", (e) => {
  held.add(e.code);
  if (e.code === "Equal" || e.code === "Minus") { // bigger or smaller characters
    const k = e.code === "Equal" ? 1 : -1;
    ascii.cell = [Math.min(14, Math.max(4, ascii.cell[0] + k)), Math.min(24, Math.max(7, ascii.cell[1] + 2 * k))];
    resize();
  }
});
addEventListener("keyup", (e) => held.delete(e.code));
addEventListener("blur", () => held.clear());

function walk(step) {
  const ahead = (held.has("KeyW") || held.has("ArrowUp")) - (held.has("KeyS") || held.has("ArrowDown"));
  const side = (held.has("KeyD") || held.has("ArrowRight")) - (held.has("KeyA") || held.has("ArrowLeft"));
  if (controls.isLocked && (ahead || side)) {
    const speed = (held.has("ShiftLeft") || held.has("ShiftRight") ? 8 : 3.6) * step / Math.hypot(ahead, side);
    controls.moveForward(ahead * speed);
    controls.moveRight(side * speed);
    walked += speed;
  }
  const [x, z] = keepOut(camera.position.x, camera.position.z);
  camera.position.set(x, height(x, z) + EYE + 0.05 * Math.sin(walked * 2.2), z);
  const near = STONES.find((s) => Math.hypot(s.x - x, s.z - z) < 4.5);
  if (near) caption.querySelector("span").textContent = near.text;
  caption.classList.toggle("shown", Boolean(near));
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  ascii.resize(innerWidth, innerHeight);
}
addEventListener("resize", resize);
resize();

renderer.setAnimationLoop(() => {
  const step = Math.min(clock.getDelta(), 0.1);
  shared.time.value += step;
  floating.forEach(({ mesh, r, speed, start }) => {
    const a = start + shared.time.value * speed;
    mesh.position.set(POND.x + r * Math.cos(a), WATER + 0.2 + 0.04 * Math.sin(shared.time.value * 1.7 + start), POND.z + r * Math.sin(a));
    mesh.rotation.y = a * 0.6;
  });
  walk(step);
  ascii.render(scene, camera);
});
