import { useRef, useState } from 'react'
import { shrinkListingPhoto } from '../data/photos'

// The Listing photo part of Create Listing: an Add photo button, a preview, and Change / Remove.
// photo is the Food Partner's own photo (a data URL, or '' for none). productImage is the Open Food Facts
// image found by Barcode autofill, shown until the Food Partner adds their own. onChange gets the new photo.
function PhotoPicker({ photo, productImage, onChange }) {
  const fileInput = useRef(null)
  const [error, setError] = useState('')

  async function handleFile(event) {
    const file = event.target.files[0]
    // so the same file can be picked again later
    event.target.value = ''
    if (!file) {
      return
    }
    if (!file.type.startsWith('image/')) {
      setError('Please choose a photo.')
      return
    }
    try {
      onChange(await shrinkListingPhoto(file))
      setError('')
    } catch (problem) {
      setError('Please choose a photo.')
    }
  }

  let preview = photo
  if (photo === '') {
    preview = productImage
  }

  return (
    <div className="photo-picker">
      <input ref={fileInput} type="file" accept="image/*" hidden onChange={handleFile} />
      {preview !== '' && <img className="photo photo-preview" src={preview} alt="Listing photo preview" />}
      {photo === '' && productImage !== '' && <p className="photo-caption">Product image from Open Food Facts</p>}
      <div className="button-pair">
        <button type="button" className="small-button" onClick={() => fileInput.current.click()}>
          {photo === '' ? 'Add photo' : 'Change photo'}
        </button>
        {photo !== '' && (
          <button type="button" className="small-button" onClick={() => onChange('')}>
            Remove
          </button>
        )}
      </div>
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

export default PhotoPicker
