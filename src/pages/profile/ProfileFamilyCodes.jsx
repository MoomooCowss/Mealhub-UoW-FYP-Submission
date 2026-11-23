import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { cancelFamilyCode, createFamilyCode } from '../../data/store'
import { canCreateFamilyCode, filterFamilyCodes, getFamilyCodeCounts, getVerificationMessage } from '../../data/rules'
import { formatDay } from '../../data/dates'
import BackButton from '../../components/BackButton'
import ConfirmButton from '../../components/ConfirmButton'

// The filter buttons: the value that filterFamilyCodes knows, and the words on the button
const filters = [
  { value: 'All', label: 'All' },
  { value: 'Unused', label: 'Not used yet' },
  { value: 'Used', label: 'Used' },
]

// One Family code as a row of the table (stacked on a phone). A used code links to its Family's page,
// a code nobody has used has a Cancel button.
function CodeRow({ code, accounts, onCancel }) {
  const used = code.usedById !== ''
  const family = accounts.find((account) => account.id === code.usedById)

  return (
    <div className="code-row">
      <span className="family-code code-cell-code">{code.id}</span>
      <span className="code-cell" data-label="Created">
        {code.createdAt ? formatDay(code.createdAt) : '—'}
      </span>
      <span className="code-cell" data-label="Status">
        <span className={used ? 'status-pill status-pill-green' : 'status-pill status-pill-plum'}>
          {used ? 'Used' : 'Not used yet'}
        </span>
      </span>
      <span className="code-cell" data-label="Family">
        {used && family ? <Link to={'/family/' + family.id}>{family.name}</Link> : '—'}
      </span>
      <span className="code-cell" data-label="Used on">
        {used && code.usedAt ? formatDay(code.usedAt) : '—'}
      </span>
      {!used && (
        <span className="code-cancel">
          <ConfirmButton
            className="small-button"
            label="Cancel"
            question={'Cancel the Family code ' + code.id + '? It will stop working.'}
            confirmLabel="Yes, cancel code"
            onConfirm={() => onCancel(code.id)}
          />
        </span>
      )}
    </div>
  )
}

// Profile page for a Receiver: its Family codes. It creates a code, filters the list, and cancels a code nobody has used.
function ProfileFamilyCodes({ data, account }) {
  // the error shown by the Create a Family code button, and true while a code is being saved
  const [codeError, setCodeError] = useState('')
  const [creatingCode, setCreatingCode] = useState(false)
  // which Family codes are listed: 'All', 'Unused' or 'Used' (the filter buttons say "Not used yet" for 'Unused')
  const [codeFilter, setCodeFilter] = useState('All')

  if (account.role !== 'Receiver') {
    return <Navigate to="/profile" replace />
  }

  // the Family codes this Receiver created, newest first
  const myCodes = data.familyCodes.filter((code) => code.receiverId === account.id)
  myCodes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

  const counts = getFamilyCodeCounts(myCodes)

  // The store returns a sentence if the Family code could not be made
  async function handleCreateCode() {
    setCreatingCode(true)
    setCodeError(await createFamilyCode(account.id))
    setCreatingCode(false)
  }

  // A Receiver cancels one of its own Family codes that nobody has used (the ConfirmButton asks first). The store returns a sentence if it could not.
  async function handleCancelCode(code) {
    setCodeError(await cancelFamilyCode(code, account.id))
  }

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Family codes</h1>
      </div>

      <div className="summary-tiles">
        <div className="summary-tile">
          <div className="summary-value">{counts.created}</div>
          <div className="summary-label">Created</div>
        </div>
        <div className="summary-tile">
          <div className="summary-value">{counts.used}</div>
          <div className="summary-label">Used</div>
        </div>
        <div className="summary-tile">
          <div className="summary-value">{counts.unused}</div>
          <div className="summary-label">Not used yet</div>
        </div>
      </div>

      <p className="muted">
        Each code lets one household you have checked Register as a Family. Give the code to the household. It works once.
      </p>
      {/* only a Verified Receiver that is not Suspended can create codes */}
      {canCreateFamilyCode(account) ? (
        <div className="button-pair">
          <button className="small-button" onClick={handleCreateCode} disabled={creatingCode}>
            Create a Family code
          </button>
        </div>
      ) : (
        <p className="note profile-message">{getVerificationMessage(account)}</p>
      )}
      {codeError !== '' && <p className="error">{codeError}</p>}
      {myCodes.length === 0 && <p className="note profile-message">You have not created a Family code yet.</p>}
      {myCodes.length > 0 && (
        <div className="button-pair">
          {filters.map((filter) => (
            <button
              key={filter.value}
              className={filter.value === codeFilter ? 'small-button small-button-solid' : 'small-button'}
              onClick={() => setCodeFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      )}
      {myCodes.length > 0 && (
        <div className="code-table">
          <div className="code-row code-head">
            <span>Code</span>
            <span>Created</span>
            <span>Status</span>
            <span>Family</span>
            <span>Used on</span>
          </div>
          {filterFamilyCodes(myCodes, codeFilter).map((code) => (
            <CodeRow key={code.id} code={code} accounts={data.accounts} onCancel={handleCancelCode} />
          ))}
        </div>
      )}
    </div>
  )
}

export default ProfileFamilyCodes
