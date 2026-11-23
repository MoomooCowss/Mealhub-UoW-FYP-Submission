import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { formatClock, getRunStops } from '../data/rules'
import BackButton from '../components/BackButton'
import RunStops from '../components/RunStops'

// The Van Driver's pickup stop: the stop's details and the pickup QR, which the Food Partner scans on its Scan page
// (or types the code) to confirm that it gave the food to the van.
function RunPickup({ data, account }) {
  const { claimId } = useParams()
  const claim = data.claims.find((entry) => entry.id === claimId)
  // the QR drawn as a picture ('' until it is ready)
  const [qrPicture, setQrPicture] = useState('')

  // the pickup code, or '' while the Claim has none
  let code = ''
  if (claim && claim.vanPickupCode) {
    code = claim.vanPickupCode
  }

  // Draws the QR picture of the pickup code whenever the code is known
  useEffect(() => {
    if (code === '') {
      return
    }
    QRCode.toDataURL(code, { width: 240, margin: 1 }).then(setQrPicture)
  }, [code])

  // the stop of this Claim on the van's run sheet
  let stop
  if (claim && account.vanNumber && claim.vanNumber === account.vanNumber) {
    stop = getRunStops(account.vanNumber, claim.vanWindowStart, data.claims, data.listings, data.accounts).find(
      (entry) => entry.kind === 'pickup' && entry.claimId === claimId
    )
  }
  if (!stop) {
    return (
      <div className="page">
        <BackButton />
        <p className="empty">Stop not found.</p>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Pickup · stop {stop.number}</h1>
      </div>

      <RunStops stops={[stop]} />

      {stop.state === 'cancelled' && <p className="note">This stop was cancelled. Skip it.</p>}
      {claim.vanPickedUpAt && <p className="note">The Food Partner gave the food to the van at {formatClock(claim.vanPickedUpAt)}.</p>}

      {stop.state !== 'cancelled' && !claim.vanPickedUpAt && (
        <>
          <h2>Show this to the Food Partner</h2>
          <div className="qr-box">
            {qrPicture !== '' && <img className="qr-picture" src={qrPicture} alt={'QR code ' + code} />}
            <div className="handover-code">{code}</div>
            <p className="action-hint">The Food Partner scans this on their Scan page, or types the code.</p>
          </div>
        </>
      )}
    </div>
  )
}

export default RunPickup
