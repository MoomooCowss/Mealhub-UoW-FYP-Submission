// The stops of one van run, numbered, pickups first and then drop-offs (see getRunStops).
// Used on the van driver's sheet. renderAction(stop) may give a link or button
// for a stop (the driver's sheet uses it); leave it out for a read-only list.
function RunStops({ stops, renderAction }) {
  // the colour of the status pill of a stop
  function getPillClass(stop) {
    if (stop.state === 'done') {
      return 'status-pill status-pill-green'
    }
    if (stop.state === 'cancelled') {
      return 'status-pill status-pill-red'
    }
    if (stop.state === 'next') {
      return 'status-pill status-pill-navy'
    }
    return 'status-pill status-pill-grey'
  }

  return (
    <div className="run-stops">
      {stops.map((stop) => (
        <div key={stop.kind + stop.claimId} className={'stop-card stop-card-' + stop.state}>
          <div className="stop-top">
            <span className="stop-number">{stop.number}</span>
            <span className="stop-kind">{stop.kind === 'pickup' ? 'Pickup' : 'Drop-off'}</span>
            <span className={getPillClass(stop)}>{stop.status}</span>
          </div>
          <div className="stop-name">{stop.name}</div>
          <div className="row-card-sub">{stop.place}</div>
          <div className="row-card-sub">{stop.detail}</div>
          <div className="row-card-sub">
            {stop.phone !== '' && 'Phone ' + stop.phone}
            {stop.phone !== '' && stop.distanceKm !== null && ' · '}
            {stop.distanceKm !== null && stop.distanceKm + ' km'}
          </div>
          {stop.cancelText !== '' && <div className="stop-cancel-text">{stop.cancelText}</div>}
          {renderAction && renderAction(stop)}
        </div>
      ))}
    </div>
  )
}

export default RunStops
