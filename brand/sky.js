// A bank of backlit clouds. Sample a noisy distance field through successive layers.
import sharp from "sharp";
let seed = 326714;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const table = Float32Array.from({ length: 65536 }, () => random() - 0.5);
function n(x, y) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    i = X + Y * 256;
  let u = x - X,
    v = y - Y;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  return (
    (1 - v) * ((1 - u) * table[i & 65535] + u * table[(i + 1) & 65535]) +
    v * ((1 - u) * table[(i + 256) & 65535] + u * table[(i + 257) & 65535])
  );
}
function noise(x, y) {
  let result = 0,
    a = 1;
  for (let i = 0; i < 7; i++) {
    result += a * n(x, y);
    a *= 0.54;
    x = x * 2.05 + 47;
    y *= 2.05;
  }
  return result;
}
const clamp = (v) => Math.max(0, Math.min(v, 1));
const layers = [
  [
    [0, 412, 115],
    [100, 455, 104],
    [181, 470, 72],
    [235, 495, 78],
    [340, 549, 110],
    [471, 585, 105],
    [566, 581, 77],
    [882, 579, 97],
    [1030, 542, 81],
    [1136, 505, 75],
    [1230, 493, 115],
    [1330, 412, 81],
    [1443, 414, 160],
  ],
  [
    [0, 500, 134],
    [136, 501, 87],
    [226, 573, 120],
    [340, 592, 90],
    [442, 658, 120],
    [640, 660, 100],
    [780, 639, 65],
    [975, 651, 127],
    [1100, 587, 87],
    [1197, 577, 113],
    [1347, 578, 185],
    [1440, 453, 114],
  ],
  [
    [0, 615, 158],
    [113, 610, 97],
    [175, 644, 97],
    [376, 736, 173],
    [1135, 712, 138],
    [1290, 672, 161],
    [1440, 531, 97],
  ],
  [
    [0, 723, 147],
    [148, 765, 160],
    [1333, 788, 184],
    [1437, 689, 163],
  ],
];
const w = 2880,
  h = 1600,
  data = Buffer.alloc(w * h * 3);
for (let j = 0; j < h; j++)
  for (let i = 0; i < w; i++) {
    const x = i / 2,
      y = j / 2,
      edge = Math.abs(x - 720) / 720;
    let t = clamp((y - 40) / 480) * (0.26 + 0.92 * edge ** 1.5);
    t += 0.048 * noise(x / 160, y / 90) * clamp(y / 270);
    const cloudNoise = noise(x / 52, y / 44),
      warp = cloudNoise * 22 + noise(x / 16, y / 16) * 5;
    let rgb = [251 - t * 64, 250 - t * 82, 255 - t * 5];
    for (let k = 0; k < 4; k++) {
      let d = -1000;
      for (const [a, b, r] of layers[k]) {
        if (Math.abs(x - a) > r + 60) continue;
        const l = x - a,
          q = (y - b) * 1.14;
        let s = r - Math.sqrt(l * l + Math.min(q, 0) ** 2);
        const f = Math.max(0, 28 - Math.abs(d - s));
        d = Math.max(s, d) + (f * f) / 112;
      }
      d += warp * (1 - k * 0.095) + n(x / 90 + k * 7, y / 78) * 22;
      const alpha = clamp(0.52 + d / (k ? 17 : 32)) * (k ? 0.98 : 0.74);
      let shade = clamp(
        (d + 6) / 136 - cloudNoise * 0.28 + 0.12 * noise(x / 19, y / 21),
      );
      for (let m = 0; m < 3; m++)
        rgb[m] += alpha * (255 - shade * [58, 74, 8][m] - rgb[m]);
    }
    let grain = (random() + random() + random() - 1.5) * 12 * clamp(y / 360);
    const fade = clamp((y - 620) / 163);
    for (let m = 0; m < 3; m++)
      data[(j * w + i) * 3 + m] = Math.min(
        255,
        (rgb[m] + grain) * (1 - fade) + 255 * fade,
      );
  }
await sharp(data, { raw: { width: w, height: h, channels: 3 } })
  .webp({ quality: 88 })
  .toFile("website/public/sky.webp");
