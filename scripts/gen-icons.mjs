// Gera public/icon-192.png e public/icon-512.png usando o Chromium do Playwright.
// Uso: node scripts/gen-icons.mjs
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'

const fallback = '/opt/pw-browsers/chromium'
const browser = await chromium.launch(existsSync(fallback) ? { executablePath: fallback } : {})
for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(`<body style="margin:0;width:${size}px;height:${size}px;background:#0b1a12;display:flex;align-items:center;justify-content:center;flex-direction:column;font-family:Georgia,serif;color:#fff">
    <div style="font-size:${size * 0.5}px;font-weight:bold;line-height:1">JJ</div>
    <div style="font-size:${size * 0.22}px;color:#2fbf71;line-height:1;margin-top:${size * 0.03}px">♠</div>
  </body>`)
  await page.screenshot({ path: `public/icon-${size}.png` })
  await page.close()
}
await browser.close()
