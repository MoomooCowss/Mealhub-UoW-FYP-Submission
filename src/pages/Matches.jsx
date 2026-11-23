import { Link, Navigate } from 'react-router-dom'
import { getBestMatches, isClaimantRole } from '../data/rules'
import BackButton from '../components/BackButton'
import { ClaimCapNote, MatchCard } from '../components/BestMatches'

// The Best matches page of a Receiver or Family: every listing it can claim, best match first,
// with the same chips as the Home page. "See all" on the Home page opens it.
function Matches({ data, account }) {
  if (!isClaimantRole(account.role)) {
    return <Navigate to="/" replace />
  }

  const matches = getBestMatches(data, account, Infinity)
  let countText = matches.length + ' listings, best first.'
  if (matches.length === 1) {
    countText = '1 listing, best first.'
  }

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Best matches</h1>
      </div>

      <p className="muted-text">
        {countText} Ranked by the food you need, distance and your free Claims.{' '}
        <Link to="/profile/food-needs" className="link-button">
          Edit food we need
        </Link>
      </p>

      <ClaimCapNote data={data} account={account} />

      {matches.length === 0 && <p className="empty">No matches right now. New listings that fit show here and under the bell.</p>}
      <div className="matches-list">
        {matches.map((entry) => (
          <MatchCard key={entry.listing.id} entry={entry} wide />
        ))}
      </div>

      <p className="muted-text matches-note">
        Listings from Food Partners not yet verified are not ranked here; you can still find them in Discover food.
      </p>
    </div>
  )
}

export default Matches
