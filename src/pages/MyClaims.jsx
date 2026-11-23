import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { cancelClaim, getAccount, leaveVanWaitlist } from '../data/store'
import {
  canClaimantCancel,
  canHandOver,
  canSeeFoodPartnerContact,
  getActiveClaims,
  getAddressText,
  getAnswerPercent,
  getListingOutlet,
  getCancelText,
  getClaimCap,
  getClaimHoldText,
  getClaimStatus,
  getDayCountText,
  getEndedClaimsOnDay,
  getMinutesLeft,
  getPlaceText,
  getVanLine,
  getVanWaitlist,
  getVanWindowLabel,
  getVanStage,
  isClaimantRole,
  isVanClaim,
  getStatusMeaning,
  getClaimBadgeText,
  MAIN_OUTLET_ID,
} from '../data/rules'
import { formatDateTime, toDateText } from '../data/dates'
import ConfirmButton from '../components/ConfirmButton'
import CancelBox from '../components/CancelBox'
import DayStepper from '../components/DayStepper'

// Receiver and Family page, in two tabs. Active: every open Claim (Pending approval or Approved), whatever day it was made,
// and the van waitlists the Account is on. History: the Claims that have ended, a day at a time with a day stepper.
function MyClaims({ data, account }) {
  const navigate = useNavigate()
  const todayKey = toDateText(new Date())
  // the day being shown
  const [dayKey, setDayKey] = useState(todayKey)
  // the tab being shown: 'active' or 'history'
  const [tab, setTab] = useState('active')
  const [error, setError] = useState('')
  // true while a cancel is being saved, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)

  // Cancels a Claim that is Pending approval (the ConfirmButton asks first), no reason needed. The store checks the rules again and returns a sentence if it cannot.
  async function handleCancel(claim) {
    setSaving(true)
    setError(await cancelClaim(claim.id, account.id, '', ''))
    setSaving(false)
  }

  // Takes this Receiver off a van waitlist (the ConfirmButton asks first)
  async function handleLeave(entryId) {
    setSaving(true)
    setError(await leaveVanWaitlist(entryId))
    setSaving(false)
  }

  if (!isClaimantRole(account.role)) {
    return <p className="page empty">This page is for Receivers and Families.</p>
  }

  const isToday = dayKey >= todayKey
  // every open Claim, whatever day it was made
  const activeClaims = getActiveClaims(data.claims, data.listings, account.id)
  // the ended Claims made on the chosen day (History)
  const endedClaims = getEndedClaimsOnDay(data.claims, data.listings, account.id, dayKey)

  // the van waitlists this Receiver is on (only entries that are still good), with its place on each, earliest window first
  const now = new Date()
  const waits = []
  data.vanWaitlist
    .filter((entry) => entry.receiverId === account.id)
    .forEach((entry) => {
      const queue = getVanWaitlist(entry.windowStart, data.vanWaitlist, data.claims, data.listings, data.accounts, now)
      const index = queue.findIndex((item) => item.id === entry.id)
      const listing = data.listings.find((item) => item.id === entry.listingId)
      if (index >= 0 && listing) {
        waits.push({ entry: entry, listing: listing, place: index + 1 })
      }
    })
  waits.sort((a, b) => new Date(a.entry.windowStart) - new Date(b.entry.windowStart))

  // One Claim as a card without a photo (the name opens the listing), with the buttons for its status
  function renderClaim(claim) {
    const listing = data.listings.find((entry) => entry.id === claim.listingId)
    // the listing can be missing for a moment while the demo data is being reset
    if (!listing) {
      return null
    }
    const foodPartner = getAccount(listing.foodPartnerId)
    // the outlet the food is collected from
    const outlet = getListingOutlet(listing, foodPartner)
    const status = getClaimStatus(claim, listing)
    const isVan = isVanClaim(claim)
    // Pending approval and Approved are active; the others have ended
    let cardClass = 'claim-card claim-card-ended'
    if (status === 'Pending approval') {
      cardClass = 'claim-card claim-card-pending'
    } else if (status === 'Approved') {
      cardClass = isVan ? 'claim-card claim-card-van' : 'claim-card claim-card-approved'
    }
    return (
      <div key={claim.id} className={cardClass}>
        <div className="card-title-row">
          <Link to={'/listing/' + listing.id} className="claim-card-title">
            {listing.itemName}
          </Link>
          <span className={'badge badge-' + getStatusMeaning(status, isVan)}>{getClaimBadgeText(status, claim)}</span>
        </div>
        <div className="row-card-sub">
          {listing.quantity} · {foodPartner.name}, {outlet.area}
          {status === 'Pending approval' && !isVan && ' · self-pickup'}
        </div>
        {status !== 'Pending approval' && <div className="row-card-sub">Pickup by {formatDateTime(listing.pickupBy)}</div>}
        {tab === 'history' && <div className="row-card-sub">Claimed {formatDateTime(claim.createdAt)}</div>}
        {/* a van Claim says its window and where the van is */}
        {isVan && <div className="row-card-sub van-line">{getVanLine(claim, listing)}</div>}
        {canSeeFoodPartnerContact(listing, claim, account.id) && (
          <div className="row-card-sub">
            {outlet.id !== MAIN_OUTLET_ID && outlet.name + ' · '}
            {getAddressText(outlet)} · phone {foodPartner.phone}
          </div>
        )}
        {status === 'Pending approval' && (
          <div>
            <div className="answer-text">
              <span>Waiting for the Food Partner</span>
              <strong>{getMinutesLeft(claim, listing)} min left</strong>
            </div>
            <div className="answer-bar">
              <div className="answer-bar-fill" style={{ width: getAnswerPercent(claim, listing) + '%' }}></div>
            </div>
          </div>
        )}
        {status === 'Cancelled' && getCancelText(claim, getAccount(claim.cancelledById).name) !== '' && (
          <div className="row-card-sub">{getCancelText(claim, getAccount(claim.cancelledById).name)}</div>
        )}
        {status === 'Handed over' && (
          <div className="row-card-sub">
            Handed over {formatDateTime(claim.handedOverAt)}
            {claim.latePickup === true && ' · picked up late'}
          </div>
        )}
        {status === 'Timed out' && <div className="row-card-sub">The Food Partner did not respond in time.</div>}

        {status === 'Pending approval' && (
          <div className="card-actions">
            <ConfirmButton
              className="small-button"
              label="Cancel Claim"
              question="Cancel this Claim? The food will become available to others."
              confirmLabel="Yes, cancel Claim"
              onConfirm={() => handleCancel(claim)}
              disabled={saving}
            />
          </div>
        )}
        {status === 'Approved' && (
          <div className="claim-box">
            {/* a van Claim is checked when the van has the food, so the Receiver inspects it at the drop-off */}
            {canHandOver(claim, listing) && (!isVan || getVanStage(claim, listing) === 'With the van') && (
              <button className="small-button small-button-solid" onClick={() => navigate('/handover/' + claim.id)}>
                {isVan ? 'Check the van delivery' : 'Collect food'}
              </button>
            )}
            {isVan && getVanStage(claim, listing) !== 'With the van' && (
              <div className="row-card-sub">"Check the van delivery" shows once the van has the food.</div>
            )}
            {canClaimantCancel(claim, listing) ? (
              <CancelBox claim={claim} listing={listing} account={account} />
            ) : (
              <div className="row-card-sub">
                To cancel, contact {foodPartner.name} at {foodPartner.phone}.
              </div>
            )}
          </div>
        )}
        {status === 'Handed over' && (
          <div className="card-actions">
            <button className="small-button" onClick={() => navigate('/handover-record/' + claim.id)}>
              View Handover record
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="page">
      <h1>My Claims</h1>
      <div className="claim-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'active'} className={tab === 'active' ? 'claim-tab claim-tab-on' : 'claim-tab'} onClick={() => setTab('active')}>
          Active ({activeClaims.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'history'} className={tab === 'history' ? 'claim-tab claim-tab-on' : 'claim-tab'} onClick={() => setTab('history')}>
          History
        </button>
      </div>
      {error !== '' && <p className="error">{error}</p>}

      {tab === 'active' && (
        <>
          <p className="claim-hold-text">{getClaimHoldText(getClaimCap(account.role), activeClaims.length)}</p>
          {activeClaims.length === 0 && waits.length === 0 && <p className="empty">You have no active Claims.</p>}
          {activeClaims.map((claim) => renderClaim(claim))}
          {waits.map((wait) => {
            const foodPartner = getAccount(wait.listing.foodPartnerId)
            return (
              <div key={wait.entry.id} className="claim-card">
                <div className="card-title-row">
                  <Link to={'/listing/' + wait.listing.id} className="claim-card-title">
                    {wait.listing.itemName}
                  </Link>
                  <span className="badge badge-attention">Waitlist</span>
                </div>
                <div className="row-card-sub">
                  {wait.listing.quantity} · {foodPartner.name}
                </div>
                <div className="row-card-sub van-line">
                  On the {getVanWindowLabel(wait.entry.windowStart)} van waitlist · {getPlaceText(wait.place)}. Not counted in your {getClaimCap(account.role)}.
                </div>
                <div className="row-card-sub">If room frees up, MealHub makes the Claim for you.</div>
                <div className="card-actions">
                  <ConfirmButton
                    className="small-button"
                    label="Leave waitlist"
                    question="Leave this waitlist? You can join again while the window is still full."
                    confirmLabel="Yes, leave"
                    keepLabel="Stay on it"
                    onConfirm={() => handleLeave(wait.entry.id)}
                    disabled={saving}
                  />
                </div>
              </div>
            )
          })}
        </>
      )}

      {tab === 'history' && (
        <>
          <DayStepper
            dayKey={dayKey}
            todayKey={todayKey}
            onChange={setDayKey}
            countText={getDayCountText(endedClaims.length, 'Claim', 'Claims', 'ended')}
          />
          {endedClaims.length === 0 && <p className="empty">No Claims ended from this day.</p>}
          {endedClaims.map((claim) => renderClaim(claim))}
          {!isToday && (
            <button type="button" className="text-link" onClick={() => setDayKey(todayKey)}>
              Back to today
            </button>
          )}
          <Link to="/history" className="small-button history-link">
            View history
          </Link>
        </>
      )}
    </div>
  )
}

export default MyClaims
