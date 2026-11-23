import { useEffect, useRef } from 'react'

// The "Log out of MealHub?" question: a white card over a dimmed page, so nobody logs out by accident.
// Cancel, a tap on the dim page or Escape closes it (onCancel); the red button logs out (onConfirm).
function LogoutDialog({ account, onCancel, onConfirm }) {
  const cancelRef = useRef(null)

  // Put the cursor on Cancel when the question opens, the safe choice, so Enter does not log out
  useEffect(() => {
    cancelRef.current.focus()
  }, [])

  // Escape closes the question
  useEffect(() => {
    function handleKey(event) {
      if (event.key === 'Escape') {
        onCancel()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [onCancel])

  return (
    <div className="logout-overlay" onClick={onCancel}>
      <div
        className="logout-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="logout-title">Log out of MealHub?</h2>
        <p>
          You are logged in as <strong>{account.name}</strong>. You will need your email and password to log in again.
        </p>
        <div className="logout-buttons">
          <button ref={cancelRef} className="small-button" onClick={onCancel}>
            Cancel
          </button>
          <button className="small-button small-button-danger" onClick={onConfirm}>
            Log out
          </button>
        </div>
      </div>
    </div>
  )
}

export default LogoutDialog
