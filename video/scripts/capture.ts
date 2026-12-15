// Captures real screens of the running game (http://localhost:4178) for the video.
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
await page.goto("http://localhost:4178/");
await page.waitForSelector(".muscles li");
await page.waitForTimeout(800);
await page.screenshot({ path: "public/home.png" });
console.log(await page.locator(".muscles button").allInnerTexts());
await browser.close();
