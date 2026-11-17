import * as THREE from 'three';

export interface WormholeModel {
  group: THREE.Group;
  /** From closed, 0, to fully open, 1. */
  setOpen(open: number): void;
  /** From its violet, 0, to the warm white of the way home, 1 (spec 8.2). */
  setWarmth(warmth: number): void;
  update(seconds: number): void;
}

const DISK_RADIUS = 1;
const PARTICLES = 900;
const PARTICLE_INNER = 0.62;
const PARTICLE_OUTER = 1.45;
const MATTER_COLOR = new THREE.Color(0x9fc4ff);
const MATTER_WARM = new THREE.Color(0xffe2b0);

const VERTEX = `
  varying vec2 vPosition;
  void main() {
    vPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// The far region shows through the middle, ringed by a bright spiral that turns inward.
const FRAGMENT = `
  uniform float time;
  uniform float warmth;
  varying vec2 vPosition;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    float radius = length(vPosition);
    if (radius > 1.0) discard;
    float angle = atan(vPosition.y, vPosition.x);

    float twist = angle * 3.0 + log(radius + 0.04) * 7.0 + time * 1.3;
    float arms = 0.5 + 0.5 * sin(twist);
    float fine = 0.5 + 0.5 * sin(twist * 3.0 + 1.7);

    float rim = smoothstep(0.42, 0.62, radius) * (1.0 - smoothstep(0.82, 1.0, radius));
    vec3 hot = mix(vec3(0.42, 0.25, 1.0), vec3(0.6, 0.95, 1.0), arms);
    vec3 color = hot * rim * (0.55 + 0.9 * arms + 0.35 * fine);

    // The bright lip, where light bends around the mouth.
    float lip = exp(-pow((radius - 0.5) * 16.0, 2.0));
    color += vec3(0.85, 0.92, 1.0) * lip * 1.6;

    // The other side: dark, violet and full of stars.
    float inside = 1.0 - smoothstep(0.42, 0.56, radius);
    vec2 cell = floor(vPosition * 70.0 + vec2(time * 0.2, 0.0));
    float star = step(0.975, hash(cell));
    color += inside * (vec3(0.05, 0.015, 0.14) + vec3(0.9, 0.85, 1.0) * star);

    float alpha = max(inside, rim * (0.45 + 0.55 * arms));
    alpha *= 1.0 - smoothstep(0.85, 1.0, radius);
    vec3 warm = vec3(1.0, 0.86, 0.62) * (0.4 + dot(color, vec3(0.33)));
    color = mix(color, warm, warmth * (1.0 - inside * 0.5));
    gl_FragColor = vec4(color, alpha);
  }`;

/** A mouth in space, of radius 1. It looks along +Z and -Z. */
export function createWormholeModel(): WormholeModel {
  const group = new THREE.Group();
  const time = { value: 0 };
  const warmth = { value: 0 };
  const disk = new THREE.Mesh(
    new THREE.CircleGeometry(DISK_RADIUS, 96),
    new THREE.ShaderMaterial({
      uniforms: { time, warmth },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  group.add(disk);

  // Matter falling in: a flat disk of points that turns around the mouth.
  const positions = new Float32Array(PARTICLES * 3);
  for (let i = 0; i < PARTICLES; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = PARTICLE_INNER + Math.random() ** 2 * (PARTICLE_OUTER - PARTICLE_INNER);
    positions.set(
      [Math.cos(angle) * radius, Math.sin(angle) * radius, (Math.random() - 0.5) * 0.06],
      i * 3,
    );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const matterMaterial = new THREE.PointsMaterial({
    color: MATTER_COLOR,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const matter = new THREE.Points(geometry, matterMaterial);
  group.add(matter);

  return {
    group,
    setOpen(open) {
      group.visible = open > 0;
      group.scale.setScalar(Math.max(open, 1e-3));
    },
    setWarmth(value) {
      warmth.value = value;
      matterMaterial.color.copy(MATTER_COLOR).lerp(MATTER_WARM, value);
    },
    update(seconds) {
      time.value += seconds;
      matter.rotation.z += seconds * 0.25;
    },
  };
}
