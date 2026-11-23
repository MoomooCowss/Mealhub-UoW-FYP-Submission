import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addDriver, deleteVan, saveVan, updateDriver } from '../../data/store'
import {
  CLAIMS_PER_VAN,
  VAN_STATUSES,
  checkDriverForm,
  checkVanForm,
  countVanClaimsToDeliver,
  getActiveVans,
  getDriverVanText,
  getDrivers,
  getNextVanNumber,
  getVanDriver,
  getVanOptionText,
} from '../../data/rules'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import ConfirmButton from '../../components/ConfirmButton'
import { AdminCount } from './AdminTablePage'

// The pill with the van's status: green when Active, amber when In repair, grey when Inactive
function VanStatusPill({ status }) {
  let colour = 'green'
  if (status === 'In repair') {
    colour = 'amber'
  } else if (status === 'Inactive') {
    colour = 'grey'
  }
  return <span className={'status-pill status-pill-' + colour}>{status}</span>
}

// The driver of a van as text: the name, or "No driver yet"
function getDriverText(van, accounts) {
  const driver = getVanDriver(van.number, accounts)
  if (driver) {
    return driver.name
  }
  return 'No driver yet'
}

// The edit form of one van: plate, vehicle, driver and status, with Save and Delete van.
// van is the van to edit, or for a new van (isNew) a van with the next number and empty fields.
// onSaved(number) is called after a new van is saved, onDeleted() after the van is deleted.
// The page gives the panel a key, so a new van is picked with fresh boxes.
function VanPanel({ van, isNew, data, onSaved, onDeleted }) {
  const currentDriver = getVanDriver(van.number, data.accounts)
  const [plate, setPlate] = useState(van.plate)
  const [vehicle, setVehicle] = useState(van.vehicle || '')
  const [driverId, setDriverId] = useState(currentDriver ? currentDriver.id : '')
  const [status, setStatus] = useState(van.status)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // true after Delete van is pressed on a van that still has Claims to deliver
  const [showBlocked, setShowBlocked] = useState(false)
  const [saving, setSaving] = useState(false)

  const drivers = data.accounts.filter((account) => account.role === 'Van Driver')
  const toDeliver = isNew ? 0 : countVanClaimsToDeliver(van.number, data.claims, data.listings, new Date())

  async function handleSave() {
    const form = { number: van.number, plate: plate, vehicle: vehicle, status: status, driverId: driverId }
    const message = checkVanForm(form, data.vans, isNew)
    if (message !== '') {
      setError(message)
      setNotice('')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    const result = await saveVan(form, isNew)
    setSaving(false)
    if (result !== '') {
      setError(result)
      return
    }
    if (isNew) {
      onSaved(van.number)
    } else {
      setNotice('Saved.')
    }
  }

  async function handleDelete() {
    const result = await deleteVan(van.number)
    if (result !== '') {
      setError(result)
      return
    }
    onDeleted()
  }

  // the name of a driver in the list, with the van they have now when it is another van
  function getDriverOption(driver) {
    if (driver.vanNumber && driver.vanNumber !== van.number) {
      return driver.name + ' (now on Van ' + driver.vanNumber + ')'
    }
    return driver.name
  }

  return (
    <section className="admin-card admin-panel" aria-label={'Van ' + van.number}>
      <h2 className="admin-panel-heading">Van {van.number}</h2>

      <label>
        Plate number
        <input type="text" value={plate} maxLength={12} onChange={(e) => setPlate(e.target.value)} />
      </label>
      <label>
        Vehicle (make, model, notes)
        <input type="text" value={vehicle} maxLength={60} onChange={(e) => setVehicle(e.target.value)} />
      </label>
      <label>
        Driver
        <select value={driverId} onChange={(e) => setDriverId(e.target.value)}>
          <option value="">No driver yet</option>
          {drivers.map((driver) => (
            <option key={driver.id} value={driver.id}>
              {getDriverOption(driver)}
            </option>
          ))}
        </select>
      </label>

      <div className="report-block-label">STATUS</div>
      <div className="admin-actions van-status-toggle">
        {VAN_STATUSES.map((name) => (
          <button
            key={name}
            className={name === status ? 'small-button small-button-solid' : 'small-button'}
            aria-pressed={name === status}
            onClick={() => setStatus(name)}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="muted">
        Active vans take Claims. In repair and Inactive vans get no new Claims; each van window then has {CLAIMS_PER_VAN} fewer places.
      </p>

      {error !== '' && <p className="error">{error}</p>}
      {notice !== '' && <p className="muted">{notice}</p>}
      {showBlocked && toDeliver > 0 && (
        <div className="van-blocked">
          Van {van.number} still has <strong>{toDeliver === 1 ? '1 Claim' : toDeliver + ' Claims'} booked</strong> from today on. Wait until they are
          delivered or move them on Van status before deleting it.
        </div>
      )}

      {/* admin-actions-start: the buttons keep their own height when Delete opens its question box */}
      <div className="admin-actions admin-actions-start">
        <button className="small-button small-button-solid" onClick={handleSave} disabled={saving}>
          Save
        </button>
        {!isNew && toDeliver > 0 && (
          <button className="small-button small-button-caution" onClick={() => setShowBlocked(true)}>
            Delete van
          </button>
        )}
        {!isNew && toDeliver === 0 && (
          <ConfirmButton
            label="Delete van"
            question={'Delete Van ' + van.number + '? This cannot be undone.'}
            confirmLabel="Yes, delete"
            keepLabel="Keep it"
            className="small-button"
            onConfirm={handleDelete}
          />
        )}
      </div>
    </section>
  )
}

// The form of one driver. For a new driver (isNew): name, login email, phone, first password and van, and Add driver.
// For an existing driver: name, phone and van can change, the email is only shown, and there is no password. The button is Save.
// The Admin makes the login because drivers work for MealHub and do not sign up themselves.
// The page gives the panel a key, so a different driver is picked with fresh boxes.
function DriverPanel({ driver, isNew, data }) {
  const [name, setName] = useState(driver.name || '')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState(driver.phone || '')
  const [password, setPassword] = useState('')
  // the van as text for the select: '' for no van yet
  const [vanNumber, setVanNumber] = useState(driver.vanNumber ? String(driver.vanNumber) : '')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  // the driver the chosen van has now (when it is another person), to warn that they lose the van
  let currentDriver = null
  if (vanNumber !== '') {
    const holder = getVanDriver(Number(vanNumber), data.accounts)
    if (holder && (isNew || holder.id !== driver.id)) {
      currentDriver = holder
    }
  }

  async function handleSave() {
    const form = { name: name, email: email, phone: phone, password: password }
    const message = checkDriverForm(form, isNew)
    if (message !== '') {
      setError(message)
      setNotice('')
      return
    }
    setSaving(true)
    setError('')
    setNotice('')
    let result = ''
    if (isNew) {
      result = await addDriver({ ...form, vanNumber: vanNumber })
    } else {
      result = await updateDriver(driver.id, { name: name, phone: phone, vanNumber: vanNumber })
    }
    setSaving(false)
    if (result !== '') {
      setError(result)
      return
    }
    if (isNew) {
      // the form is emptied, ready for the next driver
      setName('')
      setEmail('')
      setPhone('')
      setPassword('')
      setVanNumber('')
      setNotice('Driver added. They can log in now.')
    } else {
      setNotice('Saved.')
    }
  }

  return (
    <section className="admin-card admin-panel" aria-label={isNew ? 'Add driver' : driver.name}>
      <h2 className="admin-panel-heading">{isNew ? 'Add driver' : driver.name}</h2>
      {isNew && <p className="muted">Drivers work for MealHub, so the Admin makes their login. They do not sign up themselves.</p>}

      <label>
        Name
        <input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </label>
      {isNew ? (
        <label>
          Login email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      ) : (
        <div>
          <div className="report-block-label">LOGIN EMAIL</div>
          <p>{driver.email}</p>
        </div>
      )}
      <label>
        Phone
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
      {isNew && (
        <label>
          First password (6 or more characters)
          <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Give this to the driver" />
        </label>
      )}
      <label>
        Van
        <select value={vanNumber} onChange={(e) => setVanNumber(e.target.value)}>
          <option value="">No van yet</option>
          {data.vans.map((van) => (
            <option key={van.number} value={String(van.number)}>
              {getVanOptionText(van)}
            </option>
          ))}
        </select>
      </label>
      {currentDriver && (
        <p className="muted">
          Van {vanNumber} is with {currentDriver.name} now. {currentDriver.name} will have no van.
        </p>
      )}
      {isNew && (
        <p className="muted">
          The driver logs in with this email and password. With a real email they can use Forgot password on the login page to choose a new
          one.
        </p>
      )}

      {error !== '' && <p className="error">{error}</p>}
      {notice !== '' && <p className="muted">{notice}</p>}

      <div className="admin-actions admin-actions-start">
        <button className="small-button small-button-solid" onClick={handleSave} disabled={saving}>
          {isNew ? 'Add driver' : 'Save'}
        </button>
      </div>
    </section>
  )
}

// Admin page: the MealHub vans and their drivers, and whether the vans can take Claims.
// Click a van or a driver to edit it, or Add van / Add driver.
function AdminVans({ data, account }) {
  const wide = useWideScreen()
  // the van picked: its number, 'new' for the Add van form, or null when none is picked yet
  const [picked, setPicked] = useState(null)
  // the driver picked: the driver's id, 'new' for the Add driver form, or null when none. A driver's panel takes the place of the van panel.
  const [pickedDriver, setPickedDriver] = useState(null)

  // picking a van or a driver shows its panel and closes the other kind
  function pickVan(number) {
    setPicked(number)
    setPickedDriver(null)
  }
  function pickDriver(id) {
    setPickedDriver(id)
    setPicked(null)
  }

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const vans = data.vans
  const activeCount = getActiveVans(vans).length
  const drivers = getDrivers(data.accounts)

  // the driver in the panel, if a driver is picked (a driver deleted meanwhile is simply not found)
  let driverPanel = null
  if (pickedDriver === 'new') {
    driverPanel = { isNew: true, driver: {} }
  } else if (pickedDriver !== null) {
    const foundDriver = drivers.find((driver) => driver.id === pickedDriver)
    if (foundDriver) {
      driverPanel = { isNew: false, driver: foundDriver }
    }
  }

  // the van in the panel. On a wide screen the first van is shown until another is picked; on a phone the panel waits for a tap.
  // While a driver is in the panel there is no van panel.
  let panel = null
  if (driverPanel === null) {
    if (picked === 'new') {
      panel = { isNew: true, van: { number: getNextVanNumber(vans), plate: '', vehicle: '', status: 'Active' } }
    } else {
      let found = vans.find((van) => van.number === picked)
      if (!found && wide) {
        found = vans[0]
      }
      if (found) {
        panel = { isNew: false, van: found }
      }
    }
  }
  const panelKey = panel ? (panel.isNew ? 'new' : 'van' + panel.van.number) : ''

  const panelNode = panel && (
    <VanPanel
      key={panelKey}
      van={panel.van}
      isNew={panel.isNew}
      data={data}
      onSaved={(number) => pickVan(number)}
      onDeleted={() => pickVan(null)}
    />
  )

  const driverPanelNode = driverPanel && (
    <DriverPanel
      key={driverPanel.isNew ? 'newdriver' : 'driver' + driverPanel.driver.id}
      driver={driverPanel.driver}
      isNew={driverPanel.isNew}
      data={data}
    />
  )

  const listTitle = (
    <>
      All vans <AdminCount text={activeCount + ' active'} tone="green" total={vans.length} />
    </>
  )

  const driversTitle = (
    <>
      Drivers <span className="status-pill status-pill-grey">{drivers.length}</span>
    </>
  )

  const addButtons = (
    <div className="admin-actions admin-actions-start admin-title-buttons">
      <button className="small-button" onClick={() => pickDriver('new')}>
        Add driver
      </button>
      <button className="small-button small-button-solid" onClick={() => pickVan('new')}>
        Add van
      </button>
    </div>
  )

  // the van of a driver in the table, muted when there is none
  function getDriverVanCell(driver) {
    if (driver.vanNumber) {
      return getDriverVanText(driver)
    }
    return <span className="muted">{getDriverVanText(driver)}</span>
  }

  // on a wide screen: the tables with the edit panel
  if (wide) {
    return (
      <div className="page admin-desktop-page">
        <div className="admin-title-row">
          <div>
            <h1>Vans</h1>
            <p className="muted">The MealHub vans, their drivers and whether they can take Claims.</p>
          </div>
          {addButtons}
        </div>

        <div className="admin-split">
          <div className="admin-list-stack">
            <div className="admin-card admin-list-card">
              <h2>{listTitle}</h2>
              {vans.length === 0 && <p className="empty">No vans yet. Press Add van to make the first one.</p>}
              {vans.length > 0 && (
                <div className="admin-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>VAN</th>
                        <th>PLATE</th>
                        <th>VEHICLE</th>
                        <th>DRIVER</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vans.map((van) => {
                        const isSelected = panel && !panel.isNew && panel.van.number === van.number
                        let rowClass = isSelected ? 'admin-row-selected' : 'admin-row-click'
                        if (van.status === 'Inactive') {
                          rowClass = rowClass + ' admin-row-inactive'
                        }
                        return (
                          <tr key={van.number} className={rowClass} onClick={() => pickVan(van.number)}>
                            <td>
                              {/* the whole row is clickable; the button is there so the keyboard can select a row too */}
                              <button
                                className="admin-name-button"
                                aria-current={isSelected}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  pickVan(van.number)
                                }}
                              >
                                Van {van.number}
                              </button>
                            </td>
                            <td className="admin-mono">{van.plate}</td>
                            <td>{van.vehicle}</td>
                            <td>{getDriverText(van, data.accounts)}</td>
                            <td>
                              <VanStatusPill status={van.status} />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-card admin-list-card">
              <h2>{driversTitle}</h2>
              {drivers.length === 0 && <p className="empty">No drivers yet. Press Add driver to make the first one.</p>}
              {drivers.length > 0 && (
                <div className="admin-table-scroll">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>NAME</th>
                        <th>LOGIN EMAIL</th>
                        <th>PHONE</th>
                        <th>VAN</th>
                      </tr>
                    </thead>
                    <tbody>
                      {drivers.map((driver) => {
                        const isSelected = driverPanel && !driverPanel.isNew && driverPanel.driver.id === driver.id
                        return (
                          <tr key={driver.id} className={isSelected ? 'admin-row-selected' : 'admin-row-click'} onClick={() => pickDriver(driver.id)}>
                            <td>
                              <button
                                className="admin-name-button"
                                aria-current={isSelected}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  pickDriver(driver.id)
                                }}
                              >
                                {driver.name}
                              </button>
                            </td>
                            <td>{driver.email}</td>
                            <td>{driver.phone}</td>
                            <td>{getDriverVanCell(driver)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {panelNode}
          {driverPanelNode}
        </div>
      </div>
    )
  }

  // on the phone: one card for each van, one for each driver, and the panel below the list it belongs to
  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>Vans</h1>
      <p className="muted">The MealHub vans, their drivers and whether they can take Claims.</p>
      {addButtons}

      <h2>{listTitle}</h2>
      {vans.length === 0 && <p className="empty">No vans yet. Press Add van to make the first one.</p>}
      {vans.map((van) => {
        const isSelected = panel && !panel.isNew && panel.van.number === van.number
        let cardClass = isSelected ? 'row-card van-card van-card-selected' : 'row-card van-card'
        if (van.status === 'Inactive') {
          cardClass = cardClass + ' van-card-inactive'
        }
        return (
          <button key={van.number} className={cardClass} onClick={() => pickVan(van.number)}>
            <div className="row-card-text">
              <div className="row-card-title">
                Van {van.number} · {van.plate}
              </div>
              {van.vehicle && <div className="row-card-sub">{van.vehicle}</div>}
              <div className="row-card-sub">{getDriverText(van, data.accounts)}</div>
            </div>
            <VanStatusPill status={van.status} />
          </button>
        )
      })}
      {panelNode}

      <h2>{driversTitle}</h2>
      {drivers.length === 0 && <p className="empty">No drivers yet. Press Add driver to make the first one.</p>}
      {drivers.map((driver) => {
        const isSelected = driverPanel && !driverPanel.isNew && driverPanel.driver.id === driver.id
        return (
          <button key={driver.id} className={isSelected ? 'row-card van-card van-card-selected' : 'row-card van-card'} onClick={() => pickDriver(driver.id)}>
            <div className="row-card-text">
              <div className="row-card-title">{driver.name}</div>
              <div className="row-card-sub">{driver.email}</div>
              <div className="row-card-sub">{driver.phone}</div>
              <div className="row-card-sub">{getDriverVanText(driver)}</div>
            </div>
          </button>
        )
      })}
      {driverPanelNode}
    </div>
  )
}

export default AdminVans
