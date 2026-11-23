import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { confirmVanDropoff, getAccount, markReceiverNotThere } from '../data/store'
import { canMarkNotThere, findVanDropoffClaim, getRunStops } from '../data/rules'
import BackButton from '../components/BackButton'
import ConfirmButton from '../components/ConfirmButton'
import InspectionFacts from '../components/InspectionFacts'
import ListingPhoto from '../components/ListingPhoto'
import RunStops from '../components/RunStops'
import ScanCamera from '../components/ScanCamera'

// The Van Driver's drop-off stop: scan the Receiver's Handover QR (or type its code), see the Receiver's
// inspection of the food, then confirm the delivery. That saves the Handover record.
function RunDropoff({ data, account }) {
  const { claimId } = useParams()
  const claim = data.claims.find((entry) => entry.id === claimId)
  // the code that was scanned or typed ('' until there is one)
  const [code, setCode] = useState('')
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')
  // true while the Handover is being saved, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)
  // true after the delivery was confirmed
  const [done, setDone] = useState(false)
  // true after the Receiver was marked as not there
  const [markedNotThere, setMarkedNotThere] = useState(false)

  // the drop-off stop of this Claim on the van's run sheet
  let stop
  if (claim && account.vanNumber && claim.vanNumber === account.vanNumber) {
    stop = getRunStops(account.vanNumber, claim.vanWindowStart, data.claims, data.listings, data.accounts).find(
      (entry) => entry.kind === 'dropoff' && entry.claimId === claimId
    )
  }

  // While saving, the latest data can already show the Claim as Handed over, so wait on this screen
  if (saving) {
    return <p className="page empty">Saving the delivery...</p>
  }

  if (done) {
    return (
      <div className="page">
        <h1>Delivered</h1>
        <p className="note">The Handover is saved.</p>
        <div className="button-pair">
          <Link to="/" className="small-button small-button-solid">
            Back to today's runs
          </Link>
        </div>
      </div>
    )
  }

  if (markedNotThere) {
    return (
      <div className="page">
        <h1>Marked as not there</h1>
        <p className="note">The Claim is cancelled. It counts as a no-show on the Receiver's Reliability score, and the Admin has been told.</p>
        <div className="button-pair">
          <Link to="/" className="small-button small-button-solid">
            Back to today's runs
          </Link>
        </div>
      </div>
    )
  }

  if (!stop) {
    return (
      <div className="page">
        <BackButton />
        <p className="empty">Stop not found.</p>
      </div>
    )
  }

  // Looked up again at every draw, so the screen follows the latest data
  const found = findVanDropoffClaim(code, account.vanNumber, data.claims, data.listings)
  // the QR must belong to this stop
  const matches = found.claim !== null && found.claim.id === claimId
  let message = found.message
  if (found.claim !== null && !matches) {
    message = 'This QR belongs to another stop.'
  }

  // Goes back to the camera
  function handleBack() {
    setCode('')
    setTyped('')
    setError('')
  }

  // Cancels the Claim because the Receiver is not there (the ConfirmButton asks first). The store checks the rules again.
  async function handleNotThere() {
    const reason = await markReceiverNotThere(claimId, account.id)
    if (reason === '') {
      setMarkedNotThere(true)
    } else {
      setError(reason)
    }
  }

  // Nothing is saved until this button. The store checks the rules again and returns a sentence if it failed.
  async function handleConfirm() {
    setSaving(true)
    const reason = await confirmVanDropoff(claimId, account.id, code)
    setSaving(false)
    if (reason === '') {
      setDone(true)
    } else {
      setError(reason)
    }
  }

  if (matches) {
    return (
      <div className="page">
        <h1>Confirm drop-off</h1>
        <div className="row-card">
          <ListingPhoto listing={found.listing} className="photo-row" />
          <div className="row-card-text">
            <div className="row-card-title">{found.listing.itemName}</div>
            <div className="row-card-sub">{found.listing.quantity}</div>
            <div className="row-card-sub">For {getAccount(found.claim.receiverId).name}</div>
          </div>
        </div>
        <InspectionFacts inspection={found.claim.inspection} />
        {error !== '' && <p className="error">{error}</p>}
        <div className="button-pair">
          <button className="small-button small-button-solid" onClick={handleConfirm} disabled={saving}>
            Confirm delivery
          </button>
          <button className="small-button" onClick={handleBack} disabled={saving}>
            Back
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Drop-off · stop {stop.number}</h1>
      </div>
      <RunStops stops={[stop]} />
      <p className="muted">Scan the QR on the Receiver's phone, after the Receiver has checked the food.</p>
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

      {/* the van has the food but nobody is at the address */}
      {canMarkNotThere(claim, data.listings.find((entry) => entry.id === claim.listingId), account.vanNumber) && (
        <div className="not-there">
          <ConfirmButton
            className="small-button"
            label="Receiver not there"
            question={'Mark ' + getAccount(claim.receiverId).name + ' as not there? Call them first. This counts as a no-show on their Reliability score. The food goes back on the van; the Admin decides what happens to it.'}
            confirmLabel="Yes, not there"
            keepLabel="Back"
            onConfirm={handleNotThere}
          />
          {error !== '' && <p className="error">{error}</p>}
        </div>
      )}
    </div>
  )
}

export default RunDropoff
