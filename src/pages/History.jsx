import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import {
  CLAIM_HISTORY_OUTCOMES,
  LISTING_HISTORY_OUTCOMES,
  filterHistory,
  formatKg,
  getClaimHistory,
  getClaimHistoryTotals,
  getHistoryMonths,
  getListingHistory,
  getListingHistoryTotals,
  isClaimantRole,
} from '../data/rules'
import { formatDay } from '../data/dates'

// The colour of an outcome pill: green for Handed over, red for No-show, grey for the others
function getPillClass(outcome) {
  if (outcome === 'Handed over') {
    return 'status-pill status-pill-green'
  }
  if (outcome === 'No-show') {
    return 'status-pill status-pill-red'
  }
  return 'status-pill status-pill-grey'
}

// Page for Receivers, Families and Food Partners: a look back at past Claims (or, for a Food Partner,
// past listings), with a period filter and outcome chips. Anyone else goes to the homepage.
function History({ data, account }) {
  // 'all' or a month such as "2026-10"
  const [period, setPeriod] = useState('all')
  // the Reliability score page links here with ?outcome=..., so the list opens already filtered
  const [searchParams] = useSearchParams()
  // 'all' or one outcome, such as "No-show"
  const [outcome, setOutcome] = useState(searchParams.get('outcome') || 'all')

  const isFoodPartner = account.role === 'Food Partner'
  if (!isFoodPartner && !isClaimantRole(account.role)) {
    return <Navigate to="/" replace />
  }

  // all the past rows of this account, and the outcome chips that go with them
  let rows
  let outcomes
  if (isFoodPartner) {
    rows = getListingHistory(account.id, data.listings, data.claims, data.handovers, data.accounts)
    outcomes = LISTING_HISTORY_OUTCOMES
  } else {
    rows = getClaimHistory(account.id, data.claims, data.listings, data.handovers, data.accounts)
    outcomes = CLAIM_HISTORY_OUTCOMES
  }
  // the tiles follow the period only, so the outcome chips never change them
  const periodRows = filterHistory(rows, period, 'all')
  const shownRows = filterHistory(rows, period, outcome)

  let tiles
  if (isFoodPartner) {
    const totals = getListingHistoryTotals(periodRows)
    tiles = [
      { label: 'Listings posted', value: totals.listings },
      { label: 'Food handed over', value: formatKg(totals.kg) + ' kg' },
      { label: 'No-shows', value: totals.noShows },
    ]
  } else {
    const totals = getClaimHistoryTotals(periodRows)
    tiles = [
      { label: 'Handovers', value: totals.handovers },
      { label: 'Food received', value: formatKg(totals.kg) + ' kg' },
      { label: 'No-shows', value: totals.noShows },
    ]
  }

  let emptyLine = 'Your past Claims will appear here once they are Handed over, cancelled, rejected or timed out.'
  if (isFoodPartner) {
    emptyLine = 'Your listings will appear here once they are handed over, expired or taken down.'
  }

  return (
    <div className="page">
      <h1>History</h1>

      <select className="impact-select" aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)}>
        {getHistoryMonths(rows).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <div className="summary-tiles">
        {tiles.map((tile) => (
          <div key={tile.label} className="summary-tile">
            <div className="summary-value">{tile.value}</div>
            <div className="summary-label">{tile.label}</div>
          </div>
        ))}
      </div>

      <div className="history-chips">
        {['all', ...outcomes].map((name) => (
          <button
            key={name}
            className={name === outcome ? 'small-button small-button-solid' : 'small-button'}
            onClick={() => setOutcome(name)}
          >
            {name === 'all' ? 'All' : name}
          </button>
        ))}
      </div>

      {shownRows.length === 0 && (
        <div className="empty">
          <p>Nothing here yet</p>
          <p className="muted">{emptyLine}</p>
        </div>
      )}

      {shownRows.map((row) => {
        // who the food came from (a Receiver or Family) or who collected it (a Food Partner)
        let sub = row.foodPartnerName
        if (isFoodPartner) {
          sub = ''
        }
        if (row.outletName !== '') {
          sub = sub + (sub !== '' ? ' · ' : '') + row.outletName
        }
        let who = ''
        if (isFoodPartner && row.collectedBy !== '') {
          who = row.outcome === 'No-show' ? 'No-show: ' + row.collectedBy : 'Collected by ' + row.collectedBy
        }
        return (
          <Link key={row.id} to={row.link} className="row-card history-row">
            <div className="history-top">
              <div className="row-card-title">{row.itemName}</div>
              <div className="row-card-sub history-date">{formatDay(row.date)}</div>
            </div>
            {sub !== '' && <div className="row-card-sub">{sub}</div>}
            {who !== '' && <div className="row-card-sub">{who}</div>}
            <div className="history-bottom">
              <span className={getPillClass(row.outcome)}>{row.outcome}</span>
              {row.late === true && <span className="row-card-sub">late</span>}
              {row.latePickup === true && <span className="row-card-sub">picked up late</span>}
              {row.byVan === true && <span className="row-card-sub">by van</span>}
              {row.outcome === 'Handed over' && <span className="history-kg">{formatKg(row.kg)} kg</span>}
              {isFoodPartner && row.outcome !== 'Handed over' && row.kg > 0 && (
                <span className="history-kg">{formatKg(row.kg)} kg</span>
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

export default History
