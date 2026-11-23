import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { getAccount, removeTrustedReceiver } from '../data/store'
import BackButton from '../components/BackButton'

// Food Partner page: Trusted Receivers. Claims from these Receivers are Approved straight away.
// A Receiver is added by ticking "Always approve Claims from this Receiver" when approving a Claim,
// and removed here. It is opened from the Profile or the menu.
function TrustedReceivers({ data, account }) {
  const [error, setError] = useState('')

  if (account.role !== 'Food Partner') {
    return <Navigate to="/" replace />
  }

  // this Food Partner's settings record; a missing record means no Trusted Receivers
  const settings = data.settings.find((entry) => entry.id === account.id)
  let trustedIds = []
  if (settings && settings.trustedReceiverIds) {
    trustedIds = settings.trustedReceiverIds
  }

  // The store returns a sentence if the Receiver could not be removed
  async function handleRemove(receiverId) {
    setError(await removeTrustedReceiver(account.id, receiverId))
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Trusted Receivers</h1>
      </div>
      <p className="muted">Claims from these Receivers are Approved straight away.</p>
      {trustedIds.length === 0 && (
        <p className="note profile-message">
          You have no Trusted Receivers yet. Tick "Always approve Claims from this Receiver" when you approve a Claim to add one.
        </p>
      )}
      {trustedIds.map((receiverId) => (
        <div key={receiverId} className="trusted-row">
          <span>{getAccount(receiverId).name}</span>
          <button className="small-button" onClick={() => handleRemove(receiverId)}>
            Remove
          </button>
        </div>
      ))}
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

export default TrustedReceivers
