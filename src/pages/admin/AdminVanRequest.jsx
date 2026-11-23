import { useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import VanRequestPanel from '../../components/VanRequestPanel'

// Admin page on the phone: one van request on its own screen (/admin/van-requests/:claimId).
// The link back keeps the day and tab of the list the Admin came from (they are in the page address).
// A wide screen shows the request beside the list instead, so it goes back to the list.
function AdminVanRequest({ data, account }) {
  const wide = useWideScreen()
  const { claimId } = useParams()
  const location = useLocation()
  // the line shown after a van is saved
  const [notice, setNotice] = useState('')

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }
  const listPath = '/admin/van-requests' + location.search
  if (wide) {
    return <Navigate to={listPath} replace />
  }

  const claim = data.claims.find((entry) => entry.id === claimId)
  const listing = claim && data.listings.find((entry) => entry.id === claim.listingId)

  return (
    <div className="page">
      <Link to={listPath} className="admin-back">
        <Icon name="back" size={18} />
        Van requests
      </Link>
      {(!claim || !listing) && <p className="empty">This request no longer exists.</p>}
      {claim && listing && (
        <>
          {notice !== '' && <p className="note">{notice}</p>}
          <VanRequestPanel claim={claim} listing={listing} data={data} now={new Date()} wide={false} onSaved={setNotice} />
        </>
      )}
    </div>
  )
}

export default AdminVanRequest
