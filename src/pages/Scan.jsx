import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { confirmHandover, confirmVanPickup, getAccount } from '../data/store'
import { NO_MATCH_MESSAGE, canMarkLatePickup, findHandoverClaim, findVanPickupClaim, getVanDriver } from '../data/rules'
import InspectionFacts from '../components/InspectionFacts'
import ListingPhoto from '../components/ListingPhoto'
import ScanCamera from '../components/ScanCamera'

// Food Partner page: scan a Receiver's Handover QR (or type its code), check the details, then confirm the Handover.
// It also takes a van driver's pickup QR (or code): then the Food Partner gives the food to the van and confirms.
function Scan({ data, account }) {
  const navigate = useNavigate()
  // the code that was scanned or typed ('' until there is one)
  const [code, setCode] = useState('')
  // what is typed in the box
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  // true while the Handover is being saved, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)
  // the id of the Claim that was just handed over ('' until then)
  const [doneClaimId, setDoneClaimId] = useState('')
  // the id of the Claim that was just given to the van ('' until then)
  const [vanDoneClaimId, setVanDoneClaimId] = useState('')
  // the "Picked up late" tick box
  const [latePickup, setLatePickup] = useState(false)

  if (account.role !== 'Food Partner') {
    return <p className="page empty">This page is for Food Partners.</p>
  }

  // Looked up again at every draw, so the screen follows the latest data
  const found = findHandoverClaim(code, account.id, data.claims, data.listings)
  const foundVan = findVanPickupClaim(code, account.id, data.claims, data.listings)

  // The sentence for a code that matched nothing to confirm: the van sentence when the code is a van pickup code
  // that cannot be used (for example it was already given to the van), otherwise the Handover sentence
  let message = found.message
  if (foundVan.message !== NO_MATCH_MESSAGE) {
    message = foundVan.message
  }

  // Goes back to the camera for the next Handover
  function handleScanAnother() {
    setCode('')
    setTyped('')
    setError('')
    setDoneClaimId('')
    setVanDoneClaimId('')
    setLatePickup(false)
  }

  // Nothing is saved until this button. The store checks the rules again and returns a sentence if it failed.
  async function handleConfirm() {
    setSaving(true)
    const reason = await confirmHandover(found.claim.id, account.id, code, latePickup)
    setSaving(false)
    if (reason === '') {
      setDoneClaimId(found.claim.id)
    } else {
      setError(reason)
    }
  }

  // Gives the food to the van: saves the time the van picked it up
  async function handleConfirmVanPickup() {
    setSaving(true)
    const reason = await confirmVanPickup(foundVan.claim.id, account.id, code)
    setSaving(false)
    if (reason === '') {
      setVanDoneClaimId(foundVan.claim.id)
    } else {
      setError(reason)
    }
  }

  // While saving, the latest data can already show the Claim as Handed over before the save
  // has finished, so wait on this screen instead of falling back to the camera
  if (saving) {
    return <p className="page empty">Saving...</p>
  }

  if (vanDoneClaimId !== '') {
    return (
      <div className="page">
        <h1>Given to the van</h1>
        <p className="note">The van has the food. The driver delivers it to the Receiver.</p>
        <div className="button-pair">
          <button className="small-button small-button-solid" onClick={handleScanAnother}>
            Scan another
          </button>
        </div>
      </div>
    )
  }

  if (doneClaimId !== '') {
    return (
      <div className="page">
        <h1>Handed over</h1>
        <p className="note">The Handover is saved.</p>
        <div className="button-pair">
          <button className="small-button small-button-solid" onClick={() => navigate('/handover-record/' + doneClaimId)}>
            View Handover record
          </button>
          <button className="small-button" onClick={handleScanAnother}>
            Scan another
          </button>
        </div>
      </div>
    )
  }

  // The van pickup screen: which van and driver, and the item. Nothing is saved until the confirm button.
  if (foundVan.claim !== null) {
    const driver = getVanDriver(foundVan.claim.vanNumber, data.accounts)
    let driverText = 'Van ' + foundVan.claim.vanNumber
    if (driver) {
      driverText = driverText + ' (' + driver.name + ')'
    }
    return (
      <div className="page">
        <h1>Give to {driverText}</h1>
        <div className="row-card">
          <ListingPhoto listing={foundVan.listing} className="photo-row" />
          <div className="row-card-text">
            <div className="row-card-title">{foundVan.listing.itemName}</div>
            <div className="row-card-sub">{foundVan.listing.quantity}</div>
            <div className="row-card-sub">For {getAccount(foundVan.claim.receiverId).name}, by van</div>
          </div>
        </div>
        {error !== '' && <p className="error">{error}</p>}
        <div className="button-pair">
          <button className="small-button small-button-solid" onClick={handleConfirmVanPickup} disabled={saving}>
            Confirm: food given to the van
          </button>
          <button className="small-button" onClick={handleScanAnother} disabled={saving}>
            Back
          </button>
        </div>
      </div>
    )
  }

  // The confirm screen: what the food is, who takes it, and the Receiver's inspection
  if (found.claim !== null) {
    const receiver = getAccount(found.claim.receiverId)
    let receiverText = receiver.name
    if (receiver.role === 'Family') {
      receiverText = receiverText + ' · Family'
    }
    return (
      <div className="page">
        <h1>Confirm Handover</h1>
        <div className="row-card">
          <ListingPhoto listing={found.listing} className="photo-row" />
          <div className="row-card-text">
            <div className="row-card-title">{found.listing.itemName}</div>
            <div className="row-card-sub">{found.listing.quantity}</div>
            <div className="row-card-sub">For {receiverText}</div>
          </div>
        </div>
        <InspectionFacts inspection={found.claim.inspection} />
        {/* only offered after the pickup-by time; leaving it unticked makes a normal Handover */}
        {canMarkLatePickup(found.listing) && (
          <label className="check-label">
            <input type="checkbox" checked={latePickup} onChange={(e) => setLatePickup(e.target.checked)} />
            Picked up late
          </label>
        )}
        {error !== '' && <p className="error">{error}</p>}
        <div className="button-pair">
          <button className="small-button small-button-solid" onClick={handleConfirm} disabled={saving}>
            Confirm Handover
          </button>
          <button className="small-button" onClick={handleScanAnother} disabled={saving}>
            Back
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>Scan</h1>
      <p className="muted">Scan the QR on the Receiver's phone, or the pickup QR of a van driver.</p>
      <ScanCamera onCode={setCode} />

      <label>
        Type the code instead
        <input type="text" value={typed} maxLength={12} onChange={(e) => setTyped(e.target.value)} />
      </label>
      <div className="button-pair">
        <button className="small-button small-button-solid" onClick={() => setCode(typed)}>
          Check code
        </button>
      </div>
      {code !== '' && <p className="error">{message}</p>}
    </div>
  )
}

export default Scan
