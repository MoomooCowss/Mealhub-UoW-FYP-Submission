import { useState } from 'react'
import Icon from './Icon'

// The cards of the strip: announcements and tips, plain text shown to everyone.
// Claim updates are not here any more: they come as notifications under the bell.
const cards = [
  { label: 'Announcement', title: 'Welcome to MealHub', text: 'Surplus food from Penang Food Partners, shared with those who need it.' },
  { label: 'Tip', title: 'Food safety reminder', text: 'Check the expiry date and packaging when you collect food.' },
  { label: 'Tip', title: 'How to claim', text: 'Open a listing, tap "Claim this listing", then wait for the Food Partner to approve.' },
]

// The card about the van. Only a Receiver can ask for the van, so only a Receiver sees it.
const vanCard = { label: 'BridgePlate van', title: 'The van is free for you', text: 'The Food Partner covers it.', van: true }

// The strip near the top of the homepage. Swipe sideways to see more cards.
// account is the logged-in Account, to know whether to show the van card.
function UpdatesStrip({ account }) {
  // only a Receiver or a Family can claim food, so only they see the "How to claim" tip
  const canClaim = account.role === 'Receiver' || account.role === 'Family'
  const roleCards = canClaim ? cards : cards.filter((card) => card.title !== 'How to claim')
  const shownCards = account.role === 'Receiver' ? [roleCards[0], vanCard, ...roleCards.slice(1)] : roleCards
  // the number of the card that is showing, starting from 0 (for the dots)
  const [current, setCurrent] = useState(0)

  // Runs while the strip is swiped: works out which card is showing
  function handleScroll(event) {
    const strip = event.target
    // from one card to the next is the width of a card plus the 10px gap
    const step = strip.firstChild.offsetWidth + 10
    setCurrent(Math.round(strip.scrollLeft / step))
  }

  return (
    <>
      <div className="strip" onScroll={handleScroll}>
        {shownCards.map((card) => (
          <div key={card.title} className={card.van ? 'strip-card strip-card-van' : 'strip-card strip-card-dark'}>
            <div className="strip-icon">
              <Icon name={card.van ? 'truck' : 'announcement'} size={26} />
            </div>
            <div className="strip-text">
              <div className="strip-label">{card.label}</div>
              <div className="strip-title">{card.title}</div>
              <div className="strip-sub">{card.text}</div>
            </div>
          </div>
        ))}
      </div>

      {/* one dot for each card; the longer dot is the card that is showing */}
      <div className="strip-dots">
        {shownCards.map((card, index) => (
          <span key={card.title} className={index === current ? 'strip-dot strip-dot-active' : 'strip-dot'} />
        ))}
      </div>
    </>
  )
}

export default UpdatesStrip
