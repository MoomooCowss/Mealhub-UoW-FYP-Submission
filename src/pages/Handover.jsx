import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { getAccount, saveInspection } from '../data/store'
import { canHandOver, checkInspection, getInspectionResult, isClaimantRole, isSameInspection, isVanClaim } from '../data/rules'
import BackButton from '../components/BackButton'
import ListingPhoto from '../components/ListingPhoto'

// The Handover page of a Receiver or Family, opened from an Approved Claim.
// Step 1: tick what the food is like and Save inspection. Step 2: Show QR, which the Food Partner scans.
// Changing a tick or the note hides the QR again until the inspection is saved once more.
function Handover({ data, account }) {
  const { claimId } = useParams()
  const navigate = useNavigate()
  const claim = data.claims.find((entry) => entry.id === claimId)
  const listing = claim && data.listings.find((entry) => entry.id === claim.listingId)

  // the inspection saved on the Claim, or undefined while it has none
  let saved
  if (claim) {
    saved = claim.inspection
  }

  const [packagingIntact, setPackagingIntact] = useState(saved ? saved.packagingIntact : false)
  const [withinExpiry, setWithinExpiry] = useState(saved ? saved.withinExpiry : false)
  const [looksNormal, setLooksNormal] = useState(saved ? saved.looksNormal : false)
  const [note, setNote] = useState(saved ? saved.note : '')
  const [error, setError] = useState('')
  // true while saving, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)
  const [showQr, setShowQr] = useState(false)
  // the QR drawn as a picture ('' until it is ready)
  const [qrPicture, setQrPicture] = useState('')

  // the Handover code on the Claim, or '' until the inspection has been saved once
  let code = ''
  if (claim && claim.handoverCode) {
    code = claim.handoverCode
  }

  // Draws the QR picture of the Handover code whenever the code is known
  useEffect(() => {
    if (code === '') {
      return
    }
    QRCode.toDataURL(code, { width: 240, margin: 1 }).then(setQrPicture)
  }, [code])

  if (!isClaimantRole(account.role)) {
    return <p className="page empty">This page is for Receivers and Families.</p>
  }
  if (!claim || !listing || claim.receiverId !== account.id) {
    return (
      <div className="page">
        <BackButton />
        <p className="empty">Claim not found.</p>
      </div>
    )
  }

  const foodPartner = getAccount(listing.foodPartnerId)

  // A Claim that is no longer Approved (or whose expiry date has passed) cannot be collected
  if (!canHandOver(claim, listing)) {
    return (
      <div className="page">
        <div className="page-top">
          <BackButton />
          <h1>Collect food</h1>
        </div>
        <p className="empty">
          {claim.status === 'Handed over' ? 'This food has been handed over.' : 'This Claim cannot be collected.'}
        </p>
        {claim.status === 'Handed over' && (
          <button className="small-button" onClick={() => navigate('/handover-record/' + claim.id)}>
            View Handover record
          </button>
        )}
      </div>
    )
  }

  const form = { packagingIntact: packagingIntact, withinExpiry: withinExpiry, looksNormal: looksNormal, note: note }
  const result = getInspectionResult(form)
  // true when the inspection on the screen is the one saved on the Claim
  const isSaved = saved !== undefined && isSameInspection(form, saved)

  // Runs when a tick or the note is changed: the QR is hidden until the inspection is saved again
  function handleChange(setter, value) {
    setter(value)
    setShowQr(false)
    setError('')
  }

  // Checks the inspection here first so a missing note shows at once.
  // The store checks the rules again and returns a sentence if it could not be saved.
  async function handleSave() {
    const message = checkInspection(form)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    setError(await saveInspection(claim.id, account.id, form))
    setSaving(false)
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>{isVanClaim(claim) ? 'Van delivery' : 'Collect food'}</h1>
      </div>

      <div className="row-card">
        <ListingPhoto listing={listing} className="photo-row" />
        <div className="row-card-text">
          <div className="row-card-title">{listing.itemName}</div>
          <div className="row-card-sub">
            {listing.quantity} · {foodPartner.name}
          </div>
        </div>
      </div>

      <h2>1. Check the food</h2>
      <label className="check-label">
        <input type="checkbox" checked={packagingIntact} onChange={(e) => handleChange(setPackagingIntact, e.target.checked)} />
        Packaging intact
      </label>
      <label className="check-label">
        <input type="checkbox" checked={withinExpiry} onChange={(e) => handleChange(setWithinExpiry, e.target.checked)} />
        Within expiry date
      </label>
      <label className="check-label">
        <input type="checkbox" checked={looksNormal} onChange={(e) => handleChange(setLooksNormal, e.target.checked)} />
        Looks and smells normal
      </label>
      <label>
        {result === 'Passed' ? 'Note (optional)' : 'Note (5 to 200 characters)'}
        <input type="text" value={note} maxLength={200} onChange={(e) => handleChange(setNote, e.target.value)} />
      </label>
      <p className="muted">Inspection result: {result}</p>
      {error !== '' && <p className="error">{error}</p>}
      <div className="button-pair">
        <button className="small-button small-button-solid" onClick={handleSave} disabled={saving}>
          Save inspection
        </button>
      </div>
      {isSaved && !showQr && <p className="action-hint">Inspection saved.</p>}

      <h2>2. Show the QR</h2>
      {!isSaved && <p className="muted">Save the inspection first.</p>}
      {isSaved && !showQr && (
        <button className="small-button small-button-solid" onClick={() => setShowQr(true)}>
          Show QR
        </button>
      )}
      {isSaved && showQr && (
        <div className="qr-box">
          {qrPicture !== '' && <img className="qr-picture" src={qrPicture} alt={'QR code ' + code} />}
          <div className="handover-code">{code}</div>
          {isVanClaim(claim) ? (
            <p className="action-hint">Show this to the van driver. They can also type the code.</p>
          ) : (
            <p className="action-hint">Show this to {foodPartner.name}. They can also type the code.</p>
          )}
        </div>
      )}
    </div>
  )
}

export default Handover
