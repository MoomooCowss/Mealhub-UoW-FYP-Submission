import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { addSavedItem } from '../data/store'
import { checkEstimatedWeight, getOutlets } from '../data/rules'
import { foodCategories } from '../data/seedData'
import BackButton from '../components/BackButton'
import BarcodeBox from '../components/BarcodeBox'
import PhotoPicker from '../components/PhotoPicker'

// Food Partner page: make a new Saved item without posting a listing. Nothing is posted: when the Food Partner posts it later,
// only the expiry date and the pickup time are left to fill in. savedItems are the Food Partner's Saved items.
function SavedItemNew({ account, savedItems, products }) {
  const navigate = useNavigate()
  const [itemName, setItemName] = useState('')
  const [foodCategory, setFoodCategory] = useState(foodCategories[0])
  const [quantity, setQuantity] = useState('')
  const [estimatedWeight, setEstimatedWeight] = useState('')
  const [halal, setHalal] = useState('Yes')
  const [ingredients, setIngredients] = useState('')
  const [allergens, setAllergens] = useState('')
  // the Food Partner's own photo (a data URL), and the product image found by Barcode autofill
  const [photo, setPhoto] = useState('')
  const [productImage, setProductImage] = useState('')
  // the product barcode or the shop's own code ('' for none)
  const [barcode, setBarcode] = useState('')
  const [outletId, setOutletId] = useState('main')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (account.role !== 'Food Partner') {
    return <p className="page empty">This page is for Food Partners.</p>
  }

  const outlets = getOutlets(account)

  // Barcode autofill: fills the fields it found and leaves the others as they are.
  // fill is null when the product was not found; the barcode is kept anyway.
  function handleBarcodeResult(code, fill) {
    setBarcode(code)
    if (fill === null) {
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
      setAllergens(fill.allergens)
    }
    setProductImage(fill.image)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (itemName.trim() === '' || quantity.trim() === '') {
      setError('Please fill in the item name and quantity.')
      return
    }
    const weightMessage = checkEstimatedWeight(estimatedWeight)
    if (weightMessage !== '') {
      setError(weightMessage)
      return
    }

    // the Food Partner's own photo comes first, then the product image from Barcode autofill
    let savedPhoto = photo
    if (savedPhoto === '') {
      savedPhoto = productImage
    }

    setSaving(true)
    // addSavedItem checks the details the same way as when a Saved item is made from Create Listing
    const message = await addSavedItem(account.id, {
      itemName: itemName,
      photo: savedPhoto,
      foodCategory: foodCategory,
      quantity: quantity,
      estimatedWeight: estimatedWeight,
      halal: halal,
      ingredients: ingredients,
      allergens: allergens,
      outletId: outletId,
      barcode: barcode,
    })
    if (message !== '') {
      setSaving(false)
      setError(message)
      return
    }
    // replace: so the Back button does not return to this finished form
    navigate('/saved-items', { replace: true })
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>New saved item</h1>
      </div>
      <p className="muted">Nothing is posted. When you post it later, you mainly fill in the expiry date and pickup time.</p>

      <BarcodeBox savedItems={savedItems} products={products} warnOnSaved onResult={handleBarcodeResult} />

      <form onSubmit={handleSubmit} noValidate>
        <label>
          Item name
          <input value={itemName} onChange={(e) => setItemName(e.target.value)} />
        </label>

        <label>
          Food category
          <select value={foodCategory} onChange={(e) => setFoodCategory(e.target.value)}>
            {foodCategories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>

        <label>
          Usual quantity
          <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 12 loaves" />
        </label>

        <label>
          Weight (kg)
          <input
            type="number"
            min="0.1"
            max="500"
            step="0.1"
            value={estimatedWeight}
            onChange={(e) => setEstimatedWeight(e.target.value)}
            placeholder="Your best guess, e.g. 2.5"
          />
        </label>

        <label>
          Ingredients
          <textarea rows="3" value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder="Optional, e.g. wheat flour, sugar, milk" />
        </label>

        <label>
          Allergens
          <input value={allergens} onChange={(e) => setAllergens(e.target.value)} placeholder="e.g. gluten, milk" />
        </label>

        <label>
          Halal
          <select value={halal} onChange={(e) => setHalal(e.target.value)}>
            <option>Yes</option>
            <option>No</option>
            <option>Not sure</option>
          </select>
        </label>

        <PhotoPicker photo={photo} productImage={productImage} onChange={setPhoto} />

        <label>
          Barcode or shop code (optional)
          <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="e.g. SB-PANDAN-20" />
        </label>
        <p className="hint">A shop code is your own barcode: letters, digits and dashes, 3 to 30 characters.</p>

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

        {error !== '' && <p className="error">{error}</p>}

        <button type="submit" className="main-button main-button-plain" disabled={saving}>
          Save item
        </button>
      </form>
    </div>
  )
}

export default SavedItemNew
