function flightRenderer(x) {
  const scenery = orbitalFacility(x),
    tau = 2 * Math.PI;
  let time = 0,
    angle = 0,
    spring = 0,
    spin = 0,
    heat = 0,
    previous = 0;
  const dust = Array.from({ length: 88 }, (_, i) => ({
    x: (i * 653) % 960,
    y: ((i * i) % 485) + 26,
    v: 0,
  }));
  const debris = [];
  function rect(color, a, b, w, h) {
    x.fillStyle = color;
    x.fillRect(a, b, w, h);
  }
  function circle(a, b, r, color, stroke = 0) {
    x.beginPath();
    x.arc(a, b, r, 0, tau);
    if (stroke) {
      x.lineWidth = stroke;
      x.strokeStyle = color;
      x.stroke();
    } else {
      x.fillStyle = color;
      x.fill();
    }
  }
  function hit(a, b, color, force = 1, normal = 0) {
    if (normal) spring = force;
    heat = force;
    const count=[5,9,16,24,24][GameUI.graphics.levels.particles];
    for (let j = 0; j < count * force && debris.length < 112 && !GameUI.graphics.still; j++) {
      const d = GameUI.randomFX() * tau,
        s = (80 + GameUI.randomFX() * 260) * force;
      debris.push({
        a,
        b,
        u: Math.cos(d) * s - 70,
        v: normal ? normal * Math.abs(Math.sin(d) * s) : Math.sin(d) * s,
        color,
        life: 0.25 + GameUI.randomFX() * 0.36,
      });
    }
  }
  function draw({
    p,
    objects,
    distance,
    level,
    motion,
    guide,
    shake,
    alpha = 1,
    dx = 0,
    preview = false,
  }) {
    const now = performance.now(),
      delta = now - previous;
    previous = now;
    const dt = motion ? Math.min(0.05, delta / 1000) : 0;
    time += dt;
    GameUI.graphics.sample(now);
    const detail = GameUI.graphics.levels.background>=2;
    const light = scenery(
      level,
      time,
      motion ? distance : 0,
      motion ? dt : 1,
      detail,
    );
    x.save();
    if (shake && motion) x.translate(0, Math.sin(shake * 190) * shake * 22);
    if (motion && !GameUI.graphics.still)
      for (
        let i = 0;
        i <
        [12,18,34,88,88][GameUI.graphics.levels.particles];
        i++
      ) {
        const d = dust[i];
        d.v += (p.g * (65 + (i % 9) * 16) - d.v * 1.3) * dt;
        d.y += d.v * dt;
        d.x -= (8 + (i % 6) * 9) * dt;
        if (d.y < 20 || d.y > 520 || d.x < 0) {
          d.y = 30 + ((i * 89 + time * 79) % 480);
          d.x = (i * 331 + time * 81) % 960;
          d.v = 0;
        }
        rect(light + "88", d.x, d.y, 1 + (i % 2), 1 + Math.abs(d.v) * 0.017);
      }
    for (const side of [1, -1]) {
      x.save();
      if (side < 0) {
        x.translate(0, 540);
        x.scale(1, -1);
      }
      const active = side === p.g;
      rect("#070f1a", 0, 520, 960, 20);
      rect(active ? "#ff6971" : "#51677b", 0, 520, 960, 3);
      for (let a = -distance % 96; a < 960; a += 96) {
        rect("#344859", a, 525, 90, 12);
        rect("#132336", a + 3, 529, 83, 8);
        rect(active ? "#f15164" : light, a + 7, 529, 20, 3);
      }
      if (active && motion) rect("#fff6cc", p.x - 12, 520, 54 + spring * 45, 3);
      x.restore();
    }
    if (guide)
      for (let i = 0; i < 5; i++) {
        x.save();
        x.translate(105, 135 + i * 65);
        x.scale(1, p.g);
        x.strokeStyle = "#bce6ff";
        x.lineWidth = 3;
        x.globalAlpha = 0.4 + 0.25 * Math.cos(i - time * 5 * p.g);
        x.beginPath();
        x.moveTo(-8, -4);
        x.lineTo(0, 4);
        x.lineTo(8, -4);
        x.stroke();
        x.restore();
      }
    for (const o of objects) {
      x.save();
      x.translate(o.x + dx, o.y);
      if (o.type === "hazard") {
        if (o.y) {
          x.translate(0, o.h);
          x.scale(1, -1);
        }
        const { w, h } = o;
        rect("#ff6e71", 0, 0, w, h);
        rect("#111624", 3, 0, w - 6, h - 5);
        rect("#414658", 7, 0, w - 14, h - 20);
        rect("#1c2232", 10, 0, w - 20, h - 26);
        for (let j = 16; j < h - 35; j += 22) {
          rect("#0a1222", 10, j, w - 20, 12);
          rect("#8babb9", 10, j, w - 20, 2);
        }
        rect("#ff5967", 1, h - 32, w - 2, 24);
        x.fillStyle = "#351725";
        for (let i = 1; i < w - 13; i += 15) {
          x.beginPath();
          x.moveTo(i, h - 10);
          x.lineTo(i + 8, h - 30);
          x.lineTo(i + 14, h - 30);
          x.lineTo(i + 6, h - 10);
          x.fill();
        }
        rect("#fff1d0", 0, h - 5, w, 5);
      } else {
        const r = o.r,
          color = o.type === "orb" ? "#ffdb69" : "#8df9ff";
        x.rotate(time * 2);
        circle(0, 0, r + 3, color + "77", 1);
        x.shadowColor = color;
        x.shadowBlur = detail ? 13 : 0;
        if (o.type === "orb") {
          rect(color, -7, -7, 14, 14);
          rect("#fffbd9", -3, -3, 6, 6);
        } else {
          circle(0, 0, r, color, 3);
          circle(0, 0, 6, color, 2);
        }
      }
      x.restore();
    }
    const py = (p.oldY ?? p.y) * (1 - alpha) + p.y * alpha + 15;
    const target = p.g < 0 ? Math.PI : 0;
    spin += (target - angle) * 180 * dt;
    spin *= Math.exp(-19 * dt);
    angle += spin * dt;
    spring *= Math.exp(-14 * dt);
    heat *= Math.exp(-6 * dt);
    x.save();
    x.translate(p.x + 15, py);
    if (motion) {
      const trail = x.createLinearGradient(-78, 0, 0, 0);
      trail.addColorStop(0, "#ff465900");
      trail.addColorStop(1, "#ff5865bb");
      x.fillStyle = trail;
      x.beginPath();
      x.moveTo(-12, -9);
      x.lineTo(-78, -p.vy * 0.054);
      x.lineTo(-12, 9);
      x.fill();
      x.translate(0, p.g * spring * 3);
      x.scale(1 + spring * 0.09, 1 - spring * 0.2);
    }
    if (p.shield) {
      circle(0, 0, 23, "#7aeaff44");
      x.setLineDash([14, 4]);
      x.lineDashOffset = -time * 20;
      circle(0, 0, 23, "#bcffff", 2);
      x.setLineDash([]);
    }
    rect("#fff6e6", -15, -15, 30, 30);
    rect("#d9334b", -13, -13, 26, 26);
    circle(0, 0, 11, "#170f21");
    x.rotate(motion ? angle : target);
    for (const a of [-15, 6]) rect("#ffe1ba", a, 10, 9, 5);
    x.fillStyle = "#fff";
    x.beginPath();
    x.moveTo(-7, -4);
    x.lineTo(7, -4);
    x.lineTo(0, 7);
    x.fill();
    if (heat && motion)
      circle(0, 0, 17 + 30 * (1 - heat), `rgba(255,202,147,${heat})`, 2);
    x.restore();
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      d.life -= dt;
      if (!motion || d.life < 0) {
        debris.splice(i, 1);
        continue;
      }
      d.v += p.g * 560 * dt;
      d.a += dt * d.u;
      d.b += dt * d.v;
      x.globalAlpha = Math.min(1, d.life * 4);
      rect(d.color, d.a, d.b, 4, 2);
    }
    x.restore();
  }
  return {
    draw,
    hit,
    reset() {
      previous = performance.now();
      debris.length = 0;
      spring = spin = angle = heat = 0;
    },
  };
}
