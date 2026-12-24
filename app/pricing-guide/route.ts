import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-static";

const PRICING_GUIDE_PATH = path.join(
  process.cwd(),
  "content",
  "pricing-guide",
  "Hasta_Pricing_Guide_V1.html",
);

export async function GET() {
  const html = await readFile(PRICING_GUIDE_PATH, "utf8");
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
