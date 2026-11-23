import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getAccount } from '../data/store'
import {
  canDeleteListing,
  canFoodPartnerCancel,
  canSeeReceiverPhone,
  getCancelText,
  getDayCountText,
  getListingsOnDay,
  getMinutesLeft,
  getOpenEarlierListings,
  getFoodPartnerStatusText,
  getListingPillText,
  getListingStatus,
  getStatusMeaning,
  isVanClaim,
} from '../data/rules'
import { formatDate, formatDateTime, toDateText } from '../data/dates'
import CancelBox from '../components/CancelBox'
import DayStepper from '../components/DayStepper'
import DeleteListingButton from '../components/DeleteListingButton'
import ListingPhoto from '../components/ListingPhoto'

// Food Partner page: the listings this Food Partner posted on one day (it starts on today), with their status.
// A listing that is waiting for an answer links to Claims waiting, where it is approved or rejected.
// A day stepper goes back and forward by day. On today, a strip lists the listings from earlier days that are still open.
function MyListings({ data, account }) {
  const navigate = useNavigate()
  const todayKey = toDateText(new Date())
  // the day being shown
  const [dayKey, setDayKey] = useState(todayKey)
  // true while the "Still open from earlier days" list is open
  const [earlierOpen, setEarlierOpen] = useState(false)
  if (account.role !== 'Food Partner') {
    return <p className="page empty">This page is for Food Partners.</p>
  }

  const isToday = dayKey >= todayKey
  // the listings posted on the chosen day, newest first (a deleted listing is not shown)
  const myListings = getListingsOnDay(data.listings, account.id, dayKey)
  // the open listings from earlier days (only shown on today)
  const earlier = isToday ? getOpenEarlierListings(data.listings, data.claims, account.id) : []

  // One listing as a compact card: the status pill at the top right, a few lines of facts, and the buttons for its status underneath
  function renderListing(listing) {
    // the Claim this listing points to, if it has ever been claimed
    const claim = data.claims.find((entry) => entry.id === listing.claimId)
    const status = getListingStatus(listing, claim)
    // the Receiver or Family that made the Claim (only used while the listing is Claimed or Handed over)
    const claimant = getAccount(claim ? claim.receiverId : '')
    const isVan = Boolean(claim) && isVanClaim(claim)
    return (
      <div key={listing.id} className={status === 'Claim pending' ? 'row-card row-card-column row-card-waiting' : 'row-card row-card-column'}>
        {/* only the photo and text open the listing, so the buttons below are not inside a link */}
        <Link to={'/listing/' + listing.id} className="row-card-link">
          <ListingPhoto listing={listing} className="photo-small" />
          <div className="row-card-text">
            <div className="card-title-row">
              <span className="row-card-title">{listing.itemName}</span>
              <span className={'badge badge-' + getStatusMeaning(status, isVan)}>{getListingPillText(status, claim)}</span>
            </div>
            <div className="row-card-sub">
              {listing.quantity} · expires {formatDate(listing.expiryDate)}
            </div>
            {(status === 'Available' || status === 'Expired' || status === 'Not collected') && (
              <div className="row-card-sub">Pickup by {formatDateTime(listing.pickupBy)}</div>
            )}
            {status === 'Claim pending' && (
              <div className="row-card-sub">
                {claimant.name} · {getMinutesLeft(claim, listing)} min left
              </div>
            )}
            {status === 'Claimed' && <div className="row-card-sub">Claimed by {claimant.name}</div>}
            {status === 'Claimed' && claimant.role === 'Family' && (
              <div className="row-card-sub">Family · vouched for by {getAccount(claimant.vouchedById).name}</div>
            )}
            {status === 'Claimed' && isVan && <div className="row-card-sub">{getFoodPartnerStatusText(status, claim)}</div>}
            {status === 'Claimed' && canSeeReceiverPhone(listing, claim, account.id, claimant) && (
              <div className="row-card-sub">Phone {claimant.phone}</div>
            )}
            {status === 'Handed over' && (
              <div className="row-card-sub">
                Handed over to {claimant.name} at {formatDateTime(claim.handedOverAt)}
              </div>
            )}
            {claim && claim.status === 'Cancelled' && getCancelText(claim, getAccount(claim.cancelledById).name) !== '' && (
              <div className="row-card-sub">{getCancelText(claim, getAccount(claim.cancelledById).name)}</div>
            )}
            {listing.takenDown === true && <div className="row-card-sub">Taken down by MealHub</div>}
          </div>
        </Link>

        <div className="card-actions">
          {/* the Approve and Reject box is on Claims waiting */}
          {status === 'Claim pending' && (
            <Link to="/claims-waiting" className="small-button small-button-solid">
              Answer the Claim
            </Link>
          )}
          {/* a self-pickup Claim is handed over by scanning the Receiver's QR; a van Claim is scanned by the driver */}
          {status === 'Claimed' && !isVan && (
            <Link to="/scan" className="small-button small-button-solid">
              Scan QR
            </Link>
          )}
          {/* the Food Partner can cancel an Approved Claim at any time, with a Cancel reason */}
          {status === 'Claimed' && canFoodPartnerCancel(claim, listing) && (
            <div className="card-action-wide">
              <CancelBox
                key={claim.id}
                claim={claim}
                listing={listing}
                account={account}
                label="Cancel Claim"
                hint="Only if the food is no longer available, or the Receiver did not come."
              />
            </div>
          )}
          {status === 'Handed over' && (
            <button className="small-button" onClick={() => navigate('/handover-record/' + claim.id)}>
              View Handover record
            </button>
          )}
          {canDeleteListing(listing, claim) && (
            <div className="card-action-wide">
              <DeleteListingButton listing={listing} account={account} />
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>My Listings</h1>
      <DayStepper
        dayKey={dayKey}
        todayKey={todayKey}
        onChange={setDayKey}
        countText={getDayCountText(myListings.length, 'listing', 'listings', 'posted')}
      />

      {isToday && earlier.length > 0 && (
        <>
          <button type="button" className="earlier-strip" aria-expanded={earlierOpen} onClick={() => setEarlierOpen(!earlierOpen)}>
            <span>
              Still open from earlier days <strong>{earlier.length}</strong>
            </span>
            <span className={earlierOpen ? 'earlier-arrow earlier-arrow-open' : 'earlier-arrow'}>›</span>
          </button>
          {earlierOpen && earlier.map((listing) => renderListing(listing))}
        </>
      )}

      {myListings.length === 0 && <p className="empty">No listings posted on this day.</p>}
      {myListings.map((listing) => renderListing(listing))}
      {!isToday && (
        <button type="button" className="text-link" onClick={() => setDayKey(todayKey)}>
          Back to today
        </button>
      )}
      <Link to="/history" className="small-button history-link">
        View history
      </Link>
    </div>
  )
}

export default MyListings
