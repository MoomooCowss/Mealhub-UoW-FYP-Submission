import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { setVanHours } from '../data/store'
import { checkVanHours, getOutlets, getVanHours, getVanHourWindows, toggleVanWindow } from '../data/rules'
import Icon from '../components/Icon'

// Food Partner page: Van pickup hours of one outlet. The Food Partner taps the van windows the BridgePlate van
// may collect in (each of the 7 windows of the day is on or off). It is opened from the Outlets page.
function VanHours({ account }) {
  const { outletId } = useParams()
  const outlet = account.role === 'Food Partner' ? getOutlets(account).find((item) => item.id === outletId) : undefined
  // the form { on, windows }, started from the windows saved for the outlet (every window when none are saved)
  const [form, setForm] = useState(getVanHours(outlet))
  // the error or the success line, and true while saving
  const [error, setError] = useState('')
  const [savedCount, setSavedCount] = useState(null)
  const [saving, setSaving] = useState(false)

  if (!outlet) {
    return <Navigate to="/outlets" replace />
  }

  // The 7 windows with the form as it is now, and how many of them are picked
  const windows = getVanHourWindows(form)
  const insideCount = windows.filter((window) => window.inside).length

  // Changes one box of the form and hides the last message
  function changeBox(boxName, value) {
    setForm((oldForm) => ({ ...oldForm, [boxName]: value }))
    setError('')
    setSavedCount(null)
  }

  // Turns one van window on or off. It starts from the latest form, so quick taps one after another all count.
  function handleToggle(hour) {
    setForm((oldForm) => ({ ...oldForm, windows: toggleVanWindow(oldForm.windows, hour) }))
    setError('')
    setSavedCount(null)
  }

  // Checks the hours, then saves them. The store returns a sentence if it could not.
  async function handleSave() {
    const message = checkVanHours(form)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    const reason = await setVanHours(account.id, outletId, form)
    setSaving(false)
    setError(reason)
    if (reason === '') {
      setSavedCount(insideCount)
    }
  }

  return (
    <div className="page">
      <Link to="/outlets" className="van-hours-back">
        <Icon name="back" size={16} /> Outlets
      </Link>
      <h1>Van pickup hours</h1>
      <p className="muted">
        {account.name} · {outlet.name}, {outlet.area}
      </p>

      <div className="van-hours-card">
        <label className="switch-row van-hours-switch">
          <span className="switch-text">
            <span className="settings-title">The van may collect from this outlet</span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={form.on} onChange={(e) => changeBox('on', e.target.checked)} />
        </label>

        {form.on ? (
          <>
            <div className="settings-title van-hours-title">Receivers can pick these van windows</div>
            <div className="van-hours-chips">
              {windows.map((window) => (
                <button
                  key={window.hour}
                  type="button"
                  className={window.inside ? 'van-hours-chip van-hours-chip-in' : 'van-hours-chip'}
                  aria-pressed={window.inside}
                  onClick={() => handleToggle(window.hour)}
                >
                  {window.inside && <Icon name="check" size={14} />}
                  {window.label}
                </button>
              ))}
            </div>
            <p className="form-help">Tap a window to turn it on or off.</p>
          </>
        ) : (
          <p className="muted-text van-hours-off">Receivers cannot ask for the van on listings from this outlet.</p>
        )}
      </div>

      <button className="main-button main-button-plain" onClick={handleSave} disabled={saving}>
        Save van hours
      </button>
      {error !== '' && <p className="error">{error}</p>}
      {savedCount !== null && (
        <p className="success-text">
          {form.on ? 'Saved. New listings from this outlet offer ' + savedCount + (savedCount === 1 ? ' van window.' : ' van windows.') : 'Saved. The van will not collect from this outlet.'}
        </p>
      )}
    </div>
  )
}

export default VanHours
