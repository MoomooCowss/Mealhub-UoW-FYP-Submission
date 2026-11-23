import { foodPartnerTypes } from '../data/seedData'
import { getRegistrationTypeLabel, getRegistrationTypes, hasPin } from '../data/rules'
import PinPicker from './PinPicker'

// The heading above the first group of boxes
function getHeading(role) {
  if (role === 'Food Partner') {
    return 'About your business'
  }
  if (role === 'Family') {
    return 'About you'
  }
  return 'About your organisation'
}

// The label of the name box: a Family gives the name of its contact person
function getNameLabel(role) {
  if (role === 'Food Partner') {
    return 'Business name'
  }
  if (role === 'Family') {
    return 'Contact name'
  }
  return 'Organisation name'
}

// The boxes for an Account's details, shared by the Register page and the Profile edit form.
// They are in groups with a heading each: about the business, organisation or household, the pickup address
// (Food Partners only), and the registration number in its own shaded box (not for a Family).
// A Family's Family code box is not here: only the Register page has it, because the code cannot be changed.
// form holds the text of every box, and onChange(boxName, newText) is called when a box changes.
// part chooses which boxes show: 'all' (the Register page, with headings), or one section of the Profile:
// 'details' (name, type, phone, and a Family's Area), 'location' (the address or Area, and the pin) or 'registration'.
// A Food Partner or a Receiver also puts a pin on the map: it is kept in form.lat and form.lng.
function AccountFields({ role, form, onChange, part = 'all' }) {
  const isFoodPartner = role === 'Food Partner'
  const isFamily = role === 'Family'
  const showAll = part === 'all'
  const showDetails = showAll || part === 'details'
  const showLocation = showAll || part === 'location'
  const showRegistration = showAll || part === 'registration'
  // the types this role can be registered with
  const registrationTypes = getRegistrationTypes(role)

  // The map pin moved: keep its two numbers in the form
  function handlePin(spot) {
    onChange('lat', spot.lat)
    onChange('lng', spot.lng)
  }
  let pin = null
  if (hasPin(form)) {
    pin = { lat: form.lat, lng: form.lng }
  }

  return (
    <>
      {showAll && <h2>{getHeading(role)}</h2>}
      {showDetails && (
        <label>
          {getNameLabel(role)}
          <input value={form.name} onChange={(e) => onChange('name', e.target.value)} />
        </label>
      )}

      {showDetails && isFoodPartner && (
        <label>
          Food Partner type
          <select value={form.foodPartnerType} onChange={(e) => onChange('foodPartnerType', e.target.value)}>
            {foodPartnerTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
      )}

      {showDetails && (
        <label>
          Phone
          <input type="tel" value={form.phone} onChange={(e) => onChange('phone', e.target.value)} placeholder="e.g. 012-345 6789" />
        </label>
      )}

      {/* a Receiver or a Family has no address, only an Area (a Receiver's is on the Location page) */}
      {!isFoodPartner && (showAll || showLocation || (showDetails && isFamily)) && (
        <label>
          Area
          <input value={form.area} onChange={(e) => onChange('area', e.target.value)} placeholder="e.g. George Town" />
        </label>
      )}

      {/* a Receiver puts its pin on the map, found from its Area */}
      {showLocation && role === 'Receiver' && <PinPicker value={pin} addressForm={form} onChange={handlePin} />}

      {showLocation && isFoodPartner && (
        <>
          {showAll && <h2>Pickup address</h2>}
          <p className="form-help">Receivers see the Area on your Listings. The full address is shown only after you approve their Claim.</p>
          <label>
            Unit or lot number (optional)
            <input value={form.unit} onChange={(e) => onChange('unit', e.target.value)} />
          </label>
          <label>
            Street name
            <input value={form.street} onChange={(e) => onChange('street', e.target.value)} />
          </label>
          <div className="field-pair">
            <label>
              Area
              <input value={form.area} onChange={(e) => onChange('area', e.target.value)} placeholder="e.g. George Town" />
            </label>
            <label>
              Postcode
              <input inputMode="numeric" value={form.postcode} onChange={(e) => onChange('postcode', e.target.value)} />
            </label>
          </div>
          <div className="field-pair">
            <label>
              State
              <input value={form.state} onChange={(e) => onChange('state', e.target.value)} />
            </label>
            <label>
              Country
              <input value={form.country} onChange={(e) => onChange('country', e.target.value)} />
            </label>
          </div>
          <PinPicker value={pin} addressForm={form} onChange={handlePin} />
        </>
      )}

      {/* the app only keeps this number; nobody checks it against SSM or ROS yet */}
      {showRegistration && !isFamily && (
        <div className="form-box">
          <label>
            Registered with
            {/* a type that is not one of this role's options (after changing role) shows the first line */}
            <select
              value={registrationTypes.includes(form.registrationType) ? form.registrationType : ''}
              onChange={(e) => onChange('registrationType', e.target.value)}
            >
              <option value="">Choose one</option>
              {registrationTypes.map((type) => (
                <option key={type} value={type}>
                  {getRegistrationTypeLabel(type)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {isFoodPartner ? 'SSM registration number' : 'Organisation registration number'}
            <input
              value={form.registrationNumber}
              onChange={(e) => onChange('registrationNumber', e.target.value)}
              placeholder={isFoodPartner ? 'e.g. 201901000005 or 1312525-A' : 'e.g. PPM-001-07-01012010'}
            />
          </label>
          <p className="form-help">
            The number on your registration certificate. The Admin looks it up to check that the name and status match what you
            entered here.
          </p>
        </div>
      )}
    </>
  )
}

export default AccountFields
