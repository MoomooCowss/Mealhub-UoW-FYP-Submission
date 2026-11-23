import { useState } from 'react'
import { Link } from 'react-router-dom'
import { rejectAccount } from '../../data/store'
import {
  checkBatchRejectReason,
  getAllRegistrationTypes,
  getRegistrationTypeShortLabel,
  getWaitingAccounts,
  makeBatchRejectReason,
  matchesSearch,
} from '../../data/rules'
import { formatDate, toDateText } from '../../data/dates'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage, { AdminSearchBox } from './AdminTablePage'
import { REJECT_RESULT_TEXT, RejectReasonFields, VerificationDetails, VerificationItem } from './items'

// The date an Account registered, such as "8 Oct 2026". Accounts made before this was saved have none, so show a dash.
export function getRegisteredText(account) {
  if (!account.createdAt) {
    return '-'
  }
  return formatDate(toDateText(new Date(account.createdAt)))
}

// The role of an Account, with the Food Partner type, such as "Food Partner · Bakery"
export function getRoleText(account) {
  if (account.role === 'Food Partner') {
    return account.role + ' · ' + account.foodPartnerType
  }
  return account.role
}

// Does an Account fit what was typed in the search box? Name, email or registration number.
function matchesAccount(account, search) {
  return matchesSearch(search, [account.name, account.email, account.registrationNumber])
}

// The columns of the desktop table. The name has the email under it in small muted text.
const columns = [
  {
    label: 'Name',
    render: (account) => (
      <>
        {account.name}
        <span className="admin-cell-sub">{account.email}</span>
      </>
    ),
  },
  { label: 'Role', render: (account) => getRoleText(account) },
  { label: 'Registered with', render: (account) => getRegistrationTypeShortLabel(account.registrationType) },
  { label: 'Number', render: (account) => account.registrationNumber || '-', mono: true },
  { label: 'Registered', render: (account) => getRegisteredText(account) },
]

// The panel for several ticked Accounts: one reason (and a note) to Reject all of them.
// There is no batch Verify: each Account's number must be looked up by hand, in the single panel.
// Each Account is rejected with the same store function as a single Reject, one after another.
function RejectBatchPanel({ accounts, onDone }) {
  const [choice, setChoice] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleReject() {
    const message = checkBatchRejectReason(choice, note)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    setError('')
    const reason = makeBatchRejectReason(choice, note)
    const problems = []
    for (const account of accounts) {
      const result = await rejectAccount(account.id, reason)
      if (result !== '') {
        problems.push(account.name + ': ' + result)
      }
    }
    setSaving(false)
    if (problems.length > 0) {
      setError('Some could not be rejected. ' + problems.join(' '))
      return
    }
    onDone()
  }

  return (
    <>
      <p className="muted">{accounts.map((account) => account.name).join(', ')}</p>
      <div className="report-block-label">ONE REASON FOR ALL OF THEM</div>
      <RejectReasonFields name="batch-reason" choice={choice} note={note} onChoice={setChoice} onNote={setNote} />
      <p className="muted">{REJECT_RESULT_TEXT}</p>
      {error !== '' && <p className="error">{error}</p>}
      <div className="admin-actions">
        <button className="small-button small-button-danger" onClick={handleReject} disabled={saving}>
          Reject {accounts.length} accounts
        </button>
        <button className="small-button" onClick={onDone} disabled={saving}>
          Cancel
        </button>
      </div>
    </>
  )
}

// Admin detail page: the Accounts waiting for verification.
function AdminVerification({ data, account }) {
  const wide = useWideScreen()
  const [roleFilter, setRoleFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  // the search box of the phone view (the desktop table keeps its own)
  const [phoneSearch, setPhoneSearch] = useState('')

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const waiting = getWaitingAccounts(data.accounts)

  // the Role and Registered with filters
  const filtered = waiting.filter((entry) => {
    if (roleFilter !== 'all' && entry.role !== roleFilter) {
      return false
    }
    return typeFilter === 'all' || entry.registrationType === typeFilter
  })

  const filters = [
    {
      label: 'Role',
      value: roleFilter,
      options: [
        { value: 'all', label: 'All' },
        { value: 'Food Partner', label: 'Food Partner' },
        { value: 'Receiver', label: 'Receiver' },
      ],
      onChange: setRoleFilter,
    },
    {
      label: 'Registered with',
      value: typeFilter,
      options: [{ value: 'all', label: 'All' }].concat(
        getAllRegistrationTypes().map((type) => ({ value: type, label: getRegistrationTypeShortLabel(type) }))
      ),
      onChange: setTypeFilter,
    },
  ]

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Verification"
        intro="MealHub does not certify food as safe. Verification checks who an organisation is, not its food."
        listTitle={'Waiting (' + waiting.length + ')'}
        emptyText={waiting.length === 0 ? 'Nobody is waiting for verification.' : 'Nothing matches your search.'}
        panelLabel="account"
        items={filtered}
        getId={(entry) => entry.id}
        columns={columns}
        searchPlaceholder="Search name, email or registration number"
        matchesSearch={matchesAccount}
        filters={filters}
        selectable
        getBatchPanel={(selected, clearSelection) => ({
          pill: selected.length + ' selected',
          heading: 'Reject ' + selected.length + ' accounts',
          body: <RejectBatchPanel accounts={selected} onDone={clearSelection} />,
        })}
        getPanel={(entry) => ({
          pill: 'Waiting to be verified',
          pillUrgent: true,
          heading: entry.name,
          body: <VerificationDetails account={entry} />,
        })}
      />
    )
  }

  const phoneShown = waiting.filter((entry) => matchesAccount(entry, phoneSearch))

  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>
        Verification <span className="count-pill">{waiting.length}</span>
      </h1>
      <div className="admin-tools">
        <AdminSearchBox value={phoneSearch} onChange={setPhoneSearch} placeholder="Search name, email or registration number" />
      </div>
      {waiting.length === 0 && <p className="empty">Nobody is waiting for verification.</p>}
      {waiting.length > 0 && phoneShown.length === 0 && <p className="empty">Nothing matches your search.</p>}
      {phoneShown.map((entry) => (
        <VerificationItem key={entry.id} account={entry} />
      ))}
    </div>
  )
}

export default AdminVerification
