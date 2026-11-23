import { Link, useNavigate } from 'react-router-dom'
import {
  formatCo2e,
  formatKg,
  getAdminCounts,
  getAdminStats,
  getMonthlyKg,
  getWaitingAccounts,
} from '../data/rules'
import useWideScreen from '../data/useWideScreen'
import Icon from '../components/Icon'
import { getRegisteredText, getRoleText } from './admin/AdminVerification'

// The tallest bar of the chart, in px (the same as the Impact dashboard)
const CHART_HEIGHT = 110

// One alert tile: the big number, its label, and a tap that opens its detail page.
// Only a tile that needs the Admin's action (alert) is amber.
function AlertTile({ count, label, to, alert }) {
  const navigate = useNavigate()
  return (
    <button className={alert ? 'stat-tile stat-tile-alert' : 'stat-tile'} onClick={() => navigate(to)}>
      <span className="stat-tile-value">{count}</span>
      <span className="stat-tile-label">{label}</span>
    </button>
  )
}

// One alert tile on a wide screen: the big number on the left, the label and what to do on the right.
// The whole tile is a link to the detail page. While the count is above 0 it takes the colours of its meaning
// ('system', 'stop', 'attention' or 'van'); at 0 it stays plain white. icon is the icon in its square.
function DesktopAlertTile({ count, label, action, to, meaning, icon }) {
  const className = count > 0 ? 'admin-alert admin-alert-' + meaning : 'admin-alert'
  return (
    <Link to={to} className={className}>
      <span className="admin-alert-icon">
        <Icon name={icon} size={22} />
      </span>
      <span className="admin-alert-value">{count}</span>
      <span>
        <span className="admin-alert-label">{label}</span>
        <span className="admin-alert-action">{action}</span>
      </span>
    </Link>
  )
}

// The bar chart of the last 6 months. On a wide screen (highlightCurrent) the current month, the last bar, is amber.
function MonthChart({ months, mostKg, highlightCurrent }) {
  return (
    <div className="impact-chart">
      {months.map((month, index) => {
        let height = 4
        if (mostKg > 0 && month.kg > 0) {
          height = Math.max(4, Math.round((month.kg / mostKg) * CHART_HEIGHT))
        }
        const isCurrent = highlightCurrent && index === months.length - 1
        return (
          <div key={month.key} className="impact-bar-column">
            <div className="impact-bar-kg">{formatKg(month.kg)}</div>
            <div className={isCurrent ? 'impact-bar impact-bar-current' : 'impact-bar impact-bar-picked'} style={{ height: height }}></div>
            <div className="impact-bar-month">{month.label}</div>
          </div>
        )
      })}
    </div>
  )
}

// One plain number of the platform summary: never coloured.
// With a "to" it is a link to that page, and it is amber while alert is true.
function GlanceTile({ value, label, to, alert }) {
  if (to) {
    return (
      <Link to={to} className={alert ? 'glance-tile glance-tile-link glance-tile-alert' : 'glance-tile glance-tile-link'}>
        <span className="glance-tile-value">{value}</span>
        <span className="glance-tile-label">{label} ›</span>
      </Link>
    )
  }
  return (
    <div className="glance-tile">
      <span className="glance-tile-value">{value}</span>
      <span className="glance-tile-label">{label}</span>
    </div>
  )
}

// One link to a detail page, with an icon and its count
function ManageLink({ to, icon, label, count }) {
  return (
    <Link to={to} className="row-card manage-card">
      <span className="manage-icon">
        <Icon name={icon} />
      </span>
      <div className="row-card-text">
        <div className="row-card-title">{label}</div>
      </div>
      {count !== '' && <span className="count-pill">{count}</span>}
      <Icon name="next" size={18} />
    </Link>
  )
}

// The Admin overview: what needs attention, the platform numbers, a chart, and links to the five detail pages.
function Admin({ data, account }) {
  const wide = useWideScreen()

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const counts = getAdminCounts(data)
  // Receivers and Food Partners waiting for verification: the same number as the Verification page
  const waitingCount = getWaitingAccounts(data.accounts).length

  const stats = getAdminStats(data)
  const months = getMonthlyKg(stats.records, new Date(), 6)
  let mostKg = 0
  months.forEach((month) => {
    if (month.kg > mostKg) {
      mostKg = month.kg
    }
  })

  // on a wide screen: the desktop overview
  if (wide) {
    // the first 5 Accounts waiting for verification
    const waiting = getWaitingAccounts(data.accounts).slice(0, 5)
    const today = new Date().toLocaleDateString('en-MY', { day: 'numeric', month: 'long', year: 'numeric' })

    return (
      <div className="page admin-desktop-page">
        <div className="admin-title-row">
          <div>
            <h1>Overview</h1>
            <p className="muted">
              MealHub does not certify food as safe. Verification checks who an organisation is, not its food.
            </p>
          </div>
          <div className="admin-date">{today}</div>
        </div>

        <h2>Needs attention</h2>
        <div className="admin-alert-row">
          <DesktopAlertTile count={counts.waiting} label="Verification waiting" action="Review queue" to="/admin/verification" meaning="system" icon="shield" />
          <DesktopAlertTile count={counts.openReports} label="Open problem reports" action="Review reports" to="/admin/reports" meaning="stop" icon="announcement" />
          <DesktopAlertTile count={counts.flagged} label="Flagged Expiry Date" action="Review flagged dates" to="/admin/flagged" meaning="attention" icon="flag" />
          <DesktopAlertTile count={counts.vansNeeded} label="Van Claims need a van" action="Open Van requests" to="/admin/van-requests" meaning="van" icon="truck" />
        </div>

        <h2>Platform at a glance</h2>
        <div className="admin-glance-grid">
          <GlanceTile value={stats.foodPartners} label="Food Partners" />
          <GlanceTile value={stats.receivers} label="Receivers" />
          <GlanceTile value={stats.families} label="Families" />
          <GlanceTile value={stats.liveListings} label="Live listings" />
          <GlanceTile value={waitingCount} label="Waiting for verification" to="/admin/verification" alert={waitingCount > 0} />
          <GlanceTile value={stats.handovers} label="Handovers" />
          <GlanceTile value={formatKg(stats.kg) + ' kg'} label="Food diverted" />
          <GlanceTile value={'~' + formatCo2e(stats.co2e) + ' kg'} label="CO₂e avoided (estimate)" />
        </div>

        <div className="admin-split admin-overview-cards">
          <div className="admin-card">
            <h2>Food diverted: last 6 months</h2>
            {stats.records.length === 0 && <p className="empty">No Handovers yet.</p>}
            {stats.records.length > 0 && <MonthChart months={months} mostKg={mostKg} highlightCurrent />}
            {stats.records.length > 0 && <p className="muted">kg of food handed over each month, across all Food Partners.</p>}
          </div>

          <div className="admin-card">
            <h2>Waiting for verification</h2>
            {waiting.length === 0 && <p className="empty">Nobody is waiting.</p>}
            {waiting.length > 0 && (
              <div className="admin-table-scroll">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Role</th>
                      <th>Area</th>
                      <th>Registered</th>
                    </tr>
                  </thead>
                  <tbody>
                    {waiting.map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.name}</td>
                        <td>{getRoleText(entry)}</td>
                        <td>{entry.area}</td>
                        <td>{getRegisteredText(entry)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {counts.waiting > 0 && (
              <Link to="/admin/verification" className="text-link">
                Open queue
              </Link>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <h1>Admin</h1>
      <p className="muted">
        MealHub does not certify food as safe. Verification checks who an organisation is, not its food.
      </p>

      <h2>Needs attention</h2>
      <div className="stat-tiles admin-alert-tiles">
        <AlertTile count={counts.waiting} label="Verification waiting" to="/admin/verification" alert={counts.waiting > 0} />
        <AlertTile count={counts.openReports} label="Open problem reports" to="/admin/reports" alert={counts.openReports > 0} />
        <AlertTile count={counts.flagged} label="Flagged Expiry Date" to="/admin/flagged" alert={counts.flagged > 0} />
        <AlertTile count={counts.vansNeeded} label="Van Claims need a van" to="/admin/van-requests" alert={counts.vansNeeded > 0} />
      </div>

      <h2>Platform at a glance</h2>
      <div className="glance-grid">
        <GlanceTile value={stats.foodPartners} label="Food Partners" />
        <GlanceTile value={stats.receivers} label="Receivers" />
        <GlanceTile value={stats.families} label="Families" />
        <GlanceTile value={stats.liveListings} label="Live listings" />
        <GlanceTile value={waitingCount} label="Waiting for verification" to="/admin/verification" alert={waitingCount > 0} />
        <GlanceTile value={stats.handovers} label="Handovers" />
        <GlanceTile value={formatKg(stats.kg) + ' kg'} label="Food diverted" />
        <GlanceTile value={'~' + formatCo2e(stats.co2e) + ' kg'} label="CO₂e avoided (estimate)" />
      </div>

      <h2>Food diverted: last 6 months</h2>
      {stats.records.length === 0 && <p className="empty">No Handovers yet.</p>}
      {stats.records.length > 0 && <MonthChart months={months} mostKg={mostKg} />}
      {stats.records.length > 0 && <p className="muted">kg of food handed over each month, across all Food Partners.</p>}

      <h2>Manage</h2>
      <ManageLink to="/admin/verification" icon="shield" label="Verification" count={counts.waiting} />
      <ManageLink to="/admin/reports" icon="announcement" label="Problem reports" count={counts.openReports + ' open'} />
      <ManageLink to="/admin/flagged" icon="flag" label="Flagged Expiry Date" count={counts.flagged} />
      <ManageLink to="/admin/barcode-checks" icon="list" label="Barcode checks" count={counts.barcodeChecks + ' to check'} />
      <ManageLink to="/admin/reliability" icon="people" label="Low reliability" count={counts.lowReliability} />
      <ManageLink to="/admin/family-codes" icon="ticket" label="Family codes" count={counts.familyCodes} />
      <ManageLink to="/admin/van-requests" icon="truck" label="Van requests" count={counts.vansNeeded + ' need a van'} />
      <ManageLink to="/admin/van-status" icon="rows" label="Van status" count="" />
      <ManageLink to="/admin/vans" icon="truck" label="Vans" count={data.vans.length} />
      <ManageLink to="/admin/requests" icon="list" label="Food requests" count={counts.foodRequests} />
    </div>
  )
}

export default Admin
