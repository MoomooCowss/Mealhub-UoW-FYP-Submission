import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getAccount, markFoodRequestDone } from '../../data/store'
import { sortFoodRequests } from '../../data/rules'
import { formatDateTime } from '../../data/dates'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage, { AdminCount, getOpenCountPill } from './AdminTablePage'

// "Open" until the Admin marks a food request done
function getRequestStatus(request) {
  if (request.done) {
    return 'Done'
  }
  return 'Open'
}

// The columns of the desktop table
const columns = [
  { label: 'Request', render: (request) => request.text },
  { label: 'Asked by', render: (request) => getAccount(request.accountId).name },
  { label: 'Date', render: (request) => formatDateTime(request.createdAt) },
  { label: 'Status', render: (request) => getRequestStatus(request) },
]

// The "Mark done" button of a food request that is not done yet, with a sentence if it could not be saved
function MarkDoneButton({ request }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleDone() {
    setSaving(true)
    setError(await markFoodRequestDone(request.id))
    setSaving(false)
  }

  if (request.done) {
    return null
  }
  return (
    <div className="admin-actions">
      <button className="small-button small-button-solid" onClick={handleDone} disabled={saving}>
        Mark done
      </button>
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

// Who asked, when and the status of one food request, with its "Mark done" button. It is the desktop panel.
function RequestDetails({ request }) {
  const asker = getAccount(request.accountId)

  return (
    <>
      <div className="fact-list">
        <div className="fact-row">
          <span>Asked by</span>
          <strong>
            {asker.name} · {asker.role}
          </strong>
        </div>
        <div className="fact-row">
          <span>Date</span>
          <strong>{formatDateTime(request.createdAt)}</strong>
        </div>
        <div className="fact-row">
          <span>Status</span>
          <strong>{getRequestStatus(request)}</strong>
        </div>
      </div>
      <MarkDoneButton request={request} />
    </>
  )
}

// One food request on the phone: a card with the text, who asked and when, and the Mark done button
function RequestItem({ request }) {
  const asker = getAccount(request.accountId)

  return (
    <div className="row-card row-card-column">
      <div className="row-card-text">
        <div className="row-card-title">{request.text}</div>
        <div className="row-card-sub">
          {asker.name} · {formatDateTime(request.createdAt)}
        </div>
        <span className={request.done ? 'badge badge-ended' : 'badge badge-urgent'}>{getRequestStatus(request)}</span>
      </div>
      {!request.done && (
        <div className="claim-box">
          <MarkDoneButton request={request} />
        </div>
      )}
    </div>
  )
}

// Admin page: the food types that Receivers and Families asked for ("Need something not listed?" on Food we need).
// Requests not done come first, newest first. "Mark done" is for when MealHub has looked at it.
function AdminRequests({ data, account }) {
  const wide = useWideScreen()

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const requests = sortFoodRequests(data.foodRequests)
  const open = requests.filter((request) => !request.done).length

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Food requests"
        intro="Food types that Receivers and Families asked for. MealHub looks at adding them to the list."
        listTitle={
          <>
            Food requests <AdminCount {...getOpenCountPill(open)} total={requests.length} />
          </>
        }
        emptyText="No food requests."
        panelLabel="request"
        items={requests}
        getId={(request) => request.id}
        columns={columns}
        getPanel={(request) => ({
          pill: getRequestStatus(request),
          pillUrgent: !request.done,
          heading: request.text,
          body: <RequestDetails request={request} />,
        })}
      />
    )
  }

  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>
        Food requests <span className="count-pill">{open} open</span>
      </h1>
      {requests.length === 0 && <p className="empty">No food requests.</p>}
      {requests.map((request) => (
        <RequestItem key={request.id} request={request} />
      ))}
    </div>
  )
}

export default AdminRequests
