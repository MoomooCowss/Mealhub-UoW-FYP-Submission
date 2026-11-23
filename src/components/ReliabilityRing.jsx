import { getReliabilityPercent, getReliabilityText, getRingDash } from '../data/rules'

// The ring is drawn in a 120 by 120 box, with a circle of this radius and this line width
const RING_RADIUS = 50
const RING_WIDTH = 12

// The colour of the ring's arc (the app's green)
const RING_GREEN = '#1d8a5b'

// The Reliability score as a ring with the percent in the middle. reliability comes from getReliabilityCounts.
// With no history the ring shows only its track and the word "New". small makes it a smaller ring.
function ReliabilityRing({ reliability, small }) {
  const percent = getReliabilityPercent(reliability)
  const arcPercent = percent === null ? 0 : percent

  return (
    <svg
      className={small ? 'ring ring-small' : 'ring'}
      viewBox="0 0 120 120"
      role="img"
      aria-label={'Reliability score: ' + getReliabilityText(reliability)}
    >
      <circle cx="60" cy="60" r={RING_RADIUS} fill="none" stroke="var(--line)" strokeWidth={RING_WIDTH} />
      <circle
        cx="60"
        cy="60"
        r={RING_RADIUS}
        fill="none"
        stroke={RING_GREEN}
        strokeWidth={RING_WIDTH}
        strokeLinecap="round"
        strokeDasharray={getRingDash(arcPercent, RING_RADIUS)}
        transform="rotate(-90 60 60)"
      />
      {percent === null ? (
        <text x="60" y="64" textAnchor="middle" className="ring-new">
          New
        </text>
      ) : (
        <text x="60" y="68" textAnchor="middle" className="ring-percent">
          {percent}%
        </text>
      )}
    </svg>
  )
}

export default ReliabilityRing
