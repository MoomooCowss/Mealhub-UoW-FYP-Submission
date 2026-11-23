import { Link, Navigate } from 'react-router-dom'
import { getReliabilityCounts, getReliabilityPercent, getReliabilityText } from '../../data/rules'
import BackButton from '../../components/BackButton'
import ReliabilityRing from '../../components/ReliabilityRing'

// Profile page for a Receiver or a Family: the Reliability score as a ring, the counts behind it and what it means.
// It is worked out from all the Account's Claims.
function ProfileReliability({ data, account }) {
  if (account.role !== 'Receiver' && account.role !== 'Family') {
    return <Navigate to="/profile" replace />
  }

  const reliability = getReliabilityCounts(account.id, data.claims)
  const percent = getReliabilityPercent(reliability)

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Reliability score</h1>
      </div>

      <div className="ring-box">
        <ReliabilityRing reliability={reliability} />
        {percent === null && <p className="muted">New, no history yet</p>}
      </div>

      {/* each count opens History, filtered to the Claims behind it */}
      <div className="summary-tiles">
        <Link className="summary-tile summary-tile-link" to="/history?outcome=Handed over">
          <div className="summary-value">{reliability.handedOver}</div>
          <div className="summary-label">Handovers</div>
        </Link>
        <Link className="summary-tile summary-tile-link" to="/history?outcome=No-show">
          <div className="summary-value">{reliability.noShows}</div>
          <div className="summary-label">No-shows</div>
        </Link>
        <Link className="summary-tile summary-tile-link" to="/history?outcome=Late cancellation">
          <div className="summary-value">{reliability.lateCancellations}</div>
          <div className="summary-label">Late cancellations</div>
        </Link>
      </div>

      <div className="fact-list">
        <Link className="fact-row fact-row-link" to="/history?outcome=Picked up late">
          <span>Picked up late</span>
          <strong>
            {reliability.latePickups} <span className="chevron-text">{'\u203a'}</span>
          </strong>
        </Link>
      </div>
      <p className="muted">Tap a number to see those Claims in History.</p>

      <p className="note profile-message">{getReliabilityText(reliability)}</p>
    </div>
  )
}

export default ProfileReliability
