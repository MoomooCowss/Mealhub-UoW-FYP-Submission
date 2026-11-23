import { useState } from 'react'
import { Link } from 'react-router-dom'
import { login, sendPasswordReset } from '../data/store'
import { DEMO_PASSWORD } from '../data/seedData'
import DemoChooser from '../components/DemoChooser'
import Icon from '../components/Icon'

// The demo box only shows when the address ends in ?demo (for example mealhub...web.app/?demo).
// The choice is remembered for this browser tab, so it stays after logging out.
if (new URLSearchParams(window.location.search).has('demo')) {
  sessionStorage.setItem('mealhub-demo', 'yes')
}
const demoMode = sessionStorage.getItem('mealhub-demo') === 'yes'

// The first screen: log in with an email and password.
// On a wide screen a photo fills the left half and the login card sits on the right.
// In demo mode, "Log in with a demo account" opens a chooser: tap an account to log in straight away.
function Login({ onReset }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  // the sentence shown after "Forgot password" was pressed
  const [message, setMessage] = useState('')
  // true while the demo account chooser is open
  const [choosing, setChoosing] = useState(false)

  async function tryLogin(loginEmail, loginPassword) {
    setError('')
    setMessage('')
    try {
      await login(loginEmail, loginPassword)
      // App notices the login by itself and shows the homepage
    } catch (error) {
      setError('Login failed. Check the email and password.')
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    tryLogin(email.trim(), password)
  }

  // Emails a link for choosing a new password to the address in the email box.
  // The answer is the same whether or not an Account has that email.
  async function handleForgotPassword() {
    setError('')
    setMessage('')
    if (email.trim() === '') {
      setError('Type your email in the email box first, then tap "Forgot password".')
      return
    }
    const reason = await sendPasswordReset(email.trim())
    if (reason === '') {
      setMessage('If an account exists for that email, we have sent a link to reset the password.')
    } else {
      setError(reason)
    }
  }

  // Logs in as a demo account from the chooser, then closes it
  function handlePickDemo(demoEmail) {
    setChoosing(false)
    tryLogin(demoEmail, DEMO_PASSWORD)
  }

  return (
    <div className="login-page">
      {/* the photo half: only on a wide screen (see .login-photo in style.css) */}
      <div className="login-photo" role="img" aria-label="Bread on a bakery counter">
        <div className="login-photo-text">
          <div className="login-photo-title">Good food, collected before it goes to waste.</div>
          <p>Penang bakeries, shops and kitchens post their surplus. Food banks, shelters and families collect it the same day.</p>
        </div>
      </div>

      <div className="login-side">
        <div className="login-card">
          {/* the big logo, the heading and the tagline, centred */}
          <div className="login-top">
            <span className="login-logo-big" role="img" aria-label="BridgePlate logo"></span>
            <h1>User login</h1>
            <div className="brand-tagline">Rescue surplus food in Penang</div>
          </div>
          <form onSubmit={handleSubmit}>
            <label>
              Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label>
              Password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>

            {error !== '' && <p className="error">{error}</p>}
            {message !== '' && <p className="note">{message}</p>}

            <button type="submit" className="main-button main-button-plain login-button">
              Log in
            </button>
          </form>

          <div className="login-links">
            <button type="button" className="text-link" onClick={handleForgotPassword}>
              Forgot password
            </button>
            <Link to="/register" className="text-link">
              Create an account
            </Link>
          </div>

          {/* Demo accounts: only for demos, not part of the real app */}
          {demoMode && (
            <>
              <div className="login-or">or</div>
              <button type="button" className="demo-open-button" onClick={() => setChoosing(true)}>
                <Icon name="people" size={18} />
                Log in with a demo account
              </button>
            </>
          )}
        </div>
      </div>

      {choosing && <DemoChooser onPick={handlePickDemo} onClose={() => setChoosing(false)} onReset={onReset} />}
    </div>
  )
}

export default Login
