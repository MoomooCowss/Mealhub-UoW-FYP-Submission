import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { logout, resetData, watchData, watchLogin, watchNotifications, watchSavedItems } from './data/store'
import { getNotificationItems, getUnreadCount } from './data/rules'
import { showPopup } from './data/popups'
import BottomBar from './components/BottomBar'
import TopBar from './components/TopBar'
import AdminSidebar from './components/AdminSidebar'
import LogoutDialog from './components/LogoutDialog'
import useWideScreen from './data/useWideScreen'
import Login from './pages/Login'
import Register from './pages/Register'
import Home from './pages/Home'
import ListingDetail from './pages/ListingDetail'
import MyListings from './pages/MyListings'
import CreateListing from './pages/CreateListing'
import SavedItems from './pages/SavedItems'
import SavedItemNew from './pages/SavedItemNew'
import MyClaims from './pages/MyClaims'
import History from './pages/History'
import Profile from './pages/Profile'
import ProfileDetails from './pages/profile/ProfileDetails'
import ProfileLocation from './pages/profile/ProfileLocation'
import ProfileRegistration from './pages/profile/ProfileRegistration'
import ProfileReliability from './pages/profile/ProfileReliability'
import ProfileFamilyCodes from './pages/profile/ProfileFamilyCodes'
import ProfileLogin from './pages/profile/ProfileLogin'
import ProfileFoodNeeds from './pages/profile/ProfileFoodNeeds'
import ProfileNotifications from './pages/profile/ProfileNotifications'
import Notifications from './pages/Notifications'
import Matches from './pages/Matches'
import FamilyDetail from './pages/FamilyDetail'
import Handover from './pages/Handover'
import Scan from './pages/Scan'
import HandoverRecord from './pages/HandoverRecord'
import Impact from './pages/Impact'
import ImpactCertificate from './pages/ImpactCertificate'
import ListingAnalytics from './pages/ListingAnalytics'
import Outlets from './pages/Outlets'
import VanHours from './pages/VanHours'
import TrustedReceivers from './pages/TrustedReceivers'
import ClaimsWaiting from './pages/ClaimsWaiting'
import Admin from './pages/Admin'
import AdminVerification from './pages/admin/AdminVerification'
import AdminReports from './pages/admin/AdminReports'
import AdminFlagged from './pages/admin/AdminFlagged'
import AdminReliability from './pages/admin/AdminReliability'
import AdminFamilyCodes from './pages/admin/AdminFamilyCodes'
import AdminRequests from './pages/admin/AdminRequests'
import AdminVanRequests from './pages/admin/AdminVanRequests'
import AdminVanRequest from './pages/admin/AdminVanRequest'
import AdminVanStatus from './pages/admin/AdminVanStatus'
import AdminVans from './pages/admin/AdminVans'
import AdminBarcodeChecks from './pages/admin/AdminBarcodeChecks'
import Runs from './pages/Runs'
import RunPickup from './pages/RunPickup'
import RunDropoff from './pages/RunDropoff'

// The pages that show the floating bottom bar
const mainPages = ['/', '/my-listings', '/my-claims', '/scan', '/admin']

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  // true while the window is wide enough for the Admin's desktop layout
  const wide = useWideScreen()

  // account is null when nobody is logged in. It has missing: true when someone is logged in
  // but their Account details are not saved yet.
  const [account, setAccount] = useState(null)
  // true until Firebase has told us whether someone is already logged in
  const [checkingLogin, setCheckingLogin] = useState(true)
  // data is null until the listings, claims and settings have loaded
  const [data, setData] = useState(null)
  const [resetting, setResetting] = useState(false)
  // true while the "Log out of MealHub?" question is open
  const [confirmLogout, setConfirmLogout] = useState(false)
  // the saved notifications of the logged-in Account
  const [notifications, setNotifications] = useState([])
  // the logged-in Food Partner's Saved items (empty for everyone else)
  const [savedItems, setSavedItems] = useState([])
  // only used to re-draw the screen every few seconds (see the timer below)
  const [, setTick] = useState(0)

  // The rules work out Claim statuses and minutes left from the clock, and nothing in the
  // database changes when a Claim Timed out. So re-draw the whole app every 15 seconds,
  // otherwise the countdowns and statuses on screen would go out of date.
  // One timer here is enough for every page. It is stopped when the app closes.
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((tick) => tick + 1)
    }, 15000)
    return () => clearInterval(timer)
  }, [])

  // Keep track of who is logged in
  useEffect(() => {
    const stop = watchLogin((newAccount) => {
      setAccount(newAccount)
      setCheckingLogin(false)
    })
    return stop
  }, [])

  // The id of the logged-in person, or '' while nobody is logged in or their Account is not set up yet.
  // The data is watched for this id rather than for the account object, which is a new object
  // every time the person edits their Profile, and that must not reload the whole app.
  let watchedId = ''
  if (account && !account.missing) {
    watchedId = account.id
  }

  // While someone is logged in, keep the data up to date.
  // watchData calls setData again every time anyone changes a listing, claim or Account.
  useEffect(() => {
    if (watchedId === '') {
      return
    }
    const stop = watchData(setData)
    return () => {
      stop()
      setData(null)
    }
  }, [watchedId])

  // A Food Partner's own Saved items, kept up to date. Only their own are loaded, and nobody else's.
  let savedItemsId = ''
  if (watchedId !== '' && account.role === 'Food Partner') {
    savedItemsId = watchedId
  }
  useEffect(() => {
    if (savedItemsId === '') {
      return
    }
    const stop = watchSavedItems(savedItemsId, setSavedItems)
    return () => {
      stop()
      setSavedItems([])
    }
  }, [savedItemsId])

  // While someone is logged in, keep their notifications up to date and show a browser pop-up for each new unread one.
  // The first list that arrives is the old notifications, so it never pops up; only ones that arrive after it do.
  useEffect(() => {
    if (watchedId === '') {
      return
    }
    // the ids of the notifications already seen; null until the first list has arrived
    let seenIds = null
    const stop = watchNotifications(watchedId, (list) => {
      if (seenIds !== null) {
        list.forEach((notice) => {
          if (!seenIds.has(notice.id) && notice.readAt === '') {
            showPopup(notice, (link) => navigate(link))
          }
        })
      }
      seenIds = new Set(list.map((notice) => notice.id))
      setNotifications(list)
    })
    return () => {
      stop()
      setNotifications([])
    }
  }, [watchedId])

  // Start every page at the top, also after logging in or out
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [location.pathname, watchedId])

  // Every Log out button calls this: it only opens the question. The dialog's red button does the real log out.
  function handleLogout() {
    setConfirmLogout(true)
  }

  // The real log out, after the person said yes
  async function doLogout() {
    setConfirmLogout(false)
    await logout()
    navigate('/')
  }

  async function handleReset() {
    setResetting(true)
    try {
      await resetData()
    } catch (error) {
      window.alert('Could not reset the demo data: ' + error.message)
    }
    setResetting(false)
  }

  // The question is drawn on top of whichever main layout is showing
  const logoutDialog = confirmLogout && account && !account.missing && (
    <LogoutDialog account={account} onCancel={() => setConfirmLogout(false)} onConfirm={doLogout} />
  )

  // Screens shown before the main app
  if (resetting) {
    return (
      <div className="app">
        <p className="page empty">Resetting demo data...</p>
      </div>
    )
  }
  if (checkingLogin) {
    return (
      <div className="app">
        <p className="page empty">Loading...</p>
      </div>
    )
  }
  // Register stays on screen even after its login is created, so its "Check your email" screen can show
  if (location.pathname === '/register') {
    return (
      <div className="app">
        <Register account={account} />
      </div>
    )
  }
  // the login page uses the whole window (a photo beside the card on a wide screen), so it is not inside "app"
  if (!account) {
    return <Login onReset={handleReset} />
  }
  if (account.missing) {
    return (
      <div className="app">
        <div className="page">
          <p className="empty">Setting up your account...</p>
          <button className="main-button main-button-plain" onClick={doLogout}>
            Log out
          </button>
        </div>
      </div>
    )
  }
  if (!data) {
    return (
      <div className="app">
        <p className="page empty">Loading...</p>
      </div>
    )
  }

  // The Van Driver sees only Today's runs (its homepage), the two stop pages and its Profile. Every other address goes to "/".
  const driverRoutes = (
    <Routes>
      <Route path="/" element={<Runs data={data} account={account} />} />
      <Route path="/runs/pickup/:claimId" element={<RunPickup data={data} account={account} />} />
      <Route path="/runs/dropoff/:claimId" element={<RunDropoff data={data} account={account} />} />
      <Route path="/profile" element={<Profile data={data} account={account} onLogout={handleLogout} />} />
      <Route path="/profile/details" element={<ProfileDetails account={account} />} />
      <Route path="/profile/notifications" element={<ProfileNotifications account={account} />} />
      <Route path="/profile/login" element={<ProfileLogin account={account} />} />
      <Route path="/notifications" element={<Notifications data={data} account={account} notifications={notifications} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )

  // The pages are the same on every layout, so the list of Routes is made once here
  const routes = (
    <Routes>
      {/* the Admin has no homepage: its first page is the Admin page */}
      <Route
        path="/"
        element={account.role === 'Admin' ? <Navigate to="/admin" replace /> : <Home data={data} account={account} />}
      />
      <Route path="/admin" element={<Admin data={data} account={account} />} />
      <Route path="/admin/verification" element={<AdminVerification data={data} account={account} />} />
      <Route path="/admin/reports" element={<AdminReports data={data} account={account} />} />
      <Route path="/admin/flagged" element={<AdminFlagged data={data} account={account} />} />
      <Route path="/admin/barcode-checks" element={<AdminBarcodeChecks data={data} account={account} />} />
      <Route path="/admin/reliability" element={<AdminReliability data={data} account={account} />} />
      <Route path="/admin/family-codes" element={<AdminFamilyCodes data={data} account={account} />} />
      <Route path="/admin/requests" element={<AdminRequests data={data} account={account} />} />
      <Route path="/admin/van-requests" element={<AdminVanRequests data={data} account={account} />} />
      <Route path="/admin/van-requests/:claimId" element={<AdminVanRequest data={data} account={account} />} />
      <Route path="/admin/van-status" element={<AdminVanStatus data={data} account={account} />} />
      {/* the old single Vans page: its link now opens Van requests */}
      <Route path="/admin/vans" element={<AdminVans data={data} account={account} />} />
      <Route path="/listing/:id" element={<ListingDetail data={data} account={account} />} />
      <Route path="/my-listings" element={<MyListings data={data} account={account} />} />
      <Route path="/create-listing" element={<CreateListing account={account} savedItems={savedItems} products={data.products} />} />
      <Route path="/saved-items" element={<SavedItems account={account} savedItems={savedItems} />} />
      <Route path="/saved-items/new" element={<SavedItemNew account={account} savedItems={savedItems} products={data.products} />} />
      <Route path="/my-claims" element={<MyClaims data={data} account={account} />} />
      <Route path="/history" element={<History data={data} account={account} />} />
      <Route path="/handover/:claimId" element={<Handover data={data} account={account} />} />
      <Route path="/scan" element={<Scan data={data} account={account} />} />
      <Route path="/handover-record/:claimId" element={<HandoverRecord data={data} account={account} />} />
      <Route path="/impact" element={<Impact data={data} account={account} />} />
      <Route path="/impact/certificate" element={<ImpactCertificate data={data} account={account} />} />
      <Route path="/analytics" element={<ListingAnalytics data={data} account={account} />} />
      <Route path="/outlets" element={<Outlets data={data} account={account} />} />
      <Route path="/outlets/:outletId/van-hours" element={<VanHours account={account} />} />
      <Route path="/trusted-receivers" element={<TrustedReceivers data={data} account={account} />} />
      <Route path="/claims-waiting" element={<ClaimsWaiting data={data} account={account} />} />
      {/* only the Admin and the Receiver that vouched for the Family can open it; anyone else goes to "/" */}
      <Route path="/family/:id" element={<FamilyDetail data={data} account={account} />} />
      <Route path="/profile" element={<Profile data={data} account={account} onLogout={handleLogout} />} />
      {/* one page for each section of the Profile; a page that the role cannot use goes back to /profile */}
      <Route path="/profile/details" element={<ProfileDetails account={account} />} />
      <Route path="/profile/location" element={<ProfileLocation account={account} />} />
      <Route path="/profile/registration" element={<ProfileRegistration account={account} />} />
      <Route path="/profile/reliability" element={<ProfileReliability data={data} account={account} />} />
      <Route path="/profile/family-codes" element={<ProfileFamilyCodes data={data} account={account} />} />
      <Route path="/profile/food-needs" element={<ProfileFoodNeeds account={account} />} />
      <Route path="/profile/notifications" element={<ProfileNotifications account={account} />} />
      <Route path="/profile/login" element={<ProfileLogin account={account} />} />
      <Route path="/notifications" element={<Notifications data={data} account={account} notifications={notifications} />} />
      {/* every Best match of a Receiver or Family; any other role goes back to the homepage */}
      <Route path="/matches" element={<Matches data={data} account={account} />} />
      {/* any other address goes back to the homepage */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )

  // The number on the bell: unread saved notifications plus the Food Partner's "10 min left" reminders
  const unread = getUnreadCount(getNotificationItems(account, notifications, data.claims, data.listings, new Date()))

  // The Admin on a wide screen gets the desktop layout: the sidebar and the page, with no top bar or bottom bar
  if (account.role === 'Admin' && wide) {
    return (
      <div className="admin-desktop">
        <AdminSidebar data={data} onLogout={handleLogout} unread={unread} />
        <main className="admin-main">{routes}</main>
        {logoutDialog}
      </div>
    )
  }

  return (
    <div className="app">
      <TopBar account={account} onLogout={handleLogout} unread={unread} />
      {account.role === 'Van Driver' ? driverRoutes : routes}

      {/* the Admin's and the Van Driver's bar have two buttons, so it also shows on the Profile page */}
      {(mainPages.includes(location.pathname) ||
        ((account.role === 'Admin' || account.role === 'Van Driver') && location.pathname === '/profile')) && (
        <BottomBar account={account} />
      )}
      {logoutDialog}
    </div>
  )
}

export default App
