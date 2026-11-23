import { Link } from 'react-router-dom'
import { getAccount } from '../data/store'
import { getTimeLeftText, isUrgent, showsNewPartnerLabel } from '../data/rules'
import ListingPhoto from './ListingPhoto'

// One listing shown as a card. Tapping it opens the Listing Detail page.
function ListingCard({ listing }) {
  const foodPartner = getAccount(listing.foodPartnerId)

  return (
    <Link to={'/listing/' + listing.id} className="card">
      {/* amber when the food must be picked up within a day */}
      <span className={isUrgent(listing) ? 'badge badge-urgent card-badge' : 'badge card-badge'}>
        {getTimeLeftText(listing)}
      </span>
      <ListingPhoto listing={listing} className="photo-card" />
      <div className="card-name">{listing.itemName}</div>
      <div className="card-text">{foodPartner.name}</div>
      {/* a Food Partner that waits for Verification can post at once, so its listings say so */}
      {showsNewPartnerLabel(foodPartner) && (
        <div>
          <span className="chip-amber">Not yet verified</span>
        </div>
      )}
      <div className="card-quantity">{listing.quantity}</div>
    </Link>
  )
}

export default ListingCard
