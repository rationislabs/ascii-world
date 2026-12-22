import * as THREE from "three";

// candidates, from light to heavy; the ramp is measured in the browser's own font
const CHARS = " .'`,:;-~_^\"!i|l/\\()?+<>=*rcvxzsunoeaJLTYCZUXO0Q#%&@MWB$";

// characters sorted by how much ink they use, spread evenly from empty to full
export function glyphRamp(count) {
  const size = 48, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.font = `bold ${size * 0.8}px monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const ink = [...CHARS].map((c) => {
    g.clearRect(0, 0, size, size);
    g.fillText(c, size / 2, size / 2);
    const pixels = g.getImageData(0, 0, size, size).data;
    let sum = 0;
    for (let i = 3; i < pixels.length; i += 4) sum += pixels[i];
    return [c, sum];
  }).sort((a, b) => a[1] - b[1]);
  const most = ink[ink.length - 1][1], ramp = [];
  for (let k = 0; k < count; k++) {
    const want = (k / (count - 1)) * most;
    const best = ink.reduce((a, b) => (Math.abs(b[1] - want) < Math.abs(a[1] - want) ? b : a));
    if (!ramp.includes(best[0])) ramp.push(best[0]);
  }
  return ramp.join("");
}

function atlas(ramp) {
  const w = 32, h = 56, canvas = document.createElement("canvas");
  canvas.width = w * ramp.length;
  canvas.height = h;
  const g = canvas.getContext("2d");
  g.fillStyle = "#fff";
  g.font = `bold ${h * 0.78}px monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  [...ramp].forEach((c, i) => g.fillText(c, (i + 0.5) * w, h * 0.54));
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

// draws a scene as coloured characters: one character per cell
export class Ascii {
  constructor(renderer, cell = [9, 15]) {
    this.renderer = renderer;
    this.cell = cell;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.ramp = glyphRamp(28);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        picture: { value: this.target.texture },
        glyphs: { value: atlas(this.ramp) },
        cells: { value: new THREE.Vector2() },
        count: { value: this.ramp.length },
      },
      vertexShader: "varying vec2 place; void main() { place = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `
        uniform sampler2D picture, glyphs;
        uniform vec2 cells;
        uniform float count;
        varying vec2 place;
        void main() {
          vec2 cell = floor(place * cells), inside = fract(place * cells);
          // the picture has 2x2 pixels per cell; sampling the middle averages them
          vec3 c = pow(max(texture2D(picture, (cell + 0.5) / cells).rgb, 0.0), vec3(1.0 / 2.2));
          float light = clamp((dot(c, vec3(0.3, 0.59, 0.11)) - 0.07) * 1.9, 0.0, 1.0); // dark cells stay empty
          float k = floor(pow(light, 0.8) * (count - 1.0) + 0.5);
          float ink = texture2D(glyphs, vec2((k + inside.x) / count, inside.y)).r;
          vec3 hue = c / max(max(c.r, max(c.g, c.b)), 1e-3);
          gl_FragColor = vec4(hue * mix(0.45, 1.25, light) * ink, 1.0);
        }`,
      depthTest: false,
    });
    this.screen = new THREE.Scene();
    this.screen.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
    this.camera = new THREE.Camera();
  }

  resize(width, height) {
    const cols = Math.ceil(width / this.cell[0]), rows = Math.ceil(height / this.cell[1]);
    this.target.setSize(cols * 2, rows * 2);
    this.material.uniforms.cells.value.set(cols, rows);
  }

  render(scene, camera) {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.screen, this.camera);
  }
}
