import { NavLink } from 'react-router-dom'
import Icon from './Icon'

// The floating bar at the bottom of the main pages.
// Food Partners get different buttons from Receivers and Families, and the Admin has only Admin and Profile.
// The Van Driver has Today's runs and Profile.
function BottomBar({ account }) {
  // the buttons for a Receiver or a Family
  let buttons = [
    { to: '/', icon: 'home', label: 'Home' },
    { to: '/my-claims', icon: 'list', label: 'My Claims' },
  ]
  if (account.role === 'Food Partner') {
    buttons = [
      { to: '/', icon: 'home', label: 'Home' },
      { to: '/my-listings', icon: 'list', label: 'My Listings' },
      { to: '/create-listing', icon: 'plus', label: 'Create Listing' },
      { to: '/scan', icon: 'qr', label: 'Scan' },
    ]
  }

  if (account.role === 'Van Driver') {
    buttons = [
      { to: '/', icon: 'truck', label: "Today's runs" },
      { to: '/profile', icon: 'profile', label: 'Profile' },
    ]
  }

  if (account.role === 'Admin') {
    buttons = [
      { to: '/admin', icon: 'shield', label: 'Admin' },
      { to: '/profile', icon: 'profile', label: 'Profile' },
    ]
  }

  return (
    <nav className="bottom-bar">
      {buttons.map((button) => (
        // NavLink adds the class "active" to the button for the page we are on
        <NavLink key={button.to} to={button.to} end className="bottom-bar-button" aria-label={button.label} title={button.label}>
          <Icon name={button.icon} />
        </NavLink>
      ))}
    </nav>
  )
}

export default BottomBar
