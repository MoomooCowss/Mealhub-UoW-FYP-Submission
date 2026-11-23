import { NavLink } from 'react-router-dom'
import { getAdminCounts } from '../data/rules'
import Icon from './Icon'

// One link of the sidebar: icon, name and a count pill on the right.
// The pill is amber when it counts things the Admin should look at (alert) and there is at least one.
// meaning colours the icon: 'system', 'stop', 'attention' or 'van' (left out, the icon stays navy).
function SidebarLink({ to, icon, label, count, alert, meaning }) {
  let pillClass = 'admin-side-pill'
  if (alert && count > 0) {
    pillClass = 'admin-side-pill admin-side-pill-alert'
  }
  return (
    // NavLink adds the class "active" to the link for the page we are on
    <NavLink to={to} end className="admin-side-link">
      <span className={meaning ? 'admin-side-icon admin-side-icon-' + meaning : 'admin-side-icon'}>
        <Icon name={icon} />
      </span>
      <span className="admin-side-link-name">{label}</span>
      {count !== undefined && <span className={pillClass}>{count}</span>}
    </NavLink>
  )
}

// The menu on the left of the Admin on a wide screen. It is always visible, so it takes the place of the
// top bar, the slide-in menu and the bottom bar of the phone layout.
function AdminSidebar({ data, onLogout, unread }) {
  const counts = getAdminCounts(data)

  return (
    <nav className="admin-sidebar" aria-label="Admin menu">
      <div className="admin-side-brand">
        <span className="admin-side-logo" role="img" aria-label="BridgePlate logo"></span>
        <div>
          <div className="admin-side-name">MealHub</div>
          <div className="admin-side-role">Admin</div>
        </div>
      </div>

      <div className="admin-side-group">
        <div className="drawer-group-label">Admin</div>
        <SidebarLink to="/admin" icon="chart" label="Overview" />
        <SidebarLink to="/admin/verification" icon="shield" label="Verification" count={counts.waiting} alert meaning="system" />
        <SidebarLink to="/admin/reports" icon="announcement" label="Problem reports" count={counts.openReports} alert meaning="stop" />
        <SidebarLink to="/admin/flagged" icon="flag" label="Flagged Expiry Date" count={counts.flagged} alert meaning="attention" />
        <SidebarLink to="/admin/barcode-checks" icon="list" label="Barcode checks" count={counts.barcodeChecks} alert meaning="system" />
        <SidebarLink to="/admin/reliability" icon="people" label="Low reliability" count={counts.lowReliability} meaning="attention" />
        <SidebarLink to="/admin/family-codes" icon="ticket" label="Family codes" count={counts.familyCodes} meaning="system" />
        <SidebarLink to="/admin/van-requests" icon="truck" label="Van requests" count={counts.vansNeeded} alert meaning="van" />
        <SidebarLink to="/admin/van-status" icon="rows" label="Van status" meaning="van" />
        <SidebarLink to="/admin/vans" icon="truck" label="Vans" meaning="van" />
        <SidebarLink to="/admin/requests" icon="list" label="Food requests" count={counts.foodRequests} meaning="system" />
      </div>

      <div className="admin-side-group">
        <div className="drawer-group-label">Account</div>
        <SidebarLink to="/notifications" icon="bell" label="Notifications" count={unread} alert />
        <SidebarLink to="/profile" icon="profile" label="Profile" />
        <button className="admin-side-link" onClick={onLogout}>
          <Icon name="logout" />
          <span className="admin-side-link-name">Log out</span>
        </button>
      </div>
    </nav>
  )
}

export default AdminSidebar
