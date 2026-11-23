import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { getAccount } from '../data/store'
import {
  formatCo2e,
  formatKg,
  getCountedHandovers,
  getImpactTotals,
  getMonthOptions,
  getMonthlyKg,
  getNextBadgeText,
  getNoShowClaims,
  getPartnerBadge,
  getReceiversServed,
  getSharedWithText,
  isInPeriod,
} from '../data/rules'
import { formatDate, formatDateTime, toDateText } from '../data/dates'
import BackButton from '../components/BackButton'
import BadgeMedal from '../components/BadgeMedal'

// How many Handover log rows show before "See all"
const LOG_ROWS = 3

// The tallest bar of the chart, in px
const CHART_HEIGHT = 110

// Food Partner page: the Impact dashboard. It shows the Food diverted, Handovers, Estimated CO2e and
// Receivers served for a month or all time, a chart of the last 6 months, the Partner badge with the
// Impact certificate button, and the Handover log behind the numbers.
// Everything is worked out from the Handover records, so the totals always match the log.
function Impact({ data, account }) {
  const navigate = useNavigate()
  const now = new Date()
  const records = getCountedHandovers(account.id, data.handovers, data.claims)
  const monthOptions = getMonthOptions(records, now)
  // the filter starts on the current month, which is the second choice after All time
  const [period, setPeriod] = useState(monthOptions[1].value)
  // true after "See all" is pressed
  const [showAll, setShowAll] = useState(false)

  if (account.role !== 'Food Partner') {
    return <Navigate to="/" replace />
  }

  // the tiles and the log follow the filter; the chart and the badge never do
  const periodRecords = records.filter((record) => isInPeriod(record.handedOverAt, period))
  const periodTotals = getImpactTotals(periodRecords)
  const allTimeKg = getImpactTotals(records).kg
  const badge = getPartnerBadge(allTimeKg)
  const nextBadgeText = getNextBadgeText(allTimeKg)
  // with no badge yet the medal already says "Bronze at 10 kg", so the text says how far it is
  let certificateText = nextBadgeText
  if (badge !== '') {
    certificateText = badge + ' Partner'
    if (nextBadgeText !== '') {
      certificateText = certificateText + ' · ' + nextBadgeText
    }
  }

  const months = getMonthlyKg(records, now, 6)
  let mostKg = 0
  months.forEach((month) => {
    if (month.kg > mostKg) {
      mostKg = month.kg
    }
  })

  // The log rows: the verified Handovers, and the No-shows (which are not counted) of the same period.
  // The Food Partner sees a Family's name here; the Impact certificate never shows it.
  const rows = periodRecords.map((record) => ({
    id: record.id,
    link: '/handover-record/' + record.id,
    title: record.itemName + ' · ' + record.quantity,
    sub: record.receiverName + ' · ' + formatDateTime(record.handedOverAt),
    status: '✓ Verified',
    time: record.handedOverAt,
  }))
  getNoShowClaims(account.id, data.claims, data.listings).forEach((claim) => {
    const listing = data.listings.find((entry) => entry.id === claim.listingId)
    if (isInPeriod(claim.decidedAt, period)) {
      rows.push({
        id: claim.id,
        link: '',
        title: listing.itemName + ' · ' + listing.quantity,
        sub: getAccount(claim.receiverId).name + ' · ' + formatDate(toDateText(new Date(claim.decidedAt))),
        status: 'No-show · not counted',
        time: claim.decidedAt,
      })
    }
  })
  // newest first
  rows.sort((a, b) => new Date(b.time) - new Date(a.time))
  let shownRows = rows
  if (!showAll) {
    shownRows = rows.slice(0, LOG_ROWS)
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <div>
          <h1>Impact dashboard</h1>
          <p className="muted impact-subtitle">{account.name} · counts QR-verified Handovers only</p>
        </div>
      </div>

      <select className="impact-select" aria-label="Period" value={period} onChange={(e) => {
          setPeriod(e.target.value)
          setShowAll(false)
        }}>
        {monthOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <div className="impact-tiles">
        <div className="impact-tile">
          <div className="impact-tile-label">Food diverted</div>
          <div className="impact-tile-value">{formatKg(periodTotals.kg)} kg</div>
          <div className="impact-tile-sub">verified Handovers</div>
        </div>
        <div className="impact-tile">
          <div className="impact-tile-label">Verified Handovers</div>
          <div className="impact-tile-value">{periodTotals.handovers}</div>
          <div className="impact-tile-sub">QR-verified</div>
        </div>
        <div className="impact-tile">
          <div className="impact-tile-label">CO₂e avoided</div>
          <div className="impact-tile-value">~{formatCo2e(periodTotals.co2e)} kg</div>
          <div className="impact-tile-sub">estimate · US EPA WARM</div>
        </div>
        <div className="impact-tile">
          <div className="impact-tile-label">Receivers served</div>
          <div className="impact-tile-value">{getReceiversServed(periodRecords)}</div>
          <div className="impact-tile-sub">{getSharedWithText(periodRecords) || 'none yet'}</div>
        </div>
      </div>

      <h2>Food diverted per month (kg)</h2>
      <div className="impact-chart">
        {months.map((month) => {
          let height = 4
          if (mostKg > 0 && month.kg > 0) {
            height = Math.max(4, Math.round((month.kg / mostKg) * CHART_HEIGHT))
          }
          // the bar of the picked month is navy; with All time picked, every bar counts, so all are navy
          let barClass = 'impact-bar'
          if (period === 'all' || period === month.key) {
            barClass = 'impact-bar impact-bar-picked'
          }
          const bar = (
            <>
              <div className="impact-bar-kg">{formatKg(month.kg)}</div>
              <div className={barClass} style={{ height: height }}></div>
              <div className="impact-bar-month">{month.label}</div>
            </>
          )
          // a bar is a button that picks its month, but only when that month is one of the filter's choices
          // (months before the first Handover are not)
          if (!monthOptions.some((option) => option.value === month.key)) {
            return (
              <div key={month.key} className="impact-bar-column">
                {bar}
              </div>
            )
          }
          return (
            <button
              key={month.key}
              className="impact-bar-column impact-bar-button"
              aria-label={'Show ' + month.label}
              onClick={() => {
                setPeriod(month.key)
                setShowAll(false)
              }}
            >
              {bar}
            </button>
          )
        })}
      </div>

      <div className="impact-certificate">
        <BadgeMedal level={badge} size={64} />
        <div className="impact-certificate-text">
          <div className="row-card-title">Impact certificate</div>
          <div className="row-card-sub">{certificateText}</div>
        </div>
      </div>
      <button
        className="main-button main-button-plain impact-certificate-button"
        disabled={records.length === 0}
        onClick={() => navigate('/impact/certificate')}
      >
        Download certificate
      </button>
      {records.length === 0 && <p className="action-hint">Available after your first verified Handover</p>}

      {/* the analytics show everything posted, not only what was handed over */}
      <Link to="/analytics" className="row-card impact-analytics-link">
        <div className="row-card-text">
          <div className="row-card-title">Listing analytics</div>
          <div className="row-card-sub">What you post and what is left over, by item, weekday and outlet</div>
        </div>
      </Link>

      <h2>Handover log</h2>
      {rows.length === 0 && <p className="empty">No Handovers in this period.</p>}
      {shownRows.map((row) => {
        const text = (
          <>
            <div className="row-card-text">
              <div className="row-card-title">{row.title}</div>
              <div className="row-card-sub">{row.sub}</div>
            </div>
            <div className={row.link === '' ? 'impact-status impact-status-miss' : 'impact-status'}>{row.status}</div>
          </>
        )
        // a No-show has no Handover record, so its row is not a link
        if (row.link === '') {
          return (
            <div key={row.id} className="row-card">
              {text}
            </div>
          )
        }
        return (
          <Link key={row.id} to={row.link} className="row-card">
            {text}
          </Link>
        )
      })}
      {!showAll && rows.length > LOG_ROWS && (
        <button className="main-button main-button-plain" onClick={() => setShowAll(true)}>
          See all ({rows.length - LOG_ROWS} more)
        </button>
      )}
    </div>
  )
}

export default Impact
