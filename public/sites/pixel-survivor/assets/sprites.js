// Colour indices: outline, shade, armour, rim, optic, spark.
const masks = {
  player: `....1111111.....
...144444431....
..14333333321...
..133111111111..
.1121255555541..
.1211244555221..
.1213211111121..
.121133333321...
.122122222111...
.1211443332311..
.1113215521221..
...1321111221...
...1122222111...
....11111111....`,
  basic: `..1........1..
..31......13..
..1311111131..
..1443333321..
.133333333321.
.121111111121.
13115511551131
12116611661121
12112222221121
11132111123111
.112233332211.
...11111111...`,
  fast: `1.......1.
31.....13.
131111131.
.1433331..
.13111111.
..15555561
.13211111.
13211121..
11....11..`,
  tank: `..111...111..
..141...141..
1113111113111
1444444444431
1333333333321
1321111111231
1211556551121
1212222222121
1313333333131
1213222223121
1121111111211
..111...111..`,
  zigzag: `......1......
.....131.....
.1..14331..1.
.31143223113.
.13321112331.
..121555121..
...1216121...
....12121....
.....131.....
......1......`,
  orbit: `.....11111.....
...114444311...
..14311111321..
.1311122211121.
.1211255521121.
131125565521121
121125555521121
121112555211121
.1211122211121.
.1311111111131.
..12311111321..
...112333211...
.....11111.....`,
};
export function sprite(kind, color, step) {
  const rows = masks[kind].split("\n"),
    w = rows[0].length;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = w;
  const c = GameUI.optionalCanvas(canvas),
    palette = [
      "",
      "#080b1d",
      kind === "player" ? "#315193" : "#512e63",
      color,
      "#ffeecd",
      kind === "player" ? "#ffab50" : "#ffef78",
      "#fff",
    ];
  if(!c){
    // Under surface pressure, paint the same sprite mask directly on the arena.
    canvas.paintMask=target=>{
      rows.forEach((row,y)=>[...row].forEach((index,x)=>{
        if(index===".") return;
        target.fillStyle=palette[index];
        target.fillRect(x,y,1,1);
      }));
    };
    canvas.style.backgroundColor=color;
    return canvas;
  }
  rows.forEach((row, y) =>
    [...row].forEach((index, x) => {
      if (index !== ".") {
        c.fillStyle = palette[index];
        c.fillRect(x, y, 1, 1);
      }
    }),
  );
  if (!["orbit", "zigzag"].includes(kind)) {
    for (const side of [0, 1]) {
      c.fillStyle = palette[1];
      const x = side ? w - 5 : 2;
      c.fillRect(x, w - 3, 3, 3);
      c.fillStyle = palette[step === side ? 3 : 2];
      c.fillRect(x, w - 2, 3, step === side ? 2 : 1);
    }
  } else {
    c.fillStyle = "#fff";
    c.fillRect(step ? w - 2 : 1, step ? 3 : 7, 2, 2);
  }
  return canvas;
}
