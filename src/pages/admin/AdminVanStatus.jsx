import { Link, useSearchParams } from 'react-router-dom'
import { toDateText } from '../../data/dates'
import {
  getDayWindows,
  getDefaultVanSelection,
  getValidDay,
  getVanCell,
  getVanDayTotals,
  getVanDriver,
  getVanRun,
} from '../../data/rules'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import VanDayPicker from '../../components/VanDayPicker'

// A phone number as a link that calls it ("Call" or the number itself), or nothing when there is no number
function CallLink({ phone, text }) {
  if (!phone) {
    return null
  }
  return <a href={'tel:' + phone.replace(/\s/g, '')}>{text}</a>
}

// One cell of the grid: what a van does in a window. The selected cell is dark navy.
function VanCell({ cell, selected, label, onClick }) {
  let className = 'van-cell van-cell-' + cell.kind
  if (selected) {
    className = className + ' van-cell-selected'
  }
  return (
    <button className={className} aria-pressed={selected} aria-label={label} onClick={onClick}>
      <span className="van-cell-top">{cell.top}</span>
      {cell.bottom !== '' && <span className="van-cell-bottom">{cell.bottom}</span>}
    </button>
  )
}

// The pill with the state of a run: green when finished, sky on the road, grey otherwise
function RunStatePill({ state }) {
  let colour = 'grey'
  if (state === 'Finished') {
    colour = 'green'
  }
  if (state === 'On the road') {
    colour = 'sky'
  }
  return <span className={'status-pill status-pill-' + colour}>{state}</span>
}

// The details under a cancelled stop: who cancelled it, why, what happened to the food, and a link to call
function CancelledDetails({ stop }) {
  return (
    <div className="stop-cancel-details">
      {stop.cancelledBy !== '' && (
        <div className="stop-cancel-row">
          <span>Cancelled by</span>
          <span>{stop.cancelledBy}</span>
        </div>
      )}
      {stop.cancelReasonText !== '' && (
        <div className="stop-cancel-row">
          <span>Reason</span>
          <span>
            <strong>{stop.cancelReasonText}</strong>
            {stop.cancelReasonMore}
          </span>
        </div>
      )}
      {stop.foodText !== '' && (
        <div className="stop-cancel-row">
          <span>The food</span>
          <span>{stop.foodText}</span>
        </div>
      )}
      {stop.reliabilityText !== '' && (
        <div className="stop-cancel-row">
          <span>Reliability</span>
          <span>{stop.reliabilityText}</span>
        </div>
      )}
      {stop.phone && (
        <p className="stop-cancel-call">
          <CallLink phone={stop.phone} text={'Call ' + stop.name} /> · {stop.phone}
        </p>
      )}
    </div>
  )
}

// The stops of a run, one small row each: number, Pickup or Drop-off with the name, and the time or status on the right
function RunStopList({ stops }) {
  return (
    <div className="run-list">
      {stops.map((stop) => (
        <div key={stop.kind + stop.claimId} className={'run-item run-item-' + stop.state}>
          <span className="stop-number">{stop.number}</span>
          <span className="run-item-text">
            <span className="run-item-name">
              {stop.kind === 'pickup' ? 'Pickup' : 'Drop-off'} · {stop.name}
            </span>
            <span className="row-card-sub">{stop.detail}</span>
          </span>
          <span className="run-item-time">{stop.state === 'cancelled' && stop.adminStatus !== '' ? stop.adminStatus : stop.status}</span>
          {stop.state === 'cancelled' && <CancelledDetails stop={stop} />}
        </div>
      ))}
    </div>
  )
}

// The panel of the selected cell: "Van 1 · Ahmad · 2–4 pm", its state, a sentence, the progress bar and the stops
function RunPanel({ vanNumber, driver, window, run }) {
  let title = 'Van ' + vanNumber
  if (driver) {
    title = title + ' · ' + driver.name
  }
  title = title + ' · ' + window.label

  let percent = 0
  if (run.progress.total > 0) {
    percent = Math.round((run.progress.done / run.progress.total) * 100)
  }

  return (
    <section className="admin-card van-run-panel" aria-label="Selected van run">
      <div className="van-run-head">
        <h2>{title}</h2>
        <RunStatePill state={run.state} />
      </div>
      <p className="run-sentence">{run.sentence}</p>
      {run.progress.total > 0 && (
        <>
          <div className="run-bar-text">
            {run.progress.done} of {run.progress.total} stops done
            {/* cancelled stops are not counted (the driver skips them), so say how many there were */}
            {run.stops.length > run.progress.total && ' · ' + (run.stops.length - run.progress.total) + ' skipped'}
          </div>
          <div className="run-bar">
            <div className="run-bar-fill" style={{ width: percent + '%' }}></div>
          </div>
        </>
      )}
      {run.stops.length > 0 && <RunStopList stops={run.stops} />}
    </section>
  )
}

// The "Van 1 today" panel: the van's day in numbers and how to reach its driver
function DayPanel({ vanNumber, driver, totals, isToday }) {
  return (
    <section className="admin-card van-day-panel" aria-label="Van day">
      <h2>{isToday ? 'Van ' + vanNumber + ' today' : 'Van ' + vanNumber + ' that day'}</h2>
      <div className="fact-list">
        <div className="fact-row">
          <span>Delivered</span>
          <strong>{totals.delivered}</strong>
        </div>
        <div className="fact-row">
          <span>Cancelled</span>
          <strong>{totals.cancelled}</strong>
        </div>
        <div className="fact-row">
          <span>kg moved</span>
          <strong>{totals.kg}</strong>
        </div>
        <div className="fact-row">
          <span>Booked later</span>
          <strong>{totals.bookedLater}</strong>
        </div>
        {driver && (
          <div className="fact-row">
            <span>Driver</span>
            <strong>
              {driver.name}
              {driver.phone && (
                <>
                  <br />
                  <CallLink phone={driver.phone} text={driver.phone} />
                </>
              )}
            </strong>
          </div>
        )}
      </div>
    </section>
  )
}

// Admin page: what each van does on one day. On a wide screen it is a grid (a row for each van, a column for each
// window) with the run of the selected cell under it. On the phone one van at a time, its windows as a list.
// The day, the van and the window are kept in the page address (?day=2026-11-18&van=1&window=14).
function AdminVanStatus({ data, account }) {
  const wide = useWideScreen()
  const [params, setParams] = useSearchParams()

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const now = new Date()
  const today = toDateText(now)
  const day = getValidDay(params.get('day'), now)
  const windows = getDayWindows(day, now)

  // the selected van and window: from the page address, or the default (see getDefaultVanSelection)
  const fallback = getDefaultVanSelection(day, data.claims, data.listings, now, data.vans)
  let vanNumber = Number(params.get('van'))
  if (!data.vans.some((van) => van.number === vanNumber)) {
    vanNumber = fallback.van
  }
  let selectedWindow = windows.find((window) => window.hour === Number(params.get('window')))
  if (!selectedWindow) {
    selectedWindow = windows.find((window) => window.hour === fallback.hour)
  }

  // Changes parts of the page address. A value of '' takes that part out.
  function changeParams(changes) {
    const next = new URLSearchParams(params)
    Object.keys(changes).forEach((name) => {
      if (changes[name] === '') {
        next.delete(name)
      } else {
        next.set(name, changes[name])
      }
    })
    setParams(next, { replace: true })
  }

  // Moves to another day. The window goes back to the default of that day.
  function handleDay(newDay) {
    changeParams({ day: newDay === today ? '' : newDay, window: '' })
  }

  function selectCell(number, window) {
    changeParams({ van: String(number), window: String(window.hour) })
  }

  // every van (Active, In repair and Inactive), with its driver
  const vans = data.vans.map((van) => ({ number: van.number, status: van.status, driver: getVanDriver(van.number, data.accounts) }))
  // the run and cell of a van in a window
  function getRun(number, window) {
    return getVanRun(number, window, data.claims, data.listings, data.accounts)
  }

  // with no vans there is nothing to show (the Admin adds vans on the Vans page)
  if (vans.length === 0) {
    return (
      <div className={wide ? 'page admin-desktop-page' : 'page'}>
        <h1>Van status</h1>
        <p className="empty">
          No vans yet. <Link to="/admin/vans">Add a van</Link> on the Vans page.
        </p>
      </div>
    )
  }

  const selectedVan = vans.find((van) => van.number === vanNumber)
  const selectedRun = getRun(vanNumber, selectedWindow)
  const totals = getVanDayTotals(vanNumber, day, data.claims, data.listings, now)

  if (wide) {
    return (
      <div className="page admin-desktop-page">
        <h1>Van status</h1>
        <div className="van-day-row">
          <VanDayPicker day={day} onChange={handleDay} wide />
        </div>

        <section className="admin-card van-grid-card" aria-label="Day grid">
          <div className="van-grid">
            <div></div>
            {windows.map((window) => (
              <div key={window.hour} className={window.current ? 'van-grid-head van-grid-head-now' : 'van-grid-head'}>
                {window.label}
                {window.current && <span className="now-pill">Now</span>}
              </div>
            ))}
            {vans.map((van) => (
              <VanGridRow
                key={van.number}
                van={van}
                windows={windows}
                getRun={getRun}
                selectedVan={vanNumber}
                selectedHour={selectedWindow.hour}
                onSelect={selectCell}
              />
            ))}
          </div>
          <p className="muted van-legend">
            Green: delivered. Amber: ended with food not delivered. Outlined: the window on now. Dashed: booked. A dash: no Claims. Dark: the one you picked.
          </p>
        </section>

        <div className="van-status-lower">
          <RunPanel vanNumber={vanNumber} driver={selectedVan.driver} window={selectedWindow} run={selectedRun} />
          <DayPanel vanNumber={vanNumber} driver={selectedVan.driver} totals={totals} isToday={day === today} />
        </div>
      </div>
    )
  }

  // on the phone: Van 1, 2 and 3 to switch, the van's line, its windows as a list and the run of the picked one
  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>Van status</h1>
      <VanDayPicker day={day} onChange={handleDay} wide={false} />

      <div className="van-tabs van-switch">
        {vans.map((van) => (
          <button
            key={van.number}
            className={van.number === vanNumber ? 'van-tab van-tab-on' : 'van-tab'}
            aria-pressed={van.number === vanNumber}
            onClick={() => changeParams({ van: String(van.number) })}
          >
            Van {van.number}
            {van.status !== 'Active' && ' (' + van.status.toLowerCase() + ')'}
          </button>
        ))}
      </div>
      <p className="van-switch-line">
        {selectedVan.status !== 'Active' && <span className={'status-pill ' + getStatusPillClass(selectedVan.status)}>{selectedVan.status}</span>}{' '}
        <strong>{selectedVan.driver ? selectedVan.driver.name : 'No driver'}</strong> · {totals.delivered} delivered{day === today ? ' today' : ''}
        {selectedVan.driver && selectedVan.driver.phone && (
          <>
            {' · '}
            <CallLink phone={selectedVan.driver.phone} text="Call" />
          </>
        )}
      </p>

      <div className="van-window-list">
        {windows.map((window) => (
          <div key={window.hour} className="van-window-row">
            <span className="van-window-time">
              {window.label}
              {window.current && <span className="now-pill">Now</span>}
            </span>
            <VanCell
              cell={getVanCell(getRun(vanNumber, window), window)}
              selected={window.hour === selectedWindow.hour}
              label={'Van ' + vanNumber + ', ' + window.label}
              onClick={() => selectCell(vanNumber, window)}
            />
          </div>
        ))}
      </div>

      <RunPanel vanNumber={vanNumber} driver={selectedVan.driver} window={selectedWindow} run={selectedRun} />
    </div>
  )
}

// The pill colour of a van that is not Active: amber for In repair, grey for Inactive
function getStatusPillClass(status) {
  if (status === 'Inactive') {
    return 'status-pill-grey'
  }
  return 'status-pill-amber'
}

// One row of the desktop grid: the van and its driver, then a cell for each window
function VanGridRow({ van, windows, getRun, selectedVan, selectedHour, onSelect }) {
  return (
    <>
      <div className="van-grid-van">
        <span className="van-grid-van-name">
          <Icon name="truck" size={18} />
          Van {van.number}
          {van.status !== 'Active' && <span className={'status-pill ' + getStatusPillClass(van.status)}>{van.status}</span>}
        </span>
        <span className="muted">{van.driver ? van.driver.name : 'No driver'}</span>
      </div>
      {windows.map((window) => (
        <VanCell
          key={window.hour}
          cell={getVanCell(getRun(van.number, window), window)}
          selected={van.number === selectedVan && window.hour === selectedHour}
          label={'Van ' + van.number + ', ' + window.label}
          onClick={() => onSelect(van.number, window)}
        />
      ))}
    </>
  )
}

export default AdminVanStatus
