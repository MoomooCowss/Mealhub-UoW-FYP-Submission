import { Navigate } from 'react-router-dom'
import { getProfileStatus, getRegistrationTypeLabel, getVerification, getVerificationMessage, isSuspended } from '../../data/rules'
import AccountFields from '../../components/AccountFields'
import BackButton from '../../components/BackButton'
import ProfileFormButtons from './ProfileFormButtons'
import StatusPill from './StatusPill'
import { useProfileForm } from './profileForm'

// One sentence on what the Verification means for this Account
function getMeaning(account) {
  const verification = getVerification(account)
  if (verification === 'Waiting') {
    if (account.role === 'Receiver') {
      return 'An Admin checks your registration number. Claiming waits for this.'
    }
    return 'An Admin checks your registration number. Your listings show a "not yet verified" label until then.'
  }
  if (verification === 'Verified') {
    return 'An Admin has checked your registration number.'
  }
  return ''
}

// Profile page for a Food Partner or a Receiver: the registration number (which can be edited),
// where it stands with the Admin's Verification, and what that means.
function ProfileRegistration({ account }) {
  const edit = useProfileForm(account)
  const isFoodPartner = account.role === 'Food Partner'

  if (!isFoodPartner && account.role !== 'Receiver') {
    return <Navigate to="/profile" replace />
  }

  const status = getProfileStatus(account)
  // a Rejected or Suspended Account is told why, as the other pages do
  let blockedMessage = ''
  if (isSuspended(account) || getVerification(account) === 'Rejected') {
    blockedMessage = getVerificationMessage(account)
  }

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Registration</h1>
      </div>

      {edit.editing ? (
        <form onSubmit={edit.handleSave}>
          <AccountFields role={account.role} form={edit.form} onChange={edit.changeBox} part="registration" />
          <ProfileFormButtons error={edit.error} saving={edit.saving} onCancel={edit.handleCancel} />
        </form>
      ) : (
        <>
          <div className="fact-list">
            <div className="fact-row">
              <span>Registered with</span>
              <strong>{getRegistrationTypeLabel(account.registrationType)}</strong>
            </div>
            <div className="fact-row">
              <span>{isFoodPartner ? 'SSM registration number' : 'Registration number'}</span>
              <strong>{account.registrationNumber || '-'}</strong>
            </div>
            <div className="fact-row">
              <span>Verification</span>
              <StatusPill status={status} />
            </div>
          </div>
          {getMeaning(account) !== '' && <p className="note profile-message">{getMeaning(account)}</p>}
          {blockedMessage !== '' && <p className="note profile-message">{blockedMessage}</p>}

          <div className="button-pair">
            <button className="small-button" onClick={edit.handleEdit}>
              Edit
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default ProfileRegistration
