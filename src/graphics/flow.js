import {
  RenderTarget,
  HalfFloatType,
  NodeMaterial,
  QuadMesh,
  Vector2,
} from "three/webgpu";
import {
  uniform,
  uv,
  texture,
  vec2,
  vec4,
  float,
  exp,
  dot,
  abs,
  length,
  clamp,
} from "three/tsl";

// A shallow fluid sheet: XY velocity, Z height, W suspended dye.
// The same finite differences run as fragment passes on both backends.
export function flow(renderer) {
  const buffers = [0, 1].map(
    () =>
      new RenderTarget(160, 160, { type: HalfFloatType, depthBuffer: false }),
  );
  const input = texture(buffers[0].texture);
  const cursor = uniform(new Vector2()),
    impulse = uniform(new Vector2()),
    step = uniform(1 / 160);
  const p = uv(),
    center = input.sample(p);
  const read = (x, y) => input.sample(p.add(vec2(x, y).mul(step)));
  const l = read(-1, 0),
    r = read(1, 0),
    u = read(0, 1),
    d = read(0, -1);
  const divergence = r.x.sub(l.x).add(u.y.sub(d.y)).mul(0.5);
  const gradient = vec2(r.z.sub(l.z), u.z.sub(d.z)).mul(0.5);
  const delta = p.sub(cursor);
  const weight = exp(dot(delta, delta).mul(-180));
  const force = impulse.mul(weight);
  const advected = input.sample(p.sub(center.xy.mul(step).mul(0.62)));
  const average = l.add(r).add(u).add(d).mul(0.25);
  const curl = r.y.sub(l.y).sub(u.x).add(d.x).mul(0.5);
  const spin = vec2(delta.y.negate(), delta.x)
    .mul(weight)
    .mul(length(impulse))
    .mul(2.5);
  const velocity = advected.xy
    .mul(0.81)
    .add(average.xy.mul(0.155))
    .sub(gradient.mul(0.38))
    .add(force)
    .add(spin);
  const height = center.z
    .mul(0.73)
    .add(average.z.mul(0.25))
    .sub(divergence.mul(0.36));
  const dye = advected.w
    .mul(0.96)
    .add(dot(force, force).mul(0.85))
    .add(abs(curl).mul(0.025));
  const material = new NodeMaterial();
  material.fragmentNode = clamp(
    vec4(velocity, height, dye),
    float(-2),
    float(2),
  );
  const quad = new QuadMesh(material);
  // High and Ultra relax the pressure Poisson equation before projection.
  // Keep the velocity fixed during Jacobi iterations, packing pressure in Z.
  function makePass(output) {
    const mat = new NodeMaterial();
    mat.fragmentNode = output;
    return new QuadMesh(mat);
  }
  const pressure = makePass(
    vec4(center.xy, average.z.sub(divergence.mul(0.25)), center.w),
  );
  const project = makePass(
    vec4(center.xy.sub(gradient), center.z.mul(0.5), center.w),
  );
  let iterations = 0;
  let index = 0;
  function draw(pass) {
    input.value = buffers[index].texture;
    index = 1 - index;
    renderer.setRenderTarget(buffers[index]);
    pass.render(renderer);
  }
  const display = texture(buffers[0].texture);
  return {
    display,
    resize(size, passes) {
      iterations = passes;
      if (buffers[0].width === size) return;
      step.value = 1 / size;
      for (const target of buffers) {
        target.setSize(size, size);
        renderer.setRenderTarget(target);
        renderer.clear();
      }
      renderer.setRenderTarget(null);
    },
    update(x, y, vx, vy) {
      cursor.value.set(0.5 + x * 0.5, 0.5 + y * 0.5);
      impulse.value.set(vx, vy).clampLength(0, 0.75);
      draw(quad);
      for (let i = 0; i < iterations; i++) draw(pressure);
      if (iterations) draw(project);
      renderer.setRenderTarget(null);
      display.value = buffers[index].texture;
    },
    dispose() {
      material.dispose();
      pressure.material.dispose();
      project.material.dispose();
      buffers.forEach((b) => b.dispose());
    },
  };
}
