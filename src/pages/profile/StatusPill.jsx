// The small coloured pill that shows an Account's status. status comes from getProfileStatus: { text, colour }.
function StatusPill({ status }) {
  return <span className={'status-pill status-pill-' + status.colour}>{status.text}</span>
}

export default StatusPill
