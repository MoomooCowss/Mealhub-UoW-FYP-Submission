import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { sendFoodRequest, updateNeededCategories } from '../../data/store'
import { foodCategories, foodCategoryHints } from '../../data/seedData'
import { getNeededCategories } from '../../data/rules'
import BackButton from '../../components/BackButton'
import ProfileFormButtons from './ProfileFormButtons'

// Profile page for a Receiver or Family: the kinds of food it needs. Smart matching puts these listings first
// in "Best matches for you". Nothing ticked counts as needing every kind of food.
function ProfileFoodNeeds({ account }) {
  const [editing, setEditing] = useState(false)
  // the categories ticked while the form is open
  const [picked, setPicked] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  // the "Need something not listed?" box: what is typed, the answer to show, and whether it is being sent
  const [requestText, setRequestText] = useState('')
  const [requestMessage, setRequestMessage] = useState('')
  const [requestError, setRequestError] = useState('')
  const [sending, setSending] = useState(false)

  if (account.role !== 'Receiver' && account.role !== 'Family') {
    return <Navigate to="/profile" replace />
  }

  const needed = getNeededCategories(account)
  let neededText = 'Every kind of food'
  if (needed.length > 0) {
    neededText = needed.join(', ')
  }

  function handleEdit() {
    setPicked(needed)
    setError('')
    setEditing(true)
  }

  function handleCancel() {
    setError('')
    setEditing(false)
  }

  // Ticks or unticks one category
  function handleTick(category, ticked) {
    if (ticked) {
      setPicked(picked.concat(category))
    } else {
      setPicked(picked.filter((entry) => entry !== category))
    }
  }

  async function handleSave(event) {
    event.preventDefault()
    setSaving(true)
    // saved in the same order as the list of categories
    const reason = await updateNeededCategories(
      account.id,
      foodCategories.filter((category) => picked.includes(category))
    )
    setSaving(false)
    if (reason === '') {
      setEditing(false)
    } else {
      setError(reason)
    }
  }

  // Sends the typed food type to MealHub. The store checks the text and returns a sentence if it could not be saved.
  async function handleSendRequest(event) {
    event.preventDefault()
    setSending(true)
    setRequestMessage('')
    const reason = await sendFoodRequest(account.id, requestText)
    setSending(false)
    setRequestError(reason)
    if (reason === '') {
      setRequestText('')
      setRequestMessage('Sent. MealHub will look at it.')
    }
  }

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>Food we need</h1>
      </div>

      <p className="muted-text">
        Tick the food your {account.role === 'Family' ? 'household' : 'centre'} needs most. Smart matching puts these listings first in{' '}
        <strong>Best matches for you</strong>. You can still see and claim every listing.
      </p>

      {editing ? (
        <form onSubmit={handleSave}>
          <div className="need-list">
            {foodCategories.map((category) => (
              <label key={category} className="need-row">
                <input type="checkbox" checked={picked.includes(category)} onChange={(e) => handleTick(category, e.target.checked)} />
                <span className="need-text">
                  <span className="need-name">{category}</span>
                  <span className="muted-text">{foodCategoryHints[category]}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="muted-text">Nothing ticked counts as needing every kind of food.</p>
          <ProfileFormButtons error={error} saving={saving} onCancel={handleCancel} />
        </form>
      ) : (
        <>
          <div className="fact-list">
            <div className="fact-row">
              <span>We need</span>
              <strong>{neededText}</strong>
            </div>
          </div>
          <div className="button-pair">
            <button className="small-button" onClick={handleEdit}>
              Edit
            </button>
          </div>
        </>
      )}

      <form className="settings-card request-box" onSubmit={handleSendRequest}>
        <span className="settings-title">Need something not listed?</span>
        <span className="muted-text">Tell us, and MealHub will look at adding it as a food type.</span>
        <input
          type="text"
          value={requestText}
          maxLength={100}
          onChange={(e) => setRequestText(e.target.value)}
          placeholder="For example: baby food and formula"
          aria-label="Food type you need"
        />
        <button type="submit" className="small-button request-send" disabled={sending}>
          Send to MealHub
        </button>
        {requestError !== '' && <p className="error">{requestError}</p>}
        {requestMessage !== '' && <p className="request-sent">{requestMessage}</p>}
      </form>
    </div>
  )
}

export default ProfileFoodNeeds
