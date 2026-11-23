import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { addOutlet, removeOutlet, updateOutlet } from '../data/store'
import { canRemoveOutlet, checkOutlet, checkPin, getAddressText, getOutlets, getVanHoursText, hasPin } from '../data/rules'
import PinPicker from '../components/PinPicker'
import ConfirmButton from '../components/ConfirmButton'
import BackButton from '../components/BackButton'

// An empty outlet form, for "Add outlet"
const emptyOutletForm = { id: '', name: '', unit: '', street: '', area: '', postcode: '', lat: null, lng: null }

// Food Partner page: Outlets. It lists the main outlet (the Account's own address) and the extra outlets,
// with buttons to add, edit and remove an extra outlet. It is opened from the Profile or the menu.
function Outlets({ data, account }) {
  // the outlet form: null while it is closed, otherwise the text of its boxes (id is '' for a new outlet)
  const [outletForm, setOutletForm] = useState(null)
  // the error shown on the page, and true while an outlet is being saved
  const [outletError, setOutletError] = useState('')
  const [savingOutlet, setSavingOutlet] = useState(false)

  if (account.role !== 'Food Partner') {
    return <Navigate to="/" replace />
  }

  // The Food Partner's extra outlets (the main outlet is its own address and is edited on the Pickup address and map page of the Profile)
  const extraOutlets = getOutlets(account).slice(1)
  // this Food Partner's own listings, to see which outlets still have an open listing
  const myListings = data.listings.filter((listing) => listing.foodPartnerId === account.id)

  // Opens the outlet form: empty for a new outlet, or with the details of the outlet being edited
  function handleOpenOutlet(outlet) {
    setOutletError('')
    if (outlet === null) {
      setOutletForm(emptyOutletForm)
    } else {
      setOutletForm({
        id: outlet.id,
        name: outlet.name,
        unit: outlet.unit || '',
        street: outlet.street || '',
        area: outlet.area || '',
        postcode: outlet.postcode || '',
        lat: typeof outlet.lat === 'number' ? outlet.lat : null,
        lng: typeof outlet.lng === 'number' ? outlet.lng : null,
      })
    }
  }

  // Changes one box of the outlet form, keeping the others as they are
  // (the older form is passed in, so two changes in a row both stay)
  function changeOutletBox(boxName, newText) {
    setOutletForm((oldForm) => ({ ...oldForm, [boxName]: newText }))
  }

  // Checks the outlet form, then saves it as a new outlet or as a change. The store returns a sentence if it could not.
  async function handleSaveOutlet(event) {
    event.preventDefault()
    const others = extraOutlets.filter((outlet) => outlet.id !== outletForm.id)
    const message = checkOutlet(outletForm, others) || checkPin(outletForm)
    if (message !== '') {
      setOutletError(message)
      return
    }
    setSavingOutlet(true)
    let reason = ''
    if (outletForm.id === '') {
      reason = await addOutlet(account.id, outletForm)
    } else {
      reason = await updateOutlet(account.id, outletForm.id, outletForm)
    }
    setSavingOutlet(false)
    setOutletError(reason)
    if (reason === '') {
      setOutletForm(null)
    }
  }

  // Removes an extra outlet (the ConfirmButton asks first). The store returns a sentence if it could not.
  async function handleRemoveOutlet(outlet) {
    setOutletError(await removeOutlet(account.id, outlet.id, data.listings, data.claims))
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Outlets</h1>
      </div>
      <p className="muted">Where you post food from. Receivers collect from the outlet you pick on each Listing.</p>

      <div className="outlet-row">
        <div className="outlet-name">Main outlet</div>
        <div className="outlet-address">{getAddressText(getOutlets(account)[0])}</div>
        <div className="outlet-address">This is your own address. Change it on the Pickup address and map page of your Profile.</div>
        <Link to="/outlets/main/van-hours" className="outlet-van-link">
          Van hours · {getVanHoursText(getOutlets(account)[0])} ›
        </Link>
      </div>
      {extraOutlets.map((outlet) => (
        <div key={outlet.id} className="outlet-row">
          <div className="outlet-name">{outlet.name}</div>
          <div className="outlet-address">{getAddressText(outlet)}</div>
          <Link to={'/outlets/' + outlet.id + '/van-hours'} className="outlet-van-link">
            Van hours · {getVanHoursText(outlet)} ›
          </Link>
          <div className="button-pair">
            <button className="small-button" onClick={() => handleOpenOutlet(outlet)} disabled={savingOutlet}>
              Edit
            </button>
            <ConfirmButton
              className="small-button"
              label="Remove"
              question={'Remove the outlet "' + outlet.name + '"? Its past listings stay in your analytics.'}
              confirmLabel="Yes, remove outlet"
              onConfirm={() => handleRemoveOutlet(outlet)}
              disabled={savingOutlet || !canRemoveOutlet(outlet.id, myListings, data.claims)}
            />
          </div>
          {!canRemoveOutlet(outlet.id, myListings, data.claims) && (
            <p className="hint">It has an open listing. You can remove it once that listing is Handed over or Expired.</p>
          )}
        </div>
      ))}
      {outletForm === null ? (
        <div className="button-pair">
          <button className="small-button" onClick={() => handleOpenOutlet(null)}>
            Add outlet
          </button>
        </div>
      ) : (
        <form onSubmit={handleSaveOutlet} noValidate>
          <label>
            Outlet name
            <input value={outletForm.name} onChange={(e) => changeOutletBox('name', e.target.value)} placeholder="e.g. Gurney outlet" />
          </label>
          <label>
            Unit or lot number (optional)
            <input value={outletForm.unit} onChange={(e) => changeOutletBox('unit', e.target.value)} />
          </label>
          <label>
            Street name
            <input value={outletForm.street} onChange={(e) => changeOutletBox('street', e.target.value)} />
          </label>
          <div className="field-pair">
            <label>
              Area
              <input value={outletForm.area} onChange={(e) => changeOutletBox('area', e.target.value)} />
            </label>
            <label>
              Postcode
              <input value={outletForm.postcode} onChange={(e) => changeOutletBox('postcode', e.target.value)} />
            </label>
          </div>
          <p className="form-help">The state is Penang and the country is Malaysia.</p>
          <PinPicker
            value={hasPin(outletForm) ? { lat: outletForm.lat, lng: outletForm.lng } : null}
            addressForm={{ ...outletForm, state: 'Penang', country: 'Malaysia' }}
            onChange={(spot) => {
              changeOutletBox('lat', spot.lat)
              changeOutletBox('lng', spot.lng)
            }}
          />
          <div className="button-pair">
            <button type="submit" className="small-button small-button-solid" disabled={savingOutlet}>
              Save outlet
            </button>
            <button type="button" className="small-button" onClick={() => setOutletForm(null)} disabled={savingOutlet}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {outletError !== '' && <p className="error">{outletError}</p>}
    </div>
  )
}

export default Outlets
