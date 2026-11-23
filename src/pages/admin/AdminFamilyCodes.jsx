import { Link } from 'react-router-dom'
import { getFamilyCodeGroups, isSuspended } from '../../data/rules'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage from './AdminTablePage'
import { FamilyCodeDetails, FamilyCodeGroup, getGroupName } from './items'

// "Suspended" when the Receiver is Suspended, otherwise "Active"
function getSuspendedText(group) {
  if (group.receiver && isSuspended(group.receiver)) {
    return 'Suspended'
  }
  return 'Active'
}

// The columns of the desktop table
const columns = [
  { label: 'Receiver', render: (group) => getGroupName(group) },
  { label: 'Unused', render: (group) => group.unused },
  { label: 'Used', render: (group) => group.used },
  { label: 'Status', render: (group) => getSuspendedText(group) },
]

// Admin detail page: the Family codes, grouped by the Receiver that made them.
function AdminFamilyCodes({ data, account }) {
  const wide = useWideScreen()

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const codeGroups = getFamilyCodeGroups(data.familyCodes, data.accounts)

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Family codes"
        intro="The Family codes each Receiver has made, and which Family used them."
        listTitle={'Receivers with codes (' + codeGroups.length + ')'}
        emptyText="No Family codes yet."
        panelLabel="Receiver"
        items={codeGroups}
        getId={(group) => group.receiverId}
        columns={columns}
        getPanel={(group) => ({
          pill: getSuspendedText(group),
          pillUrgent: false,
          heading: getGroupName(group),
          body: <FamilyCodeDetails group={group} accounts={data.accounts} />,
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
        Family codes <span className="count-pill">{codeGroups.length}</span>
      </h1>
      {codeGroups.length === 0 && <p className="empty">No Family codes yet.</p>}
      {codeGroups.map((group) => (
        <FamilyCodeGroup key={group.receiverId} group={group} accounts={data.accounts} />
      ))}
    </div>
  )
}

export default AdminFamilyCodes
