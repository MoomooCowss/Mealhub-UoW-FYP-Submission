import { useState } from 'react'
import { Link } from 'react-router-dom'
import Drawer from './Drawer'
import Icon from './Icon'

// The slim bar at the top of the main app: the menu button, the BridgePlate logo and app name on the left,
// and the quick buttons on the right: the Bell (with the number of unread notifications) and Profile.
// The Admin has no Profile button here, because its bottom bar has one.
// The menu button opens the Drawer.
function TopBar({ account, onLogout, unread }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <header className="top-bar">
        <button className="top-bar-button" aria-label="Menu" onClick={() => setOpen(true)}>
          <Icon name="menu" />
        </button>
        {/* the logo and name take everyone to their home: "/" is the homepage, the Admin page or Today's runs */}
        <Link to="/" className="top-bar-brand" aria-label="MealHub home">
          <span className="top-bar-logo" role="img" aria-label="BridgePlate logo"></span>
          <span className="top-bar-name">MealHub</span>
        </Link>
        <div className="top-bar-right">
          <Link
            to="/notifications"
            className="round-button bell-button"
            aria-label={unread > 0 ? 'Notifications, ' + unread + ' new' : 'Notifications'}
            title="Notifications"
          >
            <Icon name="bell" />
            {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
          </Link>
          {account.role !== 'Admin' && (
            <Link to="/profile" className="round-button" aria-label="Profile" title="Profile">
              <Icon name="profile" />
            </Link>
          )}
        </div>
      </header>
      <Drawer account={account} open={open} onClose={() => setOpen(false)} onLogout={onLogout} />
    </>
  )
}

export default TopBar
