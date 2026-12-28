import { sprite } from "./sprites.js";
export function actors(ctx) {
  const frames = new Map();
  return function paint(actor, now, still) {
    const kind = actor.type || "player",
      r = actor.radius;
    const pace = kind === "tank" ? 245 : kind === "fast" ? 72 : 138;
    const frame = still
      ? 0
      : Math.floor(
          kind === "player"
            ? actor.stride || 0
            : now / pace + (actor.phase || 0),
        ) % 2;
    const color = actor.flash > 0 ? "#ffffff" : actor.color || "#61f6ff";
    const key = kind + color + frame;
    if (!frames.has(key)) frames.set(key, sprite(kind, color, frame));
    const image = frames.get(key),
      size = image.width * (kind === "tank" ? 4 : 2);
    const lift = still
      ? 0
      : kind === "orbit" || kind === "zigzag"
        ? Math.round(3 * Math.sin(now * 0.005 + actor.phase))
        : kind === "player"
          ? Math.round(Math.sin(now * 0.004))
          : frame;
    ctx.save();
    ctx.translate(Math.round(actor.x), Math.round(actor.y));
    ctx.fillStyle = "#05061999";
    ctx.fillRect(-r, r - 3, r * 2, 6);
    ctx.translate(0, lift);
    if (actor.invulnerable > 0) {
      ctx.strokeStyle = "#ffdec1";
      ctx.strokeRect(-18, -18, 36, 36);
    }
    if (kind === "player") {
      ctx.save();
      ctx.rotate(actor.angle);
      if (actor.recoil && !still) ctx.translate(-actor.recoil * 30, 0);
      ctx.fillStyle = "#4660aa";
      ctx.fillRect(7, -4, 14, 8);
      ctx.fillStyle = "#cfffff";
      ctx.fillRect(8, -4, 12, 3);
      if (actor.recoil && !still) {
        ctx.fillStyle = "#ffad52";
        ctx.fillRect(20, -3, 5, 6);
      }
      ctx.restore();
    }
    if (!still && actor.type === "orbit")
      ctx.rotate(((Math.floor(now / 160) % 4) * Math.PI) / 2);
    if (Math.cos(actor.angle) < 0) ctx.scale(-1, 1);
    if(image.paintMask){
      ctx.translate(-size/2,-size/2);
      ctx.scale(size/image.width,size/image.height);
      image.paintMask(ctx);
    }else ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  };
}
