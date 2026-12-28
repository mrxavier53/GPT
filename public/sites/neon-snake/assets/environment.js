function neonArena(ctx) {
  let grid, base;
  const skyline = document.querySelector("#skyline"),
    sky = GameUI.optionalCanvas(skyline);
  let key = "";
  function horizon(mode, detail) {
    if(!sky) return;
    const id = [innerWidth, innerHeight, mode, detail, devicePixelRatio].join();
    if (key === id) return;
    key = id;
    const w = innerWidth,
      h = innerHeight,
      y = h * 0.74;
    const scale=LabsPerformance.scale(w,h,detail>=46 ? 1.5 : detail>=24 ? 1 : .8);
    GameUI.canvasSize(skyline,w,h,scale);
    sky.setTransform(scale,0,0,scale,0,0);
    sky.clearRect(0,0,w,h);
    const sun =
      mode === "zen" ? "#7b6eff" : mode === "blitz" ? "#ff6d6f" : "#fa54ae";
    const glow = sky.createLinearGradient(0, y - h * 0.49, 0, y);
    glow.addColorStop(0, sun + "00");
    glow.addColorStop(1, sun + "99");
    sky.fillStyle = glow;
    sky.fillRect(0, 0, w, y);
    const r = Math.min(w * 0.09, h * 0.14);
    sky.save();
    sky.beginPath();
    sky.arc(w * 0.145, y - r * 1.19, r, 0, Math.PI * 2);
    sky.clip();
    sky.fillStyle = sun;
    for (let v = -1; v < 1; v += 0.115)
      sky.fillRect(0, y - r * 1.19 + r * v, w, r * (0.083 - v * 0.035));
    sky.restore();
    for (let k = 0; k < 3; k++) {
      const unit = 21 + k * 10;
      for (let i = 0; i < w / unit; i++) {
        const a = i * unit,
          b =
            y -
            (h * (0.035 + 0.25 * Math.sin(i * 321 + k * 11) ** 4)) / (k + 1);
        sky.fillStyle = ["#41215f", "#231845", "#0a0b22"][k];
        sky.fillRect(a, b, unit + 1, y - b + 1);
        if (detail) {
          sky.fillRect(a + 3, b - 12, 2, 12);
          sky.fillStyle = k === 1 ? "#cb69d388" : "#778afa66";
          for (let j = 0; j < unit - 6; j += 8)
            for (let z = 4; z < y - b - 5; z += 9)
              if ((i + z * j) % 5 < 2) sky.fillRect(a + j + 2, b + z, 4, 2);
        }
      }
    }
    sky.beginPath();
    for (let i = -24; i <= 24; i++) {
      sky.moveTo(w * 0.5 + i * w * 0.028, y);
      sky.lineTo(w * 0.5 + i * w * 0.11, h);
    }
    for (let i = 0; i < 12; i++) {
      const row = y + (h - y) * (i / 12) ** 2;
      sky.moveTo(0, row);
      sky.lineTo(w, row);
    }
    sky.strokeStyle = "#773eae99";
    sky.stroke();
  }
  function build(style) {
    grid = style;
    base = document.createElement("canvas");
    base.width = base.height = 720;
    const b = GameUI.optionalCanvas(base);
    if(!b) {
      base=null;
      return;
    }
    const g = b.createRadialGradient(360, 320, 30, 360, 320, 500);
    g.addColorStop(0, "#19133c");
    g.addColorStop(1, "#06071a");
    b.fillStyle = g;
    b.fillRect(0, 0, 720, 720);
    for (let side = 0; side < 4; side++) {
      b.translate(720, 0);
      b.rotate(Math.PI / 2);
      for (let i = 0; i < 20; i++) {
        const x = i * 36 + 4,
          y = 16 + ((i * i * 13) % 97);
        b.beginPath();
        b.moveTo(x, 0);
        b.lineTo(x, y);
        b.lineTo(x + 15, y + 15);
        b.lineTo(x + 15, y + 46);
        b.strokeStyle = "#34276177";
        b.stroke();
        b.fillStyle = "#53398b66";
        b.fillRect(x + 13, y + 43, 5, 5);
      }
    }
    if (grid !== "Off") {
      b.fillStyle = grid === "Clear" ? "#54427c" : "#2c2453";
      for (let i = 0; i < 24; i++) {
        b.fillRect(0, 30 * i, 720, 1);
        b.fillRect(30 * i, 0, 1, 720);
      }
      b.fillStyle = "#615285";
      for (let x = 30; x < 720; x += 30)
        for (let y = 30; y < 720; y += 30) b.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  return (style, mode, t, hx, hy, timer, length, detail) => {
    if (grid !== style) build(style);
    horizon(mode, detail);
    if(base) ctx.drawImage(base, 0, 0);
    else {
      ctx.fillStyle="#06071a";
      ctx.fillRect(0,0,720,720);
    }
    if (detail) {
      const aura = ctx.createRadialGradient(hx, hy, 1, hx, hy, 118);
      aura.addColorStop(0, "#26f8ff32");
      aura.addColorStop(1, "#00eaff00");
      ctx.fillStyle = aura;
      ctx.fillRect(hx - 118, hy - 118, 236, 236);
      for (let i = 0; i < detail; i++) {
        const x = (i * 137 + Math.sin(i + t * 0.27) * 17 + 720) % 720,
          y = (i * i * 43 + t * (3 + (i % 6))) % 720;
        ctx.fillStyle = i % 2 ? "#ed68f37c" : "#6bffff64";
        ctx.fillRect(x, y, 2, 2);
      }
    }
    const urgent = mode === "blitz" && timer <= 10;
    ctx.save();
    for (let j = 0; j < 4; j++) {
      ctx.translate(720, 0);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle =
        mode === "zen" ? "#855ee2" : urgent ? "#ff5a91" : "#544187";
      ctx.fillRect(0, 0, 720, 3);
      const a = [hx, hy, 720 - hx, 720 - hy][j],
        d = [hy, 720 - hx, 720 - hy, hx][j];
      ctx.fillStyle = mode === "zen" ? "#a995ff" : "#ff77b7";
      if (d < 108) ctx.fillRect(a - 22, 0, 44, 6);
      ctx.fillStyle = urgent ? "#ff9c6c" : "#67fbff";
      const count =
        mode === "zen" ? 6 : 2 + Math.min(5, Math.floor(length / 8));
      for (let n = 0; n < count; n++)
        ctx.fillRect(
          (t * (urgent ? 210 : 65) + (720 * n) / count) % 720,
          0,
          20,
          3,
        );
    }
    ctx.restore();
  };
}
