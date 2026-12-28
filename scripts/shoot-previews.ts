// Take our own picture of every site whose list row would have none: no `preview`, or one that no longer loads.
//
//   npm i --no-save playwright && npx playwright install chromium
//   node scripts/shoot-previews.ts              # sites with no picture yet
//   node scripts/shoot-previews.ts <id> <id>    # these again
//
// Writes src/shots/<id>.jpg (640x360) and shots-report.json. Look at the pictures before you commit them.
// It opens other people's pages, so CI runs it without a token that can write (docs/adr/0003).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { chromium } = await import("playwright" as string);
const sites: { id: string; url: string; preview?: string }[] = JSON.parse(readFileSync("data/sites.json", "utf8"));
const only = process.argv.slice(2);
const report: Record<string, unknown>[] = [];
mkdirSync("src/shots", { recursive: true });
if (process.env.REVIEW_DIR) mkdirSync(process.env.REVIEW_DIR, { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 0.5, acceptDownloads: false });
const blank = await context.newPage();
// A page at our own address, so a picture loads or is refused just as it does on the list.
const ours = await context.newPage();
await ours.route("https://websites.flisk.si/_check", (route: any) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
await ours.goto("https://websites.flisk.si/_check");
const shows = (url: string): Promise<boolean> =>
  ours.evaluate(
    (src: string) =>
      new Promise<boolean>((done) => {
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        img.onload = () => done(img.naturalWidth >= 200);
        img.onerror = () => done(false);
        setTimeout(() => done(false), 20_000);
        img.src = src;
      }),
    url,
  );

// How much a picture varies: near 0 is one flat colour.
async function spread(bytes: Buffer, type: string): Promise<{ width: number; spread: number }> {
  return blank.evaluate(async (src: string) => {
    const img = new Image();
    img.src = src;
    try { await img.decode(); } catch { return { width: 0, spread: 0 }; }
    const c = document.createElement("canvas");
    c.width = 64; c.height = 36;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0, 64, 36);
    const d = g.getImageData(0, 0, 64, 36).data;
    let sum = 0, sq = 0;
    for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]; sum += l; sq += l * l; }
    const n = d.length / 4;
    return { width: img.naturalWidth, spread: Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)) };
  }, `data:${type};base64,${bytes.toString("base64")}`);
}

async function previewWorks(id: string, url: string): Promise<boolean> {
  try {
    if (!(await shows(url))) return false;
    const r = await context.request.get(url, { timeout: 20_000 });
    const type = (r.headers()["content-type"] ?? "").split(";")[0];
    if (!r.ok() || !type.startsWith("image/")) return false;
    const s = await spread(await r.body(), type);
    if (process.env.REVIEW_DIR) writeFileSync(`${process.env.REVIEW_DIR}/${id}.${type.split("/")[1].split("+")[0]}`, await r.body());
    return s.spread > 6;
  } catch {
    return false;
  }
}

async function shoot(s: (typeof sites)[number]) {
  const page = await context.newPage();
  page.on("dialog", (d: { dismiss(): Promise<void> }) => d.dismiss().catch(() => {}));
  let status = 0, error = "", title = "", best: { bytes: Buffer; spread: number } | undefined;
  try {
    const r = await page.goto(s.url, { waitUntil: "load", timeout: 45_000 }).catch((e: Error) => { error = e.message.split("\n")[0]; return null; });
    status = r?.status() ?? 0;
    // A scene or game draws after it loads. Try again, then after a click, while the picture stays flat.
    for (let attempt = 0; attempt < 3; attempt++) {
      await page.waitForTimeout(attempt ? 8_000 : 6_000);
      // Close an invitation to sign in that covers the site. Cookie and terms buttons are left alone.
      await page.getByRole("button", { name: /^(not now|no thanks)$/i }).first().click({ timeout: 1_000 }).catch(() => {});
      // A heavy 3D scene draws slowly without a graphics card, so allow each picture two minutes.
      const bytes: Buffer = await page.screenshot({ type: "jpeg", quality: 72, timeout: 120_000 });
      const v = (await spread(bytes, "image/jpeg")).spread;
      if (!best || v > best.spread) best = { bytes, spread: v };
      if (v > 25) break;
      if (attempt === 1) await page.mouse.click(640, 360).catch(() => {});
    }
    title = await page.title();
  } catch (e) {
    error ||= (e as Error).message.split("\n")[0];
  }
  await page.close().catch(() => {});
  // An error page or a check for robots is not a picture of the site.
  if (status >= 400 || /just a moment|deployment paused|site not found|出错了/i.test(title) || (best && best.spread < 8)) best = undefined;
  if (best) writeFileSync(`src/shots/${s.id}.jpg`, best.bytes);
  report.push({ id: s.id, url: s.url, status, title, spread: Math.round(best?.spread ?? 0), error, had: s.preview ?? null });
  console.log(s.id, status, Math.round(best?.spread ?? 0), error);
}

const todo: typeof sites = [];
for (const s of sites) {
  if (only.length) { if (only.includes(s.id)) todo.push(s); continue; }
  if (existsSync(`src/shots/${s.id}.jpg`)) continue;
  if (s.preview && (await previewWorks(s.id, s.preview))) continue;
  todo.push(s);
}
console.log(`${todo.length} sites to shoot`);
await Promise.all(Array.from({ length: Number(process.env.SHOTS_AT_ONCE ?? 3) }, async () => { for (let s; (s = todo.shift()); ) await shoot(s); }));
writeFileSync("shots-report.json", JSON.stringify(report.sort((a, b) => String(a.id).localeCompare(String(b.id))), null, 1) + "\n");
await browser.close();
process.exit(0);
