// Assemble le prototype en UN SEUL fichier HTML (code, styles, polices et photos intégrés).
// Aucun fichier annexe à charger : fonctionne dans les pages intégrées et sur Safari iOS.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const out = 'dist-proto'
const html = readFileSync(join(out, 'index.html'), 'utf8')
const jsFile = html.match(/src="\.\/(assets\/[^"]+\.js)"/)[1]
const cssFile = html.match(/href="\.\/(assets\/[^"]+\.css)"/)[1]
const js = readFileSync(join(out, jsFile), 'utf8').replace(/<\/script/gi, '<\\/script')
const css = readFileSync(join(out, cssFile), 'utf8')

const assets = {}
for (const [dir, mime] of [['images', 'image/jpeg'], ['depth', 'image/png']]) {
  for (const f of readdirSync(join('public', dir))) {
    assets[`${dir}/${f}`] = `data:${mime};base64,${readFileSync(join('public', dir, f)).toString('base64')}`
  }
}

const page = `<title>Trente Trois Tours</title>
<meta name="description" content="Trente Trois Tours by Stefano, Place Communale 12 à La Louvière : visite immersive, carte, boissons et réservation.">
<style>${css}</style>
<div id="root"></div>
<script>window.__TTT_ASSETS = ${JSON.stringify(assets)};</script>
<script type="module">${js}</script>
`
writeFileSync(join(out, 'prototype.html'), page)
console.log(`prototype.html : ${(page.length / 1024 / 1024).toFixed(1)} Mo, ${Object.keys(assets).length} images intégrées`)
