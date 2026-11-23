import { useState } from 'react'
import { lookupBarcode } from '../data/store'
import {
  checkBarcodeNumber,
  findProductByBarcode,
  findSavedItemByBarcode,
  getAutofill,
  getBarcodeFillMessage,
  getBarcodeNotFoundMessage,
  getOffStatus,
  getProductAutofill,
} from '../data/rules'
import BarcodeScanner from './BarcodeScanner'

// The box at the top of Create Listing: scan a packaged item's barcode, or type its number, for Barcode autofill.
// The Food Partner's Saved items are checked first (their barcodes can be the shop's own codes, such as SB-PANDAN-20),
// then MealHub's own product list (products, added by the Admin from the barcode checks), then Open Food Facts.
// savedItems is the Food Partner's list of Saved items.
// onSavedItem(item) is called when a Saved item has the code.
// With warnOnSaved (the New saved item page) a Saved item with the code is not filled in: the Food Partner is warned that it exists.
// Otherwise onResult(code, fill, offStatus) is called after each lookup. fill is what getAutofill found (or the MealHub product),
// or null when the product was not found. offStatus is how complete Open Food Facts was (see getOffStatus), and '' for a
// MealHub product. The Food Partner checks and can change everything it filled.
// Where a listing is being posted (no warnOnSaved), the messages also say the details will be sent to MealHub when posting.
function BarcodeBox({ savedItems, products = [], onSavedItem, onResult, warnOnSaved }) {
  const [scanning, setScanning] = useState(false)
  // what is typed in the Barcode number box
  const [typed, setTyped] = useState('')
  const [looking, setLooking] = useState(false)
  // the sentence under the box: a problem, or what was filled
  const [message, setMessage] = useState('')
  const [messageIsError, setMessageIsError] = useState(false)

  function showMessage(text, isError) {
    setMessage(text)
    setMessageIsError(isError)
  }

  // Checks the Saved items for the code. Returns true when one matched and was filled in.
  function tryFillFromSaved(code) {
    const saved = findSavedItemByBarcode(savedItems, code)
    if (!saved) {
      return false
    }
    if (warnOnSaved) {
      showMessage('You already have a Saved item with this code: ' + saved.itemName + '. Edit it from the Saved items list instead.', true)
      return true
    }
    onSavedItem(saved)
    showMessage('Filled from your Saved item: ' + saved.itemName + '.', false)
    return true
  }

  // Checks MealHub's product list for the code. Returns true when a product matched and was filled in.
  function tryFillFromProducts(code) {
    const product = findProductByBarcode(products, code)
    if (!product) {
      return false
    }
    onResult(code, getProductAutofill(product), '')
    showMessage("Filled from MealHub's product list: " + product.itemName + '. Check every detail before posting.', false)
    return true
  }

  async function lookUp(code) {
    // a Saved item comes first, then MealHub's product list; only then is Open Food Facts asked
    if (tryFillFromSaved(code) || tryFillFromProducts(code)) {
      return
    }
    setLooking(true)
    showMessage('', false)
    const result = await lookupBarcode(code)
    setLooking(false)
    if (result.status === 'found') {
      const fill = getAutofill(result.product)
      onResult(code, fill, getOffStatus(fill))
      showMessage(getBarcodeFillMessage(fill, code, !warnOnSaved), false)
    } else if (result.status === 'not found') {
      onResult(code, null, getOffStatus(null))
      showMessage(getBarcodeNotFoundMessage(code, !warnOnSaved), true)
    } else {
      showMessage("Couldn't reach Open Food Facts. Please fill in the details by hand.", true)
    }
  }

  // A shop code is not a product barcode, so the barcode check only runs when there is no Saved item with that code
  function handleLookUp() {
    if (tryFillFromSaved(typed)) {
      return
    }
    const problem = checkBarcodeNumber(typed)
    if (problem !== '') {
      showMessage(problem, true)
      return
    }
    lookUp(typed.trim())
  }

  // The scanner has read a code. Closing it here is what stops the camera.
  function handleScanned(code) {
    setScanning(false)
    setTyped(code)
    lookUp(code)
  }

  return (
    <div className="barcode-box">
      <strong>Packaged item? Scan its barcode.</strong>
      <p className="muted">Checks your Saved items first (including your own shop barcodes), then MealHub's product list, then Open Food Facts.</p>
      {scanning ? (
        <BarcodeScanner onCode={handleScanned} onCancel={() => setScanning(false)} />
      ) : (
        <div className="button-pair">
          <button type="button" className="small-button small-button-solid" onClick={() => setScanning(true)}>
            Scan barcode
          </button>
        </div>
      )}

      <label>
        Barcode number
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="e.g. 9556439885158 or SB-PANDAN-20"
        />
      </label>
      <div className="button-pair">
        <button type="button" className="small-button" onClick={handleLookUp} disabled={looking}>
          Look up
        </button>
      </div>

      {looking && <p className="muted">Looking up…</p>}
      {message !== '' && <p className={messageIsError ? 'error' : 'muted'}>{message}</p>}
    </div>
  )
}

export default BarcodeBox
