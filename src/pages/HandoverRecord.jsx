import { useParams } from 'react-router-dom'
import { formatDate, formatDateTime } from '../data/dates'
import { getVanWindowText } from '../data/rules'
import BackButton from '../components/BackButton'
import ListingPhoto from '../components/ListingPhoto'
import ReportBox from '../components/ReportBox'

// The saved proof of one Handover, to read only. The record is found by its Claim's id.
// It shows the copies saved at the Handover, so later changes to the listing or Accounts do not alter it.
function HandoverRecord({ data, account }) {
  const { claimId } = useParams()
  const record = data.handovers.find((entry) => entry.id === claimId)

  if (!record) {
    return (
      <div className="page">
        <BackButton />
        <p className="empty">Handover record not found.</p>
      </div>
    )
  }

  // the Family tag, as it is shown elsewhere in the app
  let receiverText = record.receiverName
  if (record.receiverRole === 'Family') {
    receiverText = receiverText + ' · Family'
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Handover record</h1>
      </div>

      <div className="row-card">
        <ListingPhoto listing={record} className="photo-row" />
        <div className="row-card-text">
          <div className="row-card-title">{record.itemName}</div>
          <div className="row-card-sub">{record.quantity}</div>
          <div className="row-card-sub">Expires {formatDate(record.expiryDate)}</div>
        </div>
      </div>
      {record.photoSource === 'Open Food Facts' && <p className="photo-caption">Product image from Open Food Facts</p>}

      <div className="fact-list">
        {record.ingredients && (
          <div className="fact-row fact-row-stacked">
            <span>Ingredients</span>
            <strong>{record.ingredients}</strong>
          </div>
        )}
        {record.barcode && (
          <div className="fact-row">
            <span>Barcode</span>
            <strong>{record.barcode}</strong>
          </div>
        )}
        <div className="fact-row">
          <span>Given by</span>
          <strong>{record.foodPartnerName}</strong>
        </div>
        <div className="fact-row">
          <span>Taken by</span>
          <strong>{receiverText}</strong>
        </div>
        <div className="fact-row">
          <span>Claimed</span>
          <strong>{formatDateTime(record.claimCreatedAt)}</strong>
        </div>
        <div className="fact-row">
          <span>Approved</span>
          <strong>{formatDateTime(record.approvedAt)}</strong>
        </div>
        <div className="fact-row">
          <span>Handed over</span>
          <strong>{formatDateTime(record.handedOverAt)}</strong>
        </div>
      </div>

      {/* a van Handover also saves which van, which driver and when */}
      {record.vanNumber && (
        <div className="fact-list">
          <div className="fact-row">
            <span>Delivered by</span>
            <strong>
              Van {record.vanNumber} ({record.driverName})
            </strong>
          </div>
          <div className="fact-row">
            <span>Van window</span>
            <strong>{getVanWindowText(record.vanWindowStart, new Date())}</strong>
          </div>
          <div className="fact-row">
            <span>Picked up by the van</span>
            <strong>{formatDateTime(record.vanPickedUpAt)}</strong>
          </div>
          <div className="fact-row">
            <span>Delivered</span>
            <strong>{formatDateTime(record.handedOverAt)}</strong>
          </div>
        </div>
      )}

      {record.latePickup === true && <p className="note">Picked up late (marked by Food Partner)</p>}

      <h2>Inspection result: {record.inspectionResult}</h2>
      <div className="fact-list">
        <div className="fact-row">
          <span>Packaging intact</span>
          <strong>{record.inspection.packagingIntact ? 'Yes' : 'No'}</strong>
        </div>
        <div className="fact-row">
          <span>Within expiry date</span>
          <strong>{record.inspection.withinExpiry ? 'Yes' : 'No'}</strong>
        </div>
        <div className="fact-row">
          <span>Looks and smells normal</span>
          <strong>{record.inspection.looksNormal ? 'Yes' : 'No'}</strong>
        </div>
      </div>
      {record.inspection.note !== '' && <p className="note">Comment: {record.inspection.note}</p>}

      <ReportBox record={record} account={account} reports={data.reports} />
    </div>
  )
}

export default HandoverRecord
