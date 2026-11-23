import { useState } from 'react'
import { deleteListing } from '../data/store'
import ConfirmButton from './ConfirmButton'

// The red "Delete listing" button of a Food Partner's own listing, with the "Delete this listing?" box in the page.
// Show it only while canDeleteListing says the listing can be deleted. The store checks the rule again on fresh data
// and returns a sentence if it was not allowed (for example when a Claim just arrived); that sentence shows under the button.
// onDeleted (optional) runs after the listing was deleted.
function DeleteListingButton({ listing, account, onDeleted }) {
  const [error, setError] = useState('')

  async function handleDelete() {
    const reason = await deleteListing(listing.id, account.id)
    setError(reason)
    if (reason === '' && onDeleted) {
      onDeleted()
    }
  }

  return (
    <div className="delete-listing">
      <ConfirmButton
        className="small-button delete-listing-button"
        label="Delete listing"
        question="Delete this listing?"
        text="Receivers and Families will no longer see it, and it leaves My Listings. This cannot be undone."
        confirmLabel="Yes, delete"
        onConfirm={handleDelete}
      />
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

export default DeleteListingButton
