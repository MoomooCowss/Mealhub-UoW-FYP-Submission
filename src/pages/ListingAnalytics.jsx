import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  ANALYTICS_PERIODS,
  formatKg,
  getOutlets,
  getSurplusByItem,
  getSurplusByOutlet,
  getSurplusByWeekday,
  getSurplusInsight,
  getSurplusListings,
  getSurplusTotals,
} from '../data/rules'
import BackButton from '../components/BackButton'

// How many item rows show before "See all"
const ITEM_ROWS = 5

// The small text under a bar, such as "3 listings · 4.5 kg"
function getRowText(row) {
  let listingWord = ' listings'
  if (row.count === 1) {
    listingWord = ' listing'
  }
  return row.count + listingWord + ' · ' + formatKg(row.kg) + ' kg'
}

// One section of rows: a heading, and for each row its label, a bar and a small text.
// The bar is as long as the row's kg compared with the biggest row of the section.
// It has three parts: Handed over (strongest colour), Not collected, and what is still open (lightest).
function BarSection({ title, rows, children }) {
  let mostKg = 0
  rows.forEach((row) => {
    if (row.kg > mostKg) {
      mostKg = row.kg
    }
  })
  return (
    <>
      <h2>{title}</h2>
      <div className="analytics-card">
        {children}
        {rows.map((row) => {
          // each part of the bar as a share of the biggest row (0 when the whole section has no kg)
          let handedPercent = 0
          let notCollectedPercent = 0
          let openPercent = 0
          if (mostKg > 0) {
            handedPercent = (row.handedOverKg / mostKg) * 100
            notCollectedPercent = (row.notCollectedKg / mostKg) * 100
            openPercent = (Math.max(0, row.kg - row.handedOverKg - row.notCollectedKg) / mostKg) * 100
          }
          return (
            <div key={row.key} className="analytics-row">
              <div className="analytics-label">{row.label}</div>
              <div className="analytics-track">
                <div className="analytics-seg analytics-handed" style={{ width: handedPercent + '%' }}></div>
                <div className="analytics-seg analytics-not-collected" style={{ width: notCollectedPercent + '%' }}></div>
                <div className="analytics-seg analytics-open" style={{ width: openPercent + '%' }}></div>
              </div>
              <div className="analytics-sub">{getRowText(row)}</div>
            </div>
          )
        })}
      </div>
    </>
  )
}

// Food Partner page: Listing analytics. It shows what the Food Partner posted in a period (Handed over,
// Not collected or still open) by item, by weekday and by outlet, to spot what they often have left over.
// Everything is worked out from the listings and Claims, so nothing is saved for it.
function ListingAnalytics({ data, account }) {
  const navigate = useNavigate()
  // the period starts on the last 3 months
  const [period, setPeriod] = useState('3m')
  // true after "See all" is pressed
  const [showAllItems, setShowAllItems] = useState(false)

  if (account.role !== 'Food Partner') {
    return <Navigate to="/" replace />
  }

  const listings = getSurplusListings(account.id, data.listings, period, new Date())
  const totals = getSurplusTotals(listings, data.claims)
  const insight = getSurplusInsight(listings, data.claims)
  const itemRows = getSurplusByItem(listings, data.claims)
  const weekdayRows = getSurplusByWeekday(listings, data.claims)
  const outletRows = getSurplusByOutlet(listings, data.claims, account)

  let shownItemRows = itemRows
  if (!showAllItems) {
    shownItemRows = itemRows.slice(0, ITEM_ROWS)
  }
  // the outlet section is only useful with more than one outlet (or more than one in the data)
  const showOutlets = getOutlets(account).length >= 2 || outletRows.length >= 2

  let handedOverText = '–'
  if (totals.handedOverPercent !== null) {
    handedOverText = totals.handedOverPercent + '%'
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <div>
          <h1>Listing analytics</h1>
          <p className="muted impact-subtitle">Everything you posted, to spot what you often have left over.</p>
        </div>
      </div>

      <div className="button-pair analytics-periods">
        {ANALYTICS_PERIODS.map((option) => (
          <button
            key={option.value}
            className={option.value === period ? 'small-button small-button-solid' : 'small-button'}
            onClick={() => {
              setPeriod(option.value)
              setShowAllItems(false)
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {listings.length === 0 ? (
        <>
          <p className="empty">You have not posted any listings in this period.</p>
          <button className="main-button main-button-plain" onClick={() => navigate('/create-listing')}>
            Create Listing
          </button>
        </>
      ) : (
        <>
          <p className="note analytics-insight">{insight}</p>

          <div className="impact-tiles">
            <div className="impact-tile">
              <div className="impact-tile-label">Surplus posted</div>
              <div className="impact-tile-value">{formatKg(totals.kg)} kg</div>
              <div className="impact-tile-sub">all your listings</div>
            </div>
            <div className="impact-tile">
              <div className="impact-tile-label">Listings</div>
              <div className="impact-tile-value">{totals.count}</div>
              <div className="impact-tile-sub">posted</div>
            </div>
            <div className="impact-tile">
              <div className="impact-tile-label">Handed over</div>
              <div className="impact-tile-value">{handedOverText}</div>
              <div className="impact-tile-sub">of food with a known outcome</div>
            </div>
            <div className="impact-tile">
              <div className="impact-tile-label">Not collected</div>
              <div className="impact-tile-value">{formatKg(totals.notCollectedKg)} kg</div>
              <div className="impact-tile-sub">expired with no Handover</div>
            </div>
          </div>

          <BarSection title="By item" rows={shownItemRows}>
            <div className="analytics-legend">
              <span className="analytics-legend-item">
                <span className="analytics-swatch analytics-handed"></span>Handed over
              </span>
              <span className="analytics-legend-item">
                <span className="analytics-swatch analytics-not-collected"></span>Not collected
              </span>
              <span className="analytics-legend-item">
                <span className="analytics-swatch analytics-open"></span>Still open
              </span>
            </div>
          </BarSection>
          {itemRows.length > ITEM_ROWS && (
            <button className="main-button main-button-plain" onClick={() => setShowAllItems(!showAllItems)}>
              {showAllItems ? 'Show top ' + ITEM_ROWS : 'See all (' + (itemRows.length - ITEM_ROWS) + ' more)'}
            </button>
          )}

          <BarSection title="By weekday" rows={weekdayRows} />

          {showOutlets && <BarSection title="By outlet" rows={outletRows} />}
        </>
      )}
    </div>
  )
}

export default ListingAnalytics
