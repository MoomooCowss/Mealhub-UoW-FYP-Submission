import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addListing, addSavedItem, markSavedItemUsed, updateSavedItem } from '../data/store'
import { toDateText } from '../data/dates'
import {
  ALLERGEN_BOXES,
  canPostListing,
  canScanFillDate,
  checkEstimatedWeight,
  getDistinctLabelDates,
  getLabelDateBoxValue,
  getLabelDateText,
  getLiveDateCheck,
  getMissingFieldsMessage,
  getMissingListingFields,
  getOutlets,
  getSavedDateCheck,
  getSavedItemFields,
  getSavedItemLine,
  getSavedLabelPhoto,
  getVerificationMessage,
  isDateCheckBlocking,
  joinAllergens,
  pickDefaultLabelDate,
  sortSavedItems,
  splitAllergens,
} from '../data/rules'
import { foodCategories } from '../data/seedData'
import BackButton from '../components/BackButton'
import BarcodeBox from '../components/BarcodeBox'
import DateCheck from '../components/DateCheck'
import PhotoPicker from '../components/PhotoPicker'

// A box of the form with a small green "Saved" tag at its right while it still holds what the Saved item filled in.
function SavedField({ saved, children }) {
  return (
    <div className="saved-wrap">
      {children}
      {saved && <span className="saved-tag">Saved</span>}
    </div>
  )
}

// The three boxes a Saved item never fills in (or only as a guess): they get a yellow box and a red "fill in" until they have a value
const noHighlight = { expiry: false, quantity: false, pickup: false }

// Food Partner page: form to create a new listing. savedItems are the Food Partner's Saved items.
// products is MealHub's own product list, for the barcode fill.
function CreateListing({ account, savedItems, products }) {
  const navigate = useNavigate()
  const [itemName, setItemName] = useState('')
  const [foodCategory, setFoodCategory] = useState(foodCategories[0])
  const [quantity, setQuantity] = useState('')
  const [estimatedWeight, setEstimatedWeight] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [halal, setHalal] = useState('Yes')
  const [ingredients, setIngredients] = useState('')
  // the allergens: the ticked boxes (Gluten, Nuts, ...) and the "Other allergens" text. They are saved as one text, see allergens below.
  const [allergenBoxes, setAllergenBoxes] = useState([])
  const [otherAllergens, setOtherAllergens] = useState('')
  const [pickupBy, setPickupBy] = useState('')
  // the barcode that was looked up ('' if none), even when the product was not found
  const [barcode, setBarcode] = useState('')
  // the size of one pack in grams, for the hint under the weight box (0 when unknown)
  const [packGrams, setPackGrams] = useState(0)
  // the Food Partner's own Listing photo (a data URL), and the product image found by Barcode autofill
  const [photo, setPhoto] = useState('')
  const [productImage, setProductImage] = useState('')
  // how complete Open Food Facts was for the barcode (see getOffStatus); '' when it was complete, not looked up, or the code came
  // from a Saved item or MealHub's product list. Anything else sends a barcode check to the Admin when the listing is posted.
  const [barcodeStatus, setBarcodeStatus] = useState('')
  // the different dates the Date check read from the Label photo (null until there is a Label photo, an empty list when none was read)
  const [labelDates, setLabelDates] = useState(null)
  // the one of those dates the expiry date is compared with (null when none), and the date a scan last put in the date box ('' when none did)
  const [readDate, setReadDate] = useState(null)
  const [scanFilled, setScanFilled] = useState('')
  // a small copy of the Label photo (a data URL), saved only when the listing is flagged
  const [labelPhoto, setLabelPhoto] = useState('')
  // the "I've checked, the typed date is correct" tick box
  const [dateConfirmed, setDateConfirmed] = useState(false)
  // the outlet the food is posted from (the main outlet to begin with)
  const [outletId, setOutletId] = useState('main')
  const [error, setError] = useState('')
  // the keys of the boxes that were empty at the last Create listing press; each keeps a red outline until it has a value
  const [missingKeys, setMissingKeys] = useState([])
  // true while the listing is being saved, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)
  // the Saved item the form was filled from (null when none), and which of the three yellow boxes still need filling in
  const [filledFrom, setFilledFrom] = useState(null)
  const [highlight, setHighlight] = useState(noHighlight)
  // the end tick box: save as a new Saved item, or update the one the form was filled from
  const [saveAsSaved, setSaveAsSaved] = useState(false)

  if (account.role !== 'Food Partner') {
    return <p className="page empty">This page is for Food Partners.</p>
  }
  // a Suspended or Rejected Food Partner cannot post (a Waiting one can)
  if (!canPostListing(account)) {
    return (
      <div className="page">
        <div className="page-top">
          <BackButton />
          <h1>Create Listing</h1>
        </div>
        <p className="note">{getVerificationMessage(account)}</p>
      </div>
    )
  }

  // the Food Partner's outlets: the main outlet, then any extra ones
  const outlets = getOutlets(account)
  // the Saved items, the most used first
  const sortedSavedItems = sortSavedItems(savedItems)

  // The Date check result, worked out again at every draw so it follows the date box and the date picked from the label
  const dateCheck = getLiveDateCheck(expiryDate, labelDates !== null, readDate)

  // the allergens as the one text a listing saves, such as "Gluten, Egg, Milk, sesame" ('' when there are none)
  const allergens = joinAllergens(allergenBoxes, otherAllergens)

  // Puts an allergen text (from a barcode, a Saved item or empty) into the boxes: a name that matches a box ticks it, the rest goes into Other
  function setAllergenText(text) {
    const parts = splitAllergens(text)
    setAllergenBoxes(parts.ticked)
    setOtherAllergens(parts.other)
  }

  // Ticks or unticks one allergen box
  function handleAllergenTick(name, ticked) {
    if (ticked) {
      setAllergenBoxes(allergenBoxes.concat(name))
    } else {
      setAllergenBoxes(allergenBoxes.filter((entry) => entry !== name))
    }
  }

  // Fills the form from a Saved item. Never the expiry date or the pickup time: they must be filled in again.
  function fillFromSavedItem(item) {
    const fields = getSavedItemFields(item)
    setItemName(fields.itemName)
    setFoodCategory(fields.foodCategory)
    setQuantity(fields.quantity)
    setEstimatedWeight(fields.estimatedWeight)
    setHalal(fields.halal)
    setIngredients(fields.ingredients)
    setAllergenText(fields.allergens)
    setBarcode(fields.barcode)
    setPhoto(fields.photo)
    setProductImage('')
    setPackGrams(0)
    // only an outlet this Food Partner still has can be used
    if (outlets.some((outlet) => outlet.id === fields.outletId)) {
      setOutletId(fields.outletId)
    }
    setExpiryDate('')
    setPickupBy('')
    setLabelDates(null)
    setReadDate(null)
    setScanFilled('')
    setLabelPhoto('')
    setDateConfirmed(false)
    // a Saved item is not sent to MealHub
    setBarcodeStatus('')
    setFilledFrom(item)
    setHighlight({ expiry: true, quantity: true, pickup: true })
    setSaveAsSaved(false)
    setError('')
  }

  // Empties the whole form, as it was when the page opened
  function clearForm() {
    setItemName('')
    setFoodCategory(foodCategories[0])
    setQuantity('')
    setEstimatedWeight('')
    setExpiryDate('')
    setHalal('Yes')
    setIngredients('')
    setAllergenText('')
    setPickupBy('')
    setBarcode('')
    setPackGrams(0)
    setPhoto('')
    setProductImage('')
    setLabelDates(null)
    setReadDate(null)
    setScanFilled('')
    setLabelPhoto('')
    setDateConfirmed(false)
    setBarcodeStatus('')
    setOutletId('main')
    setFilledFrom(null)
    setHighlight(noHighlight)
    setSaveAsSaved(false)
    setError('')
  }

  // Barcode autofill: fills the fields it found and leaves the others as they are.
  // fill is null when the product was not found; the barcode is kept anyway. offStatus is how complete Open Food Facts was.
  function handleBarcodeResult(code, fill, offStatus) {
    // a new product, so the form is no longer filled from a Saved item
    setFilledFrom(null)
    setHighlight(noHighlight)
    setBarcode(code)
    setBarcodeStatus(offStatus)
    if (fill === null) {
      setPackGrams(0)
      setProductImage('')
      return
    }
    if (fill.itemName !== '') {
      setItemName(fill.itemName)
    }
    if (fill.foodCategory !== '') {
      setFoodCategory(fill.foodCategory)
    }
    if (fill.ingredients !== '') {
      setIngredients(fill.ingredients)
    }
    if (fill.allergens !== '') {
      setAllergenText(fill.allergens)
    }
    setPackGrams(fill.packGrams)
    setProductImage(fill.image)
  }

  // A different expiry date is compared again with the dates already read, so the tick is cleared
  function handleExpiryChange(value) {
    setExpiryDate(value)
    setDateConfirmed(false)
    if (value !== '') {
      setHighlight({ ...highlight, expiry: false })
    }
  }

  // Typing a quantity takes the yellow off its box once it has a value
  function handleQuantityChange(value) {
    setQuantity(value)
    if (value.trim() !== '') {
      setHighlight({ ...highlight, quantity: false })
    }
  }

  function handlePickupChange(value) {
    setPickupBy(value)
    if (value !== '') {
      setHighlight({ ...highlight, pickup: false })
    }
  }

  // true while a box was empty at the last press of Create listing and still is (red outline)
  function isMissing(key, value) {
    return missingKeys.includes(key) && value.trim() === ''
  }

  // true while a box still holds what the Saved item filled in (for the green "Saved" tag)
  function isSaved(field, value) {
    return filledFrom !== null && value !== '' && getSavedItemFields(filledFrom)[field] === value
  }

  // the same for the allergens: the saved text is split into the boxes and joined again, so "gluten, milk" matches "Gluten, Milk"
  function isSavedAllergens() {
    if (filledFrom === null || allergens === '') {
      return false
    }
    const saved = splitAllergens(getSavedItemFields(filledFrom).allergens)
    return joinAllergens(saved.ticked, saved.other) === allergens
  }

  // A new Label photo replaces the old result. The latest date read is the one the expiry date is compared with, and it fills
  // the date box when the box is empty or still holds a date an earlier scan filled. A date the Food Partner typed is never overwritten.
  function handleLabelRead(dates, photoDataUrl) {
    const distinct = getDistinctLabelDates(dates)
    const chosen = pickDefaultLabelDate(distinct)
    setLabelDates(distinct)
    setReadDate(chosen)
    setLabelPhoto(photoDataUrl)
    setDateConfirmed(false)
    if (chosen !== null && canScanFillDate(expiryDate, scanFilled)) {
      const value = getLabelDateBoxValue(chosen)
      setExpiryDate(value)
      setScanFilled(value)
      setHighlight({ ...highlight, expiry: false })
    }
  }

  // The Food Partner picks which of several dates read from the label is the expiry date: it fills the date box
  function handleDatePick(date) {
    const value = getLabelDateBoxValue(date)
    setReadDate(date)
    setExpiryDate(value)
    setScanFilled(value)
    setDateConfirmed(false)
    setHighlight({ ...highlight, expiry: false })
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const missing = getMissingListingFields({ itemName: itemName, quantity: quantity, expiryDate: expiryDate, pickupBy: pickupBy })
    if (missing.length > 0) {
      setMissingKeys(missing.map((field) => field.key))
      setError(getMissingFieldsMessage(missing))
      // bring the first missing box into view
      const first = document.getElementById('field-' + missing[0].key)
      if (first) {
        first.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }
    setMissingKeys([])
    const weightMessage = checkEstimatedWeight(estimatedWeight)
    if (weightMessage !== '') {
      setError(weightMessage)
      return
    }
    if (expiryDate < toDateText(new Date())) {
      setError('The expiry date has already passed.')
      return
    }
    if (isDateCheckBlocking(dateCheck, dateConfirmed)) {
      setError("The expiry date doesn't match the label photo. Fix the date, or tick that you've checked it.")
      return
    }
    if (new Date(pickupBy) < new Date()) {
      setError('The pickup-by time has already passed.')
      return
    }
    // pickupBy looks like "2026-10-08T17:30", so the first 10 letters are the date
    if (pickupBy.slice(0, 10) > expiryDate) {
      setError('The pickup-by time must be on or before the expiry date.')
      return
    }

    let allergenText = allergens.trim()
    if (allergenText === '') {
      allergenText = 'None stated'
    }

    // the Food Partner's own photo comes first, then the product image from Barcode autofill
    let savedPhoto = ''
    let photoSource = ''
    if (photo !== '') {
      savedPhoto = photo
      photoSource = 'Food Partner'
    } else if (productImage !== '') {
      savedPhoto = productImage
      photoSource = 'Open Food Facts'
    }

    setSaving(true)
    const reason = await addListing(account.id, {
      itemName: itemName.trim(),
      foodCategory: foodCategory,
      quantity: quantity.trim(),
      // rounded to 0.1 kg, the step of the box
      estimatedWeightKg: Math.round(Number(estimatedWeight) * 10) / 10,
      expiryDate: expiryDate,
      halal: halal,
      allergens: allergenText,
      pickupBy: pickupBy,
      barcode: barcode,
      ingredients: ingredients.trim(),
      photo: savedPhoto,
      photoSource: photoSource,
      dateCheck: getSavedDateCheck(dateCheck, dateConfirmed),
      labelDate: getLabelDateText(dateCheck ? dateCheck.date : null),
      // the Label photo is only kept when the listing is flagged
      labelPhoto: getSavedLabelPhoto(dateCheck, dateConfirmed, labelPhoto),
      outletId: outletId,
      // for the barcode check sent to the Admin when Open Food Facts did not know the barcode well
      offStatus: barcodeStatus,
      allergensTyped: allergens.trim(),
    })
    if (reason !== '') {
      setSaving(false)
      setError(reason)
      return
    }
    // The Saved item: count this use (and update it when ticked), or save the details as a new one when ticked.
    // These never stop the listing, which is already saved.
    const savedDetails = {
      itemName: itemName,
      photo: savedPhoto,
      foodCategory: foodCategory,
      quantity: quantity,
      estimatedWeight: Math.round(Number(estimatedWeight) * 10) / 10,
      halal: halal,
      ingredients: ingredients,
      allergens: allergens,
      outletId: outletId,
      barcode: barcode,
    }
    if (filledFrom !== null) {
      await markSavedItemUsed(filledFrom.id)
      if (saveAsSaved) {
        await updateSavedItem(filledFrom.id, savedDetails)
      }
    } else if (saveAsSaved) {
      await addSavedItem(account.id, { ...savedDetails, timesUsed: 1 })
    }
    // replace: so the Back button does not return to this finished form
    navigate('/my-listings', { replace: true })
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Create Listing</h1>
      </div>
      <div className="saved-start">
        <div className="saved-start-head">
          <strong>Start from a Saved item</strong>
          <Link to="/saved-items">Manage</Link>
        </div>
        {sortedSavedItems.length === 0 && <p className="muted">Save items you list often, and next time they fill in for you.</p>}
        {sortedSavedItems.length > 0 && (
          <div className="saved-cards">
            {sortedSavedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={filledFrom !== null && filledFrom.id === item.id ? 'saved-card saved-card-on' : 'saved-card'}
                onClick={() => fillFromSavedItem(item)}
              >
                {item.photo ? <img className="photo saved-card-photo" src={item.photo} alt="" /> : <div className="photo photo-empty saved-card-photo" />}
                <span className="saved-card-name">{item.itemName}</span>
                <span className="saved-card-line">{getSavedItemLine(item)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <PhotoPicker photo={photo} productImage={productImage} onChange={setPhoto} />
      <BarcodeBox savedItems={savedItems} products={products} onSavedItem={fillFromSavedItem} onResult={handleBarcodeResult} />
      {filledFrom !== null && (
        <div className="saved-banner">
          {filledFrom.photo && <img className="photo saved-banner-photo" src={filledFrom.photo} alt="" />}
          <div className="saved-banner-text">
            <strong>Filled from {filledFrom.itemName}</strong>
            <span className="muted">Fill in the 3 yellow boxes, check the rest.</span>
          </div>
          <button type="button" className="saved-banner-clear" onClick={clearForm}>
            Clear
          </button>
        </div>
      )}
      <form onSubmit={handleSubmit} noValidate>
        <div className="field-pair">
          <label>
            Item name
            <SavedField saved={isSaved('itemName', itemName)}>
              <input id="field-itemName" className={isMissing('itemName', itemName) ? 'field-missing' : ''} value={itemName} onChange={(e) => setItemName(e.target.value)} />
            </SavedField>
          </label>
          <label>
            Category
            <SavedField saved={isSaved('foodCategory', foodCategory)}>
              <select value={foodCategory} onChange={(e) => setFoodCategory(e.target.value)}>
                {foodCategories.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </SavedField>
          </label>
        </div>

        <div id="field-expiryDate" className={isMissing('expiryDate', expiryDate) ? 'field-missing-box' : ''}>
        <DateCheck
          expiryDate={expiryDate}
          onExpiryChange={handleExpiryChange}
          highlight={highlight.expiry}
          labelDates={labelDates}
          readDate={readDate}
          labelPhoto={labelPhoto}
          scanFilled={scanFilled}
          check={dateCheck}
          onRead={handleLabelRead}
          onPick={handleDatePick}
          confirmed={dateConfirmed}
          onConfirm={setDateConfirmed}
        />
        </div>

        <div className="field-pair">
          <label>
            Quantity
            {highlight.quantity && <span className="fill-in"> · fill in</span>}
            <input
              id="field-quantity"
              className={(highlight.quantity ? 'fill-box ' : '') + (isMissing('quantity', quantity) ? 'field-missing' : '')}
              value={quantity}
              onChange={(e) => handleQuantityChange(e.target.value)}
              placeholder="e.g. 12 loaves"
            />
          </label>
          <label>
            Estimated weight (kg)
            <SavedField saved={isSaved('estimatedWeight', estimatedWeight)}>
              <input
                type="number"
                min="0.1"
                max="500"
                step="0.1"
                value={estimatedWeight}
                onChange={(e) => setEstimatedWeight(e.target.value)}
                placeholder="e.g. 2.5"
              />
            </SavedField>
          </label>
        </div>
        {filledFrom !== null && <p className="hint">Last time: {filledFrom.quantity}. Change it if today is different.</p>}
        {packGrams > 0 && <p className="hint">One pack: {packGrams} g (Open Food Facts)</p>}

        <label>
          Ingredients
          <SavedField saved={isSaved('ingredients', ingredients)}>
            <textarea
              rows="3"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              placeholder="Optional, e.g. wheat flour, sugar, milk"
            />
          </SavedField>
        </label>

        {/* the six common allergens are tick boxes; anything else goes in the Other box. All of it is saved as one text. */}
        <fieldset className="form-fieldset">
          <legend>Allergens</legend>
          <div className="allergen-ticks">
            {ALLERGEN_BOXES.map((name) => (
              <label key={name} className={allergenBoxes.includes(name) ? 'allergen-tick allergen-tick-on' : 'allergen-tick'}>
                <input type="checkbox" checked={allergenBoxes.includes(name)} onChange={(e) => handleAllergenTick(name, e.target.checked)} />
                {name}
              </label>
            ))}
          </div>
          <label>
            Other allergens (optional)
            <SavedField saved={isSavedAllergens()}>
              <input value={otherAllergens} onChange={(e) => setOtherAllergens(e.target.value)} placeholder="e.g. sesame" />
            </SavedField>
          </label>
        </fieldset>

        <fieldset className="form-fieldset">
          <legend>Halal</legend>
          <SavedField saved={isSaved('halal', halal)}>
            {['Yes', 'No', 'Not sure'].map((choice) => (
              <label key={choice} className={halal === choice ? 'radio-card radio-card-short radio-card-active' : 'radio-card radio-card-short'}>
                <input type="radio" name="halal" checked={halal === choice} onChange={() => setHalal(choice)} />
                {choice}
              </label>
            ))}
          </SavedField>
        </fieldset>

        <label>
          Pickup by
          {highlight.pickup && <span className="fill-in"> · fill in</span>}
          <input
            id="field-pickupBy"
            className={(highlight.pickup ? 'fill-box ' : '') + (isMissing('pickupBy', pickupBy) ? 'field-missing' : '')}
            type="datetime-local"
            value={pickupBy}
            onChange={(e) => handlePickupChange(e.target.value)}
          />
        </label>

        {/* only shown when there is more than one outlet to choose from */}
        {outlets.length >= 2 && (
          <label>
            Outlet
            <select value={outletId} onChange={(e) => setOutletId(e.target.value)}>
              {outlets.map((outlet) => (
                <option key={outlet.id} value={outlet.id}>
                  {outlet.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {/* a new Saved item, or an update of the one the form was filled from; off to begin with */}
        <label className="saved-tick">
          <input type="checkbox" checked={saveAsSaved} onChange={(e) => setSaveAsSaved(e.target.checked)} />
          {filledFrom !== null ? 'Update ' + filledFrom.itemName + ' with these details' : 'Save as a Saved item for next time'}
        </label>

        {error !== '' && <p className="error">{error}</p>}

        <button type="submit" className="main-button main-button-plain" disabled={saving}>
          Create listing
        </button>
      </form>
    </div>
  )
}

export default CreateListing
