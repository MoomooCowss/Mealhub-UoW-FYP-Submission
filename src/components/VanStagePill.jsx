// The small coloured pill with the stage of a van Claim (see getVanStage): amber when it needs a van,
// sky while a van has it, green when delivered, red when cancelled and grey while it waits.
function VanStagePill({ stage }) {
  let colour = 'grey'
  if (stage === 'Needs a van') {
    colour = 'amber'
  }
  if (stage === 'Van assigned' || stage === 'With the van') {
    colour = 'sky'
  }
  if (stage === 'Delivered') {
    colour = 'green'
  }
  if (stage === 'Cancelled') {
    colour = 'red'
  }
  return <span className={'status-pill status-pill-' + colour}>{stage}</span>
}

export default VanStagePill
