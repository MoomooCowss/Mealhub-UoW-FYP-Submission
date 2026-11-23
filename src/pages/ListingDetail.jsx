import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { addClaim, cancelClaim, getAccount, joinVanWaitlist } from '../data/store'
import {
  APPROVAL_MINUTES,
  canClaim,
  canClaimantCancel,
  canDeleteListing,
  canFoodPartnerCancel,
  canRequestVan,
  canSeeFoodPartnerContact,
  canSeeReceiverPhone,
  getAddressText,
  getAllergenChips,
  getDistanceKm,
  getCancelText,
  getClaimBlockReason,
  getClaimCap,
  getClaimStatus,
  getCountedHandovers,
  getFoodPartnerStatusText,
  getHalalBadge,
  getImpactTotals,
  getListingOutlet,
  getListingStatus,
  getPartnerBadge,
  getPlaceText,
  getReliabilityCounts,
  getReliabilityPercent,
  getReliabilityText,
  getTimeLeftText,
  getVanLine,
  getVanPlacesLeft,
  getVanPlaces,
  getActiveVans,
  getVanWaitlist,
  getVanWindows,
  getVerificationMessage,
  getWaitlistPosition,
  isActiveClaim,
  isClaimantRole,
  isSuspended,
  isVanClaim,
  isTrustedReceiver,
  formatDayMonth,
  showsNewPartnerLabel,
  MAIN_OUTLET_ID,
} from '../data/rules'
import { formatDateTime, formatTime, toDateText } from '../data/dates'
import ApprovalBox from '../components/ApprovalBox'
import BackButton from '../components/BackButton'
import ConfirmButton from '../components/ConfirmButton'
import CancelBox from '../components/CancelBox'
import DeleteListingButton from '../components/DeleteListingButton'
import Icon from '../components/Icon'
import ListingPhoto from '../components/ListingPhoto'

// "Room for 1 more" or "Room for 5 more"
function getRoomText(count) {
  return 'Room for ' + count + ' more'
}

// All the details of one listing. Receivers and Families get the Claim button.
// A Receiver that can use the BridgePlate van sees the Self-pickup and BridgePlate van choice on the page, and the van windows once it picks the van.
// Food Partners can look but cannot claim; on their own listing they also see
// who claimed it, and can approve or reject a Claim that is waiting.
function ListingDetail({ data, account }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  // true while the claim is being saved, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)
  // what the Receiver picked under "How will you collect?": '' (nothing yet), 'self' or 'van'
  const [method, setMethod] = useState('')
  // the start of the van window picked ('' until one is)
  const [windowStart, setWindowStart] = useState('')
  const windowsRef = useRef(null)

  // Picking the van opens the van windows: when they are partly off screen, scroll them smoothly into view
  useEffect(() => {
    if (method === 'van' && windowsRef.current) {
      windowsRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [method])

  const listing = data.listings.find((entry) => entry.id === id)
  if (!listing) {
    return (
      <div className="page">
        <BackButton />
        <p className="empty">Listing not found.</p>
      </div>
    )
  }

  // a listing the Food Partner deleted is only a note (old Claims on it still open it from History)
  if (listing.deleted === true) {
    return (
      <div className="page">
        <BackButton />
        <h1>{listing.itemName}</h1>
        <p className="note">This listing was deleted by the Food Partner.</p>
      </div>
    )
  }

  const foodPartner = getAccount(listing.foodPartnerId)
  // the Halal badge next to the name, and the allergens as chips
  const halalBadge = getHalalBadge(listing.halal)
  const allergenChips = getAllergenChips(listing.allergens)
  // the day under "Pickup by": "today", or such as "9 Oct"
  const pickupDay = toDateText(new Date(listing.pickupBy)) === toDateText(new Date()) ? 'today' : formatDayMonth(listing.pickupBy)
  // the outlet the food is collected from (the main outlet for a listing with no outlet)
  const outlet = getListingOutlet(listing, foodPartner)
  // the distance from this Receiver to the outlet in km, or null (only a Receiver with a pin, and an outlet with a pin)
  let distanceKm = null
  if (account.role === 'Receiver') {
    distanceKm = getDistanceKm(account, outlet)
  }
  // the Food Partner's Partner badge from all-time Food diverted: 'Bronze', 'Silver', 'Gold' or ''
  const partnerBadge = getPartnerBadge(
    getImpactTotals(getCountedHandovers(listing.foodPartnerId, data.handovers, data.claims)).kg
  )
  // can this Receiver ask for the van on this listing? Then the windows to pick from, and the Receiver's Reliability score
  const now = new Date()
  const vanPossible = canRequestVan(account, listing, foodPartner, now)
  let vanWindows = []
  if (vanPossible) {
    vanWindows = getVanWindows(listing, now, outlet)
  }
  const reliabilityPercent = getReliabilityPercent(getReliabilityCounts(account.id, data.claims))
  const pickedWindow = vanWindows.find((window) => window.start === windowStart)
  // the waitlist of the picked window, when it is full: this Receiver's entry on it, and the place it has or would have
  const sameWindow = (entry, start) => entry.listingId === listing.id && new Date(entry.windowStart).getTime() === new Date(start).getTime()
  const myEntry = pickedWindow
    ? data.vanWaitlist.find((entry) => entry.receiverId === account.id && sameWindow(entry, pickedWindow.start))
    : undefined
  const pickedFull = pickedWindow !== undefined && getVanPlacesLeft(pickedWindow.start, data.claims, data.listings, data.vans).full
  let waitlistPlace = 0
  if (pickedFull) {
    const queue = getVanWaitlist(pickedWindow.start, data.vanWaitlist, data.claims, data.listings, data.accounts, now)
    waitlistPlace = getWaitlistPosition(queue, data.claims, account.id, myEntry ? myEntry.createdAt : now.toISOString())
  }
  // the Claim this listing points to, if it has ever been claimed
  const claim = data.claims.find((entry) => entry.id === listing.claimId)
  const status = getListingStatus(listing, claim)
  // true when this Receiver or Family holds the active Claim on the listing
  const iHoldClaim = claim && claim.receiverId === account.id && isActiveClaim(claim, listing)
  // true when this Receiver or Family may see the Food Partner's phone and address (their own Approved Claim)
  const showContact = canSeeFoodPartnerContact(listing, claim, account.id)
  // true when the logged-in Food Partner posted this listing
  const isMyListing = listing.foodPartnerId === account.id
  // true when this Food Partner may see who claimed the listing (an active Claim on their own listing)
  const showClaim = isMyListing && claim !== undefined && isActiveClaim(claim, listing)
  // the Account that made the Claim (a Receiver or a Family); null while the listing has no Claim
  let claimant = null
  if (claim) {
    claimant = getAccount(claim.receiverId)
  }
  // true when this Food Partner may see the claimant's phone (for a Family, only once Approved)
  const showClaimantPhone = canSeeReceiverPhone(listing, claim, account.id, claimant)
  // true when the Food Partner has marked this Receiver or Family as trusted
  const trusted = isTrustedReceiver(
    data.settings.find((entry) => entry.id === listing.foodPartnerId),
    account.id
  )
  // "Cancelled by X: reason" when the current Claim was cancelled, otherwise ''
  let cancelText = ''
  if (claim && claim.status === 'Cancelled') {
    cancelText = getCancelText(claim, getAccount(claim.cancelledById).name)
  }
  // why this Receiver or Family cannot claim the listing, or '' when they can
  // (a Receiver that is Waiting, Rejected or Suspended is told why instead; so is a Suspended Family)
  let blockReason = ''
  if (isClaimantRole(account.role)) {
    if (canClaim(account)) {
      blockReason = getClaimBlockReason(listing, account.id, data.claims, data.listings, getClaimCap(account.role))
    } else {
      blockReason = getVerificationMessage(account)
    }
  }

  // The words on the main button, and whether it can be pressed. For a Receiver who can use the van it follows what was picked.
  let claimButtonText = 'Claim this listing'
  let isClaimButtonReady = true
  if (vanPossible) {
    if (method === '') {
      claimButtonText = 'Choose how to collect'
      isClaimButtonReady = false
    } else if (method === 'self') {
      claimButtonText = 'Claim for self-pickup'
    } else if (pickedWindow && pickedFull && myEntry) {
      claimButtonText = 'On the ' + pickedWindow.label + ' waitlist'
      isClaimButtonReady = false
    } else if (pickedWindow && pickedFull) {
      claimButtonText = 'Join ' + pickedWindow.label + ' waitlist'
    } else if (pickedWindow) {
      claimButtonText = 'Claim with van · ' + pickedWindow.label
    } else {
      claimButtonText = 'Pick a van window'
      isClaimButtonReady = false
    }
  }

  // The store checks the rules again and returns a sentence if the Claim could not be made
  async function handleClaim() {
    setSaving(true)
    let pickup
    if (method === 'van') {
      pickup = { method: 'van', windowStart: windowStart }
    }
    let reason
    if (method === 'van' && pickedFull) {
      // a full window: join its waitlist instead of making a Claim
      reason = await joinVanWaitlist(listing.id, account.id, windowStart, data.claims, data.listings, data.vanWaitlist)
    } else {
      reason = await addClaim(listing.id, account.id, account.role, data.claims, data.listings, pickup)
    }
    setSaving(false)
    if (reason === '') {
      // replace: so the Back button does not return to the listing just claimed
      navigate('/my-claims', { replace: true })
    } else {
      setError(reason)
    }
  }

  // Cancels the Claim that is Pending approval (the ConfirmButton asks first). The store returns a sentence if it could not.
  async function handleCancelPending() {
    setError(await cancelClaim(claim.id, account.id, '', ''))
  }

  return (
    <div>
      <div className="detail-photo">
        <ListingPhoto listing={listing} className="photo-detail" />
        <div className="detail-back">
          <BackButton />
        </div>
        {status === 'Available' && (
          <span className="badge badge-urgent detail-badge">{getTimeLeftText(listing)} to pick up</span>
        )}
      </div>

      <div className="page page-with-action">
        {listing.photoSource === 'Open Food Facts' && <p className="photo-caption">Product image from Open Food Facts</p>}
        <div className="detail-title-row">
          <h1>{listing.itemName}</h1>
          <span className={halalBadge.className}>
            {listing.halal === 'Yes' && <Icon name="shield" size={18} />}
            {halalBadge.text}
          </span>
        </div>
        <p className="muted">
          {foodPartner.name} · {foodPartner.foodPartnerType}
          {partnerBadge !== '' && <span className="partner-badge">{partnerBadge} Partner</span>}
          {showsNewPartnerLabel(foodPartner) && <span className="chip-amber">Not yet verified</span>}
        </p>
        {/* a Waiting Food Partner can post at once, so its listings say it is not verified yet */}
        {showsNewPartnerLabel(foodPartner) && (
          <div className="unverified-note">
            <Icon name="shield" size={22} />
            <span>
              <strong>New Food Partner.</strong> This Food Partner is new and not yet verified by MealHub. Check the food carefully at handover.
            </span>
          </div>
        )}
        {listing.takenDown === true && <p className="note">This listing has been taken down by MealHub.</p>}

        <div className="fact-grid fact-grid-three">
          <div className="fact">
            <div className="fact-label">Quantity</div>
            <div className="fact-value">{listing.quantity}</div>
          </div>
          <div className="fact">
            <div className="fact-label">Expiry</div>
            <div className="fact-value">{formatDayMonth(listing.expiryDate)}</div>
            {listing.dateCheck === 'Matched' && <div className="fact-check fact-check-ok">✓ label checked</div>}
          </div>
          <div className="fact">
            <div className="fact-label">Pickup by</div>
            <div className="fact-value">{formatTime(listing.pickupBy)}</div>
            <div className="fact-check">{pickupDay}</div>
          </div>
        </div>

        <div className="detail-block">
          <div className="detail-block-title">Ingredients</div>
          <div className="detail-block-text">{listing.ingredients && listing.ingredients.trim() !== '' ? listing.ingredients : 'Not stated'}</div>
        </div>

        <div className="detail-block">
          <div className="detail-block-title">Allergens</div>
          {allergenChips.length === 0 && <div className="detail-block-text">None stated</div>}
          {allergenChips.length > 0 && (
            <div className="allergen-chips">
              {allergenChips.map((name) => (
                <span key={name} className="allergen-chip">
                  {name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="fact-list">
          <div className="fact-row">
            <span>Food category</span>
            <strong>{listing.foodCategory}</strong>
          </div>
          {listing.estimatedWeightKg > 0 && (
            <div className="fact-row">
              <span>Estimated weight</span>
              <strong>{listing.estimatedWeightKg} kg</strong>
            </div>
          )}
          <div className="fact-row">
            <span>Pickup location</span>
            <strong>{outlet.area}</strong>
          </div>
          {/* a Receiver with a pin sees how far the outlet is, when the outlet has a pin too */}
          {distanceKm !== null && (
            <div className="fact-row">
              <span>Distance</span>
              <strong className="muted-text">{distanceKm} km from you</strong>
            </div>
          )}
          {/* a listing from an extra outlet says which outlet, such as "Tanjung Fresh Mart · Gurney outlet" */}
          {outlet.id !== MAIN_OUTLET_ID && (
            <div className="fact-row">
              <span>Outlet</span>
              <strong>{foodPartner.name + ' · ' + outlet.name}</strong>
            </div>
          )}
          {showContact && (
            <>
              <div className="fact-row">
                <span>Phone</span>
                <strong>{foodPartner.phone}</strong>
              </div>
              <div className="fact-row">
                <span>Address</span>
                <strong>{getAddressText(outlet)}</strong>
              </div>
            </>
          )}
          <div className="fact-row">
            <span>Status</span>
            <strong>{isMyListing ? getFoodPartnerStatusText(status, claim) : status}</strong>
          </div>
        </div>

        {/* the Food Partner's own listing: Delete, only while no Claim is waiting or Approved and it was not handed over */}
        {isMyListing && canDeleteListing(listing, claim) && (
          <div className="detail-delete">
            <DeleteListingButton listing={listing} account={account} onDeleted={() => navigate('/my-listings', { replace: true })} />
          </div>
        )}

        {/* For the Food Partner who posted the listing: who claimed it, and the buttons to answer */}
        {showClaim && (
          <>
            <h2>Claim</h2>
            {claimant.role === 'Family' && (
              <p className="muted">Family · vouched for by {getAccount(claimant.vouchedById).name}</p>
            )}
            <div className="fact-list">
              <div className="fact-row">
                <span>{claimant.role === 'Family' ? 'Contact name' : 'Receiver'}</span>
                <strong>
                  {claimant.name}
                  {isSuspended(claimant) && <span className="suspended-tag">Suspended by MealHub</span>}
                </strong>
              </div>
              {showClaimantPhone && (
                <div className="fact-row">
                  <span>Phone</span>
                  <strong>{claimant.phone}</strong>
                </div>
              )}
              <div className="fact-row">
                <span>Area</span>
                <strong>{claimant.area}</strong>
              </div>
              <div className="fact-row">
                <span>Reliability</span>
                <strong>{getReliabilityText(getReliabilityCounts(claim.receiverId, data.claims))}</strong>
              </div>
              <div className="fact-row">
                <span>Claimed</span>
                <strong>{formatDateTime(claim.createdAt)}</strong>
              </div>
              <div className="fact-row">
                <span>Claim status</span>
                <strong>{getClaimStatus(claim, listing)}</strong>
              </div>
              <div className="fact-row">
                <span>Pickup</span>
                <strong>{isVanClaim(claim) ? getVanLine(claim, listing) : 'Self-pickup'}</strong>
              </div>
            </div>
            {canFoodPartnerCancel(claim, listing) && (
              <div className="detail-approval">
                <CancelBox
                  key={claim.id}
                  claim={claim}
                  listing={listing}
                  account={account}
                  label="Cancel this Claim"
                  hint="Only if the food is no longer available, or the Receiver did not come."
                />
              </div>
            )}
            {getClaimStatus(claim, listing) === 'Pending approval' && (
              <div className="detail-approval">
                {/* key: a new Claim gets a fresh box, so a tick made for one Receiver never carries over to the next */}
                <ApprovalBox key={claim.id} claim={claim} claims={data.claims} listing={listing} account={account} hidePhone />
              </div>
            )}
          </>
        )}

        {/* A Receiver that can use the van: how will it collect (always on the page), and in which van window once the van is picked */}
        {vanPossible && !iHoldClaim && blockReason === '' && (
          <div className="collect-section">
            <h2>How will you collect?</h2>
            <label className={method === 'self' ? 'radio-card radio-card-active' : 'radio-card'}>
              <input type="radio" name="collect" checked={method === 'self'} onChange={() => setMethod('self')} />
              <span>
                <strong>Self-pickup</strong>
                <span>You collect it before {formatDateTime(listing.pickupBy)}</span>
              </span>
            </label>
            <label className={method === 'van' ? 'radio-card radio-card-active' : 'radio-card'}>
              <input type="radio" name="collect" checked={method === 'van'} onChange={() => setMethod('van')} />
              <span>
                <strong>BridgePlate van</strong>
                <span>The van brings it to you · free for you</span>
              </span>
            </label>

            {method === 'van' && (
              <div className="van-windows-box" ref={windowsRef}>
                <h2>Pick a van window</h2>
                <p className="van-window-intro">Today. Each window takes up to {getVanPlaces(data.vans)} Claims ({getActiveVans(data.vans).length} vans), first come.</p>
                <div className="van-windows">
                  {vanWindows.map((window) => {
                    const places = getVanPlacesLeft(window.start, data.claims, data.listings, data.vans)
                    const onList = data.vanWaitlist.some((entry) => entry.receiverId === account.id && sameWindow(entry, window.start))
                    const className = window.start === windowStart ? 'van-window van-window-active' : 'van-window'
                    return (
                      <button key={window.start} className={className} aria-pressed={window.start === windowStart} onClick={() => setWindowStart(window.start)}>
                        <span className="van-window-name">{window.label}</span>
                        {!places.full && <span className="van-window-note">{getRoomText(places.left)}</span>}
                        {places.full && !onList && (
                          <span className="van-window-note van-window-note-full">
                            Full<br />
                            <strong>Join waitlist</strong>
                          </span>
                        )}
                        {places.full && onList && (
                          <span className="van-window-note van-window-note-full">
                            Full<br />
                            <strong>On the waitlist</strong>
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
                {pickedWindow && pickedFull && (
                  <div className="waitlist-box">
                    <span className="waitlist-title">
                      {myEntry ? 'You are on the ' + pickedWindow.label + ' waitlist' : pickedWindow.label + ' is full'}
                    </span>
                    <span className="waitlist-text">
                      {myEntry ? 'You are ' : 'Join the waitlist and you would be '}
                      <strong>{getPlaceText(waitlistPlace)}</strong>. The waitlist is ordered by Reliability score (
                      {reliabilityPercent === null ? 'you have none yet, so new Receivers go last' : 'yours is ' + reliabilityPercent + '%'}). If room frees up, the
                      first on the list gets it and is told under the bell.
                    </span>
                  </div>
                )}
                <p className="action-hint">{foodPartner.name} confirms the van when it approves your Claim. You pay nothing for the van.</p>
              </div>
            )}
          </div>
        )}

        {/* For the Claimant with a van Claim: the window and where the van is */}
        {iHoldClaim && isVanClaim(claim) && <p className="note van-note">{getVanLine(claim, listing)}</p>}

        {/* For the Receiver or Family with an Approved Claim: cancel it in the first 5 minutes, or who to contact */}
        {iHoldClaim && getClaimStatus(claim, listing) === 'Approved' && (
          <div className="detail-approval">
            {canClaimantCancel(claim, listing) ? (
              <CancelBox key={claim.id} claim={claim} listing={listing} account={account} />
            ) : (
              <div className="row-card-sub">
                To cancel, contact {foodPartner.name} at {foodPartner.phone}.
              </div>
            )}
          </div>
        )}

        {/* For the Receiver or Family with a Claim that is Pending approval: cancel it, no reason needed */}
        {iHoldClaim && getClaimStatus(claim, listing) === 'Pending approval' && (
          <div className="detail-approval">
            <ConfirmButton
              className="small-button"
              label="Cancel Claim"
              question="Cancel this Claim? The food will become available to others."
              confirmLabel="Yes, cancel Claim"
              onConfirm={handleCancelPending}
            />
          </div>
        )}

        {/* Who cancelled the current Claim and why, for the Food Partner and for the claimant */}
        {cancelText !== '' && (isMyListing || claim.receiverId === account.id) && <p className="note">{cancelText}</p>}

        {error !== '' && <p className="error">{error}</p>}
      </div>

      {/* The bar fixed to the bottom of the screen. The Food Partner who posted the listing gets
          no bar: there is nothing to claim, and it would cover the Approve and Reject buttons.
          The Admin gets no bar either: it only looks at listings, and on the desktop layout the bar would cover the page. */}
      {!isMyListing && account.role !== 'Admin' && (
      <div className="action-bar">
        {isClaimantRole(account.role) && iHoldClaim && (
          <p className="note">You hold a Claim on this listing: {getClaimStatus(claim, listing)}.</p>
        )}
        {isClaimantRole(account.role) && !iHoldClaim && blockReason === '' && (
          <>
            <button className="main-button" onClick={handleClaim} disabled={saving || !isClaimButtonReady}>
              <span>{claimButtonText}</span>
              <span className="main-button-icon">
                <Icon name="arrow" size={20} />
              </span>
            </button>
            {method === 'van' && pickedFull ? (
              <p className="action-hint">If room frees up, MealHub makes the Claim for you. You pay nothing for the van.</p>
            ) : trusted && method !== 'van' ? (
              <p className="action-hint">You are a Trusted Receiver here, so your Claim is Approved straight away.</p>
            ) : (
              <p className="action-hint">The Food Partner has {APPROVAL_MINUTES} minutes to approve your Claim.</p>
            )}
            {account.role === 'Receiver' && !vanPossible && (
              <p className="action-hint">BridgePlate van not available for this listing: self-pickup only.</p>
            )}
          </>
        )}
        {isClaimantRole(account.role) && !iHoldClaim && blockReason !== '' && <p className="note">{blockReason}</p>}
        {!isClaimantRole(account.role) && <p className="note">Only Receivers and Families can claim.</p>}
      </div>
      )}
    </div>
  )
}

export default ListingDetail
