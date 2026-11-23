import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getLowReliabilityAccounts, getReliabilityText, isSuspended, matchesScoreFilter, matchesSearch } from '../../data/rules'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage, { AdminSearchBox } from './AdminTablePage'
import { ReliabilityDetails, LowReliabilityItem } from './items'

// "Suspended" or "Active"
function getSuspendedText(entry) {
  if (isSuspended(entry.account)) {
    return 'Suspended'
  }
  return 'Active'
}

// Does an entry fit what was typed in the search box? Name or email.
function matchesEntry(entry, search) {
  return matchesSearch(search, [entry.account.name, entry.account.email])
}

// The columns of the desktop table
const columns = [
  { label: 'Name', render: (entry) => entry.account.name },
  { label: 'Role', render: (entry) => entry.account.role },
  { label: 'Reliability', render: (entry) => getReliabilityText(entry.counts) },
  { label: 'Status', render: (entry) => getSuspendedText(entry) },
]

// Admin detail page: the Receivers and Families under 60% Reliability score.
function AdminReliability({ data, account }) {
  const wide = useWideScreen()
  const [roleFilter, setRoleFilter] = useState('all')
  const [scoreFilter, setScoreFilter] = useState('all')
  // Active Accounts are shown to begin with: a Suspended one has been dealt with
  const [statusFilter, setStatusFilter] = useState('active')
  // the search box of the phone view (the desktop table keeps its own)
  const [phoneSearch, setPhoneSearch] = useState('')

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const lowReliability = getLowReliabilityAccounts(data.accounts, data.claims)
  const intro = 'Under 60% with at least 3 scored Claims. Suspending is always your decision.'

  // the entries that fit the Role, Score and Status filters
  const filtered = lowReliability.filter((entry) => {
    if (roleFilter !== 'all' && entry.account.role !== roleFilter) {
      return false
    }
    if (!matchesScoreFilter(entry, scoreFilter)) {
      return false
    }
    if (statusFilter === 'active') {
      return !isSuspended(entry.account)
    }
    return statusFilter === 'all' || isSuspended(entry.account)
  })

  const filters = [
    {
      label: 'Role',
      value: roleFilter,
      options: [
        { value: 'all', label: 'All' },
        { value: 'Receiver', label: 'Receiver' },
        { value: 'Family', label: 'Family' },
      ],
      onChange: setRoleFilter,
    },
    {
      label: 'Score',
      value: scoreFilter,
      options: [
        { value: 'all', label: 'All under 60%' },
        { value: 'under40', label: 'Under 40%' },
        { value: 'between', label: '40 to 59%' },
      ],
      onChange: setScoreFilter,
    },
    {
      label: 'Status',
      value: statusFilter,
      options: [
        { value: 'active', label: 'Active' },
        { value: 'suspended', label: 'Suspended' },
        { value: 'all', label: 'All' },
      ],
      onChange: setStatusFilter,
    },
  ]

  const phoneShown = lowReliability.filter((entry) => matchesEntry(entry, phoneSearch))

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Low reliability"
        intro={intro}
        listTitle={'Under 60% (' + lowReliability.length + ')'}
        emptyText={lowReliability.length === 0 ? 'Nobody is under 60%.' : 'Nothing matches your filters.'}
        panelLabel="account"
        items={filtered}
        getId={(entry) => entry.account.id}
        columns={columns}
        searchPlaceholder="Search name or email"
        matchesSearch={matchesEntry}
        filters={filters}
        getPanel={(entry) => ({
          pill: isSuspended(entry.account) ? 'Suspended' : 'Low reliability',
          pillUrgent: false,
          heading: entry.account.name,
          body: <ReliabilityDetails entry={entry} />,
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
        Low reliability <span className="count-pill">{lowReliability.length}</span>
      </h1>
      <p className="muted">{intro}</p>
      <div className="admin-tools">
        <AdminSearchBox value={phoneSearch} onChange={setPhoneSearch} placeholder="Search name or email" />
      </div>
      {lowReliability.length === 0 && <p className="empty">Nobody is under 60%.</p>}
      {lowReliability.length > 0 && phoneShown.length === 0 && <p className="empty">Nothing matches your search.</p>}
      {phoneShown.map((entry) => (
        <LowReliabilityItem key={entry.account.id} entry={entry} />
      ))}
    </div>
  )
}

export default AdminReliability
