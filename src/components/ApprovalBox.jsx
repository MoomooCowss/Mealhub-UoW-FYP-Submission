import { useState } from 'react'
import { approveClaim, getAccount, rejectClaim } from '../data/store'
import {
  canSeeReceiverPhone,
  getDistanceKm,
  getListingOutlet,
  getMinutesLeft,
  getReliabilityCounts,
  getReliabilityText,
  getVanWindowText,
  isSuspended,
  isVanClaim,
} from '../data/rules'

// Shown on Claims waiting (and on Listing Detail) while a Claim waits for the Food Partner:
// who is asking (a Family also shows who vouched for it), their phone (a Family's only once Approved), the minutes left, the "Always approve" tick box,
// and the Approve and Reject buttons. account is the logged-in Food Partner.
// A van Claim shows a box with the van window, the distance and the van fee, never offers the "Always approve" tick
// (a van Claim always waits for the Food Partner, who pays the van fee), and its Approve button books the van.
// It is also shown on Listing Detail, which lists the phone, the vouched-for line and the Reliability score itself
// and so passes hidePhone to leave all three out here.
// claims is the list of all Claims, used for the claimant's Reliability score.
// On Claims waiting, the card above the box already shows who is asking, the Reliability pill and the minutes left,
// so it passes compact to leave those lines out and show only the van box, the tick box and the buttons.
function ApprovalBox({ claim, claims, listing, account, hidePhone, compact }) {
  const [alsoTrust, setAlsoTrust] = useState(false)
  const [error, setError] = useState('')
  // true while saving, so the buttons cannot be pressed twice
  const [saving, setSaving] = useState(false)

  // The store checks the rules again and returns a sentence if the Claim can no longer be decided
  async function handleApprove() {
    setSaving(true)
    setError(await approveClaim(claim.id, alsoTrust && !isVan))
    setSaving(false)
  }

  async function handleReject() {
    setSaving(true)
    setError(await rejectClaim(claim.id))
    setSaving(false)
  }

  // the Receiver or Family that made the Claim
  const claimant = getAccount(claim.receiverId)
  const isVan = isVanClaim(claim)
  // the distance from the outlet to the Receiver, or null when either has no pin
  let distanceKm = null
  if (isVan) {
    distanceKm = getDistanceKm(getListingOutlet(listing, getAccount(listing.foodPartnerId)), claimant)
  }

  return (
    <div className="claim-box">
      {!compact && (
        <div className="row-card-sub">
          <strong>{claimant.name}</strong>
          {isSuspended(claimant) && <span className="suspended-tag">Suspended by MealHub</span>} wants to claim this. {getMinutesLeft(claim, listing)} min left to respond.
        </div>
      )}
      {!hidePhone && !compact && (
        <div className="row-card-sub">Reliability: {getReliabilityText(getReliabilityCounts(claim.receiverId, claims))}</div>
      )}
      {!hidePhone && !compact && claimant.role === 'Family' && (
        <div className="row-card-sub">Family · vouched for by {getAccount(claimant.vouchedById).name}</div>
      )}
      {!hidePhone && !compact && canSeeReceiverPhone(listing, claim, account.id, claimant) && (
        <div className="row-card-sub">Phone {claimant.phone}</div>
      )}

      {isVan && (
        <div className="van-box">
          <div className="van-box-title">BridgePlate van requested</div>
          <div className="fact-row">
            <span>Window</span>
            <strong>{getVanWindowText(claim.vanWindowStart, new Date())}</strong>
          </div>
          <div className="fact-row">
            <span>Distance</span>
            <strong>{distanceKm === null ? '-' : distanceKm + ' km'}</strong>
          </div>
          <div className="fact-row">
            <span>Van fee</span>
            <strong>Flat fee, paid by you (amount set after quotes)</strong>
          </div>
        </div>
      )}
      {isVan && (
        <div className="row-card-sub">A van Claim always waits for you, even from a Trusted Receiver, because you pay the van fee.</div>
      )}

      {!isVan && (
        <label className="check-label">
          <input type="checkbox" checked={alsoTrust} onChange={(e) => setAlsoTrust(e.target.checked)} />
          Always approve Claims from this Receiver
        </label>
      )}

      <div className="button-pair">
        <button className="small-button small-button-solid" onClick={handleApprove} disabled={saving}>
          {isVan ? 'Approve and book van' : 'Approve'}
        </button>
        <button className="small-button small-button-caution" onClick={handleReject} disabled={saving}>
          Reject
        </button>
      </div>

      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

export default ApprovalBox
