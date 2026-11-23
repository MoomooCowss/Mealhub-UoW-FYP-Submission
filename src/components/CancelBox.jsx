import { useState } from 'react'
import { cancelClaim } from '../data/store'
import { checkCancelReason, getCancelReasons } from '../data/rules'

// The cancel button for an Approved Claim ("Cancel Claim" unless label says otherwise, with an optional hint under it). When pressed, the Cancel reason choices open in place:
// a radio button for each reason, a text box when "Other" is picked, then Confirm cancel and Back.
// account is the logged-in Account, either the Food Partner or the Receiver or Family that made the Claim.
function CancelBox({ claim, listing, account, label = 'Cancel Claim', hint = '' }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  // true while saving, so the buttons cannot be pressed twice
  const [saving, setSaving] = useState(false)

  // Closes the box and forgets what was typed
  function handleBack() {
    setOpen(false)
    setReason('')
    setNote('')
    setError('')
  }

  // Checks the reason here first so a missing reason shows at once.
  // The store checks the rules again and returns a sentence if the Claim cannot be cancelled.
  async function handleConfirm() {
    const reasonMessage = checkCancelReason(account.role, reason, note, listing, claim)
    if (reasonMessage !== '') {
      setError(reasonMessage)
      return
    }
    setSaving(true)
    setError(await cancelClaim(claim.id, account.id, reason, note))
    setSaving(false)
  }

  if (!open) {
    return (
      <>
        <button className="small-button small-button-caution" onClick={() => setOpen(true)}>
          {label}
        </button>
        {hint !== '' && <div className="cancel-hint">{hint}</div>}
      </>
    )
  }

  return (
    <div>
      <div className="row-card-sub">Why are you cancelling?</div>
      {getCancelReasons(account.role, listing, claim).map((choice) => (
        <label key={choice} className="check-label">
          <input type="radio" name={'reason-' + claim.id} checked={reason === choice} onChange={() => setReason(choice)} />
          {choice}
        </label>
      ))}
      {reason === 'Other' && (
        <label>
          Your reason (5 to 200 characters)
          <input type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      <div className="button-pair">
        {/* the safe choice comes first, where the first tap landed, so a double tap cannot confirm by accident */}
        <button className="small-button" onClick={handleBack} disabled={saving}>
          Back
        </button>
        <button className="small-button small-button-danger" onClick={handleConfirm} disabled={saving}>
          Confirm cancel
        </button>
      </div>
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

export default CancelBox
