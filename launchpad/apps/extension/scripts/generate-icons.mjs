#!/usr/bin/env node
// Rasterizes assets/icon.svg to public/icon/{16,48,128}.png for the Chrome manifest.
// Run: pnpm --filter @tabgrove/extension gen:icons
import { Resvg } from "@resvg/resvg-js"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, "..")
const svgPath = resolve(root, "assets/icon.svg")
const outDir = resolve(root, "public/icon")
mkdirSync(outDir, { recursive: true })

const svg = readFileSync(svgPath)
for (const size of [16, 48, 128]) {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng()
  writeFileSync(resolve(outDir, `${size}.png`), png)
  console.log(`✔ ${size}.png (${png.byteLength} bytes)`)
}
