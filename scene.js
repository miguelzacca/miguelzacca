import {
  Color,
  InstancedMesh,
  Object3D,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// A ring of individually machined fins. Compute the studio reflections from
// the view normal instead of loading an environment map or postprocessing.
const vertexShader = `
  varying vec3 vNormal;
  varying vec3 vLocal;
  varying vec3 vFace;
  varying float cap;
  void main() {
    vNormal = normalMatrix * mat3(instanceMatrix) * normal;
    vLocal = position;
    vFace = normal;
    cap = float(gl_InstanceID == 0 || gl_InstanceID == 33 || gl_InstanceID == 34 || gl_InstanceID == 81 || gl_InstanceID == 82 || gl_InstanceID == 115);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }
`;

const fragmentShader = `
  varying vec3 vNormal;
  varying vec3 vLocal;
  varying vec3 vFace;
  varying float cap;
  uniform vec3 tint;
  uniform float mark;

  float panel(float axis, float width) {
    return 1. - smoothstep(0., width, abs(axis));
  }
  void main() {
    vec3 n = normalize(vNormal);
    vec3 ray = reflect(vec3(0.,0.,-1.), n);
    float edge = smoothstep(.58, 1., max(abs(vLocal.x)/.69, abs(vLocal.y)/.38));
    float ambient = mix(1., .12 + .83 * edge, abs(vFace.z));
    ambient = mix(ambient, .92, cap*mark);
    float key = dot(n, normalize(vec3(-.45,.85,.5)));
    float daylight = .44 + .56 * key;
    float strip = panel(ray.y - .6*ray.x - .4, .52) + .4 * panel(ray.x + .64, .22);
    float shine = panel(ray.y - .6*ray.x - .45, .14) + panel(ray.x - .8, .22);
    float rim = pow(1. - max(0., n.z), 3.);
    vec3 pigment = tint * (.37 + .82 * daylight + .29*strip);
    pigment.g *= .46 + .67*daylight;
    vec3 light = vec3(1.,.83,.64) * (.32 * shine + .16 * rim + .14 * max(0.,key));
    gl_FragColor = vec4((pigment + light) * ambient, 1.);
  }
`;

const count = 116;
const tau = 2 * Math.PI;

export function createSculpture(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const camera = new OrthographicCamera(-2.25, 2.25, 2.25, -2.25, 1, 20);
  camera.position.z = 8;
  const scene = new Scene();
  const geometry = new RoundedBoxGeometry(1.38, 0.76, 0.039, 2, 0.013);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { mark: { value: 0 }, tint: { value: new Color().setRGB(1, 0.14, 0.003) } },
  });
  const wheel = new InstancedMesh(geometry, material, count);
  wheel.frustumCulled = false;
  scene.add(wheel);
  const fin = new Object3D();
  function draw({ x = 0, y = 0, phase = 0, spread = 0 }) {
    material.uniforms.mark.value = 0;
    fin.scale.setScalar(1);
    wheel.rotation.set(-0.62 + x, -0.42 + y, -0.12);
    for (let i = 0; i < count; i++) {
      const angle = (tau * i) / count;
      const radius = 1.285 + 0.045 * Math.cos(3 * angle) + spread;
      fin.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0.22 * Math.sin(3 * angle));
      fin.rotation.set(0, 0, angle);
      fin.rotateX(Math.PI / 2);
      fin.rotateZ(angle * 1.5 + 0.08 + phase);
      fin.updateMatrix();
      wheel.setMatrixAt(i, fin.matrix);
    }
    wheel.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  function drawMark(turn = 0) {
    material.uniforms.mark.value = 1;
    wheel.rotation.set(-0.33 + turn * 0.4, -0.22 + turn * 0.81, 0.16);
    // A folded Z: each stroke is a run of individually tilted fins.
    for (let i = 0; i < count; i++) {
      const bar = i < 34 || i >= 82;
      const side = i < 34 ? 1 : -1;
      const t = bar ? (i % 82) / 33 : (i - 34) / 47;
      const u = t * 2 - 1;
      const ripple = Math.sin(t * Math.PI + turn * 2);
      if (bar) {
        fin.position.set(side * (u * 1.22 + 0.23), side * (1.37 + turn ** 2 * 0.32), 0.1 * ripple);
        fin.rotation.set(0, Math.PI / 2, 0);
      } else {
        fin.position.set(-u * 1.06, -u * 0.72, 0.04 + 0.17 * ripple);
        fin.rotation.set(0, 0, 0.595);
        fin.rotateY(Math.PI / 2);
      }
      fin.rotateZ(0.07 + 0.36 * ripple + turn * 0.65);
      fin.scale.set(0.74, 0.85, bar ? 1 : 1.22);
      fin.updateMatrix();
      wheel.setMatrixAt(i, fin.matrix);
    }
    wheel.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  return {
    draw,
    drawMark,
    resize(size) {
      renderer.setSize(size, size, false);
    },
    dispose() {
      wheel.dispose();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
