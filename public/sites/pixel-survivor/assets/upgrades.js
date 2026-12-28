const MAX_ATTACK_RATE = 12;
export const UPGRADES = [
  {
    id: "speed",
    name: "PHASE BOOTS",
    icon: "»",
    color: "#5cf7ff",
    description: "+12% movement speed",
    apply: (p) => {
      p.speed *= 1.12;
    },
  },
  {
    id: "health",
    name: "CORE PLATING",
    icon: "♥",
    color: "#ff5570",
    description: "+25 maximum health and repair 25",
    apply: (p) => {
      p.maxHealth += 25;
      p.health = Math.min(p.maxHealth, p.health + 25);
    },
  },
  {
    id: "recovery",
    name: "NANO REPAIR",
    icon: "+",
    color: "#c5ff56",
    description: "+0.45 health recovery per second",
    apply: (p) => {
      p.recovery += 0.45;
    },
  },
  {
    id: "attackSpeed",
    name: "OVERCLOCK",
    icon: "↯",
    color: "#ffb45d",
    description: "+14% attack speed",
    maxRank: 14,
    apply: (p) => {
      p.attackRate = Math.min(MAX_ATTACK_RATE, p.attackRate * 1.14);
    },
  },
  {
    id: "damage",
    name: "HEAVY ROUNDS",
    icon: "◆",
    color: "#ff4f9a",
    description: "+22% projectile damage",
    apply: (p) => {
      p.damage *= 1.22;
    },
  },
  {
    id: "range",
    name: "LONG SIGHT",
    icon: "⌖",
    color: "#8ca4ff",
    description: "+14% targeting range",
    apply: (p) => {
      p.range *= 1.14;
    },
  },
  {
    id: "projectileSpeed",
    name: "RAIL CHARGE",
    icon: "→",
    color: "#5cf7ff",
    description: "+20% projectile velocity",
    apply: (p) => {
      p.projectileSpeed *= 1.2;
    },
  },
  {
    id: "multishot",
    name: "SPLIT FIRE",
    icon: "Ψ",
    color: "#a56eff",
    description: "+1 projectile per volley",
    maxRank: 6,
    apply: (p) => {
      p.multishot = Math.min(7, p.multishot + 1);
    },
  },
  {
    id: "xpRange",
    name: "MAGNET CORE",
    icon: "◉",
    color: "#65f0be",
    description: "+35% energy collection range",
    apply: (p) => {
      p.xpRange *= 1.35;
    },
  },
  {
    id: "shield",
    name: "NULL SHIELD",
    icon: "◇",
    color: "#6685ff",
    description: "+8% chance to block contact damage",
    maxRank: 6,
    apply: (p) => {
      p.shieldChance = Math.min(0.48, p.shieldChance + 0.08);
    },
  },
  {
    id: "critical",
    name: "CRITICAL CODE",
    icon: "!",
    color: "#ffdf5d",
    description: "+8% critical hit chance",
    maxRank: 8,
    apply: (p) => {
      p.critChance = Math.min(0.65, p.critChance + 0.08);
    },
  },
];

export function preview(u, player) {
  const key =
    {
      health: "maxHealth",
      attackSpeed: "attackRate",
      shield: "shieldChance",
      critical: "critChance",
    }[u.id] || u.id;
  const after = { ...player };
  u.apply(after);
  const fmt = (v) =>
    key.endsWith("Chance") ? Math.round(v * 100) + "%" : Number(v.toFixed(2));
  return `${fmt(player[key])} → ${fmt(after[key])}`;
}
const glyphs = {
  speed: [48, 48, 56, 60, 30, 63, 63],
  health: [28, 62, 127, 107, 127, 62, 28],
  recovery: [8, 8, 8, 127, 8, 8, 8],
  attackSpeed: [6, 12, 24, 62, 12, 24, 48],
  damage: [8, 28, 62, 62, 62, 0, 62],
  range: [28, 42, 65, 107, 65, 42, 28],
  projectileSpeed: [36, 18, 9, 127, 9, 18, 36],
  multishot: [73, 73, 73, 42, 42, 28, 8],
  xpRange: [99, 0, 99, 99, 99, 62, 28],
  shield: [127, 99, 99, 99, 54, 28, 8],
  critical: [8, 73, 42, 127, 42, 73, 8],
};
export function emblem(id) {
  const bits = glyphs[id].flatMap((row, y) =>
    Array.from({ length: 7 }, (_, x) =>
      row & (64 >> x) ? `M${x} ${y}h1v1h-1z` : "",
    ),
  );
  return `<svg width="32" height="32" aria-hidden="true" viewBox="0 0 7 7" shape-rendering="crispEdges"><path fill="currentColor" d="${bits.join("")}"/></svg>`;
}
