import { Link } from 'react-router-dom'
import { getAccount } from '../data/store'
import {
  formatCo2e,
  formatKg,
  getClaimsWaiting,
  getCountedHandovers,
  getFoodPartnerStatusText,
  getGreeting,
  getHomeNotice,
  getListingPillText,
  getListingStatus,
  getMinutesLeft,
  getMonthTotals,
  getStatusMeaning,
  getTodaysListings,
  isVanClaim,
} from '../data/rules'
import { formatPickupTime } from '../data/dates'
import Icon from '../components/Icon'
import ListingPhoto from '../components/ListingPhoto'
import UpdatesStrip from '../components/UpdatesStrip'

// The most listings "Today's listings" shows; the rest are on My Listings
const TODAY_ROWS = 5

// The home of a Food Partner: what to do now. The Claims waiting for an answer, the announcement strip,
// the Create Listing button, this month's impact and today's open listings.
// A Food Partner cannot claim food, so there is no search or Discover feed here.
function FoodPartnerHome({ data, account }) {
  const now = new Date()
  const homeNotice = getHomeNotice(account, now)
  const waiting = getClaimsWaiting(data.claims, data.listings, account.id)
  const records = getCountedHandovers(account.id, data.handovers, data.claims)
  const month = getMonthTotals(records, now)
  const todays = getTodaysListings(data.listings, data.claims, account.id, now)

  return (
    <div className="page">
      <p className="home-greeting">{getGreeting(now)}</p>
      <h1>{account.name}</h1>

      {/* Waiting, Verified or Rejected (for 24 hours) and Suspended: the Account's Verification and Suspension */}
      {homeNotice !== '' && <p className="note home-notice">{homeNotice}</p>}

      {/* only while a Claim waits; the oldest is first, and it is the one that runs out of time first */}
      {waiting.length > 0 && (
        <Link to="/claims-waiting" className="waiting-banner">
          <span className="waiting-banner-count">{waiting.length}</span>
          <span className="waiting-banner-text">
            <span className="waiting-banner-title">{waiting.length === 1 ? 'Claim waiting for you' : 'Claims waiting for you'}</span>
            <span className="waiting-banner-sub">The oldest has {getMinutesLeft(waiting[0].claim, waiting[0].listing)} min left to answer</span>
          </span>
          <Icon name="next" size={18} />
        </Link>
      )}

      <UpdatesStrip account={account} />

      <Link to="/create-listing" className="main-button main-button-plain home-create">
        <Icon name="plus" size={22} />
        Create Listing
      </Link>

      <Link to="/impact" className="home-impact">
        <span className="home-impact-head">
          <strong>Your impact this month</strong>
          <span className="muted-text">Dashboard ›</span>
        </span>
        <span className="home-impact-numbers">
          <span>
            <span className="home-impact-value">{formatKg(month.kg)} kg</span>
            <span className="home-impact-label">food diverted</span>
          </span>
          <span>
            <span className="home-impact-value">{month.handovers}</span>
            <span className="home-impact-label">{month.handovers === 1 ? 'handover' : 'handovers'}</span>
          </span>
          <span>
            <span className="home-impact-value">~{formatCo2e(month.co2e)} kg</span>
            <span className="home-impact-label">CO₂e avoided (est.)</span>
          </span>
        </span>
      </Link>

      <div className="home-section-head">
        <h2>Today's listings</h2>
        <Link to="/my-listings" className="home-section-link">
          My Listings
        </Link>
      </div>
      {todays.length === 0 && <p className="empty">No open listings today. Tap Create Listing to post one.</p>}
      {todays.length > 0 && (
        <div className="today-list">
          {todays.slice(0, TODAY_ROWS).map((listing) => {
            const claim = data.claims.find((entry) => entry.id === listing.claimId)
            const status = getListingStatus(listing, claim)
            const isVan = Boolean(claim) && isVanClaim(claim)
            // an Approved self-pickup listing has the Receiver coming: Scan QR takes the place of the status pill
            const showScan = status === 'Claimed' && !isVan
            let line = listing.quantity + ' · pickup by ' + formatPickupTime(listing.pickupBy)
            if (status === 'Claim pending') {
              line = 'Claim waiting · ' + getMinutesLeft(claim, listing, now) + ' min left'
            } else if (status === 'Claimed' && isVan) {
              line = getFoodPartnerStatusText(status, claim)
            } else if (status === 'Claimed') {
              line = 'Approved · ' + getAccount(claim.receiverId).name
            }
            return (
              <div key={listing.id} className="today-row">
                <Link to={status === 'Claim pending' ? '/claims-waiting' : '/listing/' + listing.id} className="today-link">
                  <ListingPhoto listing={listing} className="photo-small" />
                  <span className="today-text">
                    <span className="today-name">{listing.itemName}</span>
                    <span className="today-line">{line}</span>
                  </span>
                  {!showScan && <span className={'badge badge-' + getStatusMeaning(status, isVan)}>{getListingPillText(status, claim)}</span>}
                </Link>
                {showScan && (
                  <Link to="/scan" className="small-button small-button-solid">
                    Scan QR
                  </Link>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default FoodPartnerHome
