import L from 'leaflet'
import { MapContainer, Marker, TileLayer } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { Navigate } from 'react-router-dom'
import { hasPin } from '../../data/rules'
import AccountFields from '../../components/AccountFields'
import BackButton from '../../components/BackButton'
import ProfileFormButtons from './ProfileFormButtons'
import { useProfileForm } from './profileForm'

// The same plain navy dot as the PinPicker (see .map-pin in style.css)
const pinIcon = L.divIcon({ className: 'map-pin', iconSize: [26, 26], iconAnchor: [13, 13] })

// A small map that only shows the pin: it cannot be dragged or zoomed
function MapPreview({ pin }) {
  return (
    <MapContainer
      className="profile-map"
      center={[pin.lat, pin.lng]}
      zoom={16}
      dragging={false}
      zoomControl={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      touchZoom={false}
      boxZoom={false}
      keyboard={false}
      tap={false}
    >
      <TileLayer attribution="© OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Marker position={[pin.lat, pin.lng]} icon={pinIcon} interactive={false} />
    </MapContainer>
  )
}

// Profile page for a Food Partner or a Receiver: where it is. It shows the map pin, the pickup address (Food Partner)
// or the Area (Receiver), and a button that opens the form for changing them and the pin.
function ProfileLocation({ account }) {
  const edit = useProfileForm(account, !hasPin(account))
  const isFoodPartner = account.role === 'Food Partner'
  const pinned = hasPin(account)

  if (!isFoodPartner && account.role !== 'Receiver') {
    return <Navigate to="/profile" replace />
  }

  // With no pin the form stays open, so the person can add one
  const showForm = edit.editing || !pinned

  return (
    <div className="page profile-page">
      <div className="page-top">
        <BackButton />
        <h1>{isFoodPartner ? 'Pickup address and map' : 'Location'}</h1>
      </div>

      {!pinned && <p className="note profile-message">Add your location on the map.</p>}

      {showForm ? (
        <form onSubmit={edit.handleSave}>
          <AccountFields role={account.role} form={edit.form} onChange={edit.changeBox} part="location" />
          {/* with no pin there is nothing to go back to, so there is no Cancel button */}
          <ProfileFormButtons error={edit.error} saving={edit.saving} onCancel={pinned ? edit.handleCancel : null} />
        </form>
      ) : (
        <>
          <MapPreview pin={account} />
          <p className="muted profile-message">Your pin is used for distances and van bookings.</p>

          <div className="fact-list">
            {isFoodPartner ? (
              <>
                <div className="fact-row">
                  <span>Unit or lot number</span>
                  <strong>{account.unit || '-'}</strong>
                </div>
                <div className="fact-row">
                  <span>Street name</span>
                  <strong>{account.street}</strong>
                </div>
                <div className="fact-row">
                  <span>Area</span>
                  <strong>{account.area}</strong>
                </div>
                <div className="fact-row">
                  <span>Postcode</span>
                  <strong>{account.postcode}</strong>
                </div>
                <div className="fact-row">
                  <span>State</span>
                  <strong>{account.state}</strong>
                </div>
                <div className="fact-row">
                  <span>Country</span>
                  <strong>{account.country}</strong>
                </div>
              </>
            ) : (
              <div className="fact-row">
                <span>Area</span>
                <strong>{account.area}</strong>
              </div>
            )}
          </div>

          <div className="button-pair">
            <button className="small-button" onClick={edit.handleEdit}>
              Change location
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default ProfileLocation
