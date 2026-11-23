import { Link } from 'react-router-dom'
import { getAccount } from '../data/store'
import { HOME_MATCH_COUNT, getBestMatches, getClaimCapNote, getMatchChips, getTimeLeftText } from '../data/rules'
import Icon from './Icon'
import ListingPhoto from './ListingPhoto'

// One Best match card: the photo, the item, the Food Partner and the time left, then the chips.
// It is used in the sliding row on the Home page and in the list on the Best matches page (wide is true there).
export function MatchCard({ entry, wide }) {
  return (
    <Link to={'/listing/' + entry.listing.id} className={wide ? 'match-card match-card-wide' : 'match-card'}>
      <div className="match-top">
        <ListingPhoto listing={entry.listing} className="photo-match" />
        <div className="match-text">
          <span className="match-name">{entry.listing.itemName}</span>
          <span className="match-sub">
            {getAccount(entry.listing.foodPartnerId).name} · {getTimeLeftText(entry.listing)}
          </span>
        </div>
      </div>
      <div className="match-chips">
        {getMatchChips(entry.match).map((chip) => (
          <span key={chip.text} className={chip.green ? 'match-chip match-chip-green' : 'match-chip'}>
            {chip.text}
          </span>
        ))}
      </div>
    </Link>
  )
}

// The amber note above the cards when the Account holds all the Claims it may: how many it holds, and what to do.
// It shows nothing when the Account is under its cap.
export function ClaimCapNote({ data, account }) {
  const note = getClaimCapNote(account, data.claims, data.listings)
  if (!note) {
    return null
  }
  return (
    <div className="cap-note">
      <Icon name="info" size={20} />
      <p>
        You hold <strong>{note.boldText}</strong>. {note.afterText} <Link to="/my-claims">My Claims</Link>
      </p>
    </div>
  )
}

// The "Best matches for you" section on the Home page of a Receiver or Family: up to 5 listings for this Account,
// best score first, in a sliding row, and "See all (N)" which opens the Best matches page with every match.
// Nothing is shown when there are no matches.
function BestMatches({ data, account }) {
  const matches = getBestMatches(data, account, Infinity)
  if (matches.length === 0) {
    return null
  }

  return (
    <>
      <div className="matches-head">
        <div>
          <h2>Best matches for you</h2>
          <p className="matches-sub">From the food you need, distance and free Claims</p>
        </div>
        <Link to="/matches" className="link-button">
          See all ({matches.length})
        </Link>
      </div>

      <ClaimCapNote data={data} account={account} />

      <div className="matches-row">
        {matches.slice(0, HOME_MATCH_COUNT).map((entry) => (
          <MatchCard key={entry.listing.id} entry={entry} wide={false} />
        ))}
      </div>
    </>
  )
}

export default BestMatches
