import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { register } from '../data/store'
import { checkPin, checkRegisterForm } from '../data/rules'
import AccountFields from '../components/AccountFields'
import BackButton from '../components/BackButton'

// The three roles a person can register as, with a line saying who each one is for
const roleChoices = [
  { role: 'Food Partner', text: 'A bakery, supermarket or restaurant with surplus food' },
  { role: 'Receiver', text: 'A food bank, NGO, shelter or home that collects it' },
  { role: 'Family', text: 'A household referred by a registered centre' },
]

// Register: create an Account. The person first chooses Food Partner, Receiver or Family,
// and the boxes below change to match. After it works, a "Check your email" screen is shown.
// account is the logged-in Account, or null when nobody is logged in.
function Register({ account }) {
  const navigate = useNavigate()
  // one object holds the text of every box
  const [form, setForm] = useState({
    role: 'Food Partner',
    name: '',
    foodPartnerType: 'Bakery',
    registrationNumber: '',
    registrationType: '',
    phone: '',
    unit: '',
    street: '',
    area: '',
    postcode: '',
    // the pilot is in Penang, so these two boxes start filled in; they can still be changed
    state: 'Penang',
    country: 'Malaysia',
    // only a Family uses this: the code a Receiver gave it
    familyCode: '',
    // the map pin of a Food Partner or a Receiver
    lat: null,
    lng: null,
    email: '',
    password: '',
    password2: '',
  })
  const [error, setError] = useState('')
  // true while the Account is being created, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)
  // true once the Account is made, to show the "Check your email" screen
  const [done, setDone] = useState(false)

  // Changes one box, keeping the others as they are
  // (the older form is passed in, so two changes in a row both stay)
  function changeBox(boxName, newText) {
    setForm((oldForm) => ({ ...oldForm, [boxName]: newText }))
  }

  // The store returns a sentence if the Account could not be made
  async function handleSubmit(event) {
    event.preventDefault()

    const message = checkRegisterForm(form)
    if (message !== '') {
      setError(message)
      return
    }

    // a Food Partner and a Receiver must put their location on the map (a Family has no pin)
    const pinMessage = form.role === 'Family' ? '' : checkPin(form)
    if (pinMessage !== '') {
      setError(pinMessage)
      return
    }

    setError('')
    setSaving(true)
    const reason = await register(form)
    setSaving(false)
    if (reason === '') {
      setDone(true)
    } else {
      setError(reason)
    }
  }

  // Someone who already has an Account and opens this page goes to the homepage instead.
  // Not while saving or done: then the Account is the one just made here.
  if (account && !account.missing && !saving && !done) {
    return <Navigate to="/" replace />
  }

  if (done) {
    return (
      <div className="page">
        <h1>Check your email</h1>
        <p className="muted">We have sent a confirmation link to {form.email.trim()}. Open it to confirm your email.</p>
        <p className="muted">If you cannot find the email, look in the spam folder.</p>
        {/* replace: so the Back button does not return to this screen */}
        <button className="main-button main-button-plain" onClick={() => navigate('/', { replace: true })}>
          Continue
        </button>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Register</h1>
      </div>

      <h2>I am registering as</h2>
      {roleChoices.map((choice) => (
        <button
          key={choice.role}
          type="button"
          className={form.role === choice.role ? 'role-card role-card-active' : 'role-card'}
          aria-pressed={form.role === choice.role}
          onClick={() => changeBox('role', choice.role)}
        >
          <span className="role-dot" />
          <span>
            <span className="role-card-title">{choice.role}</span>
            <span className="role-card-sub">{choice.text}</span>
          </span>
        </button>
      ))}

      <form onSubmit={handleSubmit}>
        <AccountFields role={form.role} form={form} onChange={changeBox} />

        {/* only a Family has a Family code to type in */}
        {form.role === 'Family' && (
          <div className="form-box">
            <label>
              Family code
              <input
                value={form.familyCode}
                onChange={(e) => changeBox('familyCode', e.target.value)}
                placeholder="e.g. K7QM-2XHP"
              />
            </label>
            <p className="form-help">The code a registered centre gave you.</p>
          </div>
        )}

        <h2>Login details</h2>
        <label>
          Email
          <input type="email" value={form.email} onChange={(e) => changeBox('email', e.target.value)} />
        </label>
        <div className="field-pair">
          <label>
            Password
            <input type="password" value={form.password} onChange={(e) => changeBox('password', e.target.value)} />
          </label>
          <label>
            Confirm
            <input type="password" value={form.password2} onChange={(e) => changeBox('password2', e.target.value)} />
          </label>
        </div>
        <p className="form-help">At least 8 characters.</p>

        {error !== '' && <p className="error">{error}</p>}

        <button type="submit" className="main-button main-button-plain" disabled={saving}>
          Register
        </button>
      </form>

      <Link to="/" className="text-link">
        Already have an account? Log in
      </Link>
    </div>
  )
}

export default Register
