import { Link, Navigate } from 'react-router-dom'
import { getAccount } from '../data/store'
import {
  getAnswerPercent,
  getClaimsWaiting,
  getInitials,
  getMinutesLeft,
  getReliabilityCounts,
  getReliabilityPillMeaning,
  getReliabilityPillText,
  getWaitingForPickup,
  isSuspended,
  isVanClaim,
} from '../data/rules'
import { formatPickupTime } from '../data/dates'
import ApprovalBox from '../components/ApprovalBox'
import BackButton from '../components/BackButton'
import ListingPhoto from '../components/ListingPhoto'

// Food Partner page: every Claim that waits for this Food Partner in one place, the oldest first, with the Approve and Reject box.
// Under it, the Approved self-pickup Claims that are waiting for the Receiver to come, with a Scan QR button.
// A van Claim that waits for the van is not listed there: the van driver scans it.
function ClaimsWaiting({ data, account }) {
  if (account.role !== 'Food Partner') {
    return <Navigate to="/" replace />
  }

  const settings = data.settings.find((entry) => entry.id === account.id)
  let trustedCount = 0
  if (settings && settings.trustedReceiverIds) {
    trustedCount = settings.trustedReceiverIds.length
  }
  const waiting = getClaimsWaiting(data.claims, data.listings, account.id)
  const pickups = getWaitingForPickup(data.claims, data.listings, account.id)

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Claims waiting</h1>
      </div>

      <Link to="/trusted-receivers" className="waiting-trusted">
        <span>
          <strong>Trusted Receivers</strong>
          <span className="row-card-sub">{trustedCount} on your list · their Claims are Approved straight away</span>
        </span>
        <span className="waiting-manage">Manage ›</span>
      </Link>

      <h2>Needs your answer ({waiting.length})</h2>
      {waiting.length === 0 && <p className="empty">No Claims are waiting for your answer.</p>}
      {waiting.map(({ claim, listing }) => {
        const claimant = getAccount(claim.receiverId)
        const counts = getReliabilityCounts(claim.receiverId, data.claims)
        const isVan = isVanClaim(claim)
        return (
          <div key={claim.id} className="waiting-card">
            <div className="waiting-who">
              <span className="waiting-avatar">{getInitials(claimant.name)}</span>
              <span>
                <span className="waiting-name">
                  {claimant.name}
                  {isSuspended(claimant) && <span className="suspended-tag">Suspended by MealHub</span>}
                </span>
                <span className={'badge badge-' + getReliabilityPillMeaning(counts)}>{getReliabilityPillText(counts)}</span>
              </span>
            </div>
            {claimant.role === 'Family' && (
              <div className="row-card-sub">Family · vouched for by {getAccount(claimant.vouchedById).name}</div>
            )}
            <Link to={'/listing/' + listing.id} className="waiting-item">
              {listing.itemName} · {listing.quantity} · {isVan ? 'BridgePlate van' : 'self-pickup by ' + formatPickupTime(listing.pickupBy)}
            </Link>
            <div>
              <div className="answer-text">
                <span>Answer within</span>
                <strong>{getMinutesLeft(claim, listing)} min</strong>
              </div>
              <div className="answer-bar">
                <div className="answer-bar-fill" style={{ width: getAnswerPercent(claim, listing) + '%' }}></div>
              </div>
            </div>
            {/* key: a new Claim gets a fresh box, so a tick made for one Receiver never carries over to the next */}
            <ApprovalBox key={claim.id} claim={claim} claims={data.claims} listing={listing} account={account} compact />
          </div>
        )
      })}

      <h2>Waiting for pickup ({pickups.length})</h2>
      {pickups.length === 0 && <p className="empty">Nothing is waiting for pickup.</p>}
      {pickups.map(({ claim, listing }) => (
        <div key={claim.id} className="row-card waiting-pickup">
          <Link to={'/listing/' + listing.id} className="row-card-link">
            <ListingPhoto listing={listing} className="photo-small" />
            <div className="row-card-text">
              <div className="row-card-title">{listing.itemName}</div>
              <div className="row-card-sub">
                {getAccount(claim.receiverId).name} · by {formatPickupTime(listing.pickupBy)}
              </div>
            </div>
          </Link>
          <Link to="/scan" className="small-button small-button-solid">
            Scan QR
          </Link>
        </div>
      ))}
    </div>
  )
}

export default ClaimsWaiting
