import { useState } from 'react'
import { Link } from 'react-router-dom'
import { decideBarcodeCheck, getAccount, removeProductFromMealHub, reopenBarcodeCheck, updateMealHubProduct } from '../../data/store'
import {
  getBarcodeCheckFromText,
  getOffStatusPillClass,
  getToCheckCountPill,
  matchesSearch,
  sortBarcodeChecks,
} from '../../data/rules'
import { formatDateTime } from '../../data/dates'
import { foodCategories } from '../../data/seedData'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage, { AdminCount, AdminSearchBox, AdminTabs } from './AdminTablePage'

// Does a barcode check fit what was typed in the search box? The barcode, the product or the Food Partner.
function matchesCheck(check, search) {
  return matchesSearch(search, [check.barcode, check.itemName, getAccount(check.foodPartnerId).name])
}

// The four fields of a product (name, category, ingredients, allergens), used when checking and when editing.
// values is { itemName, foodCategory, ingredients, allergens }; onChange(field, value) is called when one is typed.
function ProductFields({ values, onChange }) {
  return (
    <>
      <label>
        Product name
        <input value={values.itemName} maxLength={80} onChange={(e) => onChange('itemName', e.target.value)} />
      </label>
      <label>
        Food category
        <select value={values.foodCategory} onChange={(e) => onChange('foodCategory', e.target.value)}>
          {foodCategories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        Ingredients
        <textarea rows="3" value={values.ingredients} maxLength={500} onChange={(e) => onChange('ingredients', e.target.value)} />
      </label>
      <label>
        Allergens
        <input value={values.allergens} maxLength={200} onChange={(e) => onChange('allergens', e.target.value)} />
      </label>
    </>
  )
}

// The panel of one barcode check (on the desktop, and inside a phone card). While it is To check the Admin can fix the details
// the Food Partner typed and Add them to MealHub's own product list, or choose Don't add. A decided check is read-only.
// An Added one can be edited (Edit, then Save changes or Cancel) or removed from the list again (it then goes back to To check).
// A Not added one can be checked again (Check again puts it back on To check).
function BarcodeCheckDetails({ check, adminId }) {
  const [itemName, setItemName] = useState(check.itemName)
  const [foodCategory, setFoodCategory] = useState(check.foodCategory)
  const [ingredients, setIngredients] = useState(check.ingredients)
  const [allergens, setAllergens] = useState(check.allergens)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const foodPartner = getAccount(check.foodPartnerId)
  const values = { itemName: itemName, foodCategory: foodCategory, ingredients: ingredients, allergens: allergens }

  // Puts the typed value of one field into its state
  function handleFieldChange(field, value) {
    if (field === 'itemName') {
      setItemName(value)
    } else if (field === 'foodCategory') {
      setFoodCategory(value)
    } else if (field === 'ingredients') {
      setIngredients(value)
    } else {
      setAllergens(value)
    }
  }

  // Puts the fields back to what the check has now
  function resetFields() {
    setItemName(check.itemName)
    setFoodCategory(check.foodCategory)
    setIngredients(check.ingredients)
    setAllergens(check.allergens)
  }

  // Opens the edit fields, filled with the check's current details
  function handleEdit() {
    resetFields()
    setError('')
    setEditing(true)
  }

  // Closes the edit fields without saving
  function handleCancel() {
    resetFields()
    setError('')
    setEditing(false)
  }

  // Saves the edited details of an Added product
  async function handleSaveChanges() {
    setSaving(true)
    setError('')
    const reason = await updateMealHubProduct(check.barcode, values, adminId)
    setSaving(false)
    if (reason !== '') {
      setError(reason)
    } else {
      setEditing(false)
    }
  }

  // Puts a Not added check back to To check
  async function handleCheckAgain() {
    setSaving(true)
    setError('')
    const reason = await reopenBarcodeCheck(check.barcode)
    setSaving(false)
    if (reason !== '') {
      setError(reason)
    }
  }

  // Saves the decision. Added saves the edited details as MealHub's product.
  async function handleDecision(decision) {
    setSaving(true)
    setError('')
    const reason = await decideBarcodeCheck(check.barcode, decision, values, adminId)
    setSaving(false)
    if (reason !== '') {
      setError(reason)
    }
  }

  // Takes the product out of MealHub's list again
  async function handleRemove() {
    setSaving(true)
    setError('')
    const reason = await removeProductFromMealHub(check.barcode)
    setSaving(false)
    if (reason !== '') {
      setError(reason)
    }
  }

  if (check.status === 'Added' && editing) {
    return (
      <>
        <div className="barcode-check-top">
          {check.photo !== '' && <img className="photo barcode-check-photo" src={check.photo} alt="" />}
          <p className="muted">Fix the details of this product. Every Food Partner who scans this barcode gets the saved details.</p>
        </div>
        <ProductFields values={values} onChange={handleFieldChange} />
        {error !== '' && <p className="error">{error}</p>}
        <div className="admin-actions">
          <button className="small-button small-button-solid" onClick={handleSaveChanges} disabled={saving}>
            Save changes
          </button>
          <button className="small-button" onClick={handleCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </>
    )
  }

  if (check.status !== 'To check') {
    return (
      <>
        <div className="barcode-check-top">
          {check.photo !== '' && <img className="photo barcode-check-photo" src={check.photo} alt="" />}
          <p className="muted">
            {check.status === 'Added' ? 'Added to' : 'Not added to'} MealHub's product list by {getAccount(check.decidedBy).name} on{' '}
            {formatDateTime(check.decidedAt)}.
          </p>
        </div>
        <div className="report-block-label">PRODUCT NAME</div>
        <p className="barcode-check-value">{check.itemName}</p>
        <div className="report-block-label">FOOD CATEGORY</div>
        <p className="barcode-check-value">{check.foodCategory}</p>
        <div className="report-block-label">INGREDIENTS</div>
        <p className="barcode-check-value">{check.ingredients === '' ? '-' : check.ingredients}</p>
        <div className="report-block-label">ALLERGENS</div>
        <p className="barcode-check-value">{check.allergens === '' ? '-' : check.allergens}</p>
        {error !== '' && <p className="error">{error}</p>}
        {check.status === 'Added' && (
          <div className="admin-actions">
            <button className="small-button" onClick={handleEdit} disabled={saving}>
              Edit
            </button>
            <button className="small-button" onClick={handleRemove} disabled={saving}>
              Remove from MealHub
            </button>
          </div>
        )}
        {check.status === 'Not added' && (
          <div className="admin-actions">
            <button className="small-button" onClick={handleCheckAgain} disabled={saving}>
              Check again
            </button>
          </div>
        )}
      </>
    )
  }

  return (
    <>
      <div className="barcode-check-top">
        {check.photo !== '' && <img className="photo barcode-check-photo" src={check.photo} alt="" />}
        <p className="muted">Typed by {foodPartner.name} when posting. Check it against the listing photo, then fix anything wrong.</p>
      </div>
      <ProductFields values={values} onChange={handleFieldChange} />
      {error !== '' && <p className="error">{error}</p>}
      <div className="admin-actions">
        <button className="small-button small-button-solid" onClick={() => handleDecision('Added')} disabled={saving}>
          Add to MealHub
        </button>
        <button className="small-button" onClick={() => handleDecision('Not added')} disabled={saving}>
          Don't add
        </button>
      </div>
      <p className="hint">Once added, every Food Partner who scans this barcode gets these details filled in.</p>
    </>
  )
}

// Admin detail page: the barcode checks, on the To check, Added or Not added tab.
function AdminBarcodeChecks({ data, account }) {
  const wide = useWideScreen()
  const [tab, setTab] = useState('To check')
  // the search box of the phone view (the desktop table keeps its own)
  const [phoneSearch, setPhoneSearch] = useState('')
  // the phone card that is open (its barcode), or '' when none
  const [openId, setOpenId] = useState('')

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const checks = sortBarcodeChecks(data.barcodeChecks)
  const toCheckCount = checks.filter((check) => check.status === 'To check').length
  const tabs = ['To check', 'Added', 'Not added'].map((name) => ({
    key: name,
    label: name + ' (' + checks.filter((check) => check.status === name).length + ')',
  }))
  const onTab = checks.filter((check) => check.status === tab)

  const columns = [
    { label: 'BARCODE', mono: true, render: (check) => check.barcode },
    {
      label: 'PRODUCT AS TYPED',
      render: (check) => (
        <>
          <strong>{check.itemName}</strong>
          <span className="admin-cell-sub">{check.foodCategory}</span>
        </>
      ),
    },
    {
      label: 'FROM',
      render: (check) => (
        <>
          {getAccount(check.foodPartnerId).name}
          <span className="admin-cell-sub">{getBarcodeCheckFromText(check)}</span>
        </>
      ),
    },
    { label: 'OPEN FOOD FACTS', render: (check) => <span className={getOffStatusPillClass(check.offStatus)}>{check.offStatus}</span> },
  ]

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Barcode checks"
        intro="Products a Food Partner posted that Open Food Facts did not know. Check the details, then add them to MealHub's own product list."
        listTitle={
          <>
            Barcode checks <AdminCount {...getToCheckCountPill(toCheckCount)} total={checks.length} />
          </>
        }
        emptyText={'No ' + tab + ' barcode checks.'}
        panelLabel="barcode check"
        items={onTab}
        getId={(check) => check.id}
        columns={columns}
        tabs={tabs}
        tabKey={tab}
        onTabChange={setTab}
        searchPlaceholder="Search barcode, product or Food Partner"
        matchesSearch={matchesCheck}
        getPanel={(check) => ({
          pill: check.status,
          pillUrgent: check.status === 'To check',
          heading: check.barcode,
          body: <BarcodeCheckDetails check={check} adminId={account.id} />,
        })}
      />
    )
  }

  const phoneShown = onTab.filter((check) => matchesCheck(check, phoneSearch))

  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>
        Barcode checks <span className="count-pill">{toCheckCount} to check</span>
      </h1>
      <AdminTabs tabs={tabs} tabKey={tab} onTabChange={setTab} />
      <div className="admin-tools">
        <AdminSearchBox value={phoneSearch} onChange={setPhoneSearch} placeholder="Search barcode, product or Food Partner" />
      </div>
      {checks.length === 0 && <p className="empty">No barcode checks.</p>}
      {checks.length > 0 && phoneShown.length === 0 && <p className="empty">Nothing in {tab} matches.</p>}
      {phoneShown.map((check) => (
        <div key={check.id} className="row-card row-card-column">
          <button className="row-card-link admin-row" onClick={() => setOpenId(openId === check.id ? '' : check.id)}>
            <div className="row-card-text">
              <div className="row-card-title">{check.itemName}</div>
              <div className="row-card-sub admin-mono">{check.barcode}</div>
              <div className="row-card-sub">
                {getAccount(check.foodPartnerId).name} · {getBarcodeCheckFromText(check)}
              </div>
              <span className={getOffStatusPillClass(check.offStatus)}>{check.offStatus}</span>
            </div>
          </button>
          {openId === check.id && (
            <div className="claim-box">
              <BarcodeCheckDetails check={check} adminId={account.id} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default AdminBarcodeChecks
