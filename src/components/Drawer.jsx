import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { getRoleLabel } from '../data/rules'
import Icon from './Icon'

// The groups of links in the menu, for each role. Every group has a label and its links.
function getMenuGroups(account) {
  const accountGroup = { label: 'Account', links: [{ to: '/profile', icon: 'profile', label: 'Profile' }] }

  if (account.role === 'Van Driver') {
    return [{ label: 'Van', links: [{ to: '/', icon: 'truck', label: "Today's runs" }] }, accountGroup]
  }
  if (account.role === 'Admin') {
    return [
      {
        label: 'Admin',
        links: [
          { to: '/admin', icon: 'chart', label: 'Overview' },
          { to: '/admin/verification', icon: 'shield', label: 'Verification' },
          { to: '/admin/reports', icon: 'announcement', label: 'Problem reports' },
          { to: '/admin/flagged', icon: 'flag', label: 'Flagged Expiry Date' },
          { to: '/admin/barcode-checks', icon: 'list', label: 'Barcode checks' },
          { to: '/admin/reliability', icon: 'people', label: 'Low reliability' },
          { to: '/admin/family-codes', icon: 'ticket', label: 'Family codes' },
          { to: '/admin/van-requests', icon: 'truck', label: 'Van requests' },
          { to: '/admin/van-status', icon: 'rows', label: 'Van status' },
          { to: '/admin/vans', icon: 'truck', label: 'Vans' },
          { to: '/admin/requests', icon: 'list', label: 'Food requests' },
        ],
      },
      accountGroup,
    ]
  }
  if (account.role === 'Food Partner') {
    return [
      {
        label: 'Food',
        links: [
          { to: '/', icon: 'home', label: 'Home' },
          { to: '/create-listing', icon: 'plus', label: 'Create Listing' },
          { to: '/my-listings', icon: 'list', label: 'My Listings' },
          { to: '/saved-items', icon: 'star', label: 'Saved items' },
          { to: '/history', icon: 'history', label: 'History' },
          { to: '/scan', icon: 'qr', label: 'Scan' },
        ],
      },
      {
        label: 'Insights',
        links: [
          { to: '/impact', icon: 'chart', label: 'Impact dashboard' },
          { to: '/analytics', icon: 'list', label: 'Listing analytics' },
        ],
      },
      // a Food Partner's Account group also has its Outlets and Trusted Receivers pages
      {
        label: 'Account',
        links: [
          ...accountGroup.links,
          { to: '/outlets', icon: 'supermarket', label: 'Outlets' },
          { to: '/trusted-receivers', icon: 'shield', label: 'Trusted Receivers' },
        ],
      },
    ]
  }
  // a Receiver or a Family: the Reliability score (and a Receiver's Family codes) sit under Profile
  const accountLinks = [...accountGroup.links]
  if (account.role === 'Receiver') {
    accountLinks.push({ to: '/profile/family-codes', icon: 'ticket', label: 'Family codes' })
  }
  accountLinks.push({ to: '/profile/reliability', icon: 'star', label: 'Reliability score' })
  return [
    {
      label: 'Food',
      links: [
        { to: '/', icon: 'home', label: 'Home (Browse)' },
        { to: '/my-claims', icon: 'list', label: 'My Claims' },
        { to: '/history', icon: 'history', label: 'History' },
      ],
    },
    { label: 'Account', links: accountLinks },
  ]
}

// The full menu: a panel that slides in from the left over a dim screen.
// Tapping the dim screen or a link, or pressing Escape, closes it.
function Drawer({ account, open, onClose, onLogout }) {
  useEffect(() => {
    if (!open) {
      return
    }
    function handleKey(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const groups = getMenuGroups(account)

  return (
    <div className={open ? 'drawer-root drawer-root-open' : 'drawer-root'} aria-hidden={!open}>
      <div className="drawer-scrim" onClick={onClose} />
      <nav className="drawer" aria-label="Menu">
        <div className="drawer-head">
          <div className="drawer-account">
            <div className="drawer-account-name">{account.name}</div>
            <div className="drawer-account-role">{getRoleLabel(account)}</div>
          </div>
          <button className="drawer-close" aria-label="Close menu" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        {groups.map((group) => (
          <div key={group.label} className="drawer-group">
            <div className="drawer-group-label">{group.label}</div>
            {group.links.map((link) => (
              // NavLink adds the class "active" to the link for the page we are on
              <NavLink key={link.to} to={link.to} end className="drawer-link" onClick={onClose}>
                <Icon name={link.icon} />
                {link.label}
              </NavLink>
            ))}
            {group.label === 'Account' && (
              <button
                className="drawer-link"
                onClick={() => {
                  onClose()
                  onLogout()
                }}
              >
                <Icon name="logout" />
                Log out
              </button>
            )}
          </div>
        ))}
      </nav>
    </div>
  )
}

export default Drawer
