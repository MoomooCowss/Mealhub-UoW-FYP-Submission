import { Link } from 'react-router-dom'
import { formatRunDay } from '../data/dates'
import { getDriverRuns, getRunProgress, getRunStops } from '../data/rules'
import RunStops from '../components/RunStops'

// The Van Driver's home page, "Today's runs": the van's Claims of today, one run for each van window,
// the windows that have not ended first. Each run lists its stops, pickups first and then drop-offs.
// A pickup stop opens its QR (shown to the Food Partner); the Next drop-off opens the scanner for the Receiver's QR.
function Runs({ data, account }) {
  const runs = getDriverRuns(account.vanNumber, data.claims, data.listings, new Date())

  // The link or button of one stop: pickups show their QR, and the Next drop-off scans the Receiver's QR
  function renderAction(stop) {
    if (stop.kind === 'pickup' && (stop.state === 'next' || stop.state === 'waiting')) {
      return (
        <Link to={'/runs/pickup/' + stop.claimId} className="small-button stop-action">
          Show pickup QR
        </Link>
      )
    }
    if (stop.kind === 'dropoff' && stop.state === 'next') {
      return (
        <Link to={'/runs/dropoff/' + stop.claimId} className="small-button small-button-solid stop-action">
          Scan Receiver's QR
        </Link>
      )
    }
    return null
  }

  return (
    <div className="page">
      {account.vanNumber && <span className="van-pill">Van {account.vanNumber}</span>}
      <h1 className="runs-title">Today's runs</h1>

      {!account.vanNumber && <p className="empty">You have no van yet. The Admin will give you one.</p>}
      {account.vanNumber && runs.length === 0 && <p className="empty">No runs today. The Admin gives your van its Claims.</p>}

      {runs.map((run) => {
        const stops = getRunStops(account.vanNumber, run.start, data.claims, data.listings, data.accounts)
        const progress = getRunProgress(stops)
        let subtitle = formatRunDay(run.start) + ' · ' + run.label + ' run · ' + progress.done + ' of ' + progress.total + ' stops done'
        if (run.ended) {
          subtitle = subtitle + ' · window ended'
        }
        return (
          <div key={run.start}>
            <p className="muted run-subtitle">{subtitle}</p>
            <RunStops stops={stops} renderAction={renderAction} />
          </div>
        )
      })}
    </div>
  )
}

export default Runs
