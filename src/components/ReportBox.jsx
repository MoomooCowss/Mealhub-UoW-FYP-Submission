import { useState } from 'react'
import { fileReport } from '../data/store'
import { canReport, checkReport, getReportCategories } from '../data/rules'
import { formatDateTime } from '../data/dates'
import PhotoPicker from './PhotoPicker'

// The Problem reports part of a Handover record. It shows the reports already filed on this Handover
// (to the two sides of it and to the Admin), and a "Report a problem" form for a side that may still report.
// record is the Handover record, account the logged-in Account, reports the list of all Problem reports.
function ReportBox({ record, account, reports }) {
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState('')
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState('')
  const [error, setError] = useState('')
  // true while saving, so the button cannot be pressed twice
  const [saving, setSaving] = useState(false)

  const isSide = account.id === record.foodPartnerId || account.id === record.receiverId
  if (!isSide && account.role !== 'Admin') {
    return null
  }

  const myReports = reports.filter((report) => report.claimId === record.id)
  const mayReport = canReport(record, account, new Date(), reports)

  // Checks the form here first so a missing box shows at once.
  // The store checks the rules again and returns a sentence if the report could not be saved.
  async function handleSubmit() {
    const message = checkReport(account.role, category, note)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    const reason = await fileReport(record, account, { category: category, note: note, photo: photo }, reports)
    setSaving(false)
    setError(reason)
    if (reason === '') {
      setOpen(false)
    }
  }

  return (
    <div>
      <h2>Problem reports</h2>
      {myReports.length === 0 && <p className="muted">No problem has been reported on this Handover.</p>}
      {myReports.map((report) => (
        <div key={report.id} className="row-card row-card-column">
          <div className="row-card-title">
            {report.category} <span className={report.status === 'Open' ? 'badge badge-urgent' : 'badge badge-ended'}>{report.status}</span>
          </div>
          <div className="row-card-sub">
            Reported by {report.reporterName} ({report.reporterRole}) · {formatDateTime(report.createdAt)}
          </div>
          <p className="note">{report.note}</p>
          {report.photo && <img className="photo photo-preview" src={report.photo} alt="Photo with the report" />}
          {report.status === 'Reviewed' && (
            <p className="note">
              MealHub reviewed this: {report.reviewNote}
            </p>
          )}
        </div>
      ))}

      {mayReport && !open && (
        <div className="button-pair">
          <button className="small-button" onClick={() => setOpen(true)}>
            Report a problem
          </button>
        </div>
      )}
      {mayReport && open && (
        <div className="claim-box">
          <div className="row-card-sub">What went wrong?</div>
          {getReportCategories(account.role).map((choice) => (
            <label key={choice} className="check-label">
              <input type="radio" name="report-category" checked={category === choice} onChange={() => setCategory(choice)} />
              {choice}
            </label>
          ))}
          <label>
            Tell us more (5 to 300 characters)
            <textarea value={note} maxLength={300} rows={3} onChange={(e) => setNote(e.target.value)} />
          </label>
          {/* only the food can be photographed: a Food Partner's report has no photo */}
          {account.role !== 'Food Partner' && <PhotoPicker photo={photo} productImage="" onChange={setPhoto} />}
          <div className="button-pair">
            <button className="small-button small-button-solid" onClick={handleSubmit} disabled={saving}>
              Send report
            </button>
            <button className="small-button" onClick={() => setOpen(false)} disabled={saving}>
              Back
            </button>
          </div>
        </div>
      )}
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

export default ReportBox
