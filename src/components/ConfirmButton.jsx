import { useState } from 'react'

// A button that asks "are you sure?" in the page before it does anything (no browser popup).
// Tapping it swaps the button for a small box with the question, a confirm button and a "Keep it" button.
// onConfirm may be async; both buttons are disabled while it runs, then the box closes.
// className is for the first button, such as "small-button". disabled switches that first button off.
// text (optional) is a longer sentence under the question.
function ConfirmButton({ label, question, text = '', confirmLabel, onConfirm, className, disabled, keepLabel = 'Keep it' }) {
  const [asking, setAsking] = useState(false)
  // true while onConfirm is running
  const [working, setWorking] = useState(false)

  async function handleConfirm() {
    setWorking(true)
    await onConfirm()
    setWorking(false)
    setAsking(false)
  }

  if (!asking) {
    return (
      <button type="button" className={className + ' small-button-caution'} onClick={() => setAsking(true)} disabled={disabled}>
        {label}
      </button>
    )
  }

  return (
    <div className="confirm-box">
      <p className="confirm-question">{question}</p>
      {text !== '' && <p className="confirm-text">{text}</p>}
      <div className="confirm-buttons">
        {/* the safe choice comes first, where the first tap landed, so a double tap cannot confirm by accident */}
        <button type="button" className="small-button" onClick={() => setAsking(false)} disabled={working}>
          {keepLabel}
        </button>
        <button type="button" className="small-button small-button-danger" onClick={handleConfirm} disabled={working}>
          {confirmLabel}
        </button>
      </div>
    </div>
  )
}

export default ConfirmButton
