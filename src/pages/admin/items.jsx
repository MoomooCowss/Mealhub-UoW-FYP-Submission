// The rows of the Admin pages. On the phone each one opens when tapped and holds the Admin's actions for it.
// They are shared by the Admin overview and the detail pages.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getAccount, markReportReviewed, rejectAccount, setFlagDismissed, setSuspended, setTakenDown, verifyAccount } from '../../data/store'
import {
  BATCH_REJECT_REASONS,
  canTakeDown,
  checkBatchRejectReason,
  formatFlagDate,
  getCertificateRequestLink,
  getFlagTab,
  getRegistrationLookup,
  getRegistrationTypeLabel,
  getReliabilityText,
  getVerificationChecks,
  isSuspended,
  makeBatchRejectReason,
} from '../../data/rules'
import { formatDate, formatDateTime, toDateText } from '../../data/dates'
import ConfirmButton from '../../components/ConfirmButton'
import Icon from '../../components/Icon'

// The reasons to Reject an Account: one choice from a list, and a note. Used when rejecting one Account and
// when rejecting several at once, so both say the same. name keeps the radio buttons of each panel apart.
export function RejectReasonFields({ name, choice, note, onChoice, onNote }) {
  return (
    <>
      {BATCH_REJECT_REASONS.map((text) => (
        <label key={text} className="check-tick">
          <input type="radio" name={name} checked={choice === text} onChange={() => onChoice(text)} />
          <span>{text}</span>
        </label>
      ))}
      <label>
        Note (optional, or say why for Other)
        <textarea value={note} maxLength={140} rows={3} onChange={(e) => onNote(e.target.value)} />
      </label>
    </>
  )
}

// What a Rejected Account is told, shown under the Reject reasons
export const REJECT_RESULT_TEXT = 'They see this reason on their Registration page, with "Contact BridgePlate". A Reject is final.'

// The button that Suspends an Account, or Unsuspends it when it is Suspended.
// Suspension is always the Admin's own decision, so Suspend asks first. Unsuspend does not.
export function SuspendButton({ target }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Suspends the Account, or Unsuspends it when it is Suspended
  async function handleClick() {
    setSaving(true)
    setError(await setSuspended(target.id, !isSuspended(target)))
    setSaving(false)
  }

  return (
    <div>
      {isSuspended(target) ? (
        <button className="small-button" onClick={handleClick} disabled={saving}>
          Unsuspend {target.name}
        </button>
      ) : (
        <ConfirmButton
          className="small-button"
          label={'Suspend ' + target.name}
          question={'Suspend ' + target.name + '? It will not be able to claim, post listings or create Family codes.'}
          confirmLabel="Yes, suspend"
          onConfirm={handleClick}
          disabled={saving}
        />
      )}
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

// The button that Takes down a listing (it asks first), or Restores it. Taking down also cancels an active Claim on it.
export function TakeDownButton({ listing, claim, adminId }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Takes the listing down, or Restores it when it is taken down
  async function handleClick() {
    setSaving(true)
    setError(await setTakenDown(listing.id, adminId, listing.takenDown !== true))
    setSaving(false)
  }

  if (listing.takenDown !== true && !canTakeDown(listing, claim)) {
    return <p className="muted">This listing was handed over, so it cannot be taken down.</p>
  }
  return (
    <div>
      {listing.takenDown === true ? (
        <button className="small-button" onClick={handleClick} disabled={saving}>
          Restore listing
        </button>
      ) : (
        <ConfirmButton
          className="small-button"
          label="Take down listing"
          question={'Take down "' + listing.itemName + '"? An active Claim on it will be cancelled.'}
          confirmLabel="Yes, take down"
          onConfirm={handleClick}
          disabled={saving}
        />
      )}
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

// What the Admin sees and can do for one Waiting Account: the registration to check (with a Copy button), then
// three steps: look the number up, ask for the certificate if it is not on the register, and tick what was found
// and Verify or Reject (a Reject needs a reason, and is final).
// Verify only turns on when all three are ticked. Used by the phone card and the desktop panel.
export function VerificationDetails({ account }) {
  const [rejecting, setRejecting] = useState(false)
  // the picked Reject reason and its note
  const [rejectChoice, setRejectChoice] = useState('')
  const [rejectNote, setRejectNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // true for a moment after the number is copied
  const [copied, setCopied] = useState(false)
  // which of the three boxes are ticked
  const checks = getVerificationChecks(account)
  const [ticked, setTicked] = useState([false, false, false])
  const [note, setNote] = useState('')
  const lookup = getRegistrationLookup(account.registrationType)
  const allTicked = ticked.every((value) => value)
  // when the Account registered (older Accounts have no date)
  const registered = account.createdAt ? formatDate(toDateText(new Date(account.createdAt))) : 'a date that was not saved'
  // the line under the heading: Food Partner · Bakery · Gelugor · registered 18 Nov 2026
  const infoParts = [account.role]
  if (account.role === 'Food Partner' && account.foodPartnerType) {
    infoParts.push(account.foodPartnerType)
  }
  infoParts.push(account.area)
  const infoLine = infoParts.join(' · ') + ' · registered ' + registered

  async function handleVerify() {
    setSaving(true)
    setError(await verifyAccount(account.id, note))
    setSaving(false)
  }

  // Copies the registration number so the Admin can paste it into the official search
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(account.registrationNumber || '')
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch (copyError) {
      setError('Could not copy. Select the number and copy it by hand.')
    }
  }

  // Ticks or unticks one box
  function handleTick(index) {
    setTicked(ticked.map((value, position) => (position === index ? !value : value)))
  }

  async function handleReject() {
    const message = checkBatchRejectReason(rejectChoice, rejectNote)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    setError(await rejectAccount(account.id, makeBatchRejectReason(rejectChoice, rejectNote)))
    setSaving(false)
  }

  return (
    <>
      <p className="muted check-info">{infoLine}</p>
      <div className="check-card">
        <div className="check-card-row">
          <span className="check-card-label">Registered with</span>
          <span>{getRegistrationTypeLabel(account.registrationType)}</span>
        </div>
        <div className="check-card-row">
          <span className="check-card-label">Number</span>
          <span className="check-number">{account.registrationNumber || '-'}</span>
          <button type="button" className="small-button" onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div className="check-card-row">
          <span className="check-card-label">Email</span>
          <span>{account.email}</span>
        </div>
        <div className="check-card-row">
          <span className="check-card-label">Phone</span>
          <span>{account.phone}</span>
        </div>
      </div>

      <div className="check-step">
        <span className="check-step-number">1</span>
        <div className="check-step-body">
          <div className="check-step-title">Look the number up</div>
          {lookup ? (
            <>
              <p className="muted">Opens the official register in a new tab.</p>
              <a className="small-button small-button-solid check-link" href={lookup.url} target="_blank" rel="noreferrer">
                {lookup.label} ↗
              </a>
            </>
          ) : (
            <p className="muted">No public register for this type. Email them for the certificate (step 2).</p>
          )}
        </div>
      </div>

      <div className="check-step">
        <span className="check-step-number">2</span>
        <div className="check-step-body">
          <div className="check-step-title">Not on the register?</div>
          <p className="muted">
            Some records are not public. This opens your email with a ready message asking for a photo of their registration certificate.
          </p>
          <a className="small-button check-link check-link-outline" href={getCertificateRequestLink(account.email)}>
            ✉ Email them for the certificate
          </a>
        </div>
      </div>

      <div className="check-step">
        <span className="check-step-number">3</span>
        <div className="check-step-body">
          <div className="check-step-title">{rejecting ? 'Why are you rejecting?' : 'Tick what you found'}</div>
          {!rejecting && (
            <>
              {checks.map((text, index) => (
                <label key={text} className="check-tick">
                  <input type="checkbox" checked={ticked[index]} onChange={() => handleTick(index)} />
                  <span>{text}</span>
                </label>
              ))}
              <label>
                Note for the record (optional)
                <textarea value={note} maxLength={300} rows={2} onChange={(e) => setNote(e.target.value)} />
              </label>
              <div className="button-pair">
                <button className="small-button small-button-solid" onClick={handleVerify} disabled={saving || !allTicked}>
                  Verify
                </button>
                <button className="small-button small-button-caution" onClick={() => setRejecting(true)} disabled={saving}>
                  Reject
                </button>
              </div>
              <p className="form-help">Verify turns on when all three are ticked.</p>
            </>
          )}
          {rejecting && (
            <>
              <RejectReasonFields
                name={'reject-' + account.id}
                choice={rejectChoice}
                note={rejectNote}
                onChoice={setRejectChoice}
                onNote={setRejectNote}
              />
              <p className="form-help">{REJECT_RESULT_TEXT}</p>
              <div className="button-pair">
                {/* the safe choice comes first, where the first tap landed, so a double tap cannot confirm by accident */}
                <button
                  className="small-button"
                  onClick={() => {
                    setRejecting(false)
                    setError('')
                  }}
                  disabled={saving}
                >
                  Back
                </button>
                <button className="small-button small-button-danger" onClick={handleReject} disabled={saving}>
                  Confirm Reject
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {error !== '' && <p className="error">{error}</p>}
    </>
  )
}

// One Waiting Account on the phone: a card that opens to show its details
export function VerificationItem({ account }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="row-card row-card-column">
      <button className="row-card-link admin-row" onClick={() => setOpen(!open)}>
        <div className="row-card-text">
          <div className="row-card-title">{account.name}</div>
          <div className="row-card-sub">
            {account.role}
            {account.role === 'Food Partner' && ' · ' + account.foodPartnerType}
          </div>
        </div>
      </button>
      {open && (
        <div className="claim-box">
          <VerificationDetails account={account} />
        </div>
      )}
    </div>
  )
}

// What the Admin sees and can do for one Problem report: the problem as the reporter told it, the Admin's answer
// once it is Reviewed, and the ways to act on it. Used by the phone card and the desktop panel.
export function ReportDetails({ report, data, adminId }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const reported = getAccount(report.reportedId)
  const listing = data.listings.find((entry) => entry.id === report.listingId)
  const claim = data.claims.find((entry) => entry.id === report.claimId)

  async function handleReviewed() {
    setSaving(true)
    setError(await markReportReviewed(report.id, note))
    setSaving(false)
  }

  // the reporter's initials for the circle, such as "PH" for Pulau Harapan Food Bank
  const initials = report.reporterName
    .split(' ')
    .filter((word) => word !== '')
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')

  return (
    <>
      <div className="report-block report-problem">
        <div className="report-block-label">THE PROBLEM</div>
        <div className="report-person">
          <span className="report-circle">{initials}</span>
          <div>
            <div className="report-person-name">{report.reporterName}</div>
            <div className="muted">
              {report.reporterRole} · reported {formatDateTime(report.createdAt)}
            </div>
          </div>
        </div>
        <p className="report-text">&ldquo;{report.note}&rdquo;</p>
        {report.photo && <img className="photo photo-preview" src={report.photo} alt="Photo with the report" />}
        <div className="report-links">
          <Link to={'/handover-record/' + report.claimId} className="small-button admin-link">
            View Handover record
            <Icon name="next" size={16} />
          </Link>
          {listing && (
            <Link to={'/listing/' + listing.id} className="small-button admin-link">
              Open listing
              <Icon name="next" size={16} />
            </Link>
          )}
        </div>
      </div>
      {report.status === 'Reviewed' && (
        <div className="report-block report-answer">
          <div className="report-block-label">THE ADMIN&apos;S ANSWER</div>
          <div className="report-person">
            <span className="report-circle report-circle-green">✓</span>
            <div>
              <div className="report-person-name">MealHub Admin</div>
              <div className="muted">Reviewed {formatDateTime(report.reviewedAt)}</div>
            </div>
          </div>
          <p className="report-text">{report.reviewNote}</p>
        </div>
      )}
      {report.status === 'Open' && (
        <>
          <label>
            Reviewed note (5 to 200 characters)
            <input type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
          </label>
          <div className="admin-actions">
            <button className="small-button small-button-solid" onClick={handleReviewed} disabled={saving}>
              Mark Reviewed
            </button>
          </div>
          {error !== '' && <p className="error">{error}</p>}
        </>
      )}
      {/* the Admin's other actions, under a divider */}
      <div className="report-divider"></div>
      <div className="report-block-label">IF IT KEEPS HAPPENING</div>
      <div className="admin-actions report-actions">
        {reported.role !== '' && <SuspendButton target={reported} />}
        {listing && <TakeDownButton listing={listing} claim={claim} adminId={adminId} />}
      </div>
    </>
  )
}

// One Problem report on the phone: a card that opens to show the details
export function ReportItem({ report, data, adminId }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="row-card row-card-column">
      <button className="row-card-link admin-row" onClick={() => setOpen(!open)}>
        <div className="row-card-text">
          <div className="row-card-title">
            {report.category}: {report.itemName}
          </div>
          <div className="row-card-sub">
            {report.reporterName} reported {report.reportedName}
          </div>
          <span className={report.status === 'Open' ? 'badge badge-urgent' : 'badge badge-ended'}>{report.status}</span>
        </div>
      </button>
      {open && (
        <div className="claim-box">
          <ReportDetails report={report} data={data} adminId={adminId} />
        </div>
      )}
    </div>
  )
}

// The button that Dismisses a flagged listing: the Admin checked and the date is fine, so it stays up.
// The Food Partner is not told.
function DismissButton({ listing, adminId }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleClick() {
    setSaving(true)
    setError(await setFlagDismissed(listing.id, adminId))
    setSaving(false)
  }

  return (
    <div>
      <button className="small-button" onClick={handleClick} disabled={saving}>
        Dismiss
      </button>
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

// The Label photo of a flagged listing, full panel width. Tapping it opens it larger in a full-screen overlay;
// a tap on the overlay, or the Escape key, closes it. Listings from before the photo was kept show a muted line instead.
function LabelPhoto({ photo }) {
  const [big, setBig] = useState(false)

  // Escape closes the big photo (only listens while it is open)
  useEffect(() => {
    if (!big) {
      return undefined
    }
    function handleKey(event) {
      if (event.key === 'Escape') {
        setBig(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [big])

  if (!photo) {
    return <p className="muted">No label photo saved.</p>
  }
  return (
    <>
      <div className="report-block-label">LABEL PHOTO</div>
      <button type="button" className="label-photo-button" onClick={() => setBig(true)} aria-label="Open the label photo larger">
        <img className="label-photo" src={photo} alt="Label photo taken by the Food Partner" />
      </button>
      <p className="muted">Taken by the Food Partner when posting.</p>
      {big && (
        <div className="label-photo-overlay" onClick={() => setBig(false)} role="dialog" aria-label="Label photo">
          <img src={photo} alt="Label photo, larger" />
        </div>
      )}
    </>
  )
}

// What the Admin sees and can do for one flagged listing (the Food Partner confirmed a date that did not match
// the label): Take down or Restore, or Dismiss when the date is fine. Used by the phone card and the desktop panel.
export function FlaggedDetails({ listing, data, adminId }) {
  const claim = data.claims.find((entry) => entry.id === listing.claimId)
  const tab = getFlagTab(listing)

  return (
    <>
      <div className="flag-dates">
        <div className="flag-date-box">
          <div className="report-block-label">TYPED BY THE FOOD PARTNER</div>
          <strong>{formatFlagDate(listing.expiryDate)}</strong>
        </div>
        <div className="flag-date-box flag-date-box-amber">
          <div className="report-block-label">THE LABEL PHOTO SEEMED TO SAY</div>
          <strong>{listing.labelDate ? formatFlagDate(listing.labelDate) : 'No date read'}</strong>
        </div>
      </div>
      <LabelPhoto photo={listing.labelPhoto} />
      {tab === 'Dismissed' && (
        <div className="row-card-sub">
          Dismissed by {getAccount(listing.flagDismissedBy).name} on {formatDateTime(listing.flagDismissedAt)}. The date was fine.
        </div>
      )}
      <Link to={'/listing/' + listing.id} className="small-button admin-link">
        Open listing
        <Icon name="next" size={16} />
      </Link>
      <div className="admin-actions">
        <TakeDownButton listing={listing} claim={claim} adminId={adminId} />
        {tab === 'To check' && <DismissButton listing={listing} adminId={adminId} />}
      </div>
    </>
  )
}

// One flagged listing on the phone: a card that opens to show the details
export function FlaggedItem({ listing, data, adminId }) {
  const [open, setOpen] = useState(false)
  const foodPartner = getAccount(listing.foodPartnerId)

  return (
    <div className="row-card row-card-column">
      <button className="row-card-link admin-row" onClick={() => setOpen(!open)}>
        <div className="row-card-text">
          <div className="row-card-title">{listing.itemName}</div>
          <div className="row-card-sub">{foodPartner.name}</div>
          {getFlagTab(listing) !== 'To check' && <span className="badge badge-ended">{getFlagTab(listing)}</span>}
        </div>
      </button>
      {open && (
        <div className="claim-box">
          <FlaggedDetails listing={listing} data={data} adminId={adminId} />
        </div>
      )}
    </div>
  )
}

// What the Admin can do for one Receiver or Family under 60% Reliability score: Suspend (never automatic).
// Used by the phone card and the desktop panel.
export function ReliabilityDetails({ entry }) {
  return (
    <>
      {/* a Family has a page of its own that the Admin can open */}
      {entry.account.role === 'Family' && (
        <Link to={'/family/' + entry.account.id} className="small-button admin-link">
          Open Family page
          <Icon name="next" size={16} />
        </Link>
      )}
      <div className="admin-actions">
        <SuspendButton target={entry.account} />
      </div>
    </>
  )
}

// One Receiver or Family under 60% Reliability score, on the phone: a card that opens to show the details
export function LowReliabilityItem({ entry }) {
  const [open, setOpen] = useState(false)

  return (
    <div className="row-card row-card-column">
      <button className="row-card-link admin-row" onClick={() => setOpen(!open)}>
        <div className="row-card-text">
          <div className="row-card-title">{entry.account.name}</div>
          <div className="row-card-sub">
            {entry.account.role} · {getReliabilityText(entry.counts)}
          </div>
          {isSuspended(entry.account) && <span className="badge badge-ended">Suspended</span>}
        </div>
      </button>
      {open && (
        <div className="claim-box">
          <ReliabilityDetails entry={entry} />
        </div>
      )}
    </div>
  )
}

// The name of the Receiver of a Family code group, or 'Unknown account' when its Account is not known
export function getGroupName(group) {
  if (group.receiver) {
    return group.receiver.name
  }
  return 'Unknown account'
}

// What the Admin sees and can do for one Receiver's Family codes: each code and which Family used it,
// then the Suspend buttons. Used by the phone card and the desktop panel.
export function FamilyCodeDetails({ group, accounts }) {
  const receiver = group.receiver
  // the Families this Receiver vouches for
  const families = accounts.filter((account) => account.role === 'Family' && account.vouchedById === group.receiverId)

  return (
    <>
      {group.codes.map((code) => {
        const family = accounts.find((account) => account.id === code.usedById)
        return (
          <div key={code.id} className="trusted-row">
            <span className="family-code">{code.id}</span>
            <span className="code-status">
              {code.usedById === '' && 'Not used yet'}
              {code.usedById !== '' && (
                <>
                  Used by {family ? <Link to={'/family/' + family.id}>{family.name}</Link> : 'Unknown account'} on{' '}
                  {formatDateTime(code.usedAt)}
                </>
              )}
            </span>
          </div>
        )
      })}
      {/* the Suspend buttons, spaced apart in a group */}
      <div className="admin-actions">
        {families.map((family) => (
          <SuspendButton key={family.id} target={family} />
        ))}
        {receiver && <SuspendButton target={receiver} />}
      </div>
    </>
  )
}

// One Receiver's Family codes with the counts, on the phone: a card that opens to show each code
export function FamilyCodeGroup({ group, accounts }) {
  const [open, setOpen] = useState(false)
  const receiver = group.receiver

  return (
    <div className="row-card row-card-column">
      <button className="row-card-link admin-row" onClick={() => setOpen(!open)}>
        <div className="row-card-text">
          <div className="row-card-title">{getGroupName(group)}</div>
          <div className="row-card-sub">
            {group.unused} unused · {group.used} used
          </div>
          {receiver && isSuspended(receiver) && <span className="badge badge-ended">Suspended</span>}
        </div>
      </button>
      {open && (
        <div className="claim-box">
          <FamilyCodeDetails group={group} accounts={accounts} />
        </div>
      )}
    </div>
  )
}
