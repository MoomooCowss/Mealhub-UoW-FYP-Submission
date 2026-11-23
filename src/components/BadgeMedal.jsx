// The colours of each Partner badge: the outer ring and the line around the middle
const medalColours = {
  Bronze: { ring: '#b4743f', line: '#8a5428' },
  Silver: { ring: '#9aa3b2', line: '#7b8496' },
  Gold: { ring: '#ffb627', line: '#c98a00' },
}

// The round medal of a Partner badge, drawn as SVG. level is 'Bronze', 'Silver' or 'Gold'.
// With level '' (no badge yet) it draws a dashed outline that says when Bronze is reached.
// It is drawn in a 78 by 78 box and scaled to size, which is used on the Impact dashboard and the Impact certificate.
function BadgeMedal({ level, size }) {
  if (level === '') {
    return (
      <svg width={size} height={size} viewBox="0 0 78 78" role="img" aria-label="No Partner badge yet">
        <circle cx="39" cy="39" r="36" fill="none" stroke="#56617a" strokeWidth="2" strokeDasharray="5 4" />
        <text x="39" y="37" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontWeight="500" fontSize="10" fill="#56617a">
          Bronze at
        </text>
        <text x="39" y="50" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontWeight="700" fontSize="11" fill="#56617a">
          10 kg
        </text>
      </svg>
    )
  }

  const colours = medalColours[level]
  return (
    <svg width={size} height={size} viewBox="0 0 78 78" role="img" aria-label={level + ' Partner badge'}>
      <circle cx="39" cy="39" r="37" fill={colours.ring} />
      <circle cx="39" cy="39" r="29" fill="#fffcee" stroke={colours.line} strokeWidth="2" />
      <text x="39" y="37" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="800" fontSize="11" fill="#14294b">
        {level.toUpperCase()}
      </text>
      <text x="39" y="51" textAnchor="middle" fontFamily="DM Sans, sans-serif" fontWeight="500" fontSize="9" fill="#56617a">
        PARTNER
      </text>
    </svg>
  )
}

export default BadgeMedal
