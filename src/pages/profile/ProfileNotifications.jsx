import { useState } from 'react'
import { setNotificationSetting } from '../../data/store'
import { getNotificationChoices, isNotificationOn } from '../../data/rules'
import { askForPopups, getPopupState, getPopupText } from '../../data/popups'
import BackButton from '../../components/BackButton'
import Icon from '../../components/Icon'

// Profile page for every role: whether the browser may show pop-ups on this device, and a switch for each
// type of notification the role receives. A switch saves at once and stops both the bell and the pop-up for that type.
function ProfileNotifications({ account }) {
  const [error, setError] = useState('')
  // only used to draw the page again after the browser has answered the pop-up question
  const [, setAsked] = useState(0)

  const popupState = getPopupState()
  const choices = getNotificationChoices(account.role)

  async function handleAllow() {
    await askForPopups()
    setAsked((count) => count + 1)
  }

  // Saves one switch at once
  async function handleSwitch(type, on) {
    setError('')
    setError(await setNotificationSetting(account.id, type, on))
  }

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Notifications</h1>
      </div>

      <section className="settings-card">
        <div className="settings-head">
          <span className="menu-row-icon">
            <Icon name="bell" size={20} />
          </span>
          <div>
            <div className="settings-title">Pop-ups on this device</div>
            <div className="muted-text">{getPopupText(popupState)}</div>
          </div>
        </div>
        <p className="form-help">
          Show a pop-up from your browser when something new arrives. Pop-ups only appear while MealHub is open in a tab. The bell always
          keeps the list.
        </p>
        {popupState === 'default' && (
          <button className="small-button small-button-solid popup-button" onClick={handleAllow}>
            Allow pop-ups
          </button>
        )}
        {popupState === 'denied' && <p className="form-help">To allow them, change the notification setting for this site in your browser.</p>}
      </section>

      <section className="settings-card">
        <div className="settings-title">Tell me about</div>
        {choices.map((choice) => (
          <label key={choice.type} className="switch-row">
            <span className="switch-text">
              <span className="settings-title">{choice.label}</span>
              <span className="muted-text">{choice.hint}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={isNotificationOn(account, choice.type)}
              onChange={(e) => handleSwitch(choice.type, e.target.checked)}
            />
          </label>
        ))}
      </section>
      {error !== '' && <p className="error">{error}</p>}

      <p className="muted-text">Switching a type off stops both the bell and the pop-up for it. Changes save at once.</p>
    </div>
  )
}

export default ProfileNotifications
