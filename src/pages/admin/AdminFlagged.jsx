import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getAccount, setFlagDismissed, setTakenDown } from '../../data/store'
import {
  FLAG_TAKE_DOWN_REASON,
  checkRejectReason,
  formatFlagDate,
  getFlagNow,
  getFlagTab,
  getFlaggedListings,
  isListingStillOpen,
  matchesSearch,
} from '../../data/rules'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage, { AdminSearchBox, AdminTabs } from './AdminTablePage'
import { FlaggedDetails, FlaggedItem } from './items'

// Does a listing fit what was typed in the search box? The listing or the Food Partner.
function matchesListing(listing, search) {
  return matchesSearch(search, [listing.itemName, getAccount(listing.foodPartnerId).name])
}

// The panel for several ticked listings: Take them all down with one reason, or Dismiss them all.
// Each listing uses the same store function as a single one, one after another.
function FlagBatchPanel({ listings, adminId, onDone }) {
  const [reason, setReason] = useState(FLAG_TAKE_DOWN_REASON)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleTakeDown() {
    const message = checkRejectReason(reason)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    setError('')
    const problems = []
    for (const listing of listings) {
      const result = await setTakenDown(listing.id, adminId, true, reason)
      if (result !== '') {
        problems.push(listing.itemName + ': ' + result)
      }
    }
    setSaving(false)
    if (problems.length > 0) {
      setError('Some could not be taken down. ' + problems.join(' '))
      return
    }
    onDone()
  }

  async function handleDismiss() {
    setSaving(true)
    setError('')
    const problems = []
    for (const listing of listings) {
      const result = await setFlagDismissed(listing.id, adminId)
      if (result !== '') {
        problems.push(listing.itemName + ': ' + result)
      }
    }
    setSaving(false)
    if (problems.length > 0) {
      setError('Some could not be dismissed. ' + problems.join(' '))
      return
    }
    onDone()
  }

  return (
    <>
      <p className="muted">{listings.map((listing) => listing.itemName).join(', ')}</p>
      <label>
        <span className="report-block-label">REASON (SENT TO EACH FOOD PARTNER)</span>
        <input type="text" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
      </label>
      <p className="muted">
        Taken down listings leave Home and Smart matching at once. Anyone with a Claim on them is told. They move to the Taken down tab.
      </p>
      <div className="admin-actions">
        <button className="small-button small-button-danger" onClick={handleTakeDown} disabled={saving}>
          Take down {listings.length} listings
        </button>
        <button className="small-button" onClick={onDone} disabled={saving}>
          Cancel
        </button>
      </div>
      {error !== '' && <p className="error">{error}</p>}

      <div className="report-divider"></div>
      <div className="report-block-label">DISMISS INSTEAD?</div>
      <p className="muted">
        Dismiss means you checked and the date is fine (for example a misread label). The listing stays up and moves to the Dismissed tab.
      </p>
      <div className="admin-actions">
        <button className="small-button" onClick={handleDismiss} disabled={saving}>
          Dismiss {listings.length} listings
        </button>
      </div>
    </>
  )
}

// Admin detail page: the listings whose typed date did not match the label, on the To check, Taken down or Dismissed tab.
function AdminFlagged({ data, account }) {
  const wide = useWideScreen()
  const [tab, setTab] = useState('To check')
  const [partnerFilter, setPartnerFilter] = useState('all')
  const [openFilter, setOpenFilter] = useState('all')
  // the search box of the phone view (the desktop table keeps its own)
  const [phoneSearch, setPhoneSearch] = useState('')

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const flagged = getFlaggedListings(data.listings)
  const tabNames = ['To check', 'Taken down', 'Dismissed']
  const tabs = tabNames.map((name) => ({
    key: name,
    label: name + ' (' + flagged.filter((listing) => getFlagTab(listing) === name).length + ')',
  }))

  // the Claim a listing points to (undefined when it has none)
  function getClaim(listing) {
    return data.claims.find((claim) => claim.id === listing.claimId)
  }

  // the Food Partners that have a flagged listing, each once, for the filter
  const partnerIds = []
  flagged.forEach((listing) => {
    if (!partnerIds.includes(listing.foodPartnerId)) {
      partnerIds.push(listing.foodPartnerId)
    }
  })

  // the listings on this tab that fit the filters
  const onTab = flagged.filter((listing) => {
    if (getFlagTab(listing) !== tab) {
      return false
    }
    if (partnerFilter !== 'all' && listing.foodPartnerId !== partnerFilter) {
      return false
    }
    return openFilter === 'all' || isListingStillOpen(listing, getClaim(listing))
  })

  // The columns of the desktop table
  const columns = [
    {
      label: 'LISTING',
      render: (listing) => (
        <>
          <strong>{listing.itemName}</strong>
          <span className="admin-cell-sub">
            {listing.foodCategory} · {listing.quantity}
          </span>
        </>
      ),
    },
    { label: 'FOOD PARTNER', render: (listing) => getAccount(listing.foodPartnerId).name },
    {
      label: 'DATES',
      render: (listing) => (
        <>
          Typed <strong>{formatFlagDate(listing.expiryDate)}</strong>
          <span className="admin-cell-sub">{listing.labelDate ? 'Label says ' + formatFlagDate(listing.labelDate) : 'Label date not saved'}</span>
        </>
      ),
    },
    {
      label: 'NOW',
      render: (listing) => {
        const now = getFlagNow(listing, getClaim(listing))
        return <span className={now.className}>{now.text}</span>
      },
    },
  ]

  const filters = [
    {
      label: 'Food Partner',
      value: partnerFilter,
      options: [{ value: 'all', label: 'All' }].concat(partnerIds.map((id) => ({ value: id, label: getAccount(id).name }))),
      onChange: setPartnerFilter,
    },
    {
      label: 'Listing',
      value: openFilter,
      options: [
        { value: 'open', label: 'Still open' },
        { value: 'all', label: 'All' },
      ],
      onChange: setOpenFilter,
    },
  ]

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Flagged Expiry Date"
        intro="Listings where the Food Partner confirmed an expiry date that did not match the label photo."
        listTitle={'Flagged (' + flagged.length + ')'}
        emptyText={flagged.length === 0 ? 'No flagged listings.' : 'Nothing matches your search.'}
        panelLabel="listing"
        items={onTab}
        getId={(listing) => listing.id}
        columns={columns}
        tabs={tabs}
        tabKey={tab}
        onTabChange={setTab}
        searchPlaceholder="Search listing or Food Partner"
        matchesSearch={matchesListing}
        filters={filters}
        selectable={tab === 'To check'}
        getBatchPanel={(selected, clearSelection) => ({
          pill: selected.length + ' selected',
          heading: 'Take down ' + selected.length + ' listings',
          body: <FlagBatchPanel listings={selected} adminId={account.id} onDone={clearSelection} />,
        })}
        getPanel={(listing) => ({
          pill: getFlagTab(listing),
          pillUrgent: getFlagTab(listing) === 'To check',
          heading: listing.itemName,
          body: <FlaggedDetails listing={listing} data={data} adminId={account.id} />,
        })}
      />
    )
  }

  const phoneShown = flagged.filter((listing) => getFlagTab(listing) === tab && matchesListing(listing, phoneSearch))

  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>
        Flagged Expiry Date <span className="count-pill">{flagged.length}</span>
      </h1>
      <AdminTabs tabs={tabs} tabKey={tab} onTabChange={setTab} />
      <div className="admin-tools">
        <AdminSearchBox value={phoneSearch} onChange={setPhoneSearch} placeholder="Search listing or Food Partner" />
      </div>
      {flagged.length === 0 && <p className="empty">No flagged listings.</p>}
      {flagged.length > 0 && phoneShown.length === 0 && <p className="empty">Nothing matches your search.</p>}
      {phoneShown.map((listing) => (
        <FlaggedItem key={listing.id} listing={listing} data={data} adminId={account.id} />
      ))}
    </div>
  )
}

export default AdminFlagged
