import { useState } from 'react'
import { Link } from 'react-router-dom'
import { assignVan, getAccount } from '../data/store'
import {
  MAIN_OUTLET_ID,
  formatClockAmPm,
  getAddressText,
  getDistanceKm,
  getListingOutlet,
  getVanChoices,
  getVanRequestAction,
  getVanRequestStatusText,
  getVanRunPreview,
  getVanStage,
  getVanWindowLabel,
} from '../data/rules'
import { toDateText } from '../data/dates'
import Icon from './Icon'
import ListingPhoto from './ListingPhoto'
import VanStagePill from './VanStagePill'

// "Sunrise Bakery" for a listing from the main outlet, or "Tanjung Fresh Mart · Gurney outlet" for an extra outlet
export function getFromText(listing) {
  const foodPartner = getAccount(listing.foodPartnerId)
  const outlet = getListingOutlet(listing, foodPartner)
  if (outlet.id === MAIN_OUTLET_ID) {
    return foodPartner.name
  }
  return foodPartner.name + ' · ' + outlet.name
}

// A phone number as a link that calls it, or nothing when there is no number
function PhoneLink({ phone }) {
  if (!phone) {
    return null
  }
  return (
    <a className="van-route-phone" href={'tel:' + phone.replace(/\s/g, '')}>
      {phone}
    </a>
  )
}

// The address of the Van status page for one van's run in the window of a Claim, such as
// /admin/van-status?day=2026-11-18&van=2&window=14 (the day, the van and the hour the window starts)
function getRunLink(claim, vanNumber) {
  const start = new Date(claim.vanWindowStart)
  return '/admin/van-status?day=' + toDateText(start) + '&van=' + vanNumber + '&window=' + start.getHours()
}

// The three van buttons and the confirm box that give a Claim to a van, or move it to another van.
// action is 'assign' or 'move' (see getVanRequestAction). onSaved gets the success line.
function VanChooser({ claim, data, action, wide, onSaved }) {
  // the van picked and waiting to be confirmed (0 when none)
  const [picked, setPicked] = useState(0)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const choices = getVanChoices(claim, data.claims, data.listings, data.accounts, data.vans)
  const choice = choices.find((item) => item.number === picked)
  const verb = action === 'move' ? 'Move' : 'Give'
  const windowLabel = getVanWindowLabel(claim.vanWindowStart)

  async function handleConfirm() {
    setSaving(true)
    const message = await assignVan(claim.id, picked)
    setError(message)
    if (message === '') {
      onSaved('Saved. Van ' + picked + ' now has this Claim on its run.')
      setPicked(0)
    }
    setSaving(false)
  }

  // the confirm box: the safe "Back" button first, then the confirm button
  let confirmBox = null
  if (choice) {
    // the van's run as it would be with this Claim on it
    const preview = getVanRunPreview(claim, choice.number, data.claims, data.listings, data.accounts)
    let vanText = 'Van ' + choice.number
    let runText = 'The ' + windowLabel + ' run'
    if (choice.driverName !== '') {
      vanText = vanText + ' (' + choice.driverName + ')'
      runText = choice.driverName + '\u2019s ' + windowLabel + ' run'
    }
    confirmBox = (
      <div className="van-confirm">
        <p>
          {verb} this Claim to <strong>{vanText}</strong>? {runText} would be:
        </p>
        <ol className="van-preview">
          {preview.map((stop) => (
            <li key={stop.kind + stop.number} className="van-preview-stop">
              <span className={stop.isNew ? 'van-preview-number van-preview-number-new' : 'van-preview-number'}>{stop.number}</span>
              <span>
                {stop.kind === 'pickup' ? 'Pickup' : 'Drop-off'} · {stop.name}
              </span>
              {stop.isNew && <span className="van-preview-tag">this Claim</span>}
            </li>
          ))}
        </ol>
        <div className="confirm-buttons">
          <button className="small-button" onClick={() => setPicked(0)} disabled={saving}>
            Back
          </button>
          <button className="small-button small-button-solid" onClick={handleConfirm} disabled={saving}>
            {'Yes, ' + verb.toLowerCase() + ' to Van ' + choice.number}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="van-chooser">
      <h2>{action === 'move' ? 'Move to another van' : 'Give it a van for ' + windowLabel}</h2>
      <div className={wide ? 'van-choices' : 'van-choices van-choices-stacked'}>
        {choices.map((item) => {
          let className = 'van-choice'
          if (item.number === picked) {
            className = 'van-choice van-choice-picked'
          }
          let name = 'Van ' + item.number
          if (item.driverName !== '') {
            name = name + ' · ' + item.driverName
          }
          return (
            <button
              key={item.number}
              className={className}
              aria-pressed={item.number === picked}
              disabled={item.full || item.current || saving}
              onClick={() => {
                setError('')
                setPicked(item.number)
              }}
            >
              <span className="van-choice-name">{name}</span>
              <span className="van-bar">
                {[1, 2, 3].map((part) => (
                  <span key={part} className={part <= item.load ? 'van-bar-part van-bar-part-on' : 'van-bar-part'}></span>
                ))}
              </span>
              <span className="van-choice-detail">{item.detail}</span>
            </button>
          )
        })}
      </div>
      {/* a link for each van to its run on the Van status page, for the day, van and window of this Claim */}
      <div className="van-run-links">
        {choices.map((item) => (
          <Link key={item.number} to={getRunLink(claim, item.number)} className="text-link">
            View Van {item.number} run ›
          </Link>
        ))}
      </div>
      {confirmBox}
      {error !== '' && <p className="error">{error}</p>}
    </div>
  )
}

// One van Claim in full, for the Admin: the item, the chips, the pickup and drop-off boxes and the van buttons.
// It is the panel on the right of the desktop page and the whole screen of the phone page.
// onSaved gets the success line after a van is saved. wide is false on the phone.
function VanRequestPanel({ claim, listing, data, now, wide, onSaved }) {
  const foodPartner = getAccount(listing.foodPartnerId)
  const receiver = getAccount(claim.receiverId)
  const outlet = getListingOutlet(listing, foodPartner)
  const distance = getDistanceKm(receiver, outlet)
  const action = getVanRequestAction(claim, listing, now)
  const statusText = getVanRequestStatusText(claim, listing, now)

  let detailLine = listing.quantity
  if (listing.estimatedWeightKg > 0) {
    detailLine = detailLine + ' · ' + listing.estimatedWeightKg + ' kg'
  }
  if (listing.foodCategory) {
    detailLine = detailLine + ' · ' + listing.foodCategory
  }

  return (
    <section className="admin-card admin-panel" aria-label="Selected van request">
      <div className="request-panel-head">
        <ListingPhoto listing={listing} className="photo-panel" />
        <div>
          <h2 className="admin-panel-heading">{listing.itemName}</h2>
          <Link to={'/listing/' + listing.id} className="text-link">
            View listing ›
          </Link>
          <div className="muted">{detailLine}</div>
        </div>
      </div>

      <div className="request-chips">
        <span className="request-chip">{getVanWindowLabel(claim.vanWindowStart)}</span>
        <span className="request-chip request-chip-amber">Pickup by {formatClockAmPm(listing.pickupBy)}</span>
        {claim.decidedAt && claim.status !== 'Cancelled' && <span className="request-chip">Approved {formatClockAmPm(claim.decidedAt)}</span>}
      </div>

      <div className={wide ? 'van-route' : 'van-route van-route-stacked'}>
        <div className="van-route-box">
          <span className="van-route-label">Pickup</span>
          <span className="van-route-name">{getFromText(listing)}</span>
          <span className="muted">{getAddressText(outlet)}</span>
          <PhoneLink phone={foodPartner.phone} />
        </div>
        <div className="van-route-arrow">
          <Icon name="arrow" size={20} />
          {distance !== null && <span>{distance} km</span>}
        </div>
        <div className="van-route-box">
          <span className="van-route-label">Drop-off</span>
          <span className="van-route-name">{receiver.name}</span>
          <span className="muted">{getAddressText(receiver)}</span>
          <PhoneLink phone={receiver.phone} />
        </div>
      </div>

      {action !== 'none' && <VanChooser key={claim.id} claim={claim} data={data} action={action} wide={wide} onSaved={onSaved} />}
      {action === 'none' && (
        <div className="van-status-words">
          <VanStagePill stage={getVanStage(claim, listing)} />
          <span>{statusText}</span>
        </div>
      )}
    </section>
  )
}

export default VanRequestPanel
