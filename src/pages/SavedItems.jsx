import { useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteSavedItem, updateSavedItem } from '../data/store'
import { getSavedItemSummary, sortSavedItems } from '../data/rules'
import { foodCategories } from '../data/seedData'
import BackButton from '../components/BackButton'
import Icon from '../components/Icon'

// The form of one Saved item: all its details, or only the shop barcode when onlyBarcode is true.
// onSave and onCancel close the form. The photo is not edited here: it comes from the listing it was saved from.
function SavedItemForm({ item, onlyBarcode, onClose }) {
  const [itemName, setItemName] = useState(item.itemName)
  const [foodCategory, setFoodCategory] = useState(item.foodCategory)
  const [quantity, setQuantity] = useState(item.quantity)
  const [estimatedWeight, setEstimatedWeight] = useState(String(item.estimatedWeight || ''))
  const [halal, setHalal] = useState(item.halal)
  const [ingredients, setIngredients] = useState(item.ingredients || '')
  const [allergens, setAllergens] = useState(item.allergens || '')
  const [barcode, setBarcode] = useState(item.barcode || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    const message = await updateSavedItem(item.id, {
      itemName: itemName,
      photo: item.photo,
      foodCategory: foodCategory,
      quantity: quantity,
      estimatedWeight: estimatedWeight,
      halal: halal,
      ingredients: ingredients,
      allergens: allergens,
      outletId: item.outletId,
      barcode: barcode,
    })
    setSaving(false)
    if (message !== '') {
      setError(message)
      return
    }
    onClose()
  }

  return (
    <form className="saved-form" onSubmit={handleSave} noValidate>
      {!onlyBarcode && (
        <>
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
            Quantity
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="e.g. 12 loaves" />
          </label>
          <label>
            Estimated weight (kg)
            <input type="number" min="0.1" max="500" step="0.1" value={estimatedWeight} onChange={(e) => setEstimatedWeight(e.target.value)} />
          </label>
          <label>
            Halal
            <select value={halal} onChange={(e) => setHalal(e.target.value)}>
              <option>Yes</option>
              <option>No</option>
              <option>Not sure</option>
            </select>
          </label>
          <label>
            Ingredients
            <textarea rows="3" value={ingredients} onChange={(e) => setIngredients(e.target.value)} />
          </label>
          <label>
            Allergens
            <input value={allergens} onChange={(e) => setAllergens(e.target.value)} />
          </label>
        </>
      )}
      <label>
        Barcode or shop code (optional)
        <input value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="e.g. SB-PANDAN-20" />
      </label>
      <p className="hint">A shop code is your own barcode: letters, digits and dashes, 3 to 30 characters. Scan or type it in Create Listing to fill in.</p>
      {error !== '' && <p className="error">{error}</p>}
      <div className="button-pair">
        <button type="submit" className="small-button small-button-solid" disabled={saving}>
          Save
        </button>
        <button type="button" className="small-button" onClick={onClose} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  )
}

// One Saved item: its photo and details, and a ⋮ button that opens a small menu (Edit, shop barcode, Delete)
function SavedItemRow({ item }) {
  const [menuOpen, setMenuOpen] = useState(false)
  // what is open under the row: '' for nothing, 'edit', 'barcode' or 'delete'
  const [mode, setMode] = useState('')
  const [error, setError] = useState('')

  function choose(newMode) {
    setMenuOpen(false)
    setMode(newMode)
    setError('')
  }

  async function handleDelete() {
    const message = await deleteSavedItem(item.id)
    if (message !== '') {
      setError(message)
    }
  }

  return (
    <div className="saved-row">
      <div className="saved-row-main">
        {item.photo ? <img className="photo saved-row-photo" src={item.photo} alt="" /> : <div className="photo photo-empty saved-row-photo" />}
        <div className="saved-row-text">
          <div className="row-card-title">{item.itemName}</div>
          <div className="row-card-sub">{getSavedItemSummary(item)}</div>
          {item.barcode !== '' && <div className="saved-code">{item.barcode}</div>}
        </div>
        <div className="saved-menu-wrap">
          <button className="saved-menu-button" aria-label={'Options for ' + item.itemName} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            ⋮
          </button>
          {menuOpen && (
            <div className="saved-menu">
              <button onClick={() => choose('edit')}>Edit</button>
              <button onClick={() => choose('barcode')}>{item.barcode ? 'Change shop barcode' : 'Add shop barcode'}</button>
              <button className="saved-menu-delete" onClick={() => choose('delete')}>
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
      {(mode === 'edit' || mode === 'barcode') && <SavedItemForm item={item} onlyBarcode={mode === 'barcode'} onClose={() => setMode('')} />}
      {mode === 'delete' && (
        <div className="saved-delete">
          <p>Delete {item.itemName}? Listings made from it stay.</p>
          <div className="button-pair">
            <button className="small-button" onClick={() => setMode('')}>
              Cancel
            </button>
            <button className="small-button small-button-danger" onClick={handleDelete}>
              Yes, delete
            </button>
          </div>
        </div>
      )}
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

// Food Partner page: the Saved items, products listed often. Picking one in Create Listing fills the form in.
function SavedItems({ account, savedItems }) {
  if (account.role !== 'Food Partner') {
    return <p className="page empty">This page is for Food Partners.</p>
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Saved items</h1>
        <Link to="/saved-items/new" className="small-button small-button-solid saved-add-button">
          <Icon name="plus" size={16} />
          Add item
        </Link>
      </div>
      <p className="muted">Food you post often. Start a listing from one in a tap, or add one now to have it ready.</p>
      {savedItems.length === 0 && <p className="empty">No Saved items yet. Tick “Save as a Saved item” when you create a listing.</p>}
      {sortSavedItems(savedItems).map((item) => (
        <SavedItemRow key={item.id} item={item} />
      ))}
    </div>
  )
}

export default SavedItems
