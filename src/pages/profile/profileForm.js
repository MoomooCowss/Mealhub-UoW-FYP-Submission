import { useState } from 'react'
import { updateAccount } from '../../data/store'
import { checkAccountDetails } from '../../data/rules'

// Builds the full edit form from an Account, with every box starting at the Account's current text.
// Each Profile section page uses it and changes only its own boxes.
export function makeProfileForm(account) {
  return {
    role: account.role,
    name: account.name,
    foodPartnerType: account.foodPartnerType || '',
    registrationNumber: account.registrationNumber || '',
    registrationType: account.registrationType || '',
    phone: account.phone || '',
    unit: account.unit || '',
    street: account.street || '',
    area: account.area,
    postcode: account.postcode || '',
    state: account.state || '',
    country: account.country || '',
    // the Account's pin is kept if it is not moved
    lat: typeof account.lat === 'number' ? account.lat : null,
    lng: typeof account.lng === 'number' ? account.lng : null,
  }
}

// The editing steps that every Profile section page shares: open the form, change a box, cancel, and save.
// It gives back what the page needs to draw the form and its Save and Cancel buttons.
// startOpen is true when the page should show the form at once (the Location page of an Account with no pin).
export function useProfileForm(account, startOpen = false) {
  // true while the section is shown as a form
  const [editing, setEditing] = useState(startOpen)
  // the text of the form's boxes
  const [form, setForm] = useState(startOpen ? makeProfileForm(account) : null)
  const [error, setError] = useState('')
  // true while the changes are being saved, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)

  // Turns the section into a form, starting with the Account's current details
  function handleEdit() {
    setForm(makeProfileForm(account))
    setError('')
    setEditing(true)
  }

  // Changes one box, keeping the others as they are
  // (the older form is passed in, so two changes in a row both stay)
  function changeBox(boxName, newText) {
    setForm((oldForm) => ({ ...oldForm, [boxName]: newText }))
  }

  function handleCancel() {
    setError('')
    setEditing(false)
  }

  // Checks the boxes, then saves. The store returns a sentence if it could not save.
  async function handleSave(event) {
    event.preventDefault()
    const message = checkAccountDetails(form)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    const reason = await updateAccount(account.id, form)
    setSaving(false)
    if (reason === '') {
      setError('')
      setEditing(false)
    } else {
      setError(reason)
    }
  }

  return { editing, form, error, saving, handleEdit, changeBox, handleCancel, handleSave }
}
