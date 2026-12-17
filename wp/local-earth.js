/* SaralHelp Local masthead v1 — rotating Earth (ES module).
   Adaptation of the official three.js webgpu_tsl_earth example (mrdoob/three.js).
   Stripped for production: lil-gui/GUI, stats/inspector, OrbitControls.
   await renderer.init() → WebGPU with automatic WebGL2 fallback. Transparent clear,
   textures from Solar System Scope (CC BY 4.0) at 2048x1024 on R2.
   Served from R2 media/site/local-earth.vN.js (immutable; bump version on every change). */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.webgpu.js';
// TSL nodes ship inside the webgpu build under the TSL namespace; no importmap needed
// (the WP head already emits the first importmap, which would shadow ours).
const { step, normalWorldGeometry, output, texture, vec3, vec4, normalize, positionWorld, bumpMap, cameraPosition, color, uniform, mix, uv, max } = THREE.TSL;

const MEDIA = 'https://saralhelp.com/media/site/';
const container = document.getElementById('earth-globe');
if (container) {
  initEarth(container).catch(err => {
    console.warn('[saralhelp-local] Earth unavailable, masthead continues without it:', err);
    container.hidden = true;
  });
}

async function initEarth(container) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let inView = true;

  const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0); // transparent: plate shows through in both themes
  await renderer.init(); // WebGPU when available, WebGL2 fallback otherwise
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 100);
  camera.position.set(3.4, 1.6, 4.4);
  camera.lookAt(0, 0, 0); // OrbitControls did this in the example; required without it

  // Sun fixed in world space; the globe rotating under it sweeps the terminator.
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.position.set(3, 1.2, 2.5);
  scene.add(sun);

  const atmosphereDayColor = uniform(color('#4db2ff'));
  const atmosphereTwilightColor = uniform(color('#bc490b'));
  const roughnessLow = uniform(0.25);
  const roughnessHigh = uniform(0.35);

  const loader = new THREE.TextureLoader();
  let failed = false;
  let needsFrame = true; // reduced-motion users get one frame per change, not a loop
  function loadEarthTexture(url, srgb) {
    const tex = loader.load(url, () => { needsFrame = true; }, undefined, () => {
      if (!failed) { failed = true; console.warn('[saralhelp-local] Earth texture failed to load:', url); }
      container.hidden = true;
    });
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const dayTexture = loadEarthTexture(MEDIA + 'earth_day_2048.jpg', true);
  const nightTexture = loadEarthTexture(MEDIA + 'earth_night_2048.jpg', true);
  const bumpRoughnessCloudsTexture = loadEarthTexture(MEDIA + 'earth_bump_roughness_clouds_2048.jpg', false);

  // Fresnel rim + sun-facing term (from the official example).
  const viewDirection = positionWorld.sub(cameraPosition).normalize();
  const fresnel = viewDirection.dot(normalWorldGeometry).abs().oneMinus().toVar();
  const sunOrientation = normalWorldGeometry.dot(normalize(sun.position)).toVar();
  const atmosphereColor = mix(atmosphereTwilightColor, atmosphereDayColor, sunOrientation.smoothstep(-0.25, 0.75));

  const globeMaterial = new THREE.MeshStandardNodeMaterial();
  const cloudsStrength = texture(bumpRoughnessCloudsTexture, uv()).b.smoothstep(0.2, 1);
  globeMaterial.colorNode = mix(texture(dayTexture), vec3(1), cloudsStrength.mul(2));
  const roughness = max(texture(bumpRoughnessCloudsTexture).g, step(0.01, cloudsStrength));
  globeMaterial.roughnessNode = roughness.remap(0, 1, roughnessLow, roughnessHigh);
  const night = texture(nightTexture);
  const dayStrength = sunOrientation.smoothstep(-0.25, 0.5);
  const atmosphereDayStrength = sunOrientation.smoothstep(-0.5, 1);
  const atmosphereMix = atmosphereDayStrength.mul(fresnel.pow(2)).clamp(0, 1);
  let finalOutput = mix(night.rgb, output.rgb, dayStrength);
  finalOutput = mix(finalOutput, atmosphereColor, atmosphereMix);
  globeMaterial.outputNode = vec4(finalOutput, output.a);
  const bumpElevation = max(texture(bumpRoughnessCloudsTexture).r, cloudsStrength);
  globeMaterial.normalNode = bumpMap(bumpElevation);

  const sphereGeometry = new THREE.SphereGeometry(1, 64, 64);
  const globe = new THREE.Mesh(sphereGeometry, globeMaterial);

  const atmosphereMaterial = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, transparent: true });
  let alpha = fresnel.remap(0.73, 1, 1, 0).pow(3);
  alpha = alpha.mul(sunOrientation.smoothstep(-0.5, 1));
  atmosphereMaterial.outputNode = vec4(atmosphereColor, alpha);
  const atmosphere = new THREE.Mesh(sphereGeometry, atmosphereMaterial);
  atmosphere.scale.setScalar(1.04);

  // Axial tilt (~18deg): tilt the group, spin the globe inside it.
  const tilt = new THREE.Group();
  tilt.rotation.z = 0.32;
  tilt.add(globe, atmosphere);
  scene.add(tilt);

  function applyTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    sun.intensity = dark ? 2.6 : 2; // subtly crisper sun on the dark plate
    atmosphereDayColor.value.set(dark ? 0x7cc4ff : 0x4db2ff);
    needsFrame = true;
  }
  applyTheme();
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  function resize() {
    const w = container.clientWidth || 320, h = container.clientHeight || 320;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    needsFrame = true;
  }
  resize();
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(entries => { inView = entries[0].isIntersecting; }, { threshold: 0 }).observe(container);

  const clock = new THREE.Clock();
  function tick() {
    if (failed || !inView) return;
    if (reducedMotion.matches && !needsFrame) return; // static frame only; no continuous spin
    needsFrame = false;
    const delta = Math.min(clock.getDelta(), 0.05);
    if (!reducedMotion.matches) globe.rotation.y += delta * 0.05; // slow, calm spin
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(tick);
}