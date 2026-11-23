import { useState } from 'react'
import { getAccount } from '../data/store'
import { getAvailableListings, getHomeNotice, isClaimantRole } from '../data/rules'
import { foodPartnerTypes } from '../data/seedData'
import BestMatches from '../components/BestMatches'
import Icon from '../components/Icon'
import ListingCard from '../components/ListingCard'
import UpdatesStrip from '../components/UpdatesStrip'
import FoodPartnerHome from './FoodPartnerHome'

// Homepage. A Food Partner gets its own task-first home (see FoodPartnerHome); a Receiver or Family gets the discover home below.
function Home({ data, account }) {
  if (account.role === 'Food Partner') {
    return <FoodPartnerHome data={data} account={account} />
  }
  return <DiscoverHome data={data} account={account} />
}

// The home of Receivers and Families (and the Admin's view of it):
// search, the updates strip (announcements, promos and tips), the Food Partner type tiles, then the listings
function DiscoverHome({ data, account }) {
  const [search, setSearch] = useState('')
  const [foodPartnerType, setFoodPartnerType] = useState('All')

  // Keep the listings whose item name or Food Partner name contains the search text
  const searchText = search.trim().toLowerCase()
  const listings = getAvailableListings(data, foodPartnerType).filter((listing) => {
    const foodPartner = getAccount(listing.foodPartnerId)
    return (
      listing.itemName.toLowerCase().includes(searchText) || foodPartner.name.toLowerCase().includes(searchText)
    )
  })

  const homeNotice = getHomeNotice(account, new Date())

  return (
    <div className="page">
      <label className="search">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search food or Food Partner"
          aria-label="Search food or Food Partner"
        />
        <Icon name="search" size={20} />
      </label>

      {/* Waiting, Verified or Rejected (for 24 hours) and Suspended: the Account's Verification and Suspension */}
      {homeNotice !== '' && <p className="note home-notice">{homeNotice}</p>}

      <UpdatesStrip account={account} />

      {/* a Receiver or Family sees its Best matches */}
      {isClaimantRole(account.role) && <BestMatches data={data} account={account} />}

      <h2>Discover food</h2>
      <div className="type-tiles">
        {['All', ...foodPartnerTypes].map((type) => (
          <button
            key={type}
            className={type === foodPartnerType ? 'type-tile type-tile-active' : 'type-tile'}
            onClick={() => setFoodPartnerType(type)}
          >
            <Icon name={type.toLowerCase()} size={20} />
            {type}
          </button>
        ))}
      </div>

      {listings.length === 0 && <p className="empty">Nothing available right now.</p>}

      <div className="card-grid">
        {listings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </div>
    </div>
  )
}

export default Home
