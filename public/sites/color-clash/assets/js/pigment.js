const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255);
// OKLab: Euclidean separation approximates perceived contrast in the palette.
function pigmentLab(hex) {
  const [r, g, b] = rgb(hex).map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  const l = Math.cbrt(0.412222 * r + 0.536333 * g + 0.051446 * b),
    m = Math.cbrt(0.211903 * r + 0.6807 * g + 0.107397 * b),
    s = Math.cbrt(0.088302 * r + 0.281719 * g + 0.629979 * b);
  return [
    0.210454 * l + 0.793618 * m - 0.004072 * s,
    1.977998 * l - 2.428592 * m + 0.450594 * s,
    0.025904 * l + 0.782772 * m - 0.808676 * s,
  ];
}
function pressure(pools, dt) {
  const offsets = pools.map((p) => p.offset);
  pools.forEach((p, i) => {
    p.velocity +=
      dt *
      (-72 * p.offset -
        9 * p.velocity +
        10 * (offsets[i ^ 1] + offsets[i ^ 2] - 2 * p.offset));
    p.offset += p.velocity * dt;
    p.channels = p.channels.map(
      (v, k) => v + (p.target[k] - v) * (1 - Math.exp(-7 * dt)),
    );
    p.color = `rgb(${p.channels.map((v) => v * 255).join(" ")})`;
  });
}
