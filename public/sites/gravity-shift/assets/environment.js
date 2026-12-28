function orbitalFacility(ctx) {
  const palettes = [
    ["#8addff", "#284e68", "#152c41"],
    ["#ffbb60", "#864923", "#412b28"],
    ["#61faec", "#136593", "#102345"],
    ["#ff8264", "#763742", "#371e31"],
    ["#dfbaff", "#573dbc", "#282354"],
  ];
  const tau = Math.PI * 2;
  let oldScene,
    scene,
    blend = 1;
  function makeScene(n) {
    const [light, mid, dark] = palettes[n - 1];
    const layer = document.createElement("canvas");
    layer.width = 960;
    layer.height = 540;
    const c = GameUI.optionalCanvas(layer);
    if(!c) return {layer:null,light,mid,dark,n};
    const sky = c.createRadialGradient(548, 220, 15, 540, 220, 550);
    sky.addColorStop(0, mid);
    sky.addColorStop(0.72, dark);
    sky.addColorStop(1, "#060c19");
    c.fillStyle = sky;
    c.fillRect(0, 0, 960, 540);
    for (let i = 0; i < 330; i++) {
      c.fillStyle = i % 5 ? "#c7f1ff44" : "#ffffffaa";
      c.fillRect((i * 733) % 960, (i * i) % 540, 1 + (i % 2), 1);
    }
    // Backlit planetary limb behind the observation windows.
    c.beginPath();
    c.arc(480, 1040, 812, 0, tau);
    c.shadowColor = light;
    c.shadowBlur = 35;
    c.fillStyle = dark;
    c.fill();
    c.strokeStyle = light;
    c.stroke();
    c.shadowBlur = 0;
    for (let i = 0; i < 32; i++) {
      const x = i * 30,
        h = 30 + ((i * i) % 125);
      c.fillStyle = "#091426aa";
      c.fillRect(x, 505 - h, 27, h);
      c.fillStyle = light + "66";
      for (let j = 0; j < h - 18; j += 14)
        c.fillRect(x + 4, 510 - h + j, 12, 2);
    }
    for (const x of [0, 480, 960]) {
      c.save();
      c.translate(x, 270);
      for (let i = 0; i < 26; i++) {
        c.rotate(tau / 26);
        c.fillStyle = "#07162588";
        c.fillRect(-19, 155, 36, 52);
        c.fillStyle = light + "44";
        c.fillRect(-16, 163, 23, 3);
      }
      c.restore();
    }
    return { layer, light, mid, dark, n };
  }
  function paint(s, time, distance, detail) {
    const { light, n } = s;
    const offset = (distance * 0.045) % 960;
    if(s.layer){
      ctx.drawImage(s.layer, -offset, 0);
      ctx.drawImage(s.layer, 960 - offset, 0);
    }else{
      ctx.fillStyle=s.dark;
      ctx.fillRect(0,0,960,540);
    }
    ctx.save();
    if (n === 3) {
      for (const y of [184, 270, 356]) {
        ctx.fillStyle = "#0a172b";
        ctx.fillRect(0, y - 14, 960, 28);
        ctx.fillStyle = "#4bead64a";
        ctx.fillRect(0, y - 7, 960, 14);
        ctx.fillStyle = light;
        for (let a = -240 + ((time * 140 + y) % 240); a < 960; a += 240)
          ctx.fillRect(a, y - 2, 66, 4);
      }
    }
    if (n === 5) {
      ctx.save();
      ctx.translate(480, 270);
      for (let j = 0; j < 6; j++) {
        ctx.rotate((j % 2 ? -0.32 : 0.53) * time);
        ctx.strokeStyle = j % 2 ? "#9980e4" : "#120e2d";
        ctx.lineWidth = j % 2 ? 4 : 17;
        for (let k = 0; k < 6; k++) {
          ctx.rotate(tau / 6);
          ctx.beginPath();
          ctx.arc(0, 0, 68 + j * 31, 0, 0.88);
          ctx.stroke();
        }
      }
      ctx.shadowColor = light;
      ctx.shadowBlur = detail ? 38 : 0;
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(0, 0, 43 + 4 * Math.sin(time * 4), 0, tau);
      ctx.fill();
      ctx.fillRect(-3, -260, 6, 520);
      ctx.restore();
    }
    if (n === 4) {
      for (let i = 0; i < 17; i++) {
        ctx.save();
        ctx.translate(
          1030 - ((distance * 0.32 + i * 239) % 1110),
          250 + Math.sin(i * 321 + time * 0.7) * 170,
        );
        ctx.rotate(time * 0.48 + i);
        ctx.fillStyle = "#1a1727";
        ctx.fillRect(-12, -7, 26, 15);
        ctx.fillStyle = "#b5675b";
        ctx.fillRect(-12, -7, 26, 2);
        ctx.restore();
      }
    }
    for (
      let x = 240 - ((distance * 0.21) % 480) - 480;
      x < 1170 && n !== 5;
      x += 480
    ) {
      ctx.save();
      ctx.translate(x, 270);
      ctx.fillStyle = "#061120aa";
      ctx.fillRect(-21, -270, 42, 540);
      if (n === 2) {
        for (const sign of [-1, 1]) {
          ctx.save();
          ctx.scale(1, sign);
          ctx.translate(0, Math.sin(time * 1.8 + x * 0.002) * 36);
          ctx.fillStyle = "#171f2c";
          ctx.fillRect(-36, 93, 72, 250);
          for (let j = 0; j < 6; j++) {
            ctx.fillStyle = j ? "#504339" : light;
            ctx.fillRect(-46, 93 + 18 * j, 92, 5);
          }
          ctx.restore();
        }
      } else if (n === 3) {
        ctx.fillStyle = "#0e223a";
        ctx.fillRect(-45, -190, 90, 380);
        for (let i = -7; i <= 7; i++) {
          ctx.fillStyle = light + "77";
          ctx.fillRect(-52, i * 23, 104, 3);
          ctx.fillStyle =
            Math.sin(i * 0.5 - time * 3) > 0.5 ? light : "#16718f";
          ctx.fillRect(-26, i * 23 + 6, 52, 15);
        }
      } else {
        ctx.rotate(time * (n === 4 ? 0.055 : 0.18));
        for (let r of [108, 122, 129]) {
          ctx.strokeStyle = r === 122 ? light + "88" : "#071526aa";
          ctx.lineWidth = r === 122 ? 2 : 10;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, tau);
          ctx.stroke();
        }
        for (let j = 0; j < 12; j++) {
          ctx.rotate(tau / 12);
          if (n === 4 && j % 3 === 1) continue;
          ctx.fillStyle = "#08182ccc";
          ctx.fillRect(-9, 34, 18, 77);
          ctx.fillStyle = light + "77";
          ctx.fillRect(-3, 90, 6, 13);
        }
        ctx.beginPath();
        ctx.arc(0, 0, 43, 0, tau);
        ctx.fillStyle = "#071321";
        ctx.fill();
        if (n >= 3) {
          ctx.shadowColor = light;
          ctx.shadowBlur = detail ? 24 : 0;
          ctx.beginPath();
          ctx.arc(0, 0, 24 + 5 * Math.sin(time * 3), 0, tau);
          ctx.fillStyle = light;
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.fillStyle = "#03081855";
    ctx.fillRect(0, 0, 960, 540);
    for (let j = 0; j < 2; j++) {
      ctx.save();
      if (j) {
        ctx.translate(960, 540);
        ctx.scale(-1, -1);
      }
      for (let x = -((distance * 0.47) % 320); x < 960; x += 320) {
        ctx.fillStyle = "#0b1727";
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 320, 0);
        ctx.lineTo(x + 265, 66);
        ctx.lineTo(x + 66, 66);
        ctx.fill();
        ctx.fillStyle = "#263748";
        ctx.fillRect(x + 92, 48, 140, 8);
        ctx.fillStyle =
          n === 4 && Math.sin(time * 3 + x * 0.01) < -0.3 ? "#872d35" : light;
        ctx.fillRect(x + 114, 54, 93, 3);
        if (detail) {
          const cone = ctx.createLinearGradient(0, 56, 0, 260);
          cone.addColorStop(0, light + "35");
          cone.addColorStop(1, light + "00");
          ctx.fillStyle = cone;
          ctx.beginPath();
          ctx.moveTo(x + 114, 57);
          ctx.lineTo(x + 207, 57);
          ctx.lineTo(x + 307, 260);
          ctx.lineTo(x + 14, 260);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }
  return (n, time, distance, dt, detail) => {
    n = ((n - 1) % 5) + 1;
    if (!scene || scene.n !== n) {
      oldScene = scene;
      scene = makeScene(n);
      blend = oldScene ? 0 : 1;
    }
    blend = Math.min(1, blend + dt * 1.6);
    if (blend < 1) {
      paint(oldScene, time, distance, 0);
      ctx.globalAlpha = blend;
    }
    paint(scene, time, distance, detail);
    ctx.globalAlpha = 1;
    return scene.light;
  };
}
