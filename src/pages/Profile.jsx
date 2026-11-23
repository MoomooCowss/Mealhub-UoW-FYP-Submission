import { Link } from 'react-router-dom'
import { getAccount } from '../data/store'
import {
  formatKg,
  getAddressText,
  getAdminProfileStats,
  getCountedHandovers,
  getInitials,
  getImpactTotals,
  getNeededCategories,
  getNotificationChoices,
  isNotificationOn,
  getOutlets,
  getPartnerBadge,
  getProfileStatus,
  getReliabilityCounts,
  getReliabilityPercent,
  getReliabilityText,
  getRoleLabel,
  getVerification,
  hasPin,
} from '../data/rules'
import useWideScreen from '../data/useWideScreen'
import BackButton from '../components/BackButton'
import Icon from '../components/Icon'
import StatusPill from './profile/StatusPill'

// The small text under the Outlets row, such as "Main outlet and 2 more"
function getOutletsText(outletCount) {
  if (outletCount <= 1) {
    return 'Main outlet only'
  }
  return 'Main outlet and ' + (outletCount - 1) + ' more'
}

// The small text under the Trusted Receivers row, such as "2 Receivers"
function getTrustedText(trustedCount) {
  if (trustedCount === 0) {
    return 'None yet'
  }
  if (trustedCount === 1) {
    return '1 Receiver'
  }
  return trustedCount + ' Receivers'
}

// The small text under the Food we need row: the ticked categories, or every kind of food
function getNeedsText(account) {
  const needed = getNeededCategories(account)
  if (needed.length === 0) {
    return 'Every kind of food'
  }
  return needed.join(', ')
}

// The small text under the Notifications row, such as "2 of 3 types on"
function getNotificationsText(account) {
  const choices = getNotificationChoices(account.role)
  const on = choices.filter((choice) => isNotificationOn(account, choice.type)).length
  return on + ' of ' + choices.length + ' types on'
}

// The Reliability score for a tile: the percent, or "New" when there is no history yet
function getScoreTile(reliability) {
  const percent = getReliabilityPercent(reliability)
  if (percent === null) {
    return 'New'
  }
  return percent + '%'
}

// The small text under the Registration row: the registration number and where Verification stands
function getRegistrationText(account) {
  return (account.registrationNumber || 'No number yet') + ' · ' + getVerification(account)
}

// The small text under the location row: the Area, and whether there is a map pin
function getLocationText(account) {
  let text = account.area
  if (account.role === 'Food Partner') {
    text = getAddressText(account)
  }
  if (hasPin(account)) {
    return text + ' · pin on the map'
  }
  return text + ' · no pin yet'
}

// One row of the menu: an icon, a title, a one-line summary and a chevron, linking to its page
function MenuRow({ to, icon, title, summary }) {
  return (
    <Link to={to} className="menu-row">
      <span className="menu-row-icon">
        <Icon name={icon} size={20} />
      </span>
      <span className="menu-row-text">
        <span className="menu-row-title">{title}</span>
        <span className="menu-row-sub">{summary}</span>
      </span>
      <Icon name="next" size={18} />
    </Link>
  )
}

// One small card with a big number and a label under it
function SummaryTile({ value, label }) {
  return (
    <div className="summary-tile">
      <div className="summary-value">{value}</div>
      <div className="summary-label">{label}</div>
    </div>
  )
}

// The Admin's Profile on a wide screen: one centred column with the heading, an identity card (avatar, name, role and email,
// and two numbers from the data), the section rows in one card, and a Log out button.
function AdminProfile({ data, account, onLogout }) {
  const stats = getAdminProfileStats(data)
  let detailsText = account.name
  if (account.phone) {
    detailsText = account.name + ' · ' + account.phone
  }

  return (
    <div className="page admin-desktop-page admin-profile">
      <h1 className="admin-profile-heading">Profile</h1>

      <div className="profile-card admin-profile-card">
        <div className="profile-photo">{getInitials(account.name)}</div>
        <div className="profile-card-text">
          <div className="profile-name">{account.name}</div>
          <p className="muted">Admin · {account.email}</p>
        </div>
        <div className="summary-tiles">
          <SummaryTile value={stats.accountsVerified} label="Accounts verified" />
          <SummaryTile value={stats.reportsReviewed} label="Reports reviewed" />
        </div>
      </div>

      <div className="menu-card">
        <MenuRow to="/profile/details" icon="profile" title="Your details" summary={detailsText} />
        <MenuRow to="/profile/notifications" icon="bell" title="Notifications" summary={getNotificationsText(account)} />
        <MenuRow to="/profile/login" icon="lock" title="Login and password" summary={account.email} />
      </div>

      <button className="small-button small-button-caution logout-button admin-logout" onClick={onLogout}>
        <Icon name="logout" size={18} />
        Log out
      </button>
    </div>
  )
}

// The Profile hub: the header card with the status pill, a few summary tiles, and a menu of rows that open one page
// each for the Account's details, location, registration, Reliability score, Family codes and login. Then the Log out button.
function Profile({ data, account, onLogout }) {
  const wide = useWideScreen()
  const isFoodPartner = account.role === 'Food Partner'
  const isReceiver = account.role === 'Receiver'
  const isFamily = account.role === 'Family'

  const status = getProfileStatus(account)
  // the Reliability score of a Receiver or Family, worked out from all Claims
  const reliability = getReliabilityCounts(account.id, data.claims)

  // this Food Partner's settings record; a missing record means no Trusted Receivers
  const settings = data.settings.find((entry) => entry.id === account.id)
  let trustedCount = 0
  if (settings && settings.trustedReceiverIds) {
    trustedCount = settings.trustedReceiverIds.length
  }

  // the Family codes this Receiver created that nobody has used yet
  const activeCodes = data.familyCodes.filter((code) => code.receiverId === account.id && code.usedById === '')

  // a Food Partner's Food diverted (all time, as on the Impact dashboard) and Partner badge
  const records = getCountedHandovers(account.id, data.handovers, data.claims)
  const allTimeKg = getImpactTotals(records).kg
  let badge = getPartnerBadge(allTimeKg)
  if (badge === '') {
    badge = 'None yet'
  }

  // the first line under the name: a Food Partner shows its type too
  let roleText = getRoleLabel(account)
  if (isFoodPartner) {
    roleText = 'Food Partner · ' + account.foodPartnerType
  }

  // the Reliability score row, for a Receiver and a Family
  const reliabilityRow = (
    <MenuRow to="/profile/reliability" icon="star" title="Reliability score" summary={getReliabilityText(reliability)} />
  )
  const notificationsRow = (
    <MenuRow to="/profile/notifications" icon="bell" title="Notifications" summary={getNotificationsText(account)} />
  )
  const foodNeedsRow = <MenuRow to="/profile/food-needs" icon="list" title="Food we need" summary={getNeedsText(account)} />
  const loginRow = <MenuRow to="/profile/login" icon="lock" title="Login and password" summary={account.email} />

  // the Admin on a wide screen has its own layout
  if (account.role === 'Admin' && wide) {
    return <AdminProfile data={data} account={account} onLogout={onLogout} />
  }

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Profile</h1>
      </div>

      {/* The round placeholder stands in for a profile photo, which comes in a later slice */}
      <div className="profile-card">
        <div className="profile-photo">{getInitials(account.name)}</div>
        <div className="profile-card-text">
          <div className="profile-name">{account.name}</div>
          <p className="muted">{roleText}</p>
          {status !== null && <StatusPill status={status} />}
        </div>
      </div>

      {isReceiver && (
        <div className="summary-tiles">
          <SummaryTile value={getScoreTile(reliability)} label="Reliability score" />
          <SummaryTile value={activeCodes.length} label="Active Family codes" />
        </div>
      )}
      {isFamily && (
        <div className="summary-tiles">
          <SummaryTile value={getScoreTile(reliability)} label="Reliability score" />
          <SummaryTile value={getAccount(account.vouchedById).name} label="Vouched for by" />
        </div>
      )}
      {isFoodPartner && (
        <div className="summary-tiles">
          <SummaryTile value={badge} label="Partner badge" />
          <SummaryTile value={formatKg(allTimeKg) + ' kg'} label="Food diverted" />
          <SummaryTile value={getOutlets(account).length} label="Outlets" />
        </div>
      )}

      {/* an Account made before map pins existed asks for its location */}
      {(isFoodPartner || isReceiver) && !hasPin(account) && (
        <Link to="/profile/location" className="note profile-message profile-note-link">
          Add your location on the map
        </Link>
      )}

      <div className="menu-card">
        {isFoodPartner && (
          <>
            <MenuRow
              to="/profile/details"
              icon="profile"
              title="Business details"
              summary={account.foodPartnerType + ' · ' + account.phone}
            />
            <MenuRow to="/profile/location" icon="pin" title="Pickup address and map" summary={getLocationText(account)} />
            <MenuRow to="/outlets" icon="supermarket" title="Outlets" summary={getOutletsText(getOutlets(account).length)} />
            <MenuRow to="/trusted-receivers" icon="shield" title="Trusted Receivers" summary={getTrustedText(trustedCount)} />
            <MenuRow to="/profile/registration" icon="document" title="Registration" summary={getRegistrationText(account)} />
            {notificationsRow}
            {loginRow}
          </>
        )}
        {isReceiver && (
          <>
            <MenuRow to="/profile/details" icon="profile" title="Organisation details" summary={account.name + ' · ' + account.phone} />
            <MenuRow to="/profile/location" icon="pin" title="Location" summary={getLocationText(account)} />
            <MenuRow to="/profile/registration" icon="document" title="Registration" summary={getRegistrationText(account)} />
            {foodNeedsRow}
            {reliabilityRow}
            <MenuRow
              to="/profile/family-codes"
              icon="ticket"
              title="Family codes"
              summary={activeCodes.length + ' not used yet'}
            />
            {notificationsRow}
            {loginRow}
          </>
        )}
        {isFamily && (
          <>
            <MenuRow
              to="/profile/details"
              icon="profile"
              title="Your details"
              summary={'Vouched for by ' + getAccount(account.vouchedById).name}
            />
            {foodNeedsRow}
            {reliabilityRow}
            {notificationsRow}
            {loginRow}
          </>
        )}
        {/* the Admin and a Van Driver have only their details and their login */}
        {(account.role === 'Admin' || account.role === 'Van Driver') && (
          <>
            <MenuRow to="/profile/details" icon="profile" title="Your details" summary={account.name} />
            {notificationsRow}
            {loginRow}
          </>
        )}
      </div>

      <button className="small-button small-button-caution logout-button" onClick={onLogout}>
        <Icon name="logout" size={18} />
        Log out
      </button>
    </div>
  )
}

export default Profile
