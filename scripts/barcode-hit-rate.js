// Measures how many barcodes Open Food Facts knows, and how much of the Create Listing form Barcode autofill fills.
// This is a script for the evaluation, not part of the app.
// Run it with: node scripts/barcode-hit-rate.js scripts/barcodes.txt

import { readFileSync } from 'node:fs'
import { getAutofill, getBarcodeLookupUrl } from '../src/data/rules.js'

const file = process.argv[2]
if (!file) {
  console.log('Usage: node scripts/barcode-hit-rate.js scripts/barcodes.txt')
  process.exit(1)
}

// one barcode per line; blank lines and lines starting with # are skipped
const barcodes = readFileSync(file, 'utf-8')
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line !== '' && !line.startsWith('#'))

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

let found = 0
const filled = { name: 0, category: 0, ingredients: 0, allergens: 0, image: 0 }
const notFound = []

for (const code of barcodes) {
  try {
    // the same address the app uses; Open Food Facts asks for a User-Agent
    const response = await fetch(getBarcodeLookupUrl(code), {
      headers: { 'User-Agent': 'MealHub-FYP/0.1 (student project)' },
    })
    const answer = await response.json()
    if (response.status === 404 || answer.status !== 1) {
      notFound.push(code)
    } else {
      found++
      // the same function the app uses, so this measures exactly what the app fills
      const fill = getAutofill(answer.product)
      if (fill.itemName !== '') filled.name++
      if (fill.foodCategory !== '') filled.category++
      if (fill.ingredients !== '') filled.ingredients++
      if (fill.allergens !== '') filled.allergens++
      if (fill.image !== '') filled.image++
    }
  } catch (error) {
    console.log('Could not look up ' + code + ': ' + error.message)
    notFound.push(code)
  }
  // one at a time with a pause: Open Food Facts asks for gentle use
  await wait(1000)
}

const percent = barcodes.length === 0 ? 0 : Math.round((found / barcodes.length) * 100)
console.log('Found ' + found + ' of ' + barcodes.length + ' (' + percent + '%)')
console.log('Filled the item name: ' + filled.name)
console.log('Filled the Food category: ' + filled.category)
console.log('Filled the ingredients: ' + filled.ingredients)
console.log('Filled the allergens: ' + filled.allergens)
console.log('Had a product image: ' + filled.image)
if (notFound.length > 0) {
  console.log('Not found: ' + notFound.join(', '))
}
