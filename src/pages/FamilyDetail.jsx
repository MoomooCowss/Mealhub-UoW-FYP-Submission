import { Navigate, useParams } from 'react-router-dom'
import { formatDay } from '../data/dates'
import {
  canViewFamily,
  getInitials,
  getReliabilityCounts,
  getReliabilityText,
  getRecentHandovers,
  isActiveClaim,
} from '../data/rules'
import BackButton from '../components/BackButton'
import ReliabilityRing from '../components/ReliabilityRing'

// How many of the Family's latest Handovers are listed
const RECENT_HANDOVERS = 5

// The page of one Family, for the Receiver that vouched for it and for the Admin. Anyone else goes to the homepage.
// It never shows the Family's phone number: a Food Partner only sees it once a Claim is Approved.
function FamilyDetail({ data, account }) {
  const { id } = useParams()
  const family = data.accounts.find((entry) => entry.id === id)

  // a wrong id, a Receiver that did not vouch for this Family, a Food Partner or a Family
  if (!canViewFamily(account, family)) {
    return <Navigate to="/" replace />
  }

  const voucher = data.accounts.find((entry) => entry.id === family.vouchedById)
  const reliability = getReliabilityCounts(family.id, data.claims)
  const recent = getRecentHandovers(family.id, data.handovers, data.claims, RECENT_HANDOVERS)
  // the Family's Claims that are Pending approval or Approved right now
  const activeClaims = data.claims.filter((claim) => {
    const listing = data.listings.find((entry) => entry.id === claim.listingId)
    return claim.receiverId === family.id && isActiveClaim(claim, listing)
  })

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Family</h1>
      </div>

      <div className="profile-card">
        <div className="profile-photo">{getInitials(family.name)}</div>
        <div className="profile-card-text">
          <div className="profile-name">{family.name}</div>
          <p className="muted">Family</p>
          <p className="muted">{family.area}</p>
        </div>
      </div>

      <div className="fact-list">
        <div className="fact-row">
          <span>Vouched for by</span>
          <strong>{voucher ? voucher.name : 'Unknown account'}</strong>
        </div>
        <div className="fact-row">
          <span>Family code</span>
          <strong className="family-code">{family.familyCode || '—'}</strong>
        </div>
        <div className="fact-row">
          <span>Joined</span>
          <strong>{family.createdAt ? formatDay(family.createdAt) : '—'}</strong>
        </div>
        <div className="fact-row">
          <span>Active Claims</span>
          <strong>{activeClaims.length}</strong>
        </div>
      </div>

      <h2>Reliability score</h2>
      <div className="ring-box">
        <ReliabilityRing reliability={reliability} small />
        <p className="muted">{getReliabilityText(reliability)}</p>
      </div>
      <div className="summary-tiles">
        <div className="summary-tile">
          <div className="summary-value">{reliability.handedOver}</div>
          <div className="summary-label">Handovers</div>
        </div>
        <div className="summary-tile">
          <div className="summary-value">{reliability.noShows}</div>
          <div className="summary-label">No-shows</div>
        </div>
        <div className="summary-tile">
          <div className="summary-value">{reliability.lateCancellations}</div>
          <div className="summary-label">Late cancellations</div>
        </div>
      </div>

      <h2>Recent Handovers</h2>
      {recent.length === 0 && <p className="note profile-message">No Handovers yet.</p>}
      {recent.length > 0 && (
        <div className="fact-list">
          {recent.map((record) => (
            <div key={record.id} className="fact-row">
              <span>
                <strong className="handover-item">{record.itemName}</strong>
                <span className="handover-sub">{record.foodPartnerName}</span>
              </span>
              <strong>{formatDay(record.handedOverAt)}</strong>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default FamilyDetail
