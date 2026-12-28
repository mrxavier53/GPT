export function terrain(ctx) {
  const map = document.createElement("canvas"),
    c = GameUI.optionalCanvas(map);
  let key = "";
  function build(w, h, menu) {
    map.width = w;
    map.height = h;
    let seed = 82;
    const rand = (n) =>
      Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
    const box = (color, ...bounds) => {
      c.fillStyle = color;
      c.fillRect(...bounds);
    };
    box("#101329", 0, 0, w, h);
    for (let y = 0; y < h; y += 48)
      for (let x = 0; x < w; x += 48) {
        box(["#1c203c", "#191f38", "#181c36"][rand(3)], x + 1, y + 1, 46, 46);
        box("#303553", x + 4, y + 2, 40, 2);
        box("#303553", x + 2, y + 6, 2, 35);
        for (let i = 0; i < 7; i++)
          box("#111630", x + rand(38) + 4, y + rand(40) + 4, 2 + rand(5), 2);
        if (rand(9) === 1)
          for (let i = 0; i < 5; i++)
            box("#10162c", x + 12, y + 10 + i * 6, 24, 3);
        if (rand(13) === 1)
          for (let i = 0; i < 5; i++)
            box("#2e4960", x + 8 + 4 * i, y + 28 - rand(12), 3, 9);
        if (rand(12) === 1) {
          for (let i = 0; i < 6; i++) {
            const xx = x + 5 + i * 5,
              yy = y + 8 + i * 4;
            box("#090e21", xx, yy, 8, 3);
            box("#43496a", xx, yy + 3, 5, 1);
          }
        }
      }
    for (let x = 0; x < w; x += 96) {
      for (const y of [0, h - 16]) {
        box("#0d1229", x, y, 94, 16);
        box("#444975", x + 2, y + 2, 88, 5);
        box("#63aebe", x + 6, y + 7, 22, 3);
      }
    }
    if (!menu) {
      const mx = Math.round(w / 2),
        my = Math.round(h / 2);
      for (const dir of [-1, 1]) {
        const start = dir < 0 ? 0 : mx + 74;
        box("#0b1226", start, my - 5, mx - 74, 11);
        box("#225068", start, my - 2, mx - 74, 4);
        for (let dx = 84; dx < mx; dx += 72)
          box("#41717e", mx + dx * dir, my - 3, 7, 6);
      }
      for (let i = 0; i < 48; i++) {
        const a = (i * Math.PI) / 24;
        box(
          "#485573",
          mx + Math.round(70 * Math.cos(a)) - 3,
          my + Math.round(70 * Math.sin(a)) - 3,
          6,
          6,
        );
      }
      box("#121631", mx - 42, my - 42, 84, 84);
      box("#232944", mx - 39, my - 39, 78, 78);
      for (let i = -2; i <= 2; i++)
        box("#343e60", mx - 29, my + 10 * i - 3, 58, 6);
    }
    if (menu) {
      const skyline = Math.round(h * 0.55);
      const sky = c.createLinearGradient(0, 0, 0, skyline);
      sky.addColorStop(0, "#090b24");
      sky.addColorStop(0.66, "#65469a");
      sky.addColorStop(1, "#ee857d");
      box(sky, 0, 0, w, skyline);
      for (let i = 0; i < 140; i++)
        box("#fff7df", rand(w), rand(skyline), 2, 2);
      for (let i = -64; i <= 64; i += 4) {
        const a = Math.round(Math.sqrt(4096 - i * i));
        box("#ffce96", Math.round(w * 0.55) - a, skyline - 143 + i, 2 * a, 3);
      }
      for (let j = 0; j < 2; j++)
        for (let x = 0; x < w; x += 34) {
          const y = skyline - rand(119 - j * 34);
          box(j ? "#171a38" : "#393465", x, y, 36, skyline - y);
          for (let i = 0; i < 4; i++)
            box("#e19076", x + 5 + i * 7, y + 10, 3, 3);
          if (rand(4) === 0) {
            box("#161634", x + 9, y - 43, 4, 46);
            box("#ff655b", x + 8, y - 46, 6, 6);
          }
        }
    }
    for (let y = 30; y < h; y += 172)
      for (const x of [0, w - 26]) {
        box("#0b1024", x, y, 26, 85);
        box("#43456d", x + 3, y + 4, 20, 74);
        for (let k = 0; k < 6; k++)
          box("#1c2446", x + 4, y + 17 + k * 8, 18, 5);
        box("#e39262", x + 8, y + 8, 10, 4);
      }
  }
  return (w, h, now, quality, menu, flash) => {
    const next = [w, h, menu].join(":");
    if (c && next !== key) {
      build(w, h, menu);
      key = next;
    }
    if(c) ctx.drawImage(map, 0, 0);
    else {
      ctx.fillStyle="#101329";
      ctx.fillRect(0,0,w,h);
    }
    if (!menu && w > 170) {
      const x = Math.round(w / 2),
        y = Math.round(h / 2),
        distance = 75 + Math.floor((now * 0.065) % (x - 75));
      ctx.fillStyle = flash > 0 ? "#bfff55" : "#57afc8";
      for (const dir of [-1, 1])
        ctx.fillRect(x + distance * dir - 4, y - 2, 8, 4);
    }
    ctx.fillStyle = "#79edff66";
    for (let i = 0; i < [8,18,42,100,100][quality]; i++)
      ctx.fillRect(
        Math.floor((i * 239 + now * 0.012) % w),
        Math.floor((i * 67 + h - ((now * 0.015) % h)) % h),
        3,
        2,
      );
    for (let y = 30; y < h; y += 172) {
      ctx.fillStyle = flash > 0 ? "#bfff55" : "#54ddff";
      const offset = 17 + (Math.floor(now / 140) % 6) * 8;
      for (const x of [4, w - 22]) ctx.fillRect(x, y + offset, 18, 3);
    }
  };
}
