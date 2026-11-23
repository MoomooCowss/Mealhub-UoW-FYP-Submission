import { useState } from 'react'
import { sendPasswordReset } from '../../data/store'
import BackButton from '../../components/BackButton'

// Profile page: the email the Account logs in with, and the button that emails a link for a new password
function ProfileLogin({ account }) {
  // the sentence or error shown by the Change password button
  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')

  // Emails the person a link for choosing a new password
  async function handleChangePassword() {
    setPasswordMessage('')
    setPasswordError('')
    const reason = await sendPasswordReset(account.email)
    if (reason === '') {
      setPasswordMessage('We have emailed you a link to change your password.')
    } else {
      setPasswordError(reason)
    }
  }

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Login and password</h1>
      </div>

      {/* the email cannot be changed, so it is never a box */}
      <div className="fact-list">
        <div className="fact-row">
          <span>Email</span>
          <strong>{account.email}</strong>
        </div>
      </div>
      <p className="muted">To change your email, contact BridgePlate.</p>
      <div className="button-pair">
        <button className="small-button" onClick={handleChangePassword}>
          Change password
        </button>
      </div>
      {passwordMessage !== '' && <p className="note profile-message">{passwordMessage}</p>}
      {passwordError !== '' && <p className="error">{passwordError}</p>}
    </div>
  )
}

export default ProfileLogin
