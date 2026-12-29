import {
  WebGPURenderer,
  Scene,
  PerspectiveCamera,
  Mesh,
  NodeMaterial,
  Vector2,
  Vector3,
  TubeGeometry,
  Curve,
  PlaneGeometry,
  InstancedMesh,
  AdditiveBlending,
  RenderPipeline,
  ACESFilmicToneMapping,
  DoubleSide,
} from "three/webgpu";
import {
  Fn,
  pass,
  uniform,
  vec2,
  vec3,
  vec4,
  float,
  uv,
  screenUV,
  normalView,
  positionViewDirection,
  reflect,
  refract,
  dot,
  mix,
  abs,
  sin,
  cos,
  pow,
  exp,
  length,
  normalize,
  clamp,
  smoothstep,
  instanceIndex,
  hash,
  positionGeometry,
} from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { flow } from "./flow.js";

// Three lobes weaving over and under one another, with an asymmetric vertical twist.
class Orbit extends Curve {
  getPoint(t, out = new Vector3()) {
    const a = t * 2 * Math.PI;
    return out.set(
      0.52 * Math.sin(a) + 1.12 * Math.sin(2 * a),
      0.52 * Math.cos(a) - 1.12 * Math.cos(2 * a),
      -0.62 * Math.sin(3 * a),
    );
  }
}
const profiles = [
  { name: "Performance", pixels: 420, grid: 72, dust: 220, fps: 30 },
  { name: "Balanced", pixels: 680, grid: 112, dust: 700, fps: 45 },
  { name: "High", pixels: 1080, grid: 176, dust: 1800, fps: 60 },
  { name: "Ultra", pixels: 1600, grid: 256, dust: 4000, fps: 60 },
];
export async function createScene(canvas, options, forceWebGL, status, lost, policy) {
  const renderer = new WebGPURenderer({
    canvas,
    forceWebGL,
    alpha: false,
    antialias: false,
  });
  try {
    await renderer.init();
  } catch (error) {
    try { renderer.dispose(); } catch { /* backend did not finish setup */ }
    canvas.remove();
    throw error;
  }
  const api = renderer.backend.isWebGPUBackend ? "WebGPU" : "WebGL 2";
  let disposed = false;
  renderer.onDeviceLost = (info) => {
    if (!disposed) lost(info);
  };
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene(),
    camera = new PerspectiveCamera(39, 1, 0.1, 40);
  camera.position.z = 6.5;
  const budget = policy.levels;
  const limit = renderer.backend.device?.limits.maxTextureDimension2D ??
    renderer.backend.gl?.getParameter(renderer.backend.gl.MAX_TEXTURE_SIZE) ?? 1600;
  let time = 0, last = 0, size = 0;
  const t = uniform(0),
    mouse = uniform(new Vector2()),
    vel = new Vector2();
  const rich = uniform(1);
  const fluid = options.fluid && !options.still ? flow(renderer) : null;
  const field = fluid
    ? fluid.display.sample(vec2(screenUV.x, screenUV.y.oneMinus()))
    : vec4(0);
  const pearl = vec3(0.68, 0.8, 1.12),
    ice = vec3(0.065, 1.05, 0.78),
    copper = vec3(1.65, 0.48, 0.17);
  const background = new NodeMaterial();
  background.depthWrite = false;
  background.fragmentNode = Fn(() => {
    const p = screenUV.sub(0.5).mul(2).add(field.xy.mul(0.12));
    const radius = length(p);
    const glow = exp(radius.mul(radius).mul(-2.4));
    const hue = sin(p.x.mul(3).add(p.y.mul(2)).add(t.mul(0.4)))
      .mul(0.5)
      .add(0.5);
    const color = mix(ice, pearl, hue);
    let light = glow
      .mul(0.018)
      .add(abs(field.z).mul(0.48))
      .add(field.w.mul(0.25));
    if (options.light) {
      // Integrate a twisted, illuminated density field along the view ray.
      let fog = float(0);
      for (let i = 0; i < 8; i++) {
        const depth = i / 8;
        const x = p.x.add(mouse.x.mul(depth * 0.16)),
          y = p.y.sub(mouse.y.mul(depth * 0.14));
        const band = y
          .add(
            sin(
              x
                .mul(4)
                .add(t.mul(0.35))
                .add(depth * 3),
            ).mul(0.32),
          )
          .add(depth - 0.45);
        fog = fog.add(exp(band.mul(band).mul(-85)).mul(1 - depth));
      }
      light = light.add(fog.mul(0.025).mul(glow).mul(rich));
    }
    return vec4(color.mul(light), 1);
  })();
  const plane = new Mesh(new PlaneGeometry(12, 12), background);
  plane.position.z = -4;
  plane.renderOrder = -2;
  scene.add(plane);

  // Analytic softboxes form the light studio reflected and refracted by the tube.
  const studio = Fn(([ray]) => {
    const p = ray.add(vec3(mouse.mul(0.23), 0));
    const beam = pow(abs(dot(ray, normalize(vec3(0.6, 0.72, 0.42)))), 28);
    const line = exp(abs(p.y.add(p.x.mul(0.46)).sub(0.26)).mul(-31));
    const rim = exp(abs(p.x.sub(p.z.mul(0.36)).add(0.4)).mul(-17));
    const base = mix(pearl, ice, smoothstep(-0.8, 0.85, p.x));
    // A second, broad strip light sweeps across the curved glass.
    const strip = smoothstep(0.53, 0.58, p.z).mul(
      smoothstep(0.64, 0.86, p.z).oneMinus(),
    );
    return base
      .mul(0.017)
      .add(pearl.mul(strip.mul(1.18)))
      .add(base.mul(rim.mul(2.1)))
      .add(vec3(3.5, 3.8, 4).mul(line))
      .add(copper.mul(beam.mul(3)))
      .add(ice.mul(pow(abs(ray.y), 16).mul(1.8)));
  });
  const crystal = new NodeMaterial();
  crystal.fragmentNode = Fn(() => {
    const n = normalize(normalView.add(vec3(field.xy.mul(0.14), 0)));
    const v = normalize(positionViewDirection),
      incoming = v.negate();
    const angle = clamp(dot(n, v), 0, 1);
    const fresnel = pow(angle.oneMinus(), 5).mul(0.94).add(0.06);
    const reflection = studio(reflect(incoming, n));
    const trace = Fn(([eta]) => {
      const inside = refract(incoming, n, eta);
      // Approximate the far interface by the local osculating sphere.
      const far = normalize(n.sub(inside.mul(dot(n, inside).mul(2))));
      const exit = refract(inside, far.negate(), float(1).div(eta));
      const bounced = reflect(inside, far);
      const absorption = exp(vec3(-0.5, -0.24, -0.05).mul(abs(dot(inside, n))));
      return studio(exit)
        .mul(absorption)
        .add(studio(bounced).mul(0.23).mul(rich));
    });
    let transmitted = trace(float(0.676));
    if (options.dispersion && options.glass) {
      transmitted = vec3(
        trace(float(0.696)).r,
        transmitted.g,
        trace(float(0.65)).b,
      );
    }
    const body = options.glass
      ? mix(transmitted, reflection, fresnel.add(0.12))
      : reflection;
    const edge = mix(ice, pearl, smoothstep(-0.6, 0.65, n.x)).mul(
      pow(angle.oneMinus(), 2.8),
    );
    const caustic = pow(
      sin(uv().y.mul(31.416).add(uv().x.mul(37.7)).add(t))
        .mul(0.5)
        .add(0.5),
      24,
    );
    return vec4(
      body
        .add(edge.mul(1.9))
        .add(pearl.mul(caustic.mul(0.07)))
        .add(vec3(0.004, 0.009, 0.01)),
      1,
    );
  })();
  const sculpture = new Mesh(
    new TubeGeometry(new Orbit(), 320, 0.314, 56, true),
    crystal,
  );
  scene.add(sculpture);
  const dustMaterial = new NodeMaterial();
  dustMaterial.transparent = true;
  dustMaterial.depthWrite = false;
  dustMaterial.blending = AdditiveBlending;
  dustMaterial.side = DoubleSide;
  dustMaterial.positionNode = Fn(() => {
    const seed = hash(instanceIndex),
      speed = hash(instanceIndex.add(12));
    const a = seed.mul(6.283).add(t.mul(speed.add(0.15)).mul(0.16));
    const r = hash(instanceIndex.add(71)).mul(1.5).add(0.96);
    const pos = vec3(
      cos(a).mul(r),
      sin(a).mul(r),
      sin(seed.mul(48).add(t.mul(0.24))).mul(0.86),
    );
    return pos.add(positionGeometry.mul(speed.mul(0.016).add(0.006)));
  })();
  dustMaterial.fragmentNode = vec4(
    vec3(0.38, 0.86, 0.81),
    smoothstep(0, 0.5, length(uv().sub(0.5))).oneMinus(),
  );
  const dust = new InstancedMesh(new PlaneGeometry(), dustMaterial, 4000);
  dust.frustumCulled = false;
  scene.add(dust);
  const pipeline = new RenderPipeline(renderer);
  const capture = pass(scene, camera),
    color = capture.getTextureNode();
  const halo = bloom(color, 0.19, 0.38, 1.04);
  pipeline.outputNode = color.add(halo);
  const apiState = {
    interval: 16.66,
    api,
    configure(next) { Object.assign(options,next); },
    resize(value) {
      const profile = profiles[Math.max(0,budget.resolution-1)];
      const next = Math.max(
        2,
        Math.min(
          limit, profile.pixels,
          Math.round(
            value * Math.max(1, devicePixelRatio) * (budget.resolution === 4 ? 1.5 : 1),
          ),
        ),
      );
      if (size !== next) {
        renderer.setSize(next, next, false);
        size = next;
      }
      fluid?.resize([56,72,112,176,256][budget.grid], [0,0,0,5,10][budget.pressure]);
      dust.visible = options.particles;
      dust.count = budget.dust ? profiles[budget.dust-1].dust : 110;
      rich.value = [0.18,0.25,1,1,1][budget.light];
      // Auto starts with lighter effects but retains smooth motion. The manual
      // Balanced preset keeps its original 45 Hz presentation cap.
      const fps = options.quality==="Auto" && budget.rate===2
        ? 60 : budget.rate ? profiles[budget.rate-1].fps : 24;
      apiState.interval = 1000 / fps;
      status(
        `${api} · ${profile.name} · ${size}px${options.still ? " · still" : ""}`,
      );
    },
    sleep() {
      // Three r188 keeps updating its frame clock even with a null animation
      // callback. render() restarts it automatically on the next draw.
      renderer._animation?.stop?.();
    },
    render(now, pointer) {
      const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000 || 0.016));
      last = now;
      time += dt;
      t.value = options.still ? 0 : time;
      const m = mouse.value;
      if (!options.still) {
        vel.x += (pointer.x - m.x) * dt * 50;
        vel.y += (pointer.y - m.y) * dt * 50;
        vel.multiplyScalar(Math.exp(-10 * dt));
        m.addScaledVector(vel, dt);
        fluid?.update(
          m.x,
          m.y,
          vel.x * 0.16 * pointer.active,
          vel.y * 0.16 * pointer.active,
        );
        sculpture.rotation.set(
          0.28 - m.y * 0.45 + pointer.scroll * 0.8,
          Math.sin(time * 0.33) * 0.45 + m.x * 0.55,
          time * 0.095 + pointer.scroll * 1.4,
        );
        dust.rotation.z = pointer.scroll * 0.6;
      }
      if (options.bloom && budget.bloom >= 3) pipeline.render();
      else renderer.render(scene, camera);
    },
    dispose() {
      disposed = true;
      scene.children.forEach((o) => {
        o.geometry.dispose();
        o.material.dispose();
      });
      dust.dispose();
      fluid?.dispose();
      halo.dispose();
      capture.dispose();
      pipeline.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
  return apiState;
}
