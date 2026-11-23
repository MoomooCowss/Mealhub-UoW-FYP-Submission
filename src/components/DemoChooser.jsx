import { useEffect } from 'react'
import { DEMO_PASSWORD, demoAccounts, demoGroups } from '../data/seedData'
import { getRoleLabel } from '../data/rules'
import ConfirmButton from './ConfirmButton'
import Icon from './Icon'

// The colour of the round badge of each role, from the palette (see the --done-bg... colours in style.css)
const BADGE_COLOURS = {
  'Food Partner': 'done',
  Receiver: 'van',
  Family: 'pending',
  'Van Driver': 'system',
  Admin: 'neutral',
}

// The first letters of the first two words of a name, such as "TF" for "Tanjung Fresh Mart"
function getInitials(name) {
  const words = name.split(' ')
  let initials = words[0].charAt(0)
  if (words.length > 1) {
    initials = initials + words[1].charAt(0)
  }
  return initials.toUpperCase()
}

// The demo account chooser of the login page: a dialog on a wide screen, a sheet from the bottom on a phone.
// The demo accounts are listed in their groups (see demoGroups in seedData.js). Tapping one logs in as it.
// onPick(email) logs in, onClose closes the chooser, onReset resets the demo data.
function DemoChooser({ onPick, onClose, onReset }) {
  // the Escape key closes the chooser too
  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  return (
    // a tap on the dimmed page around the chooser closes it
    <div className="demo-overlay" onClick={onClose}>
      <div
        className="demo-chooser"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-chooser-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="demo-chooser-head">
          <div>
            <h2 id="demo-chooser-title">Choose a demo account</h2>
            <p className="demo-chooser-note">You will be logged in straight away.</p>
          </div>
          <button type="button" className="demo-chooser-close" aria-label="Close" onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="demo-chooser-list">
          {demoGroups.map((group) => (
            <section key={group.title}>
              <div className="demo-group-head">
                <div className="demo-group-title">{group.title}</div>
                {group.hint !== '' && <div className="demo-group-hint">{group.hint}</div>}
              </div>
              {group.keys.map((key) => {
                const account = demoAccounts.find((demo) => demo.key === key)
                return (
                  <button key={key} type="button" className="demo-account" onClick={() => onPick(account.email)}>
                    <span className={'demo-badge demo-badge-' + BADGE_COLOURS[account.role]}>{getInitials(account.name)}</span>
                    <span className="demo-account-text">
                      <strong>{account.name}</strong>
                      <span>{account.email}</span>
                    </span>
                    <span className="demo-account-role">{getRoleLabel(account)}</span>
                  </button>
                )
              })}
            </section>
          ))}
        </div>

        <div className="demo-chooser-foot">
          <span>
            Demo password for all: <strong>{DEMO_PASSWORD}</strong>
          </span>
          <ConfirmButton
            className="demo-reset"
            label="Reset demo data"
            question="Reset the demo data for everyone using the app?"
            confirmLabel="Yes, reset"
            onConfirm={onReset}
          />
        </div>
      </div>
    </div>
  )
}

export default DemoChooser
