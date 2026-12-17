import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync(".cache", { recursive: true });
execFileSync("python3", ["brand/identity.py"]);
const sky = await sharp("website/public/sky.webp").resize(1600, 890).png().toBuffer();
await sharp({
  create: { width: 1600, height: 1180, channels: 3, background: "#fff" },
})
  .composite([{ input: sky, top: 0, left: 0 }, { input: ".cache/board.svg" }])
  .png()
  .toFile("dist/PayNudge-Brand.png");
await sharp("dist/PayNudge-Brand.png").resize(1080).toFile(".cache/board.png");
for (const variant of ["PayNudge", "PayNudge-ink", "PayNudge-white", "mark"]) {
  await sharp("brand/" + variant + ".svg", { density: 420 })
    .resize(variant === "mark" ? 1024 : 2000)
    .png()
    .toFile("dist/" + variant + ".png");
}
const bg=await sharp("website/public/sky.webp").resize(1600,840).composite([{input:".cache/share.svg"}]).png().toBuffer()
await sharp(bg).resize(1200,630).toFile('website/public/social.png')
