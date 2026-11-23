import { useRef, useState } from 'react'
import { prepareLabelPhoto } from '../data/photos'
import {
  findDates,
  formatLabelDate,
  getDateCheckMessage,
  getDateMismatchText,
  getLabelDateBoxValue,
  getReadDateText,
  pickDefaultLabelDate,
} from '../data/rules'
import Icon from './Icon'

// The whole Expiry date part of Create Listing: scan the date on the label first, or type it.
// A close-up Label photo is read, and the date it says fills the date box (only an empty box, or one an earlier scan filled).
// A small copy of the Label photo is handed to Create Listing with the dates, but it is only
// saved (for the Admin to see) when the Listing is flagged: the date did not match and the Food Partner ticked "I've checked".
// Otherwise the photo is thrown away. Nothing is uploaded while it is read.
// expiryDate is the date box and onExpiryChange(value) changes it. highlight shows the red "fill in" and the yellow box.
// labelDates are the different dates found in the photo (null before a scan, an empty list when none could be read).
// readDate is the one of them the Food Partner's date is compared with (null when none). labelPhoto is the small photo.
// scanFilled is the date a scan last put in the box ('' when none did).
// check is the current result against what is in the box now (null before a scan or while the box is empty).
// onRead(dates, photoDataUrl) gets the dates found in the photo and a small JPEG of it. onPick(date) picks another of the dates.
// confirmed and onConfirm are the "I've checked" tick box.
// The letters the OCR may give back: digits, month letters, space and the date separators / . - :
// (lower case is allowed too, as a label may print Nov, and findDates reads it in capitals)
const DATE_CHARACTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz /.-:'

// The ways the photo is tried, in this order, until one finds a date: the grey photo with more contrast, then black and white,
// then black and white swapped (for light text on a dark label)
const PASSES = ['grey', 'blackwhite', 'inverted']

// Reads the dates in a Label photo. One OCR worker is made and used for every pass, then closed.
// Gives the dates of the first pass that finds any (an empty list when none does).
async function readDates(label) {
  // the OCR library is big, so it is only loaded when a date is checked
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  try {
    // '11' is "sparse text": find words wherever they are on the label, not in lines of a page
    await worker.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: DATE_CHARACTERS })
    for (const pass of PASSES) {
      const result = await worker.recognize(label.getCanvas(pass))
      const dates = findDates(result.data.text)
      if (dates.length > 0) {
        return dates
      }
    }
    return []
  } finally {
    await worker.terminate()
  }
}

// Are these two dates read from a label the same date?
function sameDate(a, b) {
  return a !== null && b !== null && a.year === b.year && a.month === b.month && a.day === b.day
}

function DateCheck({ expiryDate, onExpiryChange, highlight, labelDates, readDate, labelPhoto, scanFilled, check, onRead, onPick, confirmed, onConfirm }) {
  const fileInput = useRef(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')

  async function handleFile(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) {
      return
    }
    setReading(true)
    setError('')
    try {
      const label = await prepareLabelPhoto(file)
      const dates = await readDates(label)
      onRead(dates, label.photo)
    } catch (problem) {
      setError('The date check did not work. Please try again.')
    }
    setReading(false)
  }

  // true while the date box still holds the date the scan filled in
  const filled = readDate !== null && scanFilled !== '' && expiryDate === scanFilled && scanFilled === getLabelDateBoxValue(readDate)
  // true while the date box equals the date read from the label (it gets a green border)
  const equalsRead = readDate !== null && expiryDate === getLabelDateBoxValue(readDate)
  let boxClass = ''
  if (highlight) {
    boxClass = 'fill-box'
  } else if (equalsRead) {
    boxClass = 'date-read-box'
  }
  const latestDate = labelDates === null ? null : pickDefaultLabelDate(labelDates)
  const scanned = labelDates !== null

  return (
    <div className="date-check">
      <div className="date-title">
        Expiry date
        {highlight && <span className="fill-in"> · fill in</span>}
      </div>
      <input ref={fileInput} type="file" accept="image/*" capture="environment" hidden onChange={handleFile} />

      {!scanned && (
        <>
          <button type="button" className="scan-date-button" onClick={() => fileInput.current.click()} disabled={reading}>
            <Icon name="camera" />
            Scan the date on the label
          </button>
          <div className="or-divider">
            <span>or type it</span>
          </div>
        </>
      )}
      {reading && <p className="muted">Reading the date…</p>}
      {error !== '' && <p className="error">{error}</p>}

      {scanned && readDate !== null && (
        <div className="scan-result">
          {labelPhoto !== '' && <img className="scan-thumb" src={labelPhoto} alt="The label photo" />}
          <div className="scan-result-text">
            <strong className="scan-read">{getReadDateText(readDate, filled).title}</strong>
            {getReadDateText(readDate, filled).note !== '' && <span className="muted">{getReadDateText(readDate, filled).note}</span>}
            <button type="button" className="small-button" onClick={() => fileInput.current.click()} disabled={reading}>
              Scan again
            </button>
          </div>
        </div>
      )}
      {scanned && readDate === null && (
        <div className="scan-result scan-result-amber">
          <div className="scan-result-text">
            <strong>Couldn't read a date from that photo. Type it below, or try again closer with good light.</strong>
            <button type="button" className="small-button" onClick={() => fileInput.current.click()} disabled={reading}>
              Scan again
            </button>
          </div>
        </div>
      )}

      {scanned && labelDates.length >= 2 && (
        <div className="date-pick">
          <div className="date-pick-title">Which one is the expiry date?</div>
          <div className="date-pills">
            {labelDates.map((date) => {
              const picked = sameDate(readDate, date)
              return (
                <button key={getLabelDateBoxValue(date) + date.day} type="button" className={picked ? 'date-pill date-pill-on' : 'date-pill'} onClick={() => onPick(date)}>
                  {formatLabelDate(date)}
                </button>
              )
            })}
          </div>
          {sameDate(readDate, latestDate) && <p className="hint">The later date is picked for you.</p>}
        </div>
      )}

      <label>
        <span className="date-input-label">{scanned ? 'Expiry date (change it if it is wrong)' : 'Type the expiry date'}</span>
        <input className={boxClass} type="date" value={expiryDate} onChange={(e) => onExpiryChange(e.target.value)} />
      </label>
      {!scanned && <p className="hint">Scanning fills the date for you and keeps the label photo as proof. Typing only is fine too.</p>}

      {check !== null && check.result === 'Matched' && !filled && !reading && <p className="muted">{getDateCheckMessage(check)}</p>}
      {check !== null && check.result === 'Mismatch' && !reading && (
        <div className="scan-mismatch">
          <p className="error">{getDateMismatchText(readDate, expiryDate)}</p>
          <label className="check-label">
            <input type="checkbox" checked={confirmed} onChange={(e) => onConfirm(e.target.checked)} />
            I've checked, the typed date is correct
          </label>
        </div>
      )}
    </div>
  )
}

export default DateCheck
