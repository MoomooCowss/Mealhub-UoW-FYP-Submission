// The rules of the app. These functions only look at the data they are given
// and never touch the database, so they are easy to test (see rules.test.js).

import { toDateText } from './dates.js'

// The most active Claims one Receiver may hold at the same time
export const CLAIM_CAP = 3

// The most active Claims one Family may hold at the same time
export const FAMILY_CLAIM_CAP = 1

// How many minutes a Food Partner has to answer a Claim before it Timed out
export const APPROVAL_MINUTES = 30

// How many minutes a Receiver or Family has to cancel an Approved Claim, counted from its approval
export const CANCEL_MINUTES = 5

// How many hours a Home page outcome card (Rejected, Timed out, Cancelled) stays on the strip
export const OUTCOME_HOURS = 24

// The most outcome cards the Home page strip shows
export const MAX_OUTCOME_CARDS = 3

// The Cancel reasons a Receiver or Family can pick for an Approved Claim
const claimantCancelReasons = ['Cannot collect in time', 'No longer needed', 'Other']

// The Cancel reasons a Food Partner can pick. "Receiver did not show up" is the No-show.
const foodPartnerCancelReasons = [
  'Receiver asked to cancel',
  'Receiver did not show up',
  'Food is no longer available',
  'Other',
]

// The Cancel reason a Van Driver gives when the Receiver is not at the drop-off. It counts as a No-show, like
// "Receiver did not show up" does for a self-pickup.
export const NOT_THERE_REASON = 'Receiver not there'

// Is this Cancel reason a No-show? Both "Receiver did not show up" (a Food Partner's, for a self-pickup)
// and "Receiver not there" (a Van Driver's) are.
export function isNoShowReason(reason) {
  return reason === 'Receiver did not show up' || reason === NOT_THERE_REASON
}

// The shortest and longest "Other" text, in characters
const NOTE_MIN = 5
const NOTE_MAX = 200

// How many characters a Handover code has
export const HANDOVER_CODE_LENGTH = 6

// The letters and digits a Handover code is made of: no 0, O, 1, I or L, which are easily mixed up
export const HANDOVER_CODE_CHARACTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

// A listing is expired when its expiry date or its pickup-by time has passed
export function isExpired(listing) {
  const today = toDateText(new Date())
  if (listing.expiryDate < today) {
    return true
  }
  if (new Date(listing.pickupBy) < new Date()) {
    return true
  }
  return false
}

// The status of a Claim: "Pending approval", "Approved", "Handed over", "Rejected", "Timed out" or "Cancelled".
// "Timed out" is never saved. A Claim that is saved as Pending approval
// is Timed out when 30 minutes have passed since it was made, or when its listing has expired.
export function getClaimStatus(claim, listing) {
  if (claim.status !== 'Pending approval') {
    return claim.status
  }
  const minutesPassed = (new Date() - new Date(claim.createdAt)) / 60000
  if (minutesPassed >= APPROVAL_MINUTES || isExpired(listing)) {
    return 'Timed out'
  }
  return 'Pending approval'
}

// An active Claim is one that is Pending approval (and has not Timed out) or Approved.
// A Handed over Claim is not active, so it frees the Claim cap.
export function isActiveClaim(claim, listing) {
  const status = getClaimStatus(claim, listing)
  return status === 'Pending approval' || status === 'Approved'
}

// The status to show on screen: "Available", "Claim pending", "Claimed", "Handed over", "Not collected" or "Expired".
// claim is the Claim the listing points to (undefined if it was never claimed).
// "Expired" is never saved, it is worked out from the dates each time.
// An Approved Claim keeps the listing "Claimed" even after pickup-by has passed.
// A Handed over Claim keeps the listing "Handed over" for good.
export function getListingStatus(listing, claim) {
  if (claim && getClaimStatus(claim, listing) === 'Handed over') {
    return 'Handed over'
  }
  if (claim && getClaimStatus(claim, listing) === 'Approved') {
    return 'Claimed'
  }
  // the van driver found nobody at the drop-off: the food stays with the van, so the listing is not offered again
  if (claim && claim.status === 'Cancelled' && claim.cancelReason === NOT_THERE_REASON) {
    return 'Not collected'
  }
  if (isExpired(listing)) {
    return 'Expired'
  }
  if (claim && isActiveClaim(claim, listing)) {
    return 'Claim pending'
  }
  return 'Available'
}

// The end of the listing's expiry date, as a Date. The expiry date ends at midnight,
// which is the start of the next day.
function getEndOfExpiryDate(listing) {
  const endOfExpiryDate = new Date(listing.expiryDate + 'T00:00')
  endOfExpiryDate.setDate(endOfExpiryDate.getDate() + 1)
  return endOfExpiryDate
}

// How many whole minutes the Food Partner has left to answer a Claim (from 0 to 30).
// The Claim also Timed out when its listing expires, so if that comes sooner
// than the 30 minutes, the minutes left count down to that moment instead.
// now is the clock: the pages leave it out, the notification rules and the tests pass their own.
export function getMinutesLeft(claim, listing, now = new Date()) {
  let minutesLeft = APPROVAL_MINUTES - (now - new Date(claim.createdAt)) / 60000

  const minutesToPickupBy = (new Date(listing.pickupBy) - now) / 60000
  if (minutesToPickupBy < minutesLeft) {
    minutesLeft = minutesToPickupBy
  }
  const minutesToExpiry = (getEndOfExpiryDate(listing) - now) / 60000
  if (minutesToExpiry < minutesLeft) {
    minutesLeft = minutesToExpiry
  }

  if (minutesLeft < 0) {
    return 0
  }
  // two devices can have slightly different clocks, so never show more than the full time
  if (minutesLeft > APPROVAL_MINUTES) {
    return APPROVAL_MINUTES
  }
  return Math.ceil(minutesLeft)
}

// The Food Partner can approve or reject a Claim only while it is Pending approval
export function canDecideClaim(claim, listing) {
  return getClaimStatus(claim, listing) === 'Pending approval'
}

// Is this role one that claims food (a Receiver or a Family)? A Food Partner or an Admin is not.
// The page checks use this; canClaim(account) below also looks at Verification and Suspension.
export function isClaimantRole(role) {
  return role === 'Receiver' || role === 'Family'
}

// The Claim cap for a role: 3 for a Receiver, 1 for a Family
export function getClaimCap(role) {
  if (role === 'Family') {
    return FAMILY_CLAIM_CAP
  }
  return CLAIM_CAP
}

// The moment a Claim became Approved. An old Claim without a decidedAt uses the moment it was made.
export function getApprovedAt(claim) {
  return claim.decidedAt || claim.createdAt
}

// Has the pickup-by time of the listing passed?
function isPickupPassed(listing) {
  return new Date(listing.pickupBy) < new Date()
}

// A Receiver or Family can cancel its Claim at any time while it is Pending approval.
// An Approved Claim can be cancelled only in the first 5 minutes after approval,
// and only before the pickup-by time has passed.
export function canClaimantCancel(claim, listing) {
  const status = getClaimStatus(claim, listing)
  if (status === 'Pending approval') {
    return true
  }
  if (status !== 'Approved') {
    return false
  }
  const minutesSinceApproval = (new Date() - new Date(getApprovedAt(claim))) / 60000
  return minutesSinceApproval < CANCEL_MINUTES && !isPickupPassed(listing)
}

// A Food Partner can cancel an Approved Claim on its listing at any time.
// A Handed over Claim is final, so it can no longer be cancelled (and given no No-show).
export function canFoodPartnerCancel(claim, listing) {
  return getClaimStatus(claim, listing) === 'Approved'
}

// The Cancel reasons to offer. role is the role of the Account that cancels.
// A Food Partner is offered "Receiver did not show up" (the No-show) only after the pickup-by time,
// and never on a van Claim (claim is optional), because the Receiver does not collect a van Claim.
export function getCancelReasons(role, listing, claim) {
  if (role !== 'Food Partner') {
    return claimantCancelReasons
  }
  if (isPickupPassed(listing) && !(claim && isVanClaim(claim))) {
    return foodPartnerCancelReasons
  }
  return foodPartnerCancelReasons.filter((reason) => reason !== 'Receiver did not show up')
}

// Checks a Cancel reason and the "Other" text. Returns '' when fine, or a sentence for the page to show.
export function checkCancelReason(role, reason, note, listing, claim) {
  if (!getCancelReasons(role, listing, claim).includes(reason)) {
    return 'Please pick a reason.'
  }
  if (reason === 'Other') {
    const length = note.trim().length
    if (length < NOTE_MIN || length > NOTE_MAX) {
      return 'Please write ' + NOTE_MIN + ' to ' + NOTE_MAX + ' characters for "Other".'
    }
  }
  return ''
}

// The Cancel reason as text: the reason, or for "Other" the Account's own words after a dash.
// Gives '' when the Claim has no reason (a Claim cancelled while Pending approval).
export function getReasonText(claim) {
  if (!claim.cancelReason) {
    return ''
  }
  if (claim.cancelReason === 'Other' && claim.cancelNote) {
    return 'Other \u2013 ' + claim.cancelNote
  }
  return claim.cancelReason
}

// "Cancelled by {name}: {reason}" for a Cancelled Claim. cancellerName is the name of the Account
// that cancelled it. Gives '' for an old Cancelled Claim that did not save who cancelled it.
export function getCancelText(claim, cancellerName) {
  if (!claim.cancelledById) {
    return ''
  }
  const reasonText = getReasonText(claim)
  if (reasonText === '') {
    return 'Cancelled by ' + cancellerName
  }
  return 'Cancelled by ' + cancellerName + ': ' + reasonText
}

// Did someone other than the claimant cancel this Claim? (That is, the Food Partner.)
// (A Claim cancelled because an Admin took the listing down, or by the Van Driver, is not the Food Partner's doing.)
function isCancelledByFoodPartner(claim) {
  return (
    claim.status === 'Cancelled' &&
    claim.cancelReason !== TAKEN_DOWN_REASON &&
    claim.cancelReason !== NOT_THERE_REASON &&
    claim.cancelledById !== undefined &&
    claim.cancelledById !== '' &&
    claim.cancelledById !== claim.receiverId
  )
}

// When a Claim reached its outcome, as a Date. A Timed out Claim is not saved, so its moment is
// worked out: 30 minutes after it was made, or the pickup-by time if that came first.
function getOutcomeTime(claim, listing, status) {
  if (status === 'Timed out') {
    const timedOutAt = new Date(claim.createdAt).getTime() + APPROVAL_MINUTES * 60000
    return new Date(Math.min(timedOutAt, new Date(listing.pickupBy).getTime()))
  }
  return new Date(claim.decidedAt || claim.createdAt)
}

// The outcome card label for a Claim, or '' when the Claim gets no card.
// The claimant sees Rejected, Timed out and Cancelled by the Food Partner.
// The Food Partner sees a claimant who cancelled an Approved Claim (one with a Cancel reason).
// Nobody gets a card for their own cancel.
function getOutcomeLabel(claim, listing, status, accountId) {
  if (claim.receiverId === accountId) {
    if (status === 'Rejected' || status === 'Timed out') {
      return status
    }
    if (isCancelledByFoodPartner(claim)) {
      return 'Cancelled by Food Partner'
    }
    if (status === 'Cancelled' && claim.cancelReason === TAKEN_DOWN_REASON) {
      return 'Cancelled by MealHub'
    }
    return ''
  }
  if (listing.foodPartnerId === accountId && status === 'Cancelled' && claim.cancelledById === claim.receiverId && claim.cancelReason) {
    return 'Claim cancelled'
  }
  return ''
}

// Did this moment (a Date) happen in the last 24 hours? The Home outcome cards and My Claims both use this.
function isWithinOutcomeHours(time) {
  const hoursPassed = (new Date() - time) / (60 * 60 * 1000)
  return hoursPassed < OUTCOME_HOURS
}

// The outcome cards for the Home page strip: Claims that ended in the last 24 hours,
// newest first, at most 3. Each card is { claim, listing, label, time }.
export function getOutcomeCards(claims, listings, accountId) {
  const cards = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing) {
      return
    }
    const status = getClaimStatus(claim, listing)
    const label = getOutcomeLabel(claim, listing, status, accountId)
    if (label === '') {
      return
    }
    const time = getOutcomeTime(claim, listing, status)
    if (isWithinOutcomeHours(time)) {
      cards.push({ claim: claim, listing: listing, label: label, time: time })
    }
  })
  cards.sort((a, b) => b.time - a.time)
  return cards.slice(0, MAX_OUTCOME_CARDS)
}

// ---- Handover ----

// A Handover is possible while the Claim is Approved, also after the pickup-by time,
// until the end of the listing's expiry date. (isExpired is not used here: it counts the pickup-by time too.)
export function canHandOver(claim, listing) {
  return getClaimStatus(claim, listing) === 'Approved' && new Date() < getEndOfExpiryDate(listing)
}

// Makes a Handover code of 6 characters from the allowed set.
// getRandomNumber gives a random whole number from 0 up (the store passes the browser's random numbers,
// a test can pass its own), so the code can be tested.
export function makeHandoverCode(getRandomNumber) {
  let code = ''
  for (let i = 0; i < HANDOVER_CODE_LENGTH; i++) {
    code = code + HANDOVER_CODE_CHARACTERS[getRandomNumber() % HANDOVER_CODE_CHARACTERS.length]
  }
  return code
}

// A Handover code the way it is compared: no spaces and in upper case
export function cleanHandoverCode(code) {
  return code.replace(/\s/g, '').toUpperCase()
}

// The Inspection result: "Passed" when all three boxes are ticked, otherwise "Passed with concerns"
export function getInspectionResult(inspection) {
  if (inspection.packagingIntact && inspection.withinExpiry && inspection.looksNormal) {
    return 'Passed'
  }
  return 'Passed with concerns'
}

// Checks an inspection. Returns '' when fine, or a sentence for the page to show.
// All three ticked needs no note; otherwise the note must have 5 to 200 characters.
export function checkInspection(inspection) {
  const length = inspection.note.trim().length
  if (length > NOTE_MAX) {
    return 'The note can have at most ' + NOTE_MAX + ' characters.'
  }
  if (getInspectionResult(inspection) === 'Passed with concerns' && length < NOTE_MIN) {
    return 'Please write ' + NOTE_MIN + ' to ' + NOTE_MAX + ' characters about the concern.'
  }
  return ''
}

// Are two inspections the same (the three ticks and the note)? Used to tell whether the saved one was edited.
export function isSameInspection(a, b) {
  return (
    a.packagingIntact === b.packagingIntact &&
    a.withinExpiry === b.withinExpiry &&
    a.looksNormal === b.looksNormal &&
    a.note.trim() === b.note.trim()
  )
}

// The sentence for a code that matches nothing the person may use
export const NO_MATCH_MESSAGE = "This code doesn't match any of your Approved Claims"

// Finds the Claim a Handover code belongs to, for one Food Partner.
// Gives { claim, listing, message }: the Approved Claim and its listing with message '',
// or claim null with a sentence for the page to show. Only this Food Partner's own Claims
// give a specific sentence; any other code gets the same general one.
export function findHandoverClaim(code, foodPartnerId, claims, listings) {
  const noMatch = { claim: null, listing: null, message: NO_MATCH_MESSAGE }
  const cleaned = cleanHandoverCode(code)
  if (cleaned === '') {
    return noMatch
  }
  const claim = claims.find((entry) => entry.handoverCode === cleaned)
  if (!claim) {
    return noMatch
  }
  const listing = listings.find((entry) => entry.id === claim.listingId)
  if (!listing || listing.foodPartnerId !== foodPartnerId) {
    return noMatch
  }
  const status = getClaimStatus(claim, listing)
  if (status === 'Handed over') {
    return { claim: null, listing: null, message: 'Already handed over' }
  }
  if (status === 'Cancelled') {
    return { claim: null, listing: null, message: 'This Claim was cancelled' }
  }
  if (status !== 'Approved') {
    return noMatch
  }
  // a van Claim is handed over by the van driver at drop-off, never by the Food Partner
  if (isVanClaim(claim)) {
    return { claim: null, listing: null, message: VAN_HANDOVER_MESSAGE }
  }
  if (!canHandOver(claim, listing)) {
    return { claim: null, listing: null, message: 'The food is past its expiry date' }
  }
  return { claim: claim, listing: listing, message: '' }
}

// ---- Reliability score ----

// Has the pickup-by time passed? Only then can the Food Partner tick "Picked up late" at a Handover.
export function canMarkLatePickup(listing) {
  return isPickupPassed(listing)
}

// Counts how an Account followed through on its Claims, all time, as
// { handedOver, noShows, lateCancellations, latePickups }. Only that Account's own Claims count.
// A No-show and a Late cancellation are Cancelled Claims with that Cancel reason.
// Everything else (Rejected, Timed out, other cancels, active Claims) does not count.
// A Late pickup is a Handed over Claim, so it is counted again on its own and does not lower the score.
export function getReliabilityCounts(accountId, claims) {
  const counts = { handedOver: 0, noShows: 0, lateCancellations: 0, latePickups: 0 }
  claims.forEach((claim) => {
    if (claim.receiverId !== accountId) {
      return
    }
    if (claim.status === 'Handed over') {
      counts.handedOver++
      if (claim.latePickup === true) {
        counts.latePickups++
      }
    }
    if (claim.status === 'Cancelled' && isNoShowReason(claim.cancelReason)) {
      counts.noShows++
    }
    if (claim.status === 'Cancelled' && claim.cancelReason === 'Receiver asked to cancel') {
      counts.lateCancellations++
    }
  })
  return counts
}

// The Reliability score as a whole number from 0 to 100, or null when there is nothing to score yet.
// counts comes from getReliabilityCounts.
export function getReliabilityPercent(counts) {
  const total = counts.handedOver + counts.noShows + counts.lateCancellations
  if (total === 0) {
    return null
  }
  return Math.round((counts.handedOver / total) * 100)
}

// The stroke-dasharray text that draws a ring chart's arc: the arc's length, then the rest of the circle.
// percent is from 0 to 100 and radius is the circle's radius. The arc starts at the top when the circle is turned 90 degrees.
export function getRingDash(percent, radius) {
  const circumference = 2 * Math.PI * radius
  const arc = (circumference * percent) / 100
  return arc.toFixed(1) + ' ' + circumference.toFixed(1)
}

// The small status pill at the top of the Profile: { text, colour } where colour is 'green', 'plum' (waiting for the Admin) or 'red',
// or null for a Family or an Admin, which show only the role. A Suspended Account is red whatever its Verification.
export function getProfileStatus(account) {
  if (account.role !== 'Receiver' && account.role !== 'Food Partner') {
    return null
  }
  if (isSuspended(account)) {
    return { text: 'Suspended', colour: 'red' }
  }
  const verification = getVerification(account)
  if (verification === 'Waiting') {
    return { text: 'Waiting to be verified', colour: 'plum' }
  }
  if (verification === 'Rejected') {
    return { text: 'Rejected', colour: 'red' }
  }
  return { text: 'Verified', colour: 'green' }
}

// The Reliability score as text, such as "92% (12 of 13 Handed over) \u00b7 2 late pickups",
// or "New, no history yet" when there is nothing to score. counts comes from getReliabilityCounts.
export function getReliabilityText(counts) {
  const total = counts.handedOver + counts.noShows + counts.lateCancellations
  const percent = getReliabilityPercent(counts)
  if (percent === null) {
    return 'New, no history yet'
  }
  let text = percent + '% (' + counts.handedOver + ' of ' + total + ' Handed over)'
  if (counts.latePickups === 1) {
    text = text + ' \u00b7 1 late pickup'
  } else if (counts.latePickups > 1) {
    text = text + ' \u00b7 ' + counts.latePickups + ' late pickups'
  }
  return text
}

// ---- Impact dashboard and certificate ----

// Kg of CO2e avoided for each kg of food diverted: the US EPA WARM low-end food-donation factor,
// 0.54 t CO2e per short ton (907 kg), counting only the landfill emissions avoided (EPA, 2019)
export const CO2E_PER_KG = 0.595

// The most Handover rows on one page of the Impact certificate
export const ROWS_PER_PAGE = 18

// The Partner badge levels: the all-time kg each one starts at, highest first
const badgeLevels = [
  { name: 'Gold', fromKg: 200 },
  { name: 'Silver', fromKg: 50 },
  { name: 'Bronze', fromKg: 10 },
]

// The most Estimated weight a listing can have, in kg
export const MAX_ESTIMATED_WEIGHT = 500

// The Handover records that count towards one Food Partner's impact: their own records
// whose Claim still exists and is Handed over. Records from before a "Reset demo data" stay in
// the database, but their Claims are gone, so they are left out here.
export function getCountedHandovers(foodPartnerId, handovers, claims) {
  return handovers.filter((record) => {
    if (record.foodPartnerId !== foodPartnerId) {
      return false
    }
    const claim = claims.find((entry) => entry.id === record.id)
    return claim !== undefined && claim.status === 'Handed over'
  })
}

// Adds up Handover records as { kg, handovers, co2e }. A record with no Estimated weight counts as 0 kg.
// The kg are summed before rounding; the sum is only tidied to 1 decimal to remove tiny sum errors.
// co2e is not rounded here: use formatCo2e to show it.
export function getImpactTotals(records) {
  let kg = 0
  records.forEach((record) => {
    kg = kg + (record.estimatedWeightKg || 0)
  })
  kg = Math.round(kg * 10) / 10
  return { kg: kg, handovers: records.length, co2e: kg * CO2E_PER_KG }
}

// The month names, for the month filter and the chart
const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// The local calendar month of a date as text, such as "2026-10"
function getMonthKey(date) {
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0')
}

// Does this date-time (ISO text) fall in the period? period is 'all' or a month such as "2026-10", in local time.
export function isInPeriod(isoDate, period) {
  return period === 'all' || getMonthKey(new Date(isoDate)) === period
}

// The choices of the Impact dashboard month filter: All time, then each month from the first
// Handover month up to the month of now, newest first. With no records there is only the current month.
export function getMonthOptions(records, now) {
  let first = now
  records.forEach((record) => {
    if (new Date(record.handedOverAt) < first) {
      first = new Date(record.handedOverAt)
    }
  })
  const options = [{ value: 'all', label: 'All time' }]
  const month = new Date(now.getFullYear(), now.getMonth(), 1)
  const firstMonth = new Date(first.getFullYear(), first.getMonth(), 1)
  while (month >= firstMonth) {
    options.push({ value: getMonthKey(month), label: monthNames[month.getMonth()] + ' ' + month.getFullYear() })
    month.setMonth(month.getMonth() - 1)
  }
  return options
}

// The Food diverted in each of the last `count` calendar months, oldest first, for the bar chart:
// [{ key: '2026-05', label: 'May', kg: 4.8 }, ...]. The last one is the month of now.
// key is the same as the month filter's value, so a bar can pick its month.
export function getMonthlyKg(records, now, count) {
  const months = []
  for (let i = count - 1; i >= 0; i--) {
    const month = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const inMonth = records.filter((record) => isInPeriod(record.handedOverAt, getMonthKey(month)))
    months.push({
      key: getMonthKey(month),
      label: monthNames[month.getMonth()].slice(0, 3),
      kg: getImpactTotals(inMonth).kg,
    })
  }
  return months
}

// How many different Receivers and Families the records went to
export function getReceiversServed(records) {
  return new Set(records.map((record) => record.receiverId)).size
}

// The No-shows of one Food Partner: Claims on their listings that were Cancelled with the reason
// "Receiver did not show up". They are not counted in the impact, but the Handover log lists them.
// A Claim cancel time is its decidedAt, and its listing says whose Food Partner it was.
export function getNoShowClaims(foodPartnerId, claims, listings) {
  return claims.filter((claim) => {
    if (claim.status !== 'Cancelled' || !isNoShowReason(claim.cancelReason)) {
      return false
    }
    const listing = listings.find((entry) => entry.id === claim.listingId)
    return listing !== undefined && listing.foodPartnerId === foodPartnerId
  })
}

// Kg with 1 decimal place: "32.0"
export function formatKg(kg) {
  return kg.toFixed(1)
}

// CO2e with 1 decimal place: "11.5"
export function formatCo2e(co2e) {
  return co2e.toFixed(1)
}

// The Partner badge for all-time Food diverted: 'Bronze', 'Silver', 'Gold', or '' for none
export function getPartnerBadge(kg) {
  const level = badgeLevels.find((entry) => kg >= entry.fromKg)
  if (level) {
    return level.name
  }
  return ''
}

// How far the next Partner badge is, such as "18.0 kg to Silver", or '' at Gold
export function getNextBadgeText(kg) {
  // the levels run highest first, so the next one is the lowest level not reached yet
  const missing = badgeLevels.filter((entry) => kg < entry.fromKg)
  if (missing.length === 0) {
    return ''
  }
  const next = missing[missing.length - 1]
  return formatKg(next.fromKg - kg) + ' kg to ' + next.name
}

// Who the food went to, such as "2 organisations and 1 Family". A part that is 0 is left out.
// Counts distinct Receivers (organisations) and distinct Families.
export function getSharedWithText(records) {
  const organisations = new Set()
  const families = new Set()
  records.forEach((record) => {
    if (record.receiverRole === 'Family') {
      families.add(record.receiverId)
    } else {
      organisations.add(record.receiverId)
    }
  })
  const parts = []
  if (organisations.size === 1) {
    parts.push('1 organisation')
  } else if (organisations.size > 1) {
    parts.push(organisations.size + ' organisations')
  }
  if (families.size === 1) {
    parts.push('1 Family')
  } else if (families.size > 1) {
    parts.push(families.size + ' Families')
  }
  return parts.join(' and ')
}

// Cuts a long text down to at most max characters, ending it with "…"
export function shortenText(text, max) {
  if (text.length <= max) {
    return text
  }
  return text.slice(0, max - 1).trimEnd() + '…'
}

// The letter of the nth Family on the Impact certificate, like spreadsheet columns:
// 1 is "A", 26 is "Z", 27 is "AA", 28 is "AB", so the letters never run out
export function getFamilyLetter(n) {
  let letters = ''
  let left = n
  while (left > 0) {
    const index = (left - 1) % 26
    letters = String.fromCharCode(65 + index) + letters
    left = Math.floor((left - 1) / 26)
  }
  return letters
}

// The rows of the Impact certificate's Handover summary, oldest first, as
// { date, item, category, kg, receiver, inspection }. Families are never named:
// each one is "Family A", "Family B"... in order of its first Handover, and keeps its letter.
// Long item and Receiver names are shortened so every row fits on one line (the Handover record has them in full).
export function getCertificateRows(records) {
  const sorted = [...records]
  sorted.sort((a, b) => new Date(a.handedOverAt) - new Date(b.handedOverAt))
  const familyIds = []
  return sorted.map((record) => {
    let receiver = record.receiverName
    if (record.receiverRole === 'Family') {
      if (!familyIds.includes(record.receiverId)) {
        familyIds.push(record.receiverId)
      }
      receiver = 'Family ' + getFamilyLetter(familyIds.indexOf(record.receiverId) + 1)
    }
    return {
      date: new Date(record.handedOverAt).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }),
      item: shortenText(record.itemName, 20),
      category: record.foodCategory || '',
      kg: formatKg(record.estimatedWeightKg || 0),
      receiver: shortenText(receiver, 26),
      inspection: record.inspectionResult,
    }
  })
}

// Cuts the rows into pages of at most rowsPerPage rows. There is always at least one page.
export function splitIntoPages(rows, rowsPerPage) {
  const pages = []
  for (let start = 0; start < rows.length; start += rowsPerPage) {
    pages.push(rows.slice(start, start + rowsPerPage))
  }
  if (pages.length === 0) {
    pages.push([])
  }
  return pages
}

// The Impact certificate number, such as MH-7F3K2A-20261028: the first 6 letters of the
// Food Partner's id in capitals, then the issue date. It is for show; nothing checks it.
export function getCertificateNumber(accountId, date) {
  return 'MH-' + accountId.slice(0, 6).toUpperCase() + '-' + toDateText(date).replaceAll('-', '')
}

// Checks the Estimated weight box on Create Listing. Returns '' when it is fine,
// or the sentence to show. The weight must be from 0.1 to 500 kg (it is saved rounded to 0.1 kg).
export function checkEstimatedWeight(text) {
  const weight = Number(text)
  if (text.trim() === '' || Number.isNaN(weight) || weight < 0.1 || weight > MAX_ESTIMATED_WEIGHT) {
    return 'Please enter the estimated weight in kg (from 0.1 to 500).'
  }
  return ''
}

// Has this Food Partner marked the Receiver as trusted?
// settings is the Food Partner's settings record, or undefined if they have none yet.
export function isTrustedReceiver(settings, receiverId) {
  if (!settings || !settings.trustedReceiverIds) {
    return false
  }
  return settings.trustedReceiverIds.includes(receiverId)
}

// Says why a Receiver or Family cannot claim a listing, or '' when they can.
// claims and listings are the full lists, used to count their active Claims.
// claimCap is the most active Claims this claimant may hold (see getClaimCap).
// The Claim's receiverId field holds the claimant's Account id, also when the claimant is a Family.
// ignoreCap is true only for Best matches: a claimant at its cap still sees its matches, so the cap check is skipped.
export function getClaimBlockReason(listing, receiverId, claims, listings, claimCap, ignoreCap = false) {
  if (listing.deleted === true) {
    return 'This listing was deleted by the Food Partner.'
  }
  if (listing.takenDown === true) {
    return 'This listing has been taken down by MealHub.'
  }
  const currentClaim = claims.find((claim) => claim.id === listing.claimId)
  const status = getListingStatus(listing, currentClaim)

  if (status === 'Expired') {
    return 'This listing has expired.'
  }
  if (status === 'Handed over') {
    return 'This listing has already been handed over.'
  }
  if (status === 'Not collected') {
    return 'The van could not deliver this food, so it is no longer offered.'
  }
  if (status === 'Claim pending' || status === 'Claimed') {
    if (currentClaim.receiverId === receiverId) {
      return 'You already hold a Claim on this listing.'
    }
    return 'Someone else has already claimed this listing.'
  }

  const myClaims = claims.filter((claim) => claim.receiverId === receiverId)
  const activeCount = myClaims.filter((claim) => {
    const claimListing = listings.find((entry) => entry.id === claim.listingId)
    return claimListing && isActiveClaim(claim, claimListing)
  }).length
  if (!ignoreCap && activeCount >= claimCap) {
    if (claimCap === 1) {
      return 'You already hold 1 active Claim. Cancel it before claiming another.'
    }
    return 'You already hold ' + claimCap + ' active Claims. Cancel one before claiming another.'
  }

  const wasRejected = myClaims.some((claim) => claim.listingId === listing.id && claim.status === 'Rejected')
  if (wasRejected) {
    return 'The Food Partner rejected your Claim on this listing, so you cannot claim it again.'
  }

  const wasCancelledByFoodPartner = myClaims.some(
    (claim) => claim.listingId === listing.id && isCancelledByFoodPartner(claim)
  )
  if (wasCancelledByFoodPartner) {
    return 'The Food Partner cancelled your Claim on this listing, so you cannot claim it again.'
  }

  return ''
}

// How long until the pickup-by time, as text: "45 min left", "5 h left" or "2 days left"
export function getTimeLeftText(listing) {
  const minutes = Math.floor((new Date(listing.pickupBy) - new Date()) / 60000)
  if (minutes < 60) {
    return minutes + ' min left'
  }
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return hours + ' h left'
  }
  const days = Math.floor(hours / 24)
  if (days === 1) {
    return '1 day left'
  }
  return days + ' days left'
}

// A listing is urgent when it must be picked up within the next 24 hours
export function isUrgent(listing) {
  const hours = (new Date(listing.pickupBy) - new Date()) / (60 * 60 * 1000)
  return hours < 24
}

// The listings that can still be claimed, for one Food Partner type
// (or for every type when foodPartnerType is 'All').
// The ones that must be picked up soonest come first.
// data.accounts is used to find each listing's Food Partner and its type.
// Taken down listings, and those of a Suspended or Rejected Food Partner, are left out (see isListingVisible).
export function getAvailableListings(data, foodPartnerType) {
  const available = data.listings.filter((listing) => {
    const claim = data.claims.find((entry) => entry.id === listing.claimId)
    if (getListingStatus(listing, claim) !== 'Available') {
      return false
    }
    const foodPartner = data.accounts.find((account) => account.id === listing.foodPartnerId)
    if (!isListingVisible(listing, foodPartner)) {
      return false
    }
    if (foodPartnerType === 'All') {
      return true
    }
    return foodPartner !== undefined && foodPartner.foodPartnerType === foodPartnerType
  })
  available.sort((a, b) => new Date(a.pickupBy) - new Date(b.pickupBy))
  return available
}

// ---- Register and Profile: checks on the form boxes ----
// Each check returns '' when the box is fine, or a sentence for the page to show.

// A box is empty when it holds nothing but spaces
function isEmpty(text) {
  return text.trim() === ''
}

// The sentence for when a box was left empty. Only Food Partners have an optional box.
function getFillInMessage(role) {
  if (role === 'Food Partner') {
    return 'Please fill in every box except the unit or lot number.'
  }
  return 'Please fill in every box.'
}

// Is a box that the form needs empty? Not the login boxes or the Family code: those are only on the Register form.
// A Family has no registration number.
function hasEmptyDetail(form) {
  if (isEmpty(form.name) || isEmpty(form.area) || isEmpty(form.phone)) {
    return true
  }
  if (form.role !== 'Family' && (isEmpty(form.registrationNumber) || isEmpty(form.registrationType || ''))) {
    return true
  }
  if (form.role === 'Food Partner') {
    return (
      isEmpty(form.foodPartnerType) ||
      isEmpty(form.street) ||
      isEmpty(form.postcode) ||
      isEmpty(form.state) ||
      isEmpty(form.country)
    )
  }
  return false
}

// An email needs something, then @, then something with a dot, and no spaces
export function checkEmail(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Please type a valid email address.'
  }
  return ''
}

// A password needs at least 8 characters, and the second entry must be the same
export function checkPassword(password, again) {
  if (password.length < 8) {
    return 'The password must have at least 8 characters.'
  }
  if (password !== again) {
    return 'The two passwords are not the same.'
  }
  return ''
}

// A phone number may only hold digits, spaces and dashes, and must have 9 to 11 digits
export function checkPhone(phone) {
  if (!/^[0-9 -]*$/.test(phone.trim())) {
    return 'The phone number can only have digits, spaces and dashes.'
  }
  const digits = phone.replace(/[ -]/g, '')
  if (digits.length < 9 || digits.length > 11) {
    return 'The phone number must have 9 to 11 digits.'
  }
  return ''
}

// A registration number is the number an official body gave the business or organisation:
// SSM for a Food Partner; ROS, SSM or JKM for a Receiver. The formats differ too much to check
// each one, so only the length is checked. The app cannot tell whether the number is real.
export function checkRegistrationNumber(registrationNumber) {
  const length = registrationNumber.trim().length
  if (length < 5 || length > 25) {
    return 'The registration number must have 5 to 25 characters.'
  }
  return ''
}

// What a Food Partner or a Receiver is registered with. The short value is saved on the Account,
// and the label is what people read. The Admin uses the type to know which register to look in.
const registrationTypeLabels = {
  'ssm-company': 'SSM company (Sdn Bhd, Bhd)',
  'ssm-business': 'SSM business (sole owner or partnership)',
  'ros-society': 'ROS society (Registry of Societies)',
  'ssm-clbg': 'SSM company limited by guarantee',
  'jkm-home': 'JKM registered welfare home',
}

// The types each role can choose from, in the order the select shows them. A Family has none.
const registrationTypesByRole = {
  'Food Partner': ['ssm-company', 'ssm-business'],
  Receiver: ['ros-society', 'ssm-clbg', 'jkm-home', 'ssm-company', 'ssm-business'],
}

// The short values a role can choose from (an empty list for a Family)
export function getRegistrationTypes(role) {
  return registrationTypesByRole[role] || []
}

// The label of a registration type, or 'Not given' for an Account that has none
export function getRegistrationTypeLabel(type) {
  return registrationTypeLabels[type] || 'Not given'
}

// The short label of a registration type for a table column: the label without the part in brackets,
// such as "SSM company" for "SSM company (Sdn Bhd, Bhd)"
export function getRegistrationTypeShortLabel(type) {
  return getRegistrationTypeLabel(type).split(' (')[0]
}

// A Food Partner or a Receiver must choose one of the types for its role
export function checkRegistrationType(role, type) {
  if (!getRegistrationTypes(role).includes(type)) {
    return 'Please choose what you are registered with.'
  }
  return ''
}

// A Family code is two groups of four letters or digits with a dash between, such as K7QM-2XHP.
// It is checked after trimming and in upper case. This checks only the shape: the store checks
// that the code exists and has not been used.
export function checkFamilyCode(code) {
  if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code.trim().toUpperCase())) {
    return 'The Family code looks like K7QM-2XHP: two groups of four letters or digits with a dash between.'
  }
  return ''
}

// A postcode is exactly 5 digits
export function checkPostcode(postcode) {
  if (!/^[0-9]{5}$/.test(postcode.trim())) {
    return 'The postcode must be exactly 5 digits.'
  }
  return ''
}

// Checks the details of an Account: the boxes on the Profile edit form, and on the Register form
// apart from the email and password. form.role says whether it is a Food Partner, a Receiver or a Family.
export function checkAccountDetails(form) {
  if (hasEmptyDetail(form)) {
    return getFillInMessage(form.role)
  }
  if (form.role !== 'Family') {
    const registrationMessage = checkRegistrationNumber(form.registrationNumber)
    if (registrationMessage !== '') {
      return registrationMessage
    }
    const typeMessage = checkRegistrationType(form.role, form.registrationType)
    if (typeMessage !== '') {
      return typeMessage
    }
  }
  const phoneMessage = checkPhone(form.phone)
  if (phoneMessage !== '') {
    return phoneMessage
  }
  if (form.role === 'Food Partner') {
    return checkPostcode(form.postcode)
  }
  return ''
}

// Checks the whole Register form: every box, then the details, the Family code (Families only),
// the email and the password
export function checkRegisterForm(form) {
  if (hasEmptyDetail(form) || isEmpty(form.email) || form.password === '' || form.password2 === '') {
    return getFillInMessage(form.role)
  }
  if (form.role === 'Family' && isEmpty(form.familyCode)) {
    return getFillInMessage(form.role)
  }
  const detailsMessage = checkAccountDetails(form)
  if (detailsMessage !== '') {
    return detailsMessage
  }
  if (form.role === 'Family') {
    const codeMessage = checkFamilyCode(form.familyCode)
    if (codeMessage !== '') {
      return codeMessage
    }
  }
  const emailMessage = checkEmail(form.email)
  if (emailMessage !== '') {
    return emailMessage
  }
  return checkPassword(form.password, form.password2)
}

// ---- Register and Profile: who sees contact details ----

// A Food Partner's address on one line: unit (if any), street, Area, postcode, state and country
export function getAddressText(account) {
  const parts = [account.unit, account.street, account.area, account.postcode, account.state, account.country]
  return parts.filter((part) => part).join(', ')
}

// A Receiver sees a Food Partner's phone and address only while the Receiver's own Claim
// is the listing's current Claim and it is Approved. claim may be undefined.
export function canSeeFoodPartnerContact(listing, claim, viewerId) {
  if (!claim || claim.id !== listing.claimId || claim.receiverId !== viewerId) {
    return false
  }
  return getClaimStatus(claim, listing) === 'Approved'
}

// A Food Partner sees the phone of the Receiver who claimed one of its listings as soon as the
// Claim is made, while it is Pending approval or Approved. For a Family the phone is kept back
// until the Claim is Approved. claim may be undefined. claimant is the Account that made the Claim.
export function canSeeReceiverPhone(listing, claim, viewerId, claimant) {
  if (!claim || claim.id !== listing.claimId || listing.foodPartnerId !== viewerId) {
    return false
  }
  if (claimant.role === 'Receiver') {
    return isActiveClaim(claim, listing)
  }
  // a Family, or an Account that cannot be found: wait for Approval
  return getClaimStatus(claim, listing) === 'Approved'
}

// ---- Barcode autofill, Listing photo and Date check ----

// The product database fields the app asks for (see getAutofill)
const BARCODE_FIELDS =
  'product_name,product_name_en,brands,quantity,product_quantity,ingredients_text,ingredients_text_en,allergens_tags,traces_tags,categories_tags,image_front_url'

// The web address that looks up one barcode in Open Food Facts
export function getBarcodeLookupUrl(code) {
  return 'https://world.openfoodfacts.org/api/v2/product/' + code + '?fields=' + BARCODE_FIELDS
}

// Checks a typed barcode number. Returns '' when it is fine, or a sentence saying what is wrong.
export function checkBarcodeNumber(text) {
  if (!/^\d{8,14}$/.test(text.trim())) {
    return 'Please enter the 8 to 14 digit number under the barcode.'
  }
  return ''
}

// The Food category words to look for in the product's category tags, in this order. The first match wins.
const categoryWords = [
  { category: 'Drinks', words: ['beverage', 'water', 'drink'] },
  { category: 'Snacks', words: ['snack', 'biscuit', 'cracker', 'crisp', 'chip', 'confection', 'candies', 'chocolate', 'wafer'] },
  { category: 'Bread and pastries', words: ['bread', 'pastr', 'bun', 'cake'] },
  { category: 'Canned and dry goods', words: ['noodle', 'canned', 'rice', 'pasta', 'cereal', 'dried', 'sauce'] },
]

// Works out the Food category from Open Food Facts category tags such as "en:instant-noodles".
// Returns '' when nothing matches. Tags that end in "foods-and-beverages" (for example
// "en:plant-based-foods-and-beverages") are skipped: they hold the word "beverage" but say nothing about the product.
export function getCategoryFromTags(tags) {
  const lowerTags = tags.map((tag) => tag.toLowerCase()).filter((tag) => !tag.endsWith('foods-and-beverages'))
  for (const entry of categoryWords) {
    const found = lowerTags.some((tag) => entry.words.some((word) => tag.includes(word)))
    if (found) {
      return entry.category
    }
  }
  return ''
}

// Turns tags such as "en:nuts" or "en:Palm" into plain words ("nuts", "palm").
// Tags that are not simple words (more than 3 words long, or ending in ".") are dropped.
function cleanTags(tags) {
  const words = []
  for (const tag of tags) {
    const text = tag.replace(/^[a-z]{2}:/i, '').replace(/-/g, ' ').trim().toLowerCase()
    if (text === '' || text.endsWith('.') || text.split(/\s+/).length > 3) {
      continue
    }
    words.push(text)
  }
  return words
}

// The Allergens text of a product, such as "gluten, milk; may contain: sesame". '' when there is none.
function getAllergenText(product) {
  const allergens = cleanTags(product.allergens_tags || [])
  const traces = cleanTags(product.traces_tags || [])
  let text = allergens.join(', ')
  if (traces.length > 0) {
    if (text !== '') {
      text = text + '; '
    }
    text = text + 'may contain: ' + traces.join(', ')
  }
  return text
}

// The sentence shown after a successful Open Food Facts lookup. fill is what getAutofill found, code is the barcode.
// It says what Open Food Facts did not have (ingredients and/or allergens), so the Food Partner types them in.
// With offerToSend (Create Listing) and a real product barcode, it also says the details will be sent to MealHub when posting.
export function getBarcodeFillMessage(fill, code, offerToSend) {
  let name = fill.itemName
  if (name === '') {
    name = 'barcode ' + code
  }
  let missing = ''
  if (fill.ingredients === '' && fill.allergens === '') {
    missing = 'ingredients or allergens'
  } else if (fill.ingredients === '') {
    missing = 'ingredients'
  } else if (fill.allergens === '') {
    missing = 'allergens'
  }
  let text = 'Filled from Open Food Facts: ' + name + '.'
  if (missing !== '') {
    text = text + ' It has no ' + missing + ' for this product, so please type them in.'
  }
  text = text + ' Check every detail before posting.'
  if (missing !== '' && offerToSend && isRealProductBarcode(code)) {
    text = text + ' ' + SEND_TO_MEALHUB_NOTE
  }
  return text
}

// The sentence added to the barcode messages when the details will be sent to MealHub's product list on posting
const SEND_TO_MEALHUB_NOTE = "When you post, we'll send these details to MealHub to add this barcode, so next time it fills in for everyone."

// The sentence shown when Open Food Facts does not know the barcode. With offerToSend (Create Listing) and a real product
// barcode it adds that the details will be sent to MealHub on posting.
export function getBarcodeNotFoundMessage(code, offerToSend) {
  const text = 'Not found in Open Food Facts. Please fill in the details by hand.'
  if (offerToSend && isRealProductBarcode(code)) {
    return text + ' ' + SEND_TO_MEALHUB_NOTE
  }
  return text
}

// What Barcode autofill puts in the Create Listing form, from one Open Food Facts product.
// Fields it cannot fill are '' (or 0), and the form leaves those as they are.
// Halal and the Estimated weight are never filled: packGrams is only shown as a hint.
export function getAutofill(product) {
  // the name, with the first brand in front unless the name already has it
  let itemName = (product.product_name_en || product.product_name || '').trim()
  const brand = (product.brands || '').split(',')[0].trim()
  if (itemName !== '' && brand !== '' && !itemName.toLowerCase().includes(brand.toLowerCase())) {
    itemName = brand.charAt(0).toUpperCase() + brand.slice(1) + ' ' + itemName
  }

  // Open Food Facts puts _underscores_ around the allergens in the ingredients
  const ingredients = (product.ingredients_text_en || product.ingredients_text || '').replace(/_/g, '').trim()

  // product_quantity is the size of one pack in grams (sometimes a number, sometimes text)
  let packGrams = Number(product.product_quantity)
  if (!(packGrams > 0)) {
    packGrams = 0
  }

  return {
    itemName: itemName,
    foodCategory: getCategoryFromTags(product.categories_tags || []),
    ingredients: ingredients,
    allergens: getAllergenText(product),
    packGrams: packGrams,
    image: product.image_front_url || '',
  }
}

// The size a photo is shrunk to: at most maxSize pixels on its longest side, never made bigger
export function getPhotoSize(width, height, maxSize) {
  const longest = Math.max(width, height)
  if (longest <= maxSize) {
    return { width: width, height: height }
  }
  const scale = maxSize / longest
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

// Month names for reading dates: the first 3 letters of the English and Malay names, each giving the month number
const monthByName = {
  JAN: 1, FEB: 2, MAR: 3, MAC: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6,
  JUL: 7, AUG: 8, OGO: 8, SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DIS: 12,
}

// The month names shown in messages
const shortMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// How many days a month has
function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate()
}

// A digit as the OCR may have read it: O for 0, and I or L for 1
const D = '[0-9OIL]'
const monthWord = '(JAN|FEB|MAR|MAC|APR|MAY|MEI|JUN|JUL|AUG|OGO|SEP|OCT|OKT|NOV|DEC|DIS)[A-Z]*'
// Number-only dates need a / . or - between the parts. Spaces are not allowed: on a busy label,
// numbers such as "12 3 45" in the nutrition table would be read as a date.
const separator = '[/.\\-]'

// Turns OCR digits into a number: "2O26" becomes 2026
function readNumber(text) {
  return Number(text.replace(/O/g, '0').replace(/[IL]/g, '1'))
}

// Same, and a 2-digit year means 20xx
function readYear(text) {
  if (text.length === 2) {
    return 2000 + readNumber(text)
  }
  return readNumber(text)
}

// Each way a date can be written: a pattern, and how to get { year, month, day } out of its groups.
// day is 0 when only the month is written. The patterns are tried in this order.
const datePatterns = [
  // year first: 2026-11-12, 2026/11/12
  {
    regex: new RegExp('(?<!\\d)(' + D + '{4})' + separator + '(' + D + '{1,2})' + separator + '(' + D + '{1,2})(?!\\d)', 'g'),
    read: (g) => ({ year: readYear(g[1]), month: readNumber(g[2]), day: readNumber(g[3]) }),
  },
  // day, month name, year: 12 NOV 2026, 12NOV26
  {
    regex: new RegExp('(?<!\\d)(' + D + '{1,2}) ?' + monthWord + ' ?(' + D + '{4}|' + D + '{2})(?!\\d)', 'g'),
    read: (g) => ({ year: readYear(g[3]), month: monthByName[g[2]], day: readNumber(g[1]) }),
  },
  // day first: 12/11/2026, 12.11.26, 12-11-2026
  {
    regex: new RegExp('(?<!\\d)(' + D + '{1,2})' + separator + '(' + D + '{1,2})' + separator + '(' + D + '{4}|' + D + '{2})(?!\\d)', 'g'),
    read: (g) => ({ year: readYear(g[3]), month: readNumber(g[2]), day: readNumber(g[1]) }),
  },
  // month and year only: 11/2026
  {
    regex: new RegExp('(?<!\\d)(' + D + '{1,2})[/.\\-](' + D + '{4})(?!\\d)', 'g'),
    read: (g) => ({ year: readYear(g[2]), month: readNumber(g[1]), day: 0 }),
  },
  // month name and year only: NOV 2026
  {
    regex: new RegExp(monthWord + ' ?(' + D + '{4}|' + D + '{2})(?!\\d)', 'g'),
    read: (g) => ({ year: readYear(g[2]), month: monthByName[g[1]], day: 0 }),
  },
]

// A date is possible when the month exists and the day is in it (day 0 is a month on its own)
function isPossibleDate(date) {
  if (date.year < 2000 || date.year > 2099 || date.month < 1 || date.month > 12) {
    return false
  }
  return date.day >= 0 && date.day <= daysInMonth(date.year, date.month)
}

// Turns { year, month, day } into a number that sorts by date. A month on its own counts as its last day.
function getDateNumber(date) {
  let day = date.day
  if (day === 0) {
    day = daysInMonth(date.year, date.month)
  }
  return date.year * 10000 + date.month * 100 + day
}

// Finds every date that can be read in the text the OCR returned, oldest first.
// Each date is { year, month, day }, with day 0 when only a month and year are written.
// Impossible dates are skipped.
export function findDates(text) {
  // the OCR slips (O, I, L) are only fixed inside date-shaped text, because the patterns are the only place they count as digits
  let rest = text.toUpperCase()
  const dates = []
  for (const pattern of datePatterns) {
    rest = rest.replace(pattern.regex, (...match) => {
      const date = pattern.read(match)
      if (isPossibleDate(date)) {
        dates.push(date)
      }
      // blank out what was read, so the next pattern does not read the same date again
      return '#'.repeat(match[0].length)
    })
  }
  return dates.sort((a, b) => getDateNumber(a) - getDateNumber(b))
}

// Shows a date read from a label: "12 Nov 2026", or "Nov 2026" when only the month is known
export function formatLabelDate(date) {
  const monthYear = shortMonthNames[date.month - 1] + ' ' + date.year
  if (date.day === 0) {
    return monthYear
  }
  return date.day + ' ' + monthYear
}

// The Date check: compares the typed expiry date ("2026-11-12") with the dates read from the Label photo.
// The latest date read counts as the expiry date, so a manufacture date on the same label is ignored.
// Returns { result: 'Matched' | 'Mismatch' | 'Unreadable', date } where date is the date read (null if none).
export function checkLabelDate(typedDate, dates) {
  if (dates.length === 0) {
    return { result: 'Unreadable', date: null }
  }
  let latest = dates[0]
  for (const date of dates) {
    if (getDateNumber(date) > getDateNumber(latest)) {
      latest = date
    }
  }

  const monthText = latest.year + '-' + String(latest.month).padStart(2, '0')
  let matched = false
  if (latest.day === 0) {
    // a month on its own: the typed date only has to be in that month
    matched = typedDate.slice(0, 7) === monthText
  } else {
    matched = typedDate === monthText + '-' + String(latest.day).padStart(2, '0')
  }
  if (matched) {
    return { result: 'Matched', date: latest }
  }
  return { result: 'Mismatch', date: latest }
}

// The Label photo that is saved on a Listing: only when the Listing is flagged (the date did not match and the Food Partner
// ticked "I've checked"). Otherwise '' so no photo is kept. check is the result of checkLabelDate (or null), photo is a data URL.
export function getSavedLabelPhoto(check, confirmed, photo) {
  if (check !== null && check.result === 'Mismatch' && confirmed && photo) {
    return photo
  }
  return ''
}

// The size a Label photo is drawn at for the OCR: its longest side becomes targetSize pixels, so a small photo is made bigger
// (the text is then big enough to read) and a huge one smaller. The photo is never made more than maxScale times bigger.
export function getLabelSize(width, height, targetSize, maxScale) {
  const longest = Math.max(width, height)
  let scale = targetSize / longest
  if (scale > maxScale) {
    scale = maxScale
  }
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

// The darkest and lightest grey that really are in a photo, for stretching its contrast. histogram has 256 counts
// (how many pixels have each grey, 0 to 255). The darkest and lightest 1% of the pixels are ignored, so one speck cannot stop
// the stretch. A photo with almost no contrast is left as it is (0 to 255).
export function getContrastRange(histogram) {
  let total = 0
  histogram.forEach((count) => {
    total = total + count
  })
  const cut = total * 0.01
  let low = 0
  let counted = 0
  while (low < 255 && counted + histogram[low] <= cut) {
    counted = counted + histogram[low]
    low = low + 1
  }
  let high = 255
  counted = 0
  while (high > 0 && counted + histogram[high] <= cut) {
    counted = counted + histogram[high]
    high = high - 1
  }
  if (high - low < 20) {
    return { low: 0, high: 255 }
  }
  return { low: low, high: high }
}

// The grey level that splits a photo best into black and white (Otsu's method): the level where the two groups of pixels,
// darker and lighter, are most different. Pixels at or below it become black. histogram has 256 counts.
export function getOtsuThreshold(histogram) {
  let total = 0
  let sumAll = 0
  histogram.forEach((count, grey) => {
    total = total + count
    sumAll = sumAll + grey * count
  })
  let darkCount = 0
  let darkSum = 0
  let bestGap = -1
  let threshold = 128
  for (let grey = 0; grey < 256; grey++) {
    darkCount = darkCount + histogram[grey]
    if (darkCount === 0) {
      continue
    }
    const lightCount = total - darkCount
    if (lightCount === 0) {
      break
    }
    darkSum = darkSum + grey * histogram[grey]
    const darkMean = darkSum / darkCount
    const lightMean = (sumAll - darkSum) / lightCount
    const gap = darkCount * lightCount * (darkMean - lightMean) * (darkMean - lightMean)
    if (gap > bestGap) {
      bestGap = gap
      threshold = grey
    }
  }
  return threshold
}

// The sentence shown under the Date check button
export function getDateCheckMessage(check) {
  if (check.result === 'Matched') {
    return '✓ Matches the label.'
  }
  if (check.result === 'Mismatch') {
    return '⚠ The label seems to say ' + formatLabelDate(check.date) + '. Please check the expiry date.'
  }
  return "Couldn't read a date. Try a closer, sharper photo."
}

// The value saved as a Listing's dateCheck. check is the result of checkLabelDate, or null when
// there is no Label photo. confirmed is the "I've checked, the typed date is correct" tick box.
export function getSavedDateCheck(check, confirmed) {
  if (check === null) {
    return 'Not checked'
  }
  if (check.result === 'Mismatch' && confirmed) {
    return 'Mismatch confirmed'
  }
  return check.result
}

// A Mismatch that is not ticked as checked stops the Listing being posted
export function isDateCheckBlocking(check, confirmed) {
  return check !== null && check.result === 'Mismatch' && !confirmed
}

// ---- Admin, Verification, Suspension and Problem reports ----

// The Cancel reason a Claim gets when an Admin takes down its listing. It is not a Late cancellation or a No-show.
export const TAKEN_DOWN_REASON = 'Taken down by MealHub'

// How many hours after a Handover a Problem report can still be filed
export const REPORT_HOURS = 48

// How many characters a Reject reason, a Problem report note and a Reviewed note have
const REJECT_MIN = 5
const REJECT_MAX = 200
const REPORT_NOTE_MAX = 300

// The Verification of an Account: 'Waiting', 'Verified' or 'Rejected'.
// An Account saved before Verification existed has no value and counts as 'Verified'.
// A Family has none either and counts as verified through its Family code.
export function getVerification(account) {
  return account.verification || 'Verified'
}

// A missing suspended field means not suspended
export function isSuspended(account) {
  return account.suspended === true
}

// A Receiver or Family can claim unless it is Suspended. A Receiver must also be Verified (verify-before).
// A Family counts as verified through its Family code. A Food Partner or an Admin cannot claim.
export function canClaim(account) {
  if (!isClaimantRole(account.role) || isSuspended(account)) {
    return false
  }
  if (account.role === 'Receiver') {
    return getVerification(account) === 'Verified'
  }
  return true
}

// A Food Partner can post listings unless it is Suspended or Rejected.
// A Waiting Food Partner can post at once (verify-after): its listings carry a "not yet verified" label.
export function canPostListing(account) {
  if (account.role !== 'Food Partner' || isSuspended(account)) {
    return false
  }
  return getVerification(account) !== 'Rejected'
}

// Only a Verified Receiver that is not Suspended can create Family codes
export function canCreateFamilyCode(account) {
  if (account.role !== 'Receiver' || isSuspended(account)) {
    return false
  }
  return getVerification(account) === 'Verified'
}

// The sentence for an Account that is blocked, shown instead of the Claim button and so on.
// Gives '' when nothing is wrong. A Suspended Account is told first.
export function getVerificationMessage(account) {
  if (isSuspended(account)) {
    return 'Your account is suspended. Contact BridgePlate.'
  }
  if (account.role !== 'Receiver' && account.role !== 'Food Partner') {
    return ''
  }
  const verification = getVerification(account)
  if (verification === 'Waiting') {
    return 'Your organisation is waiting for verification by MealHub.'
  }
  if (verification === 'Rejected') {
    return 'Not verified: ' + account.rejectReason + '. Contact BridgePlate.'
  }
  return ''
}

// The card on the Home page about the Account's Verification, or '' for none.
// Waiting and Suspended show for as long as they last; Verified and Rejected show for 24 hours after the Admin decided.
// now is a Date.
export function getHomeNotice(account, now) {
  if (isSuspended(account)) {
    return 'Your account is suspended. Contact BridgePlate.'
  }
  if (account.role !== 'Receiver' && account.role !== 'Food Partner') {
    return ''
  }
  const verification = getVerification(account)
  if (verification === 'Waiting') {
    return 'Your organisation is waiting for verification.'
  }
  if (!account.verificationDecidedAt) {
    return ''
  }
  const hoursPassed = (now - new Date(account.verificationDecidedAt)) / (60 * 60 * 1000)
  if (hoursPassed >= OUTCOME_HOURS) {
    return ''
  }
  if (verification === 'Rejected') {
    return 'Not verified: ' + account.rejectReason + '.'
  }
  if (account.role === 'Receiver') {
    return 'Your organisation is verified. You can now claim food.'
  }
  return 'Your organisation is verified.'
}

// Does a listing carry the "New Food Partner, not yet verified" label? Only while its Food Partner is Waiting.
export function showsNewPartnerLabel(foodPartnerAccount) {
  return foodPartnerAccount !== undefined && foodPartnerAccount.verification === 'Waiting'
}

// Can a listing be seen in browsing? A Taken down listing is hidden, and so is one the Food Partner deleted.
// So are the listings of a Suspended or Rejected Food Partner (worked out here, never saved on the listing,
// so they return when the Suspension is lifted). foodPartnerAccount may be undefined when the Account is not known.
export function isListingVisible(listing, foodPartnerAccount) {
  if (listing.takenDown === true || listing.deleted === true) {
    return false
  }
  if (foodPartnerAccount) {
    if (isSuspended(foodPartnerAccount) || getVerification(foodPartnerAccount) === 'Rejected') {
      return false
    }
  }
  return true
}

// Checks the reason for a Reject. Returns '' when fine, or a sentence for the page to show.
export function checkRejectReason(reason) {
  const length = reason.trim().length
  if (length < REJECT_MIN || length > REJECT_MAX) {
    return 'Please write ' + REJECT_MIN + ' to ' + REJECT_MAX + ' characters as the reason.'
  }
  return ''
}

// Checks the note an Admin writes when marking a Problem report Reviewed (5 to 200 characters)
export function checkReviewNote(note) {
  const length = note.trim().length
  if (length < REJECT_MIN || length > REJECT_MAX) {
    return 'Please write ' + REJECT_MIN + ' to ' + REJECT_MAX + ' characters as the note.'
  }
  return ''
}

// The Accounts that wait for an Admin: Receivers and Food Partners with Verification 'Waiting'.
// A Family is never in the queue.
export function getWaitingAccounts(accounts) {
  return accounts.filter(
    (account) => (account.role === 'Receiver' || account.role === 'Food Partner') && account.verification === 'Waiting'
  )
}

// The listings an Admin should look at: the Date check found a mismatch the Food Partner confirmed.
// A listing the Food Partner deleted is no longer live, so it is left out.
export function getFlaggedListings(listings) {
  return listings.filter((listing) => listing.dateCheck === 'Mismatch confirmed' && listing.deleted !== true)
}

// A listing can be Taken down unless it is already, it was deleted, or its Claim was Handed over (the Handover record is permanent)
export function canTakeDown(listing, claim) {
  if (listing.takenDown === true || listing.deleted === true) {
    return false
  }
  return !(claim && claim.status === 'Handed over')
}

// Why a Food Partner cannot delete its listing, or '' when it can.
// A listing is not deleted twice and not deleted after the Admin took it down. While its current Claim is Pending approval or Approved
// the Claim must be rejected or cancelled first, and a Handed over listing is kept for good (its Handover record).
// claim is the Claim the listing points to (undefined or null when it was never claimed).
export function getDeleteBlockReason(listing, claim) {
  if (listing.deleted === true) {
    return 'This listing was already deleted.'
  }
  if (listing.takenDown === true) {
    return 'This listing was taken down by MealHub.'
  }
  if (claim) {
    const status = getClaimStatus(claim, listing)
    if (status === 'Pending approval' || status === 'Approved') {
      return 'Someone has just claimed this listing.'
    }
    if (status === 'Handed over') {
      return 'This listing was handed over, so it cannot be deleted.'
    }
  }
  return ''
}

// Can the Food Partner delete this listing? See getDeleteBlockReason.
export function canDeleteListing(listing, claim) {
  return getDeleteBlockReason(listing, claim) === ''
}

// Does taking the listing down also cancel its Claim? Yes while the Claim is Pending approval or Approved.
export function takeDownCancelsClaim(listing, claim) {
  return claim !== undefined && claim !== null && isActiveClaim(claim, listing)
}

// The Receivers and Families under 60% Reliability score, counted only once they have at least 3 scored Claims
// (Handed over, No-show or Late cancellation). Each is { account, counts, scored }, the lowest score first.
export function getLowReliabilityAccounts(accounts, claims) {
  const low = []
  accounts.forEach((account) => {
    if (account.role !== 'Receiver' && account.role !== 'Family') {
      return
    }
    const counts = getReliabilityCounts(account.id, claims)
    const scored = counts.handedOver + counts.noShows + counts.lateCancellations
    if (scored >= 3 && counts.handedOver * 100 < 60 * scored) {
      low.push({ account: account, counts: counts, scored: scored })
    }
  })
  low.sort((a, b) => a.counts.handedOver / a.scored - b.counts.handedOver / b.scored)
  return low
}

// The Family codes grouped by the Receiver that created them, for the Admin page.
// Each group is { receiverId, receiver, codes, unused, used }; the receiver is undefined when its Account is not known.
export function getFamilyCodeGroups(familyCodes, accounts) {
  const groups = []
  familyCodes.forEach((code) => {
    let group = groups.find((entry) => entry.receiverId === code.receiverId)
    if (!group) {
      group = {
        receiverId: code.receiverId,
        receiver: accounts.find((account) => account.id === code.receiverId),
        codes: [],
        unused: 0,
        used: 0,
      }
      groups.push(group)
    }
    group.codes.push(code)
    if (code.usedById === '') {
      group.unused++
    } else {
      group.used++
    }
  })
  return groups
}

// The Family codes to show for a filter: 'All', 'Unused' or 'Used'
export function filterFamilyCodes(codes, filter) {
  if (filter === 'Unused') {
    return codes.filter((code) => code.usedById === '')
  }
  if (filter === 'Used') {
    return codes.filter((code) => code.usedById !== '')
  }
  return codes
}

// How many Family codes a Receiver made, and how many were used: { created, used, unused }
export function getFamilyCodeCounts(codes) {
  const used = codes.filter((code) => code.usedById !== '').length
  return { created: codes.length, used: used, unused: codes.length - used }
}

// True when this Account may open a Family's detail page: the Admin, or the Receiver that vouched for the Family.
// family is undefined or not a Family when the id in the address is wrong, and then nobody may open it.
export function canViewFamily(account, family) {
  if (!family || family.role !== 'Family') {
    return false
  }
  if (account.role === 'Admin') {
    return true
  }
  return account.role === 'Receiver' && family.vouchedById === account.id
}

// The last Handover records of one Receiver or Family, newest first.
// Only records whose Claim still exists and is Handed over count (the same rule as getCountedHandovers).
export function getRecentHandovers(accountId, handovers, claims, limit) {
  const records = handovers.filter((record) => {
    const claim = claims.find((entry) => entry.id === record.id)
    return record.receiverId === accountId && claim !== undefined && claim.status === 'Handed over'
  })
  records.sort((a, b) => new Date(b.handedOverAt) - new Date(a.handedOverAt))
  return records.slice(0, limit)
}

// The letters shown in a round placeholder: the first letter of the first two words of the name, for example "SB" for Sunrise Bakery
export function getInitials(name) {
  const words = name.trim().split(' ').filter((word) => word !== '')
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}

// The id of a Problem report: the Handover's Claim id and the role of the one reporting, so each side gets one
export function makeReportId(claimId, reporterRole) {
  return claimId + '-' + reporterRole
}

// The categories to offer. A Food Partner reports the claimant; a Receiver or Family reports the food.
export function getReportCategories(role) {
  if (role === 'Food Partner') {
    return ['Behaviour at pickup', 'Suspected reselling', 'Other']
  }
  return ['Spoiled', 'Wrong item', 'Short quantity', 'Other']
}

// Checks a Problem report. Returns '' when fine, or a sentence for the page to show.
export function checkReport(role, category, note) {
  if (!getReportCategories(role).includes(category)) {
    return 'Please pick what went wrong.'
  }
  const length = note.trim().length
  if (length < REJECT_MIN || length > REPORT_NOTE_MAX) {
    return 'Please write ' + REJECT_MIN + ' to ' + REPORT_NOTE_MAX + ' characters about the problem.'
  }
  return ''
}

// Can this Account file a Problem report on this Handover record? It must be the Food Partner or the Receiver
// or Family of the Handover, within 48 hours of the Handover, and not have reported it already.
// now is a Date; reports is the list of all Problem reports.
export function canReport(handover, account, now, reports) {
  if (account.id !== handover.foodPartnerId && account.id !== handover.receiverId) {
    return false
  }
  const hoursPassed = (now - new Date(handover.handedOverAt)) / (60 * 60 * 1000)
  if (hoursPassed > REPORT_HOURS) {
    return false
  }
  const alreadyReported = (reports || []).some((report) => report.id === makeReportId(handover.id, account.role))
  return !alreadyReported
}

// Problem reports in the order the Admin sees them: Open first, then Reviewed, newest first in each
export function sortReports(reports) {
  const sorted = reports.slice()
  sorted.sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === 'Open' ? -1 : 1
    }
    return new Date(b.createdAt) - new Date(a.createdAt)
  })
  return sorted
}

// The counts shown beside the Admin's links (the overview and the desktop sidebar), worked out from all the data.
// Returns { waiting, openReports, flagged, barcodeChecks, lowReliability, familyCodes, vansNeeded, foodRequests }. familyCodes is the number of Receivers with codes.
// foodRequests is the number of food requests not done yet.
// vansNeeded is today's Approved van Claims that have no van yet.
export function getAdminCounts(data) {
  return {
    vansNeeded: getVanBoardClaims(data.claims, data.listings, new Date()).filter(
      (entry) => getVanStage(entry.claim, entry.listing) === 'Needs a van'
    ).length,
    waiting: getWaitingAccounts(data.accounts).length,
    openReports: data.reports.filter((report) => report.status === 'Open').length,
    flagged: getFlaggedListings(data.listings).filter((listing) => getFlagTab(listing) === 'To check').length,
    barcodeChecks: (data.barcodeChecks || []).filter((check) => check.status === 'To check').length,
    lowReliability: getLowReliabilityAccounts(data.accounts, data.claims).length,
    familyCodes: getFamilyCodeGroups(data.familyCodes, data.accounts).length,
    foodRequests: (data.foodRequests || []).filter((request) => !request.done).length,
  }
}

// The numbers on the Admin overview, worked out from all the data.
// records are the counted Handover records of every Food Partner (a Handover record only counts while its Claim is Handed over),
// so the Admin's kg and CO2e match what the Food Partners see. liveListings are the listings Available to browse right now.
// Returns { foodPartners, receivers, families, liveListings, handovers, kg, co2e, records }.
export function getAdminStats(data) {
  const records = data.handovers.filter((record) => {
    const claim = data.claims.find((entry) => entry.id === record.id)
    return claim !== undefined && claim.status === 'Handed over'
  })
  const totals = getImpactTotals(records)
  return {
    foodPartners: data.accounts.filter((account) => account.role === 'Food Partner').length,
    receivers: data.accounts.filter((account) => account.role === 'Receiver').length,
    families: data.accounts.filter((account) => account.role === 'Family').length,
    liveListings: getAvailableListings(data, 'All').length,
    handovers: totals.handovers,
    kg: totals.kg,
    co2e: totals.co2e,
    records: records,
  }
}

// ---- Slice 7: Outlets ----

// The id and name of the main outlet: the Food Partner Account's own address
export const MAIN_OUTLET_ID = 'main'
export const MAIN_OUTLET_NAME = 'Main outlet'

// The shortest and longest outlet name, in characters
const OUTLET_NAME_MIN = 2
const OUTLET_NAME_MAX = 40

// All the outlets of a Food Partner Account: first the main outlet (the Account's own address),
// then the extra outlets it added. An Account with no "outlets" field has no extra outlets.
// Every outlet has an id, a name and the address fields, so getAddressText works on it.
export function getOutlets(account) {
  const main = {
    id: MAIN_OUTLET_ID,
    name: MAIN_OUTLET_NAME,
    unit: account.unit || '',
    street: account.street || '',
    area: account.area || '',
    postcode: account.postcode || '',
    state: account.state || '',
    country: account.country || '',
    // the map pin of the Account (undefined when it has none)
    lat: account.lat,
    lng: account.lng,
    // when the van may collect (undefined when never set, which means all hours)
    vanHours: account.vanHours,
  }
  return [main, ...(account.outlets || [])]
}

// The outlet a listing was posted from. A listing with no outletId (posted before outlets existed),
// or with an outletId that no longer exists, counts as the main outlet.
export function getListingOutlet(listing, foodPartner) {
  const outlets = getOutlets(foodPartner)
  const found = outlets.find((outlet) => outlet.id === listing.outletId)
  if (found) {
    return found
  }
  return outlets[0]
}

// Checks the boxes of the outlet form: '' when fine, or a sentence saying what is wrong.
// otherOutlets are the Account's extra outlets apart from the one being edited, so a name cannot be used twice.
// The main outlet's name is taken too. The unit or lot number is optional.
export function checkOutlet(form, otherOutlets) {
  const name = form.name.trim()
  if (name === '' || isEmpty(form.street) || isEmpty(form.area) || isEmpty(form.postcode)) {
    return 'Please fill in the outlet name, street name, area and postcode. The unit or lot number is optional.'
  }
  if (name.length < OUTLET_NAME_MIN || name.length > OUTLET_NAME_MAX) {
    return 'The outlet name must be ' + OUTLET_NAME_MIN + ' to ' + OUTLET_NAME_MAX + ' characters.'
  }
  const taken = [MAIN_OUTLET_NAME, ...otherOutlets.map((outlet) => outlet.name)]
  if (taken.some((takenName) => takenName.trim().toLowerCase() === name.toLowerCase())) {
    return 'Another outlet already has that name. Please choose a different name.'
  }
  return checkPostcode(form.postcode)
}

// Can this outlet be removed? Never the main outlet. An extra outlet cannot be removed while one of its
// listings is still open (Available, Claim pending or Claimed). listings are the Food Partner's own listings.
// A listing that was Taken down or deleted is hidden and cannot be claimed, so it does not hold the outlet.
export function canRemoveOutlet(outletId, listings, claims) {
  if (outletId === MAIN_OUTLET_ID) {
    return false
  }
  const stillOpen = listings.filter((listing) => {
    if (listing.outletId !== outletId || listing.takenDown === true || listing.deleted === true) {
      return false
    }
    const claim = claims.find((entry) => entry.id === listing.claimId)
    const status = getListingStatus(listing, claim)
    return status === 'Available' || status === 'Claim pending' || status === 'Claimed'
  })
  return stillOpen.length === 0
}

// ---- Slice 8: Map pins and distance ----

// Where the map starts (George Town, Penang Island) and how far it is zoomed in
export const PENANG_CENTRE = { lat: 5.4164, lng: 100.3327 }
export const DEFAULT_MAP_ZOOM = 12

// Does this Account or outlet have a map pin? Yes when lat and lng are both numbers.
export function hasPin(place) {
  return Boolean(place) && typeof place.lat === 'number' && typeof place.lng === 'number'
}

// The straight-line distance in km between two pins ({ lat, lng }), by the haversine formula,
// rounded to 0.1 km. null when either one has no pin.
export function getDistanceKm(a, b) {
  if (!hasPin(a) || !hasPin(b)) {
    return null
  }
  const earthRadiusKm = 6371
  const toRadians = (degrees) => (degrees * Math.PI) / 180
  const latGap = toRadians(b.lat - a.lat)
  const lngGap = toRadians(b.lng - a.lng)
  const h =
    Math.sin(latGap / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(lngGap / 2) ** 2
  const km = 2 * earthRadiusKm * Math.asin(Math.sqrt(h))
  return Math.round(km * 10) / 10
}

// The text to look up on the map: the address boxes that are filled in, joined with ", ".
// A Receiver has only an Area, so "Penang, Malaysia" is added when the state or country is missing.
export function getAddressQuery(form) {
  const parts = [form.unit, form.street, form.area, form.postcode, form.state || 'Penang', form.country || 'Malaysia']
  return parts
    .map((part) => (part || '').trim())
    .filter((part) => part !== '')
    .join(', ')
}

// A short name for a search result: the first 3 comma-separated parts of Nominatim's display_name, trimmed
export function getShortPlaceName(displayName) {
  return String(displayName || '')
    .split(',')
    .slice(0, 3)
    .map((part) => part.trim())
    .join(', ')
}

// Checks that the form has a map pin: '' when it does, or a sentence saying what to do
export function checkPin(form) {
  if (hasPin(form)) {
    return ''
  }
  return 'Please put your location on the map. Search for your place, or tap the map to place the pin.'
}

// ---- Slice 8 Part B: vans ----

// The van works from 8 am (hour 8) to 10 pm (hour 22), local time
export const VAN_FIRST_HOUR = 8
export const VAN_LAST_HOUR = 22

// How long one van window is, in hours: 8-10, 10-12, 12-2, 2-4, 4-6, 6-8 and 8-10 pm
export const VAN_WINDOW_HOURS = 2

// The most Claims one van takes in one window
export const CLAIMS_PER_VAN = 3

// The vans are saved in the database (the Admin's Vans page). A van is { number, plate, vehicle, status }
// and its status is 'Active', 'In repair' or 'Inactive'. Only an Active van takes new Claims.
export const VAN_STATUSES = ['Active', 'In repair', 'Inactive']

// The vans that can take Claims (status Active), lowest number first. A missing list counts as no vans.
export function getActiveVans(vans) {
  return (vans || []).filter((van) => van.status === 'Active').sort((a, b) => a.number - b.number)
}

// How many places one window has in all: CLAIMS_PER_VAN for every Active van (3 Active vans give 9 places).
// A van In repair or Inactive gets no new Claims, so it adds none. With no vans there are no places.
export function getVanPlaces(vans) {
  return getActiveVans(vans).length * CLAIMS_PER_VAN
}

// What the Food Partner is told when it scans a Receiver's Handover QR for a van Claim
export const VAN_HANDOVER_MESSAGE = 'This Claim goes by van. The van driver scans this QR at drop-off.'

// Does this Claim go by van? A Claim with no pickupMethod is a self-pickup.
export function isVanClaim(claim) {
  return claim.pickupMethod === 'van'
}

// An hour of the day (0 to 23) as a number for a clock face: 8 is "8", 14 is "2" and 12 is "12"
function getClockHour(hour) {
  if (hour % 12 === 0) {
    return '12'
  }
  return String(hour % 12)
}

// The name of a window from its start (an ISO text), such as "8–10 pm" or "10 am–12 pm"
export function getVanWindowLabel(windowStart) {
  const startHour = new Date(windowStart).getHours()
  const endHour = startHour + VAN_WINDOW_HOURS
  const startSuffix = startHour < 12 ? 'am' : 'pm'
  const endSuffix = endHour < 12 ? 'am' : 'pm'
  if (startSuffix === endSuffix) {
    return getClockHour(startHour) + '–' + getClockHour(endHour) + ' ' + endSuffix
  }
  return getClockHour(startHour) + ' ' + startSuffix + '–' + getClockHour(endHour) + ' ' + endSuffix
}

// A window with its day, such as "Today, 8–10 pm" (or "13 Nov, 8–10 pm" for another day)
export function getVanWindowText(windowStart, now) {
  const start = new Date(windowStart)
  let day = start.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })
  if (toDateText(start) === toDateText(now)) {
    day = 'Today'
  }
  return day + ', ' + getVanWindowLabel(windowStart)
}

// A moment as a clock time without am or pm, such as "8:42" (used on the run sheet)
export function formatClock(isoText) {
  const date = new Date(isoText)
  return getClockHour(date.getHours()) + ':' + String(date.getMinutes()).padStart(2, '0')
}

// The start hours of the 7 van windows of a day: 8, 10, 12, 14, 16, 18 and 20
export function getVanWindowHours() {
  const hours = []
  for (let hour = VAN_FIRST_HOUR; hour < VAN_LAST_HOUR; hour += VAN_WINDOW_HOURS) {
    hours.push(hour)
  }
  return hours
}

// The van hours of an outlet: { on, windows }, where windows are the start hours of the van windows the
// Food Partner picked, such as [10, 12, 14]. An outlet with no vanHours (or a missing outlet) lets the van
// collect in every window. Hours saved the older way, as { from, until }, become the windows that fit inside them.
export function getVanHours(outlet) {
  const saved = (outlet && outlet.vanHours) || {}
  let windows = getVanWindowHours()
  if (Array.isArray(saved.windows)) {
    windows = windows.filter((hour) => saved.windows.includes(hour))
  } else if (typeof saved.from === 'number' && typeof saved.until === 'number') {
    windows = windows.filter((hour) => hour >= saved.from && hour + VAN_WINDOW_HOURS <= saved.until)
  }
  return { on: saved.on !== false, windows: windows }
}

// An hour (0 to 24) as text such as "10 am" or "8 pm" (24 is "12 am")
export function getHourText(hour) {
  let suffix = 'pm'
  if (hour < 12 || hour === 24) {
    suffix = 'am'
  }
  return getClockHour(hour % 24) + ' ' + suffix
}

// The van hours of an outlet as text for the Outlets page: "8 am–10 pm" when the picked windows follow on from
// each other, "3 van windows" when there are gaps, or "No van pickups" when the van may not collect.
export function getVanHoursText(outlet) {
  const hours = getVanHours(outlet)
  if (!hours.on || hours.windows.length === 0) {
    return 'No van pickups'
  }
  const first = hours.windows[0]
  const last = hours.windows[hours.windows.length - 1]
  // no gaps: the last window starts exactly where the windows in between would end
  if (last - first === (hours.windows.length - 1) * VAN_WINDOW_HOURS) {
    return getHourText(first) + '–' + getHourText(last + VAN_WINDOW_HOURS)
  }
  if (hours.windows.length === 1) {
    return '1 van window'
  }
  return hours.windows.length + ' van windows'
}

// Is the van window starting at this hour one of the picked ones? hours is { on, windows }
function windowFitsHours(hour, hours) {
  return hours.on && hours.windows.includes(hour)
}

// The 7 van windows of a day, each marked picked or not, for the buttons on the van hours page.
// vanHours is { on, windows } (or missing: every window). Gives [{ hour, label, inside }].
export function getVanHourWindows(vanHours) {
  const hours = getVanHours({ vanHours: vanHours })
  return getVanWindowHours().map((hour) => {
    const start = new Date()
    start.setHours(hour, 0, 0, 0)
    return { hour: hour, label: getVanWindowLabel(start.toISOString()), inside: windowFitsHours(hour, hours) }
  })
}

// Turns one van window on or off in the list of picked windows. Gives a new list, in time order.
export function toggleVanWindow(windows, hour) {
  if (windows.includes(hour)) {
    return windows.filter((item) => item !== hour)
  }
  return [...windows, hour].sort((a, b) => a - b)
}

// Checks the van hours form { on, windows }: '' when fine, or a sentence saying what is wrong.
// Nothing to check when the van may not collect.
export function checkVanHours(form) {
  if (!form.on) {
    return ''
  }
  if (!Array.isArray(form.windows) || form.windows.length === 0) {
    return 'Pick at least one van window, or turn the van off for this outlet.'
  }
  return ''
}

// The windows a Receiver can pick for a listing: today's windows that have not ended
// and that start before the listing's pickup-by time. Each is { start, end, label }, start and end as ISO texts.
// outlet is the listing's outlet: a window is only offered when the outlet's van hours hold the whole window.
// An outlet with no van hours (or no outlet) offers every window.
// now is a Date (the page passes the clock, a test passes its own).
export function getVanWindows(listing, now, outlet) {
  const hours = getVanHours(outlet)
  const windows = []
  for (let hour = VAN_FIRST_HOUR; hour < VAN_LAST_HOUR; hour += VAN_WINDOW_HOURS) {
    if (!windowFitsHours(hour, hours)) {
      continue
    }
    const start = new Date(now)
    start.setHours(hour, 0, 0, 0)
    const end = new Date(start)
    end.setHours(hour + VAN_WINDOW_HOURS, 0, 0, 0)
    if (end > now && start < new Date(listing.pickupBy)) {
      windows.push({ start: start.toISOString(), end: end.toISOString(), label: getVanWindowLabel(start.toISOString()) })
    }
  }
  return windows
}

// How many van Claims hold a place in a window: those that are Pending approval, Approved or Handed over.
// A Rejected, Timed out or Cancelled Claim has freed its place.
export function getVanPlacesTaken(windowStart, claims, listings) {
  const windowTime = new Date(windowStart).getTime()
  return claims.filter((claim) => {
    if (!isVanClaim(claim) || new Date(claim.vanWindowStart).getTime() !== windowTime) {
      return false
    }
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing) {
      return false
    }
    const status = getClaimStatus(claim, listing)
    return status === 'Pending approval' || status === 'Approved' || status === 'Handed over'
  }).length
}

// The places still free in a window: { left, full }. Every window has getVanPlaces(vans) places and they go first come, first served.
export function getVanPlacesLeft(windowStart, claims, listings, vans) {
  const left = Math.max(0, getVanPlaces(vans) - getVanPlacesTaken(windowStart, claims, listings))
  return { left: left, full: left === 0 }
}

// Can this Account ask for the van on this listing? Only a Receiver (never a Family), with a map pin,
// for a listing whose outlet has a map pin too, and with at least one window to pick.
// foodPartner is the Food Partner's Account, to find the listing's outlet.
export function canRequestVan(account, listing, foodPartner, now) {
  if (account.role !== 'Receiver' || !hasPin(account)) {
    return false
  }
  const outlet = getListingOutlet(listing, foodPartner)
  if (!hasPin(outlet)) {
    return false
  }
  return getVanWindows(listing, now, outlet).length > 0
}

// Checks a request for the van before the Claim is made. Returns '' when fine, or a sentence for the page to show.
// account is the Receiver, foodPartner the Food Partner's Account (or null), windowStart the ISO text of the window picked.
// claims and listings are used to count the places left in the window (see getVanPlacesLeft), and vans is the list of vans.
export function checkVanRequest(account, listing, foodPartner, windowStart, claims, listings, now, vans) {
  if (!foodPartner || !canRequestVan(account, listing, foodPartner, now)) {
    return 'The BridgePlate van is not available for this listing.'
  }
  const picked = getVanWindows(listing, now, getListingOutlet(listing, foodPartner)).find((window) => new Date(window.start).getTime() === new Date(windowStart).getTime())
  if (!picked) {
    return 'That van window is no longer available. Please pick another.'
  }
  if (getVanPlacesLeft(picked.start, claims, listings, vans).full) {
    return 'Van fully booked for this window. Please pick another.'
  }
  return ''
}

// ---- The van waitlist ----
// When a window is full, a Receiver can join its waitlist for one listing. An entry is
// { id, listingId, receiverId, windowStart, createdAt }. When a place frees up, the first valid entry of the window
// becomes a normal van Claim. The waitlist of a window is ordered by Reliability score, highest first
// (a new Receiver with no score goes last), then by when the entry was made.

// The entries in waitlist order. claims are used to work out each Receiver's Reliability score. Gives a new list.
export function getWaitlistOrder(entries, claims) {
  const percents = {}
  entries.forEach((entry) => {
    if (percents[entry.receiverId] === undefined) {
      percents[entry.receiverId] = getReliabilityPercent(getReliabilityCounts(entry.receiverId, claims))
    }
  })
  const ordered = entries.slice()
  ordered.sort((a, b) => {
    const aScore = percents[a.receiverId] === null ? -1 : percents[a.receiverId]
    const bScore = percents[b.receiverId] === null ? -1 : percents[b.receiverId]
    if (aScore !== bScore) {
      return bScore - aScore
    }
    return new Date(a.createdAt) - new Date(b.createdAt)
  })
  return ordered
}

// Is a waitlist entry still good? Its listing must still be there and claimable by the Receiver (available, under the
// Claim cap, not rejected before), the Receiver must still be allowed to claim (not Suspended or Rejected),
// and the window must not have ended. now is a Date.
export function isWaitlistEntryValid(entry, claims, listings, accounts, now) {
  if (new Date(entry.windowStart).getTime() + VAN_WINDOW_HOURS * 3600000 <= now) {
    return false
  }
  const listing = listings.find((item) => item.id === entry.listingId)
  const receiver = accounts.find((item) => item.id === entry.receiverId)
  if (!listing || !receiver || !canClaim(receiver)) {
    return false
  }
  // the van window must still be offered for this listing (its outlet's van hours may have changed)
  const foodPartner = accounts.find((item) => item.id === listing.foodPartnerId)
  const outlet = foodPartner ? getListingOutlet(listing, foodPartner) : undefined
  if (!getVanWindows(listing, now, outlet).some((window) => new Date(window.start).getTime() === new Date(entry.windowStart).getTime())) {
    return false
  }
  return getClaimBlockReason(listing, receiver.id, claims, listings, getClaimCap(receiver.role)) === ''
}

// The valid waitlist entries of one window, in waitlist order
export function getVanWaitlist(windowStart, waitlist, claims, listings, accounts, now) {
  const windowTime = new Date(windowStart).getTime()
  const valid = waitlist.filter(
    (entry) => new Date(entry.windowStart).getTime() === windowTime && isWaitlistEntryValid(entry, claims, listings, accounts, now)
  )
  return getWaitlistOrder(valid, claims)
}

// The place a Receiver has (or would have) on a waitlist, counting from 1. entries are the valid entries of the window
// (see getVanWaitlist). A Receiver who is not on the list yet is placed as if it joined at createdAt.
export function getWaitlistPosition(entries, claims, receiverId, createdAt) {
  const others = entries.filter((entry) => entry.receiverId !== receiverId)
  const candidate = { id: '', receiverId: receiverId, createdAt: createdAt }
  const ordered = getWaitlistOrder(others.concat(candidate), claims)
  return ordered.indexOf(candidate) + 1
}

// A place as text: 1 is "1st", 2 is "2nd", 3 is "3rd", 4 is "4th", 11 is "11th", 22 is "22nd"
export function getPlaceText(place) {
  const lastTwo = place % 100
  const last = place % 10
  if (lastTwo >= 11 && lastTwo <= 13) {
    return place + 'th'
  }
  if (last === 1) {
    return place + 'st'
  }
  if (last === 2) {
    return place + 'nd'
  }
  if (last === 3) {
    return place + 'rd'
  }
  return place + 'th'
}

// Checks a request to join a window's waitlist. Returns '' when fine, or a sentence for the page to show.
// It is fine for a Receiver who could ask for the van on this listing, when the window is full and the Receiver
// is not on that waitlist yet. waitlist is the list of all entries.
export function checkWaitlistJoin(account, listing, foodPartner, windowStart, claims, listings, waitlist, now, vans) {
  if (!foodPartner || !canRequestVan(account, listing, foodPartner, now)) {
    return 'The BridgePlate van is not available for this listing.'
  }
  const picked = getVanWindows(listing, now, getListingOutlet(listing, foodPartner)).find((window) => new Date(window.start).getTime() === new Date(windowStart).getTime())
  if (!picked) {
    return 'That van window is no longer available. Please pick another.'
  }
  if (!getVanPlacesLeft(picked.start, claims, listings, vans).full) {
    return 'There is room in this window now. You can claim it without the waitlist.'
  }
  const already = waitlist.some(
    (entry) =>
      entry.listingId === listing.id &&
      entry.receiverId === account.id &&
      new Date(entry.windowStart).getTime() === new Date(windowStart).getTime()
  )
  if (already) {
    return 'You are already on this waitlist.'
  }
  return getClaimBlockReason(listing, account.id, claims, listings, getClaimCap(account.role))
}

// Works out what to do with the waitlist of one window when a place may have freed up.
// Gives { promote, drop }: promote is the entry to turn into a Claim (the first valid one) or null when no place is free
// or nobody is valid, and drop are the ids of entries that are no longer valid and can be deleted.
export function pickWaitlistPromotion(windowStart, waitlist, claims, listings, accounts, now, vans) {
  const windowTime = new Date(windowStart).getTime()
  const inWindow = waitlist.filter((entry) => new Date(entry.windowStart).getTime() === windowTime)
  const valid = getVanWaitlist(windowStart, waitlist, claims, listings, accounts, now)
  const drop = inWindow.filter((entry) => !valid.includes(entry)).map((entry) => entry.id)
  let promote = null
  if (valid.length > 0 && !getVanPlacesLeft(windowStart, claims, listings, vans).full) {
    promote = valid[0]
  }
  return { promote: promote, drop: drop }
}

// Where a van Claim is: 'Waiting for Food Partner', 'Needs a van', 'Van assigned', 'With the van',
// 'Delivered' or 'Cancelled' (which also covers Rejected and Timed out).
export function getVanStage(claim, listing) {
  const status = getClaimStatus(claim, listing)
  if (status === 'Pending approval') {
    return 'Waiting for Food Partner'
  }
  if (status === 'Handed over') {
    return 'Delivered'
  }
  if (status !== 'Approved') {
    return 'Cancelled'
  }
  if (!claim.vanNumber) {
    return 'Needs a van'
  }
  if (!claim.vanPickedUpAt) {
    return 'Van assigned'
  }
  return 'With the van'
}

// One line about a van Claim for the Receiver, such as "Van · 8–10 pm · Van 1 assigned"
export function getVanLine(claim, listing) {
  const stage = getVanStage(claim, listing)
  let line = 'Van · ' + getVanWindowLabel(claim.vanWindowStart)
  if (stage === 'Waiting for Food Partner') {
    line = line + ' · requested'
  }
  if (stage === 'Needs a van') {
    line = line + ' · Van booked'
  }
  if (stage === 'Van assigned') {
    line = line + ' · Van ' + claim.vanNumber + ' assigned'
  }
  if (stage === 'With the van') {
    line = line + ' · With the van'
  }
  if (stage === 'Delivered') {
    line = line + ' · Delivered'
  }
  return line
}

// The role as shown on screen: a Van Driver also says its van, such as "Van Driver · Van 1".
// A Van Driver with no van (the Admin took the van away) is just "Van Driver".
export function getRoleLabel(account) {
  if (account.role === 'Van Driver' && account.vanNumber) {
    return 'Van Driver · Van ' + account.vanNumber
  }
  return account.role
}

// The Van Driver Account of a van, or undefined when there is none
export function getVanDriver(vanNumber, accounts) {
  return accounts.find((account) => account.role === 'Van Driver' && account.vanNumber === vanNumber)
}

// How many Claims a van already has in a window (Approved or Handed over), not counting exceptClaimId.
// The Admin may give a van at most CLAIMS_PER_VAN Claims in a window.
export function getVanLoad(vanNumber, windowStart, claims, exceptClaimId) {
  const windowTime = new Date(windowStart).getTime()
  return claims.filter(
    (claim) =>
      isVanClaim(claim) &&
      claim.id !== exceptClaimId &&
      claim.vanNumber === vanNumber &&
      new Date(claim.vanWindowStart).getTime() === windowTime &&
      (claim.status === 'Approved' || claim.status === 'Handed over')
  ).length
}

// The van Claims of today that the Admin's Vans page shows, as [{ claim, listing }], earliest window first
// and then in the order they were made. A Claim is shown while it is Pending approval, Approved or Handed over,
// and when it was Cancelled after it had a van. (Rejected, Timed out and early cancels are not on the page.)
export function getVanBoardClaims(claims, listings, now) {
  const today = toDateText(now)
  const entries = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing || !isVanClaim(claim) || !claim.vanWindowStart || toDateText(new Date(claim.vanWindowStart)) !== today) {
      return
    }
    const status = getClaimStatus(claim, listing)
    const shown = status === 'Pending approval' || status === 'Approved' || status === 'Handed over'
    if (shown || (status === 'Cancelled' && claim.vanNumber)) {
      entries.push({ claim: claim, listing: listing })
    }
  })
  entries.sort(
    (a, b) =>
      new Date(a.claim.vanWindowStart) - new Date(b.claim.vanWindowStart) || new Date(a.claim.createdAt) - new Date(b.claim.createdAt)
  )
  return entries
}

// The board entries grouped by window: [{ start, label, entries, taken }], earliest first.
// taken is the number of places taken in the window (see getVanPlacesTaken).
export function getVanWindowGroups(board, claims, listings) {
  const groups = []
  board.forEach((entry) => {
    const time = new Date(entry.claim.vanWindowStart).getTime()
    let group = groups.find((item) => new Date(item.start).getTime() === time)
    if (!group) {
      group = {
        start: entry.claim.vanWindowStart,
        label: getVanWindowLabel(entry.claim.vanWindowStart),
        entries: [],
        taken: getVanPlacesTaken(entry.claim.vanWindowStart, claims, listings),
      }
      groups.push(group)
    }
    group.entries.push(entry)
  })
  return groups
}

// The stops of one van's run in one window (windowStart is an ISO text): all the pickups first, then all the drop-offs,
// in the order the Claims were given to the van, numbered 1 to n.
// Each stop is { claimId, kind: 'pickup' | 'dropoff', number, name, place, detail, phone, distanceKm, status, state, cancelText }.
// state is 'done', 'cancelled', 'next' or 'waiting'. status is its text: "Picked up 8:42", "Delivered 9:05",
// "Cancelled", "Next" or "Waiting". Only Claims that had a van are on the sheet.
export function getRunStops(vanNumber, windowStart, claims, listings, accounts) {
  const entries = getRunEntries(vanNumber, windowStart, claims, listings)
  entries.sort((a, b) => new Date(a.claim.vanAssignedAt || a.claim.createdAt) - new Date(b.claim.vanAssignedAt || b.claim.createdAt))

  const stops = []
  entries.forEach((entry, index) => {
    stops.push(makeStop('pickup', entry, index + 1, index + 1, accounts))
  })
  entries.forEach((entry, index) => {
    stops.push(makeStop('dropoff', entry, entries.length + index + 1, index + 1, accounts))
  })

  // the first stop that is not done and not cancelled is the Next one
  let nextFound = false
  stops.forEach((stop) => {
    if (stop.state === 'waiting' && !nextFound) {
      stop.state = 'next'
      stop.status = 'Next'
      nextFound = true
    }
  })
  return stops
}

// Makes one stop of a run sheet (see getRunStops). pickupNumber is the number of this Claim's pickup stop.
function makeStop(kind, entry, number, pickupNumber, accounts) {
  const claim = entry.claim
  const listing = entry.listing
  const foodPartner = accounts.find((account) => account.id === listing.foodPartnerId) || { name: 'Unknown account' }
  const receiver = accounts.find((account) => account.id === claim.receiverId) || { name: 'Unknown account', area: '' }
  const outlet = getListingOutlet(listing, foodPartner)

  let detail = listing.itemName + ' · ' + listing.quantity
  if (listing.estimatedWeightKg > 0) {
    detail = detail + ' · ' + listing.estimatedWeightKg + ' kg'
  }
  const stop = {
    claimId: claim.id,
    kind: kind,
    number: number,
    name: foodPartner.name,
    place: getAddressText(outlet),
    detail: detail,
    phone: foodPartner.phone || '',
    distanceKm: getDistanceKm(receiver, outlet),
    status: 'Waiting',
    state: 'waiting',
    cancelText: '',
    // for the Admin's Van status page (only filled in for a cancelled stop)
    adminStatus: '',
    cancelledBy: '',
    cancelReasonText: '',
    cancelReasonMore: '',
    foodText: '',
    reliabilityText: '',
  }
  if (kind === 'dropoff') {
    stop.name = receiver.name
    stop.place = getAddressText(receiver)
    stop.phone = receiver.phone || ''
  }
  if (entry.status === 'Cancelled' && claim.cancelReason === NOT_THERE_REASON) {
    // the van had the food, so the pickup is done and only the drop-off is cancelled
    if (kind === 'pickup') {
      stop.status = 'Picked up ' + formatClock(claim.vanPickedUpAt || claim.decidedAt)
      stop.state = 'done'
    } else {
      const driver = accounts.find((account) => account.id === claim.cancelledById)
      stop.status = 'Cancelled'
      stop.state = 'cancelled'
      stop.cancelText = 'Receiver not there, marked by ' + (driver ? driver.name : 'the driver') + ' at ' + formatClock(claim.decidedAt) + '. Skip this stop.'
      stop.adminStatus = NOT_THERE_REASON + ' · ' + formatClock(claim.decidedAt)
      stop.cancelledBy = getCancellerText(claim, driver)
      stop.cancelReasonText = NOT_THERE_REASON
      stop.cancelReasonMore = ': nobody at ' + receiver.name + ' took the food at the drop-off'
      stop.foodText = 'Was picked up at ' + formatClock(claim.vanPickedUpAt || claim.decidedAt) + ' and stayed on the van. It was not delivered.'
      stop.reliabilityText = 'Counts as a no-show for ' + receiver.name
    }
  } else if (entry.status === 'Cancelled') {
    stop.status = 'Cancelled'
    stop.state = 'cancelled'
    stop.adminStatus = 'Cancelled · ' + formatClock(claim.decidedAt)
    if (kind === 'pickup') {
      const canceller = accounts.find((account) => account.id === claim.cancelledById)
      stop.cancelText = getVanCancelText(claim, canceller ? canceller.name : 'the Food Partner')
      stop.cancelledBy = getCancellerText(claim, canceller)
      stop.cancelReasonText = getReasonText(claim)
      stop.foodText = 'Was not picked up.'
    } else {
      stop.cancelText = 'Goes with stop ' + pickupNumber + ', which was cancelled.'
      stop.foodText = 'Not needed: the pickup was cancelled.'
    }
  } else if (kind === 'pickup' && claim.vanPickedUpAt) {
    stop.status = 'Picked up ' + formatClock(claim.vanPickedUpAt)
    stop.state = 'done'
  } else if (kind === 'dropoff' && entry.status === 'Handed over') {
    stop.status = 'Delivered ' + formatClock(claim.handedOverAt)
    stop.state = 'done'
  }
  return stop
}

// Who cancelled a Claim, for the Admin: "Mei Ling, the Van Driver (Van 3), at 3:20 pm".
// Gives '' when it was not saved who cancelled it. canceller is the Account (or undefined when not found).
function getCancellerText(claim, canceller) {
  if (!claim.cancelledById || !canceller) {
    return ''
  }
  let text = canceller.name + ', the ' + canceller.role
  if (canceller.role === 'Van Driver' && canceller.vanNumber) {
    text = text + ' (Van ' + canceller.vanNumber + ')'
  }
  if (claim.decidedAt) {
    text = text + ', at ' + formatClockAmPm(claim.decidedAt)
  }
  return text
}

// The line for a cancelled stop: Cancelled by Sunrise Bakery at 8:40: "Food is no longer available". Skip this stop.
function getVanCancelText(claim, cancellerName) {
  let text = 'Cancelled by ' + cancellerName + ' at ' + formatClock(claim.decidedAt)
  const reason = getReasonText(claim)
  if (reason !== '') {
    text = text + ': "' + reason + '"'
  }
  return text + '. Skip this stop.'
}

// How far a run is: { done, total }. Cancelled stops are not counted, because the driver skips them.
export function getRunProgress(stops) {
  const counted = stops.filter((stop) => stop.state !== 'cancelled')
  return { done: counted.filter((stop) => stop.state === 'done').length, total: counted.length }
}

// The runs of one van today, as [{ start, label, ended }]: windows that have not ended first (earliest first),
// then the ones that have. Only windows where the van has a Claim are listed.
export function getDriverRuns(vanNumber, claims, listings, now) {
  // a driver with no van (the Admin has not given one) has no runs
  if (!vanNumber) {
    return []
  }
  const today = toDateText(now)
  const starts = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing || !isVanClaim(claim) || claim.vanNumber !== vanNumber || !claim.vanWindowStart) {
      return
    }
    const status = getClaimStatus(claim, listing)
    if (status === 'Rejected' || status === 'Timed out' || toDateText(new Date(claim.vanWindowStart)) !== today) {
      return
    }
    if (!starts.some((start) => new Date(start).getTime() === new Date(claim.vanWindowStart).getTime())) {
      starts.push(claim.vanWindowStart)
    }
  })
  const runs = starts.map((start) => ({
    start: start,
    label: getVanWindowLabel(start),
    ended: new Date(new Date(start).getTime() + VAN_WINDOW_HOURS * 3600000) <= now,
  }))
  runs.sort((a, b) => Number(a.ended) - Number(b.ended) || new Date(a.start) - new Date(b.start))
  return runs
}

// Can the Van Driver of this van mark the Receiver as not there? The van Claim must be Approved, on this van,
// and the food must already be picked up (the driver is at the drop-off).
export function canMarkNotThere(claim, listing, vanNumber) {
  return isVanClaim(claim) && claim.vanNumber === vanNumber && Boolean(claim.vanPickedUpAt) && getClaimStatus(claim, listing) === 'Approved'
}

// Finds the van Claim a van pickup code belongs to, for one Food Partner (like findHandoverClaim).
// Gives { claim, listing, message }: the Approved van Claim with message '', or claim null and a sentence.
export function findVanPickupClaim(code, foodPartnerId, claims, listings) {
  const noMatch = { claim: null, listing: null, message: NO_MATCH_MESSAGE }
  const cleaned = cleanHandoverCode(code)
  if (cleaned === '') {
    return noMatch
  }
  const claim = claims.find((entry) => isVanClaim(entry) && entry.vanPickupCode === cleaned)
  if (!claim) {
    return noMatch
  }
  const listing = listings.find((entry) => entry.id === claim.listingId)
  if (!listing || listing.foodPartnerId !== foodPartnerId) {
    return noMatch
  }
  const status = getClaimStatus(claim, listing)
  if (status === 'Handed over') {
    return { claim: null, listing: null, message: 'Already handed over' }
  }
  if (status === 'Cancelled') {
    return { claim: null, listing: null, message: 'This Claim was cancelled' }
  }
  if (status !== 'Approved') {
    return noMatch
  }
  if (claim.vanPickedUpAt) {
    return { claim: null, listing: null, message: 'Already given to the van' }
  }
  return { claim: claim, listing: listing, message: '' }
}

// Finds the van Claim a Receiver's Handover code belongs to, for the van driver at drop-off.
// vanNumber is the driver's van. The Claim must be Approved, picked up by that van, and have the Receiver's inspection.
// Gives { claim, listing, message } like findHandoverClaim.
export function findVanDropoffClaim(code, vanNumber, claims, listings) {
  const noMatch = { claim: null, listing: null, message: "This code doesn't match any of your van's Claims" }
  const cleaned = cleanHandoverCode(code)
  if (cleaned === '') {
    return noMatch
  }
  const claim = claims.find((entry) => isVanClaim(entry) && entry.handoverCode === cleaned)
  const listing = claim && listings.find((entry) => entry.id === claim.listingId)
  if (!claim || !listing || claim.vanNumber !== vanNumber) {
    return noMatch
  }
  const status = getClaimStatus(claim, listing)
  if (status === 'Handed over') {
    return { claim: null, listing: null, message: 'Already delivered' }
  }
  if (status === 'Cancelled') {
    return { claim: null, listing: null, message: 'This Claim was cancelled' }
  }
  if (status !== 'Approved') {
    return noMatch
  }
  if (!claim.vanPickedUpAt) {
    return { claim: null, listing: null, message: 'The Food Partner has not given this food to the van yet' }
  }
  if (!canHandOver(claim, listing)) {
    return { claim: null, listing: null, message: 'The food is past its expiry date' }
  }
  return { claim: claim, listing: listing, message: '' }
}

// ---- Admin van pages: Van requests and Van status ----

// The tabs of the Van requests page, in order: { value, label }
export const VAN_REQUEST_TABS = [
  { value: 'needs', label: 'Needs a van' },
  { value: 'waiting', label: 'Waiting for Food Partner' },
  { value: 'has', label: 'Has a van' },
  { value: 'all', label: 'All' },
]

// A moment as a clock time with am or pm, such as "3:30 pm"
export function formatClockAmPm(isoText) {
  const date = new Date(isoText)
  const suffix = date.getHours() < 12 ? 'am' : 'pm'
  return getClockHour(date.getHours()) + ':' + String(date.getMinutes()).padStart(2, '0') + ' ' + suffix
}

// A day text ("2026-11-18") as a Date at midnight, local time
function getDayDate(dayText) {
  return new Date(dayText + 'T00:00')
}

// The day from the page address: the text when it is a real day such as "2026-11-18", otherwise today.
// now is a Date.
export function getValidDay(text, now) {
  if (typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text) && toDateText(getDayDate(text)) === text) {
    return text
  }
  return toDateText(now)
}

// The day that is a number of days after dayText (a negative number goes back), as a day text
export function moveDay(dayText, days) {
  const date = getDayDate(dayText)
  date.setDate(date.getDate() + days)
  return toDateText(date)
}

// The day picker's words: "Today, Wed 18 Nov", "Yesterday, Tue 17 Nov", "Tomorrow, Thu 19 Nov",
// or just "Mon 16 Nov" for any other day
export function getDayLabel(dayText, now) {
  const date = getDayDate(dayText)
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' })
  const month = date.toLocaleDateString('en-US', { month: 'short' })
  const text = weekday + ' ' + date.getDate() + ' ' + month
  const today = toDateText(now)
  if (dayText === today) {
    return 'Today, ' + text
  }
  if (dayText === moveDay(today, -1)) {
    return 'Yesterday, ' + text
  }
  if (dayText === moveDay(today, 1)) {
    return 'Tomorrow, ' + text
  }
  return text
}

// The van windows of one day, earliest first, as [{ start, hour, label, ended, current }].
// start is an ISO text. ended is true once the window is over (every window of a past day), current while it is on.
export function getDayWindows(dayText, now) {
  const windows = []
  for (let hour = VAN_FIRST_HOUR; hour < VAN_LAST_HOUR; hour += VAN_WINDOW_HOURS) {
    const start = getDayDate(dayText)
    start.setHours(hour, 0, 0, 0)
    const end = new Date(start)
    end.setHours(hour + VAN_WINDOW_HOURS, 0, 0, 0)
    windows.push({
      start: start.toISOString(),
      hour: hour,
      label: getVanWindowLabel(start.toISOString()),
      ended: end <= now,
      current: start <= now && now < end,
    })
  }
  return windows
}

// The Claims one van carries in one window, as [{ claim, listing, status }]: those Approved, Handed over or Cancelled
// (the Claims that had a van and are on its run sheet)
function getRunEntries(vanNumber, windowStart, claims, listings) {
  const windowTime = new Date(windowStart).getTime()
  const entries = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing || !isVanClaim(claim) || claim.vanNumber !== vanNumber) {
      return
    }
    if (new Date(claim.vanWindowStart).getTime() !== windowTime) {
      return
    }
    const status = getClaimStatus(claim, listing)
    if (status === 'Approved' || status === 'Handed over' || status === 'Cancelled') {
      entries.push({ claim: claim, listing: listing, status: status })
    }
  })
  return entries
}

// Which tab of the Van requests page a board entry belongs to: 'needs' (Approved, no van yet), 'waiting'
// (Pending approval), 'has' (has a van, whatever became of it) or '' for none
export function getVanRequestTab(entry) {
  const stage = getVanStage(entry.claim, entry.listing)
  if (stage === 'Needs a van') {
    return 'needs'
  }
  if (stage === 'Waiting for Food Partner') {
    return 'waiting'
  }
  if (entry.claim.vanNumber) {
    return 'has'
  }
  return ''
}

// The numbers on the tabs: { needs, waiting, has, all }. board comes from getVanBoardClaims (one day).
export function getVanRequestCounts(board) {
  const counts = { needs: 0, waiting: 0, has: 0, all: board.length }
  board.forEach((entry) => {
    const tab = getVanRequestTab(entry)
    if (tab !== '') {
      counts[tab]++
    }
  })
  return counts
}

// The board entries of one tab ('all' keeps every entry)
export function filterVanRequests(board, tab) {
  if (tab === 'all') {
    return board
  }
  return board.filter((entry) => getVanRequestTab(entry) === tab)
}

// Entries grouped by window, earliest first: [{ start, label, entries, taken, current, ended }].
// "taken" counts all the places of the window, whatever tab the entries are from.
// now is passed in so the window that is on ("now") can be told.
export function getVanRequestGroups(entries, claims, listings, now) {
  return getVanWindowGroups(entries, claims, listings).map((group) => {
    const start = new Date(group.start)
    const end = new Date(start.getTime() + VAN_WINDOW_HOURS * 3600000)
    return { ...group, current: start <= now && now < end, ended: end <= now }
  })
}

// Has this van Claim's window ended? Then nothing about its van can change.
function isVanWindowOver(claim, now) {
  return new Date(claim.vanWindowStart).getTime() + VAN_WINDOW_HOURS * 3600000 <= now
}

// What the Admin can do with a van Claim: 'assign' (it needs a van), 'move' (it has a van that has not picked
// the food up yet) or 'none'. Nothing can be done once the window has ended.
export function getVanRequestAction(claim, listing, now) {
  if (isVanWindowOver(claim, now)) {
    return 'none'
  }
  const stage = getVanStage(claim, listing)
  if (stage === 'Needs a van') {
    return 'assign'
  }
  if (stage === 'Van assigned') {
    return 'move'
  }
  return 'none'
}

// The words shown instead of the van buttons when the Admin cannot do anything with a Claim
export function getVanRequestStatusText(claim, listing, now) {
  const stage = getVanStage(claim, listing)
  if (stage === 'Waiting for Food Partner') {
    return 'Waiting for the Food Partner to approve. A van can be given once it is Approved.'
  }
  if (stage === 'Delivered') {
    return 'Delivered by Van ' + claim.vanNumber + '.'
  }
  if (stage === 'Cancelled') {
    return 'Cancelled. It no longer needs a van.'
  }
  if (stage === 'With the van') {
    return 'With Van ' + claim.vanNumber + ' now. It can no longer be moved.'
  }
  if (isVanWindowOver(claim, now)) {
    return 'This window has ended, so the van can no longer be changed.'
  }
  return ''
}

// The van choices for a Claim: [{ number, driverName, load, full, current, detail }]. Only Active vans are offered,
// and the van that already has the Claim stays in the list even when it is In repair (Claims already on it stay on it).
// load is the Claims the van already has in the window (not counting this one). full is true at CLAIMS_PER_VAN.
// current is true for the van the Claim already has. detail is the line under the bar, such as
// "1 of 3 · next stop Kapitan Corner Kitchen", "0 of 3 · free" or "Full · 3 of 3".
export function getVanChoices(claim, claims, listings, accounts, vans) {
  const choices = []
  const offered = (vans || []).filter((van) => van.status === 'Active' || van.number === claim.vanNumber)
  for (const van of offered.sort((a, b) => a.number - b.number)) {
    const number = van.number
    const load = getVanLoad(number, claim.vanWindowStart, claims, claim.id)
    const driver = getVanDriver(number, accounts)
    const next = getRunStops(number, claim.vanWindowStart, claims, listings, accounts).find(
      (stop) => stop.state === 'next' && stop.claimId !== claim.id
    )
    const full = load >= CLAIMS_PER_VAN
    let detail = load + ' of ' + CLAIMS_PER_VAN + ' · free'
    if (full) {
      detail = 'Full · ' + load + ' of ' + CLAIMS_PER_VAN
    } else if (load > 0 && next) {
      detail = load + ' of ' + CLAIMS_PER_VAN + ' · next stop ' + next.name
    } else if (load > 0) {
      detail = load + ' of ' + CLAIMS_PER_VAN
    }
    if (claim.vanNumber === number) {
      detail = 'Has this Claim now'
    }
    choices.push({
      number: number,
      driverName: driver ? driver.name : '',
      load: load,
      full: full,
      current: claim.vanNumber === number,
      detail: detail,
    })
  }
  return choices
}

// What happens to a van's run if this Claim is given to it: { stops, claims }, such as { stops: 4, claims: 2 }.
// Each Claim that is not cancelled is two stops (a pickup and a drop-off).
export function getVanChangePreview(claim, vanNumber, claims, listings, accounts) {
  const stops = getRunStops(vanNumber, claim.vanWindowStart, claims, listings, accounts).filter(
    (stop) => stop.state !== 'cancelled' && stop.claimId !== claim.id
  )
  return { stops: stops.length + 2, claims: getVanLoad(vanNumber, claim.vanWindowStart, claims, claim.id) + 1 }
}

// The stops of a van's run as they would be if this Claim were given to the van, for the Admin's confirm box.
// Gives [{ number, kind, name, isNew }] in run order (pickups, then drop-offs), cancelled stops left out and the
// rest numbered from 1. isNew is true for the two stops of this Claim.
export function getVanRunPreview(claim, vanNumber, claims, listings, accounts) {
  // a copy of the Claims where this Claim has the van, last in the order the Claims were given to it
  const withClaim = claims.filter((entry) => entry.id !== claim.id).concat({ ...claim, vanNumber: vanNumber, vanAssignedAt: '9999-12-31T00:00:00.000Z' })
  const stops = getRunStops(vanNumber, claim.vanWindowStart, withClaim, listings, accounts).filter((stop) => stop.state !== 'cancelled')
  return stops.map((stop, index) => ({ number: index + 1, kind: stop.kind, name: stop.name, isNew: stop.claimId === claim.id }))
}

// The run of one van in one window, for the Van status page.
// window is one of getDayWindows. Gives { stops, progress, state, sentence, delivered, cancelled, claimCount }.
// state is 'Free', 'Booked', 'Not started', 'On the road' or 'Finished'.
// claimCount is the Claims that are not cancelled. sentence is the line under the run's title.
export function getVanRun(vanNumber, window, claims, listings, accounts) {
  const entries = getRunEntries(vanNumber, window.start, claims, listings)
  const stops = getRunStops(vanNumber, window.start, claims, listings, accounts)
  const progress = getRunProgress(stops)
  const deliveredEntries = entries.filter((entry) => entry.status === 'Handed over')
  const delivered = deliveredEntries.length
  const cancelledEntries = entries.filter((entry) => entry.status === 'Cancelled')
  const cancelled = cancelledEntries.length

  let state = 'Not started'
  if (stops.length === 0) {
    state = 'Free'
  } else if (window.ended || progress.total === 0 || progress.done === progress.total) {
    state = 'Finished'
  } else if (progress.done > 0) {
    state = 'On the road'
  } else if (!window.current) {
    state = 'Booked'
  }

  return {
    stops: stops,
    progress: progress,
    state: state,
    sentence: getRunSentence(state, window, stops, deliveredEntries, cancelledEntries, entries.length - delivered - cancelled),
    delivered: delivered,
    cancelled: cancelled,
    claimCount: entries.length - cancelled,
  }
}

// The sentence for a run (see getVanRun). unfinished is the Approved Claims still not delivered.
function getRunSentence(state, window, stops, deliveredEntries, cancelledEntries, unfinished) {
  if (state === 'Free') {
    if (window.ended) {
      return 'No Claims in this window.'
    }
    return 'Free: ' + CLAIMS_PER_VAN + ' places'
  }
  if (state === 'Finished') {
    const parts = []
    if (deliveredEntries.length > 0) {
      parts.push(deliveredEntries.length + ' delivered')
    }
    // a Receiver who was not there is named, any other cancel is just "cancelled"
    const notThere = cancelledEntries.filter((entry) => entry.claim.cancelReason === NOT_THERE_REASON).length
    const others = cancelledEntries.length - notThere
    if (notThere > 0) {
      parts.push(notThere + (notThere === 1 ? ' Receiver not there' : ' Receivers not there'))
    }
    if (others > 0) {
      parts.push(others + ' cancelled')
    }
    if (unfinished > 0) {
      parts.push(unfinished + ' not delivered')
    }
    // the run finished at the latest time of all delivered and cancelled stops
    let latest = ''
    function checkLatest(time) {
      if (time && (latest === '' || new Date(time) > new Date(latest))) {
        latest = time
      }
    }
    deliveredEntries.forEach((entry) => checkLatest(entry.claim.handedOverAt))
    cancelledEntries.forEach((entry) => checkLatest(entry.claim.decidedAt))
    if (latest !== '') {
      return 'Finished at ' + formatClockAmPm(latest) + ': ' + parts.join(', ')
    }
    return 'Finished: ' + parts.join(', ')
  }
  const next = stops.find((stop) => stop.state === 'next')
  if (!next) {
    return 'All stops are done.'
  }
  if (next.kind === 'dropoff') {
    return 'Now: driving to drop-off at ' + next.name
  }
  return 'Next: collect from ' + next.name
}

// One cell of the Van status grid: { kind, top, bottom }.
// kind is 'ended' (green, "3 delivered"), 'missed' (amber: the window ended with food not delivered),
// 'current' (outlined, the van's state), 'booked' (dashed, "3 booked") or 'empty' (a dash). run comes from getVanRun and window is the same window.
export function getVanCell(run, window) {
  if (run.stops.length === 0) {
    if (window.current) {
      return { kind: 'current', top: 'Free', bottom: CLAIMS_PER_VAN + ' places' }
    }
    return { kind: 'empty', top: '—', bottom: '' }
  }
  if (window.ended) {
    const parts = []
    if (run.delivered > 0) {
      parts.push(run.delivered + ' delivered')
    }
    if (run.cancelled > 0) {
      parts.push(run.cancelled + ' cancelled')
    }
    const unfinished = run.claimCount - run.delivered
    let kind = 'ended'
    if (unfinished > 0) {
      parts.push(unfinished + ' not delivered')
      kind = 'missed'
    }
    return { kind: kind, top: parts[0], bottom: parts.slice(1).join(', ') }
  }
  if (window.current) {
    if (run.progress.total === 0) {
      return { kind: 'current', top: run.state, bottom: run.cancelled + ' cancelled' }
    }
    let bottom = run.progress.done + ' of ' + run.progress.total + ' stops'
    if (run.state === 'Not started') {
      bottom = run.claimCount + (run.claimCount === 1 ? ' Claim' : ' Claims')
    }
    return { kind: 'current', top: run.state, bottom: bottom }
  }
  if (run.claimCount === 0) {
    return { kind: 'empty', top: '—', bottom: '' }
  }
  return { kind: 'booked', top: run.claimCount + ' booked', bottom: '' }
}

// A van's day in numbers, for the "Van 1 today" panel: { delivered, cancelled, kg, bookedLater }.
// kg is the Estimated weight of the delivered food. bookedLater is the Approved Claims in windows that start after now.
export function getVanDayTotals(vanNumber, dayText, claims, listings, now) {
  const totals = { delivered: 0, cancelled: 0, kg: 0, bookedLater: 0 }
  getDayWindows(dayText, now).forEach((window) => {
    getRunEntries(vanNumber, window.start, claims, listings).forEach((entry) => {
      if (entry.status === 'Handed over') {
        totals.delivered++
        totals.kg = totals.kg + (entry.listing.estimatedWeightKg || 0)
      }
      if (entry.status === 'Cancelled') {
        totals.cancelled++
      }
      if (entry.status === 'Approved' && new Date(window.start) > now) {
        totals.bookedLater++
      }
    })
  })
  totals.kg = tidyKg(totals.kg)
  return totals
}

// The window and van the Van status page opens on: { van, hour }. It is the first van of the list and the window that is on now.
// On another day it is the first window that has a Claim on any van, or the first window when there is none.
// vans is the full list of vans (Active, In repair and Inactive).
export function getDefaultVanSelection(dayText, claims, listings, now, vans) {
  const windows = getDayWindows(dayText, now)
  const firstVan = vans && vans.length > 0 ? vans[0].number : 1
  const current = windows.find((window) => window.current)
  if (current) {
    return { van: firstVan, hour: current.hour }
  }
  for (const window of windows) {
    for (const van of vans || []) {
      if (getRunEntries(van.number, window.start, claims, listings).length > 0) {
        return { van: firstVan, hour: window.hour }
      }
    }
  }
  return { van: firstVan, hour: windows[0].hour }
}

// ---- The Admin's Vans page ----

// The number the next new van gets: one more than the highest number now, or 1 when there are no vans.
export function getNextVanNumber(vans) {
  let highest = 0
  ;(vans || []).forEach((van) => {
    if (van.number > highest) {
      highest = van.number
    }
  })
  return highest + 1
}

// The plate as it is saved: trimmed, in upper case
export function cleanPlate(plate) {
  return plate.trim().toUpperCase()
}

// Checks the van form. form is { number, plate, vehicle }. Returns '' when fine, or a sentence for the page to show.
// The plate is needed, 2 to 12 characters, and not used by another van; the vehicle is optional, up to 60 characters.
// isNew is true for a van that is not saved yet (an existing van is not compared with itself).
export function checkVanForm(form, vans, isNew) {
  const plate = cleanPlate(form.plate)
  if (plate.length < 2 || plate.length > 12) {
    return 'The plate number needs 2 to 12 characters.'
  }
  const taken = (vans || []).some((van) => van.number !== form.number && cleanPlate(van.plate) === plate)
  if (taken) {
    return 'Another van already has the plate ' + plate + '.'
  }
  if (form.vehicle.trim().length > 60) {
    return 'The vehicle can be up to 60 characters.'
  }
  if (isNew && (vans || []).some((van) => van.number === form.number)) {
    return 'Van ' + form.number + ' already exists.'
  }
  return ''
}

// ---- The Admin's drivers (on the Vans page) ----

// The Van Drivers, by name
export function getDrivers(accounts) {
  return (accounts || []).filter((account) => account.role === 'Van Driver').sort((a, b) => a.name.localeCompare(b.name))
}

// The van of a driver as text: "Van 2", or "No van yet"
export function getDriverVanText(driver) {
  if (driver.vanNumber) {
    return 'Van ' + driver.vanNumber
  }
  return 'No van yet'
}

// A van in the driver's Van list: "Van 4", or "Van 4 (Inactive)" when it is not Active
export function getVanOptionText(van) {
  if (van.status === 'Active') {
    return 'Van ' + van.number
  }
  return 'Van ' + van.number + ' (' + van.status + ')'
}

// Checks the driver form. form is { name, email, phone, password }. isNew is true for a driver that is not made yet:
// only then the login email and the first password are checked (an existing driver keeps both).
// Returns '' when fine, or a sentence for the page to show.
export function checkDriverForm(form, isNew) {
  const nameLength = form.name.trim().length
  if (nameLength < 2 || nameLength > 60) {
    return 'The name needs 2 to 60 characters.'
  }
  if (isNew) {
    const emailMessage = checkEmail(form.email)
    if (emailMessage !== '') {
      return emailMessage
    }
  }
  const phoneMessage = checkPhone(form.phone)
  if (phoneMessage !== '') {
    return phoneMessage
  }
  if (isNew && form.password.length < 6) {
    return 'The first password needs 6 or more characters.'
  }
  return ''
}

// How many Claims a van still has to deliver, from now on: Claims given to this van that are Approved and not delivered yet
// (the van has not picked up, or has picked up but not dropped off), in a window that has not ended.
// A van with any of these cannot be deleted.
export function countVanClaimsToDeliver(vanNumber, claims, listings, now) {
  return claims.filter((claim) => {
    if (!isVanClaim(claim) || claim.vanNumber !== vanNumber || !claim.vanWindowStart || isVanWindowOver(claim, now)) {
      return false
    }
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing) {
      return false
    }
    const stage = getVanStage(claim, listing)
    return stage === 'Van assigned' || stage === 'With the van'
  }).length
}

// ---- Slice 7: Listing analytics ----

// The periods of the analytics filter
export const ANALYTICS_PERIODS = [
  { value: '4w', label: 'Last 4 weeks' },
  { value: '3m', label: 'Last 3 months' },
  { value: 'all', label: 'All time' },
]

// How many days each period reaches back: 4 weeks is 28 days, 3 months is taken as 91 days (13 weeks)
const PERIOD_DAYS = { '4w': 28, '3m': 91 }

// The days of the week, Monday first
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// The weekday of a date-time (ISO text) in local time, as a place in WEEKDAYS.
// JavaScript counts Sunday as 0, so it is shifted to make Monday 0.
function getWeekdayIndex(isoDate) {
  return (new Date(isoDate).getDay() + 6) % 7
}

// Kg tidied to 1 decimal, to remove tiny sum errors
function tidyKg(kg) {
  return Math.round(kg * 10) / 10
}

// The surplus of one Food Partner: every listing they posted that was not Taken down or deleted and was created
// in the period. now is passed in (not read from the clock) so the answer can be tested.
// A listing counts if it was created within the last 28 days ('4w') or 91 days ('3m'), or at any time ('all').
export function getSurplusListings(foodPartnerId, listings, period, now) {
  let earliest = null
  if (PERIOD_DAYS[period]) {
    earliest = new Date(now.getTime() - PERIOD_DAYS[period] * 24 * 60 * 60 * 1000)
  }
  return listings.filter((listing) => {
    if (listing.foodPartnerId !== foodPartnerId || listing.takenDown === true || listing.deleted === true) {
      return false
    }
    return earliest === null || new Date(listing.createdAt) >= earliest
  })
}

// What became of a listing's food: 'Handed over', 'Not collected' (the listing Expired without a Handover)
// or 'Still open' (not decided yet). claim is the Claim the listing's claimId points to, or undefined.
export function getSurplusOutcome(listing, claim) {
  const status = getListingStatus(listing, claim)
  if (status === 'Handed over') {
    return 'Handed over'
  }
  if (status === 'Expired') {
    return 'Not collected'
  }
  return 'Still open'
}

// Adds up listings as { count, kg, handedOverKg, notCollectedKg, openKg }.
// The kg are summed here and tidied by the caller. A listing with no Estimated weight counts as 0 kg.
function addUpSurplus(listings, claims) {
  const sum = { count: listings.length, kg: 0, handedOverKg: 0, notCollectedKg: 0, openKg: 0 }
  listings.forEach((listing) => {
    const kg = listing.estimatedWeightKg || 0
    // the Claim the listing points to, if it was ever claimed
    const claim = claims.find((entry) => entry.id === listing.claimId)
    const outcome = getSurplusOutcome(listing, claim)
    sum.kg = sum.kg + kg
    if (outcome === 'Handed over') {
      sum.handedOverKg = sum.handedOverKg + kg
    } else if (outcome === 'Not collected') {
      sum.notCollectedKg = sum.notCollectedKg + kg
    } else {
      sum.openKg = sum.openKg + kg
    }
  })
  return sum
}

// The numbers for the tiles at the top: { count, kg, handedOverKg, notCollectedKg, openKg, handedOverPercent }.
// handedOverPercent is Handed over kg out of the kg whose outcome is known (Handed over plus Not collected),
// as a whole number. Still-open food is left out because its outcome is not known yet.
// It is null when no outcome is known yet.
export function getSurplusTotals(listings, claims) {
  const sum = addUpSurplus(listings, claims)
  let percent = null
  const known = sum.handedOverKg + sum.notCollectedKg
  if (known > 0) {
    percent = Math.round((sum.handedOverKg / known) * 100)
  }
  return {
    count: sum.count,
    kg: tidyKg(sum.kg),
    handedOverKg: tidyKg(sum.handedOverKg),
    notCollectedKg: tidyKg(sum.notCollectedKg),
    openKg: tidyKg(sum.openKg),
    handedOverPercent: percent,
  }
}

// Groups listings into rows { key, label, count, kg, handedOverKg, notCollectedKg }, one row for each group.
// getGroup(listing) says which group a listing is in, as { key, label }. The first label seen for a key is kept.
// The rows come in the order the groups were first seen.
function groupSurplus(listings, claims, getGroup) {
  const groups = []
  listings.forEach((listing) => {
    const group = getGroup(listing)
    let entry = groups.find((item) => item.key === group.key)
    if (!entry) {
      entry = { key: group.key, label: group.label, listings: [] }
      groups.push(entry)
    }
    entry.listings.push(listing)
  })
  return groups.map((entry) => {
    const sum = addUpSurplus(entry.listings, claims)
    return {
      key: entry.key,
      label: entry.label,
      count: sum.count,
      kg: tidyKg(sum.kg),
      handedOverKg: tidyKg(sum.handedOverKg),
      notCollectedKg: tidyKg(sum.notCollectedKg),
    }
  })
}

// Sorts rows by kg, highest first, and rows with the same kg by label A to Z
function sortSurplusRows(rows) {
  return rows.sort((a, b) => {
    if (b.kg !== a.kg) {
      return b.kg - a.kg
    }
    return a.label.localeCompare(b.label)
  })
}

// The surplus by item. Item names are trimmed and compared without upper or lower case,
// so "Canned sardines " and "canned sardines" are one row, shown with the first spelling seen.
export function getSurplusByItem(listings, claims) {
  const rows = groupSurplus(listings, claims, (listing) => {
    const name = listing.itemName.trim()
    return { key: name.toLowerCase(), label: name }
  })
  return sortSurplusRows(rows)
}

// The surplus by weekday of the listing's createdAt: always all 7 weekdays, Monday first, also the ones with nothing
export function getSurplusByWeekday(listings, claims) {
  const rows = groupSurplus(listings, claims, (listing) => {
    const index = getWeekdayIndex(listing.createdAt)
    return { key: index, label: WEEKDAYS[index] }
  })
  return WEEKDAYS.map((day, index) => {
    const found = rows.find((row) => row.key === index)
    if (found) {
      return found
    }
    return { key: index, label: day, count: 0, kg: 0, handedOverKg: 0, notCollectedKg: 0 }
  })
}

// The surplus by outlet. Listings are grouped by their outletId; one with no outletId counts as the main outlet.
// The row shows the outlet's current name if the outlet still exists, otherwise the name saved
// on the listing (outletName) when it was posted, so a removed or renamed outlet still reads right.
export function getSurplusByOutlet(listings, claims, foodPartner) {
  const outlets = getOutlets(foodPartner)
  const rows = groupSurplus(listings, claims, (listing) => {
    const outletId = listing.outletId || MAIN_OUTLET_ID
    const outlet = outlets.find((entry) => entry.id === outletId)
    if (outlet) {
      return { key: outletId, label: outlet.name }
    }
    return { key: outletId, label: listing.outletName || 'Removed outlet' }
  })
  return sortSurplusRows(rows)
}

// One sentence for the top of the analytics page, such as
// "Most surplus: Wholemeal bread loaves, and Mondays are your busiest day for surplus."
// The item is the one with the most kg, and the day is the weekday with the most kg
// (the earlier weekday if two are equal). It is '' when there are no listings.
export function getSurplusInsight(listings, claims) {
  if (listings.length === 0) {
    return ''
  }
  const topItem = getSurplusByItem(listings, claims)[0]
  const days = getSurplusByWeekday(listings, claims)
  let topDay = days[0]
  days.forEach((row) => {
    if (row.kg > topDay.kg) {
      topDay = row
    }
  })
  return 'Most surplus: ' + topItem.label + ', and ' + topDay.label + 's are your busiest day for surplus.'
}

// ---- History ----

// The outcome chips of the Receiver and Family History page, and of the Food Partner one
// The last two are not outcomes of their own but filters inside them: a Handover the Food Partner
// ticked "Picked up late", and a Cancelled Claim that was a Late cancellation.
export const CLAIM_HISTORY_OUTCOMES = ['Handed over', 'No-show', 'Cancelled', 'Rejected', 'Timed out', 'Picked up late', 'Late cancellation']
export const LISTING_HISTORY_OUTCOMES = ['Handed over', 'Not collected', 'No-show', 'Taken down']

// When a Claim reached its outcome, as a Date: the Handover time for a Handed over Claim,
// otherwise the decided time (a Timed out Claim has its worked-out time), otherwise when it was made.
function getClaimOutcomeDate(claim, listing, status) {
  if (status === 'Handed over' && claim.handedOverAt) {
    return new Date(claim.handedOverAt)
  }
  return getOutcomeTime(claim, listing, status)
}

// Did this Claim end in the last 24 hours (Handed over, Rejected, Timed out or Cancelled)?
// My Claims keeps such a Claim in its list for that long, so a fresh Reject or Cancel does not vanish at once.
export function isRecentOutcome(claim, listing) {
  if (isActiveClaim(claim, listing)) {
    return false
  }
  return isWithinOutcomeHours(getClaimOutcomeDate(claim, listing, getClaimStatus(claim, listing)))
}

// ---- Admin Verification: looking a registration up ----

// The official register to look a registration up in, as { label, url }, or null when there is no public one to open.
// SSM types go to SSM e-Search, a ROS society to eROSES. A JKM home has no public search.
export function getRegistrationLookup(type) {
  if (type === 'ssm-company' || type === 'ssm-business' || type === 'ssm-clbg') {
    return { label: 'Look up on SSM e-Search', url: 'https://www.ssm.com.my/Pages/e-Search.aspx' }
  }
  if (type === 'ros-society') {
    return { label: 'Look up on eROSES', url: 'https://www.eroses.gov.my/' }
  }
  return null
}

// The mailto link that asks an organisation for a photo of its registration certificate
export function getCertificateRequestLink(email) {
  const subject = 'MealHub verification: your registration certificate'
  const body =
    'Hello,\n\nThank you for registering with MealHub. To finish checking your registration, ' +
    'could you please reply with a photo of your registration certificate?\n\nThank you.'
  return 'mailto:' + email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
}

// The three things the Admin ticks before Verifying: the name, that the registration is active, and what the organisation is
export function getVerificationChecks(account) {
  const kind = account.role === 'Food Partner' ? 'It is a food business' : 'It is a charity, food bank, shelter or soup kitchen'
  return ['The name matches: ' + account.name, 'The registration is active (not dissolved or cancelled)', kind]
}

// ---- My Listings and My Claims: the day stepper ----

// The local calendar day of a date-time text, as "2026-11-19"
export function getDayKey(text) {
  return toDateText(new Date(text))
}

// The label of a day on the stepper: "Today, Thu 19 Nov", "Yesterday, Wed 18 Nov", otherwise "Tue 17 Nov".
// The year is added only when it is not the current year.
export function getStepperDayLabel(dayKey, now = new Date()) {
  const [year, month, day] = dayKey.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' })
  const monthName = date.toLocaleDateString('en-US', { month: 'short' })
  let text = weekday + ' ' + day + ' ' + monthName
  if (year !== now.getFullYear()) {
    text = text + ' ' + year
  }
  const today = toDateText(now)
  if (dayKey === today) {
    return 'Today, ' + text
  }
  if (dayKey === moveDay(today, -1)) {
    return 'Yesterday, ' + text
  }
  return text
}

// The small count under the day label, such as "4 listings posted" or "1 Claim made"
export function getDayCountText(count, singular, plural, verb) {
  return count + ' ' + (count === 1 ? singular : plural) + ' ' + verb
}

// The listings of a Food Partner that are still open and were posted before today:
// Available, Claim pending or Claimed (not handed over, not taken down, not deleted). Newest first.
export function getOpenEarlierListings(listings, claims, foodPartnerId, now = new Date()) {
  const today = toDateText(now)
  return listings
    .filter((listing) => {
      if (listing.foodPartnerId !== foodPartnerId || listing.takenDown === true || listing.deleted === true || getDayKey(listing.createdAt) >= today) {
        return false
      }
      const status = getListingStatus(
        listing,
        claims.find((claim) => claim.id === listing.claimId)
      )
      return status === 'Available' || status === 'Claim pending' || status === 'Claimed'
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// The active Claims (Pending approval or Approved) of an Account that were made before today. Newest first.
export function getOpenEarlierClaims(claims, listings, accountId, now = new Date()) {
  const today = toDateText(now)
  return claims
    .filter((claim) => {
      const listing = listings.find((entry) => entry.id === claim.listingId)
      return claim.receiverId === accountId && listing !== undefined && getDayKey(claim.createdAt) < today && isActiveClaim(claim, listing)
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// The History outcome of a past Claim: 'Handed over', 'No-show', 'Cancelled', 'Rejected' or 'Timed out'.
// A Late cancellation is a 'Cancelled' Claim, marked late by getClaimHistory.
function getClaimHistoryOutcome(claim, status) {
  if (status === 'Cancelled' && isNoShowReason(claim.cancelReason)) {
    return 'No-show'
  }
  return status
}

// The name of the outlet a listing was posted from, or '' for the main outlet (or when the Food Partner is not found)
function getExtraOutletName(listing, foodPartner) {
  if (!foodPartner) {
    return ''
  }
  const outlet = getListingOutlet(listing, foodPartner)
  if (outlet.id === MAIN_OUTLET_ID) {
    return ''
  }
  return outlet.name
}

// The History rows of one Receiver or Family: every past Claim (not Pending approval and not Approved), newest first.
// Each row is { id, itemName, foodPartnerName, outletName, date, outcome, late, kg, link }.
// kg is from the Handover record, only for Handed over. accounts is the list of Accounts, to find the Food Partner.
export function getClaimHistory(accountId, claims, listings, handovers, accounts) {
  const rows = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (claim.receiverId !== accountId || !listing || isActiveClaim(claim, listing)) {
      return
    }
    const status = getClaimStatus(claim, listing)
    const foodPartner = accounts.find((entry) => entry.id === listing.foodPartnerId)
    let kg = 0
    let link = '/listing/' + listing.id
    if (status === 'Handed over') {
      const record = handovers.find((entry) => entry.id === claim.id)
      kg = (record && record.estimatedWeightKg) || 0
      link = '/handover-record/' + claim.id
    }
    rows.push({
      id: claim.id,
      itemName: listing.itemName,
      foodPartnerName: foodPartner ? foodPartner.name : '',
      outletName: getExtraOutletName(listing, foodPartner),
      date: getClaimOutcomeDate(claim, listing, status).toISOString(),
      outcome: getClaimHistoryOutcome(claim, status),
      late: status === 'Cancelled' && claim.cancelReason === 'Receiver asked to cancel',
      // true for a Handover the Food Partner marked as Picked up late
      latePickup: status === 'Handed over' && claim.latePickup === true,
      // true for a Claim that went by van
      byVan: isVanClaim(claim),
      kg: kg,
      link: link,
    })
  })
  rows.sort((a, b) => new Date(b.date) - new Date(a.date))
  return rows
}

// The History rows of one Food Partner: every past listing, newest first. A past listing is Handed over,
// Expired or Taken down (not one that is still Available, Claim pending or Claimed).
// Each row is { id, itemName, outletName, date, outcome, collectedBy, kg, link }.
// outcome is 'Handed over', 'Not collected', 'No-show' (the listing's Claim was a No-show) or 'Taken down'.
// collectedBy is the name of the Receiver or Family that collected it, or did not show up. Otherwise ''.
export function getListingHistory(foodPartnerId, listings, claims, handovers, accounts) {
  const foodPartner = accounts.find((entry) => entry.id === foodPartnerId)
  const rows = []
  listings.forEach((listing) => {
    // a deleted listing has left the Food Partner's pages
    if (listing.foodPartnerId !== foodPartnerId || listing.deleted === true) {
      return
    }
    const claim = claims.find((entry) => entry.id === listing.claimId)
    const status = getListingStatus(listing, claim)
    if (listing.takenDown !== true && status !== 'Handed over' && status !== 'Expired') {
      return
    }
    const row = {
      id: listing.id,
      itemName: listing.itemName,
      outletName: getExtraOutletName(listing, foodPartner),
      date: listing.pickupBy,
      outcome: 'Not collected',
      collectedBy: '',
      // true when the listing's Claim goes by van
      byVan: Boolean(claim) && isVanClaim(claim),
      kg: listing.estimatedWeightKg || 0,
      link: '/listing/' + listing.id,
    }
    if (listing.takenDown === true) {
      // no time is saved for a take down, so the row is dated by when the listing was posted
      row.outcome = 'Taken down'
      row.date = listing.createdAt
    } else if (status === 'Handed over') {
      const record = handovers.find((entry) => entry.id === claim.id)
      row.outcome = 'Handed over'
      row.date = claim.handedOverAt
      row.kg = (record && record.estimatedWeightKg) || row.kg
      row.collectedBy = record ? record.receiverName : ''
      row.link = '/handover-record/' + claim.id
    } else if (claim && claim.status === 'Cancelled' && isNoShowReason(claim.cancelReason)) {
      const claimant = accounts.find((entry) => entry.id === claim.receiverId)
      row.outcome = 'No-show'
      row.date = claim.decidedAt
      row.collectedBy = claimant ? claimant.name : ''
    }
    rows.push(row)
  })
  rows.sort((a, b) => new Date(b.date) - new Date(a.date))
  return rows
}

// The months that have rows, for the period select: All time, then each month, newest first.
// Each choice is { value: 'all' or '2026-10', label: 'October 2026' }.
export function getHistoryMonths(rows) {
  const keys = new Set(rows.map((row) => getMonthKey(new Date(row.date))))
  const options = [{ value: 'all', label: 'All time' }]
  Array.from(keys)
    .sort()
    .reverse()
    .forEach((key) => {
      const month = Number(key.slice(5, 7)) - 1
      options.push({ value: key, label: monthNames[month] + ' ' + key.slice(0, 4) })
    })
  return options
}

// Keeps the rows of one period ('all' or a month such as "2026-10") and one outcome ('all' or an outcome name)
export function filterHistory(rows, period, outcome) {
  return rows.filter((row) => isInPeriod(row.date, period) && matchesOutcome(row, outcome))
}

// Does a History row match the outcome chip? 'Picked up late' and 'Late cancellation' pick rows by their flags.
function matchesOutcome(row, outcome) {
  if (outcome === 'all') {
    return true
  }
  if (outcome === 'Picked up late') {
    return row.latePickup === true
  }
  if (outcome === 'Late cancellation') {
    return row.late === true
  }
  return row.outcome === outcome
}

// The kg of some rows added up, tidied to 1 decimal
function sumKg(rows) {
  let kg = 0
  rows.forEach((row) => {
    kg = kg + row.kg
  })
  return Math.round(kg * 10) / 10
}

// The three tiles of a Receiver or Family: { handovers, kg, noShows }, from Claim history rows
export function getClaimHistoryTotals(rows) {
  const handedOver = rows.filter((row) => row.outcome === 'Handed over')
  return { handovers: handedOver.length, kg: sumKg(handedOver), noShows: rows.filter((row) => row.outcome === 'No-show').length }
}

// The three tiles of a Food Partner: { listings, kg, noShows }, from listing history rows.
// kg is the food that was handed over.
export function getListingHistoryTotals(rows) {
  const handedOver = rows.filter((row) => row.outcome === 'Handed over')
  return { listings: rows.length, kg: sumKg(handedOver), noShows: rows.filter((row) => row.outcome === 'No-show').length }
}

// ---- Slice 9: Smart matching and Notifications ----

// How many claimants are told about a new listing, and how many Best matches the Home page slides
export const MATCH_COUNT = 3
export const HOME_MATCH_COUNT = 5

// Distance points: full at this distance or nearer, none at the far distance or further, a straight line between
export const NEAR_KM = 2
export const FAR_KM = 15

// The points each part of the match score is worth (out of 100 for a Receiver)
const CATEGORY_POINTS = 40
const DISTANCE_POINTS = 40
const CAPACITY_POINTS = 20

// The kinds of notification. They are also the keys of an Account's notificationSettings.
export const NOTIFICATION_TYPES = ['claims', 'matches', 'vans', 'admin']

// How many days a notification stays on the Notifications page
export const NOTIFICATION_DAYS = 30

// A Food Partner gets a "10 min left" reminder for a Pending approval Claim with this many minutes or fewer left
export const REMINDER_MINUTES = 10

// The food categories an Account needs. An Account with none ticked (or no field at all) needs every category.
export function getNeededCategories(account) {
  if (Array.isArray(account.neededCategories)) {
    return account.neededCategories
  }
  return []
}

// Does this Account need this food category? Nothing ticked counts as needing everything.
export function needsCategory(account, category) {
  const needed = getNeededCategories(account)
  return needed.length === 0 || needed.includes(category)
}

// How many active Claims (Pending approval or Approved) this Account holds
function countActiveClaims(accountId, claims, listings) {
  return claims.filter((claim) => {
    if (claim.receiverId !== accountId) {
      return false
    }
    const claimListing = listings.find((entry) => entry.id === claim.listingId)
    return claimListing !== undefined && isActiveClaim(claim, claimListing)
  }).length
}

// Distance points from the distance in km: 40 at 2 km or less, 0 at 15 km or more, a straight line in between.
// null (no pin on one side) gives 0.
function getDistancePoints(km) {
  if (km === null) {
    return 0
  }
  if (km <= NEAR_KM) {
    return DISTANCE_POINTS
  }
  if (km >= FAR_KM) {
    return 0
  }
  return (DISTANCE_POINTS * (FAR_KM - km)) / (FAR_KM - NEAR_KM)
}

// The match score of one claimant (a Receiver or Family) for one listing, as
// { score, needed, ticked, km, spare }. The score is a whole number from 0 to 100:
//   40 points if the food category is needed, 40 for distance (Receivers only), 20 for spare Claim capacity.
// A Family has no map pin, so it is scored on the other 60 points and scaled up to 100.
// needed: the category counts (also when nothing is ticked). ticked: it was ticked on purpose (shown as "Food you need").
// km: the distance from the listing's outlet to the claimant's pin, or null. spare: Claims the claimant can still make.
export function getMatchScore(listing, claimant, foodPartner, claims, listings) {
  const needed = needsCategory(claimant, listing.foodCategory)
  const ticked = getNeededCategories(claimant).includes(listing.foodCategory)

  let km = null
  if (claimant.role === 'Receiver') {
    km = getDistanceKm(getListingOutlet(listing, foodPartner), claimant)
  }

  const cap = getClaimCap(claimant.role)
  const spare = Math.max(0, cap - countActiveClaims(claimant.id, claims, listings))

  let points = CAPACITY_POINTS * (spare / cap)
  if (needed) {
    points = points + CATEGORY_POINTS
  }
  if (claimant.role === 'Receiver') {
    points = points + getDistancePoints(km)
  } else {
    points = (points * 100) / (CATEGORY_POINTS + CAPACITY_POINTS)
  }
  return { score: Math.round(points), needed: needed, ticked: ticked, km: km, spare: spare }
}

// Can this Account claim this listing right now? It is verified, not suspended, a Receiver or Family,
// and the listing passes the same checks the Listing Detail page makes (available, not rejected before, under the Claim cap).
// ignoreCap skips only the Claim cap check (used by Best matches); every other check still counts.
function canClaimListing(account, listing, claims, listings, ignoreCap = false) {
  if (!canClaim(account)) {
    return false
  }
  return getClaimBlockReason(listing, account.id, claims, listings, getClaimCap(account.role), ignoreCap) === ''
}

// The note shown above the Best matches when the Account holds as many active Claims as it may.
// It gives { boldText: '3 of 3 Claims', afterText } for the page to draw, or null when the Account is under its cap.
export function getClaimCapNote(account, claims, listings) {
  const cap = getClaimCap(account.role)
  const held = countActiveClaims(account.id, claims, listings)
  if (held < cap) {
    return null
  }
  return {
    boldText: held + ' of ' + cap + ' Claims',
    afterText: 'To claim one of these, cancel or collect a Claim first.',
  }
}

// The best claimants for a new listing, at most `limit`: the ones who can claim it and score above 0,
// best score first (a tie goes to the nearer one, then the name). Each is { account, match }.
export function getTopClaimants(listing, accounts, claims, listings, limit) {
  const foodPartner = accounts.find((account) => account.id === listing.foodPartnerId)
  // a Food Partner that is not verified yet is never matched
  if (!foodPartner || showsNewPartnerLabel(foodPartner)) {
    return []
  }
  const found = []
  accounts.forEach((account) => {
    if (!canClaimListing(account, listing, claims, listings)) {
      return
    }
    const match = getMatchScore(listing, account, foodPartner, claims, listings)
    if (match.score > 0) {
      found.push({ account: account, match: match })
    }
  })
  found.sort((a, b) => {
    if (b.match.score !== a.match.score) {
      return b.match.score - a.match.score
    }
    const aKm = a.match.km === null ? Infinity : a.match.km
    const bKm = b.match.km === null ? Infinity : b.match.km
    if (aKm !== bKm) {
      return aKm - bKm
    }
    return a.account.name.localeCompare(b.account.name)
  })
  return found.slice(0, limit)
}

// The best listings for one Receiver or Family, at most `limit` (use Infinity for all): Available listings it can claim
// from verified Food Partners, best score first (a tie goes to the sooner pickup-by time). Each is { listing, match }.
// An Account that cannot claim (Waiting, Suspended, a Food Partner or an Admin) gets none.
// An Account at its Claim cap still gets its matches (the cap is the only check skipped), so it knows what to claim once a place is free.
// New-match notifications (getTopClaimants) do not skip the cap: an Account at its cap is not told about new matches.
export function getBestMatches(data, account, limit) {
  if (!canClaim(account)) {
    return []
  }
  const found = []
  getAvailableListings(data, 'All').forEach((listing) => {
    if (!canClaimListing(account, listing, data.claims, data.listings, true)) {
      return
    }
    const foodPartner = data.accounts.find((entry) => entry.id === listing.foodPartnerId)
    // listings of a Food Partner that is not verified yet are not ranked (they are still in Discover)
    if (!foodPartner || showsNewPartnerLabel(foodPartner)) {
      return
    }
    const match = getMatchScore(listing, account, foodPartner, data.claims, data.listings)
    if (match.score > 0) {
      found.push({ listing: listing, match: match })
    }
  })
  found.sort((a, b) => {
    if (b.match.score !== a.match.score) {
      return b.match.score - a.match.score
    }
    return new Date(a.listing.pickupBy) - new Date(b.listing.pickupBy)
  })
  return found.slice(0, limit)
}

// The chips on a Best match card: [{ text, green }]. "Food you need" (green) when the category was ticked,
// the distance when it is known, and how many Claims are still free.
export function getMatchChips(match) {
  const chips = []
  if (match.ticked) {
    chips.push({ text: 'Food you need', green: true })
  }
  if (match.km !== null) {
    chips.push({ text: match.km.toFixed(1) + ' km', green: false })
  }
  if (match.spare === 1) {
    chips.push({ text: '1 Claim free', green: false })
  } else if (match.spare > 1) {
    chips.push({ text: match.spare + ' Claims free', green: false })
  }
  return chips
}

// ---- Notifications ----

// Is this type of notification switched on for the Account? A missing setting means on.
export function isNotificationOn(account, type) {
  const settings = account.notificationSettings
  if (!settings || settings[type] === undefined) {
    return true
  }
  return settings[type] !== false
}

// The switches on the notification settings page for a role: [{ type, label, hint }]
export function getNotificationChoices(role) {
  if (role === 'Food Partner') {
    return [
      { type: 'claims', label: 'Claim updates', hint: 'New Claims on your listings, and the 10 minute reminder' },
      { type: 'vans', label: 'Van updates', hint: 'When a van is coming to collect' },
    ]
  }
  if (role === 'Admin') {
    return [
      { type: 'vans', label: 'Van updates', hint: 'When an Approved Claim needs a van' },
      { type: 'admin', label: 'Admin queue', hint: 'New sign-ups to verify and Problem reports' },
    ]
  }
  if (role === 'Van Driver') {
    return [{ type: 'vans', label: 'Van updates', hint: 'When a Claim is given to your van' }]
  }
  return [
    { type: 'claims', label: 'Claim updates', hint: 'Approved, rejected or cancelled' },
    { type: 'matches', label: 'New matching listings', hint: 'When you are one of the top 3 matches for new food' },
    { type: 'vans', label: 'Van updates', hint: 'When the van has your food' },
  ]
}

// The wording of each notification: { type, title, body, link }. Short and plain.

// To a Food Partner: a new Claim on its listing. vanText is the van window ("2-4 pm") or '' for a self-pickup.
// reliabilityPercent is the claimant's Reliability score, or null when it has none yet.
export function getNewClaimNotice(listing, claimantName, vanText, reliabilityPercent) {
  let body = claimantName + ' wants it'
  if (vanText !== '') {
    body = body + ', with the BridgePlate van (' + vanText + ')'
  }
  if (reliabilityPercent === null) {
    body = body + '. No Reliability score yet.'
  } else {
    body = body + '. Reliability ' + reliabilityPercent + '%.'
  }
  return { type: 'claims', title: 'New Claim: ' + listing.itemName, body: body, link: '/listing/' + listing.id }
}

// To a Receiver or Family: the Food Partner approved its Claim. A van Claim has no pickup-by time to show.
export function getApprovedNotice(listing, foodPartnerName, claimId, byVan) {
  let body = foodPartnerName + ' approved your Claim. Pick up by ' + formatClockAmPm(listing.pickupBy) + '.'
  if (byVan) {
    body = foodPartnerName + ' approved your Claim. MealHub will arrange the van.'
  }
  return { type: 'claims', title: 'Claim approved: ' + listing.itemName, body: body, link: '/handover/' + claimId }
}

// To a Receiver or Family: the Food Partner rejected its Claim
export function getRejectedNotice(listing, foodPartnerName) {
  return {
    type: 'claims',
    title: 'Claim rejected: ' + listing.itemName,
    body: foodPartnerName + ' rejected your Claim.',
    link: '/my-claims',
  }
}

// To a Receiver or Family: the Food Partner cancelled its Claim. reasonText is the Cancel reason (see getReasonText).
export function getCancelledNotice(listing, foodPartnerName, reasonText) {
  let body = foodPartnerName + ' cancelled it'
  if (reasonText !== '') {
    body = body + ': "' + reasonText + '"'
  }
  return { type: 'claims', title: 'Claim cancelled: ' + listing.itemName, body: body + '.', link: '/my-claims' }
}

// To a Receiver or Family: it is one of the top matches for a new listing
export function getNewMatchNotice(listing, foodPartnerName, match, timeLeftText) {
  let body = foodPartnerName
  if (match.km !== null) {
    body = body + ', ' + match.km.toFixed(1) + ' km away'
  }
  body = body + '.'
  if (match.ticked) {
    body = body + ' Food you need,'
  }
  body = body + ' ' + timeLeftText + ' to pick up.'
  return { type: 'matches', title: 'New match: ' + listing.itemName, body: body, link: '/listing/' + listing.id }
}

// To the Admins: a van Claim was approved and needs a van
export function getVanNeededNotice(listing, claim, claimantName) {
  return {
    type: 'vans',
    title: 'Van needed: ' + listing.itemName,
    body: claimantName + ' asked for the van (' + getVanWindowLabel(claim.vanWindowStart) + '). Give it a van.',
    link: '/admin/van-requests/' + claim.id,
  }
}

// To a Van Driver: a Claim was given (or moved) to its van
export function getDriverStopNotice(listing, claim, foodPartnerName) {
  return {
    type: 'vans',
    title: 'New stop for Van ' + claim.vanNumber,
    body: 'Collect ' + listing.itemName + ' from ' + foodPartnerName + ' between ' + getVanWindowLabel(claim.vanWindowStart) + '.',
    link: '/',
  }
}

// To a Food Partner: a van was given to its Claim. driverName may be '' when the van has no driver Account.
export function getVanComingNotice(listing, claim, driverName) {
  let who = 'The driver'
  if (driverName !== '') {
    who = driverName
  }
  return {
    type: 'vans',
    title: 'Van ' + claim.vanNumber + ' is coming',
    body: who + ' will collect ' + listing.itemName + ' between ' + getVanWindowLabel(claim.vanWindowStart) + '. Have the pickup QR ready to scan.',
    link: '/scan',
  }
}

// To a Receiver or Family: the van picked up its food
export function getVanPickedUpNotice(listing, claim, driverName) {
  let van = 'Van ' + claim.vanNumber
  if (driverName !== '') {
    van = van + ' (' + driverName + ')'
  }
  return {
    type: 'vans',
    title: 'The van has your food',
    body: van + ' picked up ' + listing.itemName + '. It is on its way to you.',
    link: '/handover/' + claim.id,
  }
}

// To a Receiver: a van place opened on a waitlist and its Claim was made (it now waits for the Food Partner)
export function getVanPlaceOpenedNotice(listing, claim) {
  return {
    type: 'vans',
    title: 'Van place opened: ' + listing.itemName,
    body: 'You were first on the waitlist, so the ' + getVanWindowLabel(claim.vanWindowStart) + ' van has room for you. Your Claim now waits for the Food Partner to approve.',
    link: '/my-claims',
  }
}

// To a Receiver: the Van Driver found nobody at the drop-off, so the Claim was cancelled and counts as a No-show
export function getNotThereNotice(listing, driverName) {
  return {
    type: 'claims',
    title: 'Claim cancelled: ' + listing.itemName,
    body: driverName + ' could not hand it over: "' + NOT_THERE_REASON + '". This counts as a no-show on your Reliability score.',
    link: '/my-claims',
  }
}

// To the Admins: a Van Driver marked a Receiver as not there
export function getNotThereAdminNotice(listing, claim, receiverName, driverName) {
  return {
    type: 'vans',
    title: 'Receiver not there: ' + listing.itemName,
    body: driverName + ' (Van ' + claim.vanNumber + ') found ' + receiverName + ' not there. The food is still on the van.',
    link: '/admin/van-requests',
  }
}

// To the Admins: someone asked for a food type that is not on the list
export function getFoodRequestNotice(accountName, text) {
  return { type: 'admin', title: 'Food type request', body: accountName + ' asked for "' + text + '".', link: '/admin/requests' }
}

// To the Admins: a new Receiver or Food Partner registered and waits for Verification
export function getNewAccountNotice(role, name) {
  return { type: 'admin', title: 'New ' + role + ' to verify', body: name + ' registered and is waiting for Verification.', link: '/admin/verification' }
}

// To the Admins: a Problem report was filed
export function getNewReportNotice(handover, reporterName, category) {
  return {
    type: 'admin',
    title: 'Problem report: ' + handover.itemName,
    body: reporterName + ' reported it: ' + category + '.',
    link: '/admin/reports',
  }
}

// The "10 min left" reminders for a Food Partner, worked out from its Pending approval Claims. They are never saved:
// each one is { id, type, title, body, link, createdAt, readAt: '', derived: true } and goes away once the Claim is decided or Timed out.
// createdAt is the moment the Claim reached 10 minutes left. now is a Date.
export function getReminders(account, claims, listings, now) {
  if (account.role !== 'Food Partner' || !isNotificationOn(account, 'claims')) {
    return []
  }
  const reminders = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing || listing.foodPartnerId !== account.id || claim.status !== 'Pending approval' || listing.claimId !== claim.id) {
      return
    }
    const minutesLeft = getMinutesLeft(claim, listing, now)
    if (minutesLeft <= 0 || minutesLeft > REMINDER_MINUTES) {
      return
    }
    const reachedAt = new Date(new Date(claim.createdAt).getTime() + (APPROVAL_MINUTES - REMINDER_MINUTES) * 60000)
    reminders.push({
      id: 'reminder-' + claim.id,
      type: 'claims',
      title: REMINDER_MINUTES + ' min left: ' + listing.itemName,
      body: 'It is still waiting. Approve or reject before the Claim times out.',
      link: '/listing/' + listing.id,
      createdAt: reachedAt.toISOString(),
      readAt: '',
      derived: true,
    })
  })
  return reminders
}

// Everything the Notifications page shows for an Account: the reminders first, then the saved notifications
// of the last 30 days, newest first. now is a Date.
export function getNotificationItems(account, stored, claims, listings, now) {
  const cutoff = now.getTime() - NOTIFICATION_DAYS * 24 * 60 * 60 * 1000
  const recent = stored.filter((notice) => new Date(notice.createdAt).getTime() >= cutoff)
  recent.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return getReminders(account, claims, listings, now).concat(recent)
}

// How many of the items are unread
export function getUnreadCount(items) {
  return items.filter((item) => item.readAt === '').length
}

// Splits the items into { today, earlier }, keeping their order. Today means the same calendar day as now.
export function groupNotifications(items, now) {
  const today = []
  const earlier = []
  items.forEach((item) => {
    if (toDateText(new Date(item.createdAt)) === toDateText(now)) {
      today.push(item)
    } else {
      earlier.push(item)
    }
  })
  return { today: today, earlier: earlier }
}

// When a notification came, as text: "Just now", "2 min ago", "3 h ago", "Yesterday, 4:12 pm" or "12 Nov, 4:12 pm". now is a Date.
export function formatNotificationTime(isoText, now) {
  const date = new Date(isoText)
  const minutes = Math.floor((now - date) / 60000)
  if (minutes < 1) {
    return 'Just now'
  }
  if (minutes < 60) {
    return minutes + ' min ago'
  }
  if (toDateText(date) === toDateText(now)) {
    return Math.floor(minutes / 60) + ' h ago'
  }
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (toDateText(date) === toDateText(yesterday)) {
    return 'Yesterday, ' + formatClockAmPm(isoText)
  }
  return date.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }) + ', ' + formatClockAmPm(isoText)
}

// The round icon of a notification: { icon, tone }. The icon is a name from Icon.jsx and the tone picks its colours
// (the notice-icon-<tone> classes in style.css): 'match', 'approved', 'van', 'cancelled', 'rejected', 'claim',
// 'reminder', 'admin' or 'plain' (navy). A Claim's outcome shows in the title's first words.
export function getNotificationIcon(item) {
  if (item.derived) {
    return { icon: 'clock', tone: 'reminder' }
  }
  if (item.title.startsWith('Claim approved')) {
    return { icon: 'check', tone: 'approved' }
  }
  if (item.title.startsWith('Claim rejected')) {
    return { icon: 'close', tone: 'rejected' }
  }
  if (item.title.startsWith('Claim cancelled') || item.title.startsWith('Receiver not there')) {
    return { icon: 'close', tone: 'cancelled' }
  }
  if (item.type === 'matches') {
    return { icon: 'star', tone: 'match' }
  }
  if (item.type === 'vans') {
    return { icon: 'truck', tone: 'van' }
  }
  if (item.type === 'admin') {
    return { icon: 'shield', tone: 'admin' }
  }
  if (item.title.startsWith('New Claim')) {
    return { icon: 'hand', tone: 'claim' }
  }
  return { icon: 'bell', tone: 'plain' }
}

// More than this many unread "New match" notifications are shown as one row
export const MATCH_GROUP_AFTER = 3

// The items with the unread "New match" notifications turned into one row, "5 new best matches", when there are more than
// MATCH_GROUP_AFTER of them. items are newest first. The row is { id: 'matches-group', type, title, body, link: '/matches',
// createdAt, readAt: '', group: true, ids } where ids are the notifications it stands for, and it takes the place of the newest of them.
export function collapseMatchNotices(items) {
  const unread = items.filter((item) => item.type === 'matches' && !item.derived && item.readAt === '')
  if (unread.length <= MATCH_GROUP_AFTER) {
    return items
  }
  const group = {
    id: 'matches-group',
    type: 'matches',
    title: unread.length + ' new best matches',
    body: 'Tap to see them all',
    link: '/matches',
    createdAt: unread[0].createdAt,
    readAt: '',
    group: true,
    ids: unread.map((item) => item.id),
  }
  const result = []
  let added = false
  items.forEach((item) => {
    if (!unread.includes(item)) {
      result.push(item)
    } else if (!added) {
      result.push(group)
      added = true
    }
  })
  return result
}

// The tabs of the Admin's desktop Notifications page: { value, label }
export const NOTIFICATION_TABS = [
  { value: 'all', label: 'All' },
  { value: 'vans', label: 'Vans' },
  { value: 'admin', label: 'Admin queue' },
]

// The items of one tab ('all' keeps every item, otherwise the items of that type)
export function filterNotifications(items, tab) {
  if (tab === 'all') {
    return items
  }
  return items.filter((item) => item.type === tab)
}

// The small label above a notification's title on the Admin's desktop page
export function getNotificationTypeLabel(type) {
  if (type === 'vans') {
    return 'Vans'
  }
  if (type === 'admin') {
    return 'Admin queue'
  }
  if (type === 'matches') {
    return 'Matches'
  }
  return 'Claims'
}

// The words of the link on a notification row of the Admin's desktop page, such as "Open request"
export function getNotificationAction(item) {
  if (item.link.startsWith('/admin/van-requests')) {
    return 'Open request'
  }
  if (item.link.startsWith('/admin/verification')) {
    return 'Open Verification'
  }
  if (item.link.startsWith('/admin/requests')) {
    return 'Open Requests'
  }
  if (item.link.startsWith('/admin/reports')) {
    return 'Open report'
  }
  return 'Open'
}

// ---- Food requests ----
// A Receiver or Family can ask MealHub for a food type that is not on the list. A request is
// { id, accountId, text, createdAt, done }.

const FOOD_REQUEST_MIN = 3
const FOOD_REQUEST_MAX = 100

// Checks the text of a food request. Returns '' when fine, or a sentence for the page to show.
export function checkFoodRequest(text) {
  const length = text.trim().length
  if (length < FOOD_REQUEST_MIN || length > FOOD_REQUEST_MAX) {
    return 'Please write ' + FOOD_REQUEST_MIN + ' to ' + FOOD_REQUEST_MAX + ' characters.'
  }
  return ''
}

// The requests in the order the Admin sees them: those not done first, then the done ones, newest first in each
export function sortFoodRequests(requests) {
  const sorted = requests.slice()
  sorted.sort((a, b) => {
    if (Boolean(a.done) !== Boolean(b.done)) {
      return a.done ? 1 : -1
    }
    return new Date(b.createdAt) - new Date(a.createdAt)
  })
  return sorted
}

// The words for what the Food Partner sees as the status of its own listing: an Approved Claim waiting for collection
// is "Approved · waiting for pickup" rather than "Claimed". Every other status stays as it is.
// The colour meaning of a status badge on My Claims and My Listings, for the class "badge-<meaning>":
// 'pending' (amber), 'done' (teal), 'van' (sky), 'stop' (red) or 'neutral' (grey).
// status is a Claim status or a listing status; isVan is true for a van Claim, so an approved one shows as with the van.
export function getStatusMeaning(status, isVan) {
  if (status === 'Pending approval' || status === 'Claim pending') {
    return 'pending'
  }
  if (status === 'Approved' || status === 'Claimed') {
    return isVan ? 'van' : 'done'
  }
  if (status === 'Handed over') {
    return 'done'
  }
  if (status === 'Rejected' || status === 'Cancelled') {
    return 'stop'
  }
  return 'neutral'
}

// claim is the listing's Claim (optional): an approved van Claim says the van will pick it up, and in which window.
export function getFoodPartnerStatusText(status, claim) {
  if (status === 'Claimed' && claim && isVanClaim(claim)) {
    return 'Approved \u00b7 van pickup ' + getVanWindowLabel(claim.vanWindowStart)
  }
  if (status === 'Claimed') {
    return 'Approved \u00b7 waiting for pickup'
  }
  return status
}

// The words on a Receiver's status badge on My Claims: an approved van Claim says it comes by van
export function getClaimBadgeText(status, claim) {
  if (status === 'Approved' && isVanClaim(claim)) {
    return 'Approved \u00b7 by van'
  }
  return status
}

// Two numbers for the Admin's Profile, from all the data: how many Receivers and Food Partners are Verified,
// and how many Problem reports are Reviewed. They count the whole platform, because no Admin is saved with a decision.
export function getAdminProfileStats(data) {
  const verified = data.accounts.filter(
    (account) => (account.role === 'Receiver' || account.role === 'Food Partner') && getVerification(account) === 'Verified'
  ).length
  return { accountsVerified: verified, reportsReviewed: data.reports.filter((report) => report.status === 'Reviewed').length }
}

// ---- Admin tables: search, tabs, batch actions ----

// Does a row match what the Admin typed in the search box? parts are the texts to look in (name, email...).
// Upper and lower case do not matter, and an empty search matches everything.
export function matchesSearch(search, parts) {
  const words = search.trim().toLowerCase()
  if (words === '') {
    return true
  }
  return parts.some((part) => String(part || '').toLowerCase().includes(words))
}

// Every registration type a Food Partner or a Receiver can choose, each once, for the "Registered with" filter
export function getAllRegistrationTypes() {
  const types = []
  getRegistrationTypes('Food Partner')
    .concat(getRegistrationTypes('Receiver'))
    .forEach((type) => {
      if (!types.includes(type)) {
        types.push(type)
      }
    })
  return types
}

// The reasons the Admin can pick when rejecting several accounts at once, in the order shown. The last one needs a note.
export const BATCH_REJECT_REASONS = [
  'The number is not on the register',
  'The name does not match the register',
  'The registration has ended (dissolved or cancelled)',
  'Not a food business or a charity',
  'Other (say why below)',
]

// The reason an Account sees after a batch Reject: the picked reason, then ": " and the note when one was typed.
// "Other" has no wording of its own, so its reason is just the note.
export function makeBatchRejectReason(choice, note) {
  const text = note.trim()
  if (choice === BATCH_REJECT_REASONS[4]) {
    return text
  }
  if (text === '') {
    return choice
  }
  return choice + ': ' + text
}

// Checks the batch Reject reason and note. Returns '' when fine, or a sentence for the page to show.
export function checkBatchRejectReason(choice, note) {
  if (!BATCH_REJECT_REASONS.includes(choice)) {
    return 'Please pick one reason.'
  }
  if (choice === BATCH_REJECT_REASONS[4] && note.trim() === '') {
    return 'Please say why in the note.'
  }
  return checkRejectReason(makeBatchRejectReason(choice, note))
}

// A date as day and month, such as "17 Nov", from a date-time text or a date text ("2026-11-17")
export function formatDayMonth(text) {
  const date = new Date(text.length === 10 ? text + 'T00:00' : text)
  return date.getDate() + ' ' + shortMonthNames[date.getMonth()]
}

// How long a Problem report has been Open, such as "Open for 3 days". now is the clock (tests pass their own).
export function getReportOpenText(report, now = new Date()) {
  const days = Math.floor((now - new Date(report.createdAt)) / (24 * 60 * 60 * 1000))
  if (days < 1) {
    return 'Open for less than a day'
  }
  if (days === 1) {
    return 'Open for 1 day'
  }
  return 'Open for ' + days + ' days'
}

// The line under the date of a Reviewed Problem report, such as "Reviewed 17 Nov"
export function getReportReviewedText(report) {
  return 'Reviewed ' + formatDayMonth(report.reviewedAt)
}

// The colour class of a Problem report's category pill: Spoiled red, Short quantity amber, Wrong item purple, Other grey
export function getReportPillClass(category) {
  if (category === 'Spoiled') {
    return 'badge badge-stop'
  }
  if (category === 'Short quantity') {
    return 'badge badge-pending'
  }
  if (category === 'Wrong item') {
    return 'badge badge-system'
  }
  return 'badge badge-neutral'
}

// The reason a batch Take down starts with (the Admin can change it)
export const FLAG_TAKE_DOWN_REASON = 'The expiry date does not match the label photo'

// Which tab of the Flagged Expiry Date page a flagged listing is on: 'To check', 'Taken down' or 'Dismissed'.
// Taken down comes first: a listing the Admin took down stays there even if it was dismissed before.
export function getFlagTab(listing) {
  if (listing.takenDown === true) {
    return 'Taken down'
  }
  if (listing.flagDismissed === true) {
    return 'Dismissed'
  }
  return 'To check'
}

// Is the listing still open: not handed over, not expired and not left uncollected?
export function isListingStillOpen(listing, claim) {
  const status = getListingStatus(listing, claim)
  return status !== 'Handed over' && status !== 'Expired' && status !== 'Not collected'
}

// What the NOW pill of a flagged listing says, with its colour class: "Open, 0 Claims", "Open, 1 Claim", "Claimed",
// "Taken down", or the listing's status. claim is the listing's Claim (undefined when it has none).
export function getFlagNow(listing, claim) {
  if (listing.takenDown === true) {
    return { text: 'Taken down', className: 'badge badge-neutral' }
  }
  const status = getListingStatus(listing, claim)
  if (status === 'Available') {
    return { text: 'Open, 0 Claims', className: 'badge badge-van' }
  }
  if (status === 'Claim pending') {
    return { text: 'Open, 1 Claim', className: 'badge badge-van' }
  }
  if (status === 'Claimed') {
    return { text: 'Claimed', className: 'badge badge-pending' }
  }
  return { text: status, className: 'badge badge-neutral' }
}

// The date a label seems to say, saved on the listing so the Admin can compare: "2026-11-20", or "2026-11" for a month on its own.
// date is { year, month, day } from the Date check, or null (then '' is saved).
export function getLabelDateText(date) {
  if (date === null || date === undefined) {
    return ''
  }
  const month = date.year + '-' + String(date.month).padStart(2, '0')
  if (date.day === 0) {
    return month
  }
  return month + '-' + String(date.day).padStart(2, '0')
}

// A saved date shown short: "2026-11-20" gives "20 Nov", "2026-11" gives "Nov 2026", '' gives '-'
export function formatFlagDate(text) {
  if (!text) {
    return '-'
  }
  if (text.length === 7) {
    return shortMonthNames[Number(text.slice(5, 7)) - 1] + ' ' + text.slice(0, 4)
  }
  return formatDayMonth(text)
}

// Does a Reliability entry (from getLowReliabilityAccounts) fit the Score filter?
// 'all' is every one under 60%, 'under40' is under 40%, 'between' is 40 to 59%.
export function matchesScoreFilter(entry, filter) {
  const percent = getReliabilityPercent(entry.counts)
  if (filter === 'under40') {
    return percent < 40
  }
  if (filter === 'between') {
    return percent >= 40 && percent <= 59
  }
  return true
}

// To a Food Partner: the Admin took its listing down. reason is the Admin's reason ('' for none).
export function getTakenDownFoodPartnerNotice(listing, reason) {
  let body = 'MealHub took it down'
  if (reason !== '') {
    body = body + ': "' + reason + '"'
  }
  return { type: 'claims', title: 'Listing taken down: ' + listing.itemName, body: body + '.', link: '/my-listings' }
}

// To a Receiver or Family: the Admin took down the listing it had a Claim on, so the Claim is cancelled
export function getTakenDownClaimantNotice(listing) {
  return {
    type: 'claims',
    title: 'Claim cancelled: ' + listing.itemName,
    body: 'MealHub took the listing down, so your Claim was cancelled. It does not count against your Reliability score.',
    link: '/my-claims',
  }
}

// ---- Saved items (a Food Partner's products listed often) ----

// The Saved items in the order shown: most used first, then the most recently used, then the newest
export function sortSavedItems(items) {
  const sorted = items.slice()
  sorted.sort((a, b) => {
    if (a.timesUsed !== b.timesUsed) {
      return b.timesUsed - a.timesUsed
    }
    const lastA = a.lastUsedAt || ''
    const lastB = b.lastUsedAt || ''
    if (lastA !== lastB) {
      return lastA < lastB ? 1 : -1
    }
    return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1
  })
  return sorted
}

// Finds the Saved item with this barcode or shop code. The match is exact after trimming, and capitals do not matter.
// An empty code never matches (many Saved items have no barcode). Gives undefined when nothing matches.
export function findSavedItemByBarcode(items, code) {
  const wanted = code.trim().toLowerCase()
  if (wanted === '') {
    return undefined
  }
  return items.find((item) => (item.barcode || '').trim().toLowerCase() === wanted)
}

// The values of the Create Listing form that a Saved item fills in. Never the expiry date or the pickup time:
// those are different every day, so the Food Partner must fill them in.
export function getSavedItemFields(item) {
  let weight = ''
  if (item.estimatedWeight !== undefined && item.estimatedWeight !== null) {
    weight = String(item.estimatedWeight)
  }
  let allergens = item.allergens || ''
  // "None stated" is what a listing saves for an empty box, so it goes back to empty
  if (allergens === 'None stated') {
    allergens = ''
  }
  return {
    itemName: item.itemName,
    photo: item.photo || '',
    foodCategory: item.foodCategory,
    quantity: item.quantity,
    estimatedWeight: weight,
    halal: item.halal,
    ingredients: item.ingredients || '',
    allergens: allergens,
    outletId: item.outletId || 'main',
    barcode: item.barcode || '',
  }
}

// Checks a shop's own barcode (shop code): letters, digits and dashes, 3 to 30 characters, or empty for none.
// Returns '' when fine, or a sentence for the page to show.
export function checkShopCode(code) {
  const text = code.trim()
  if (text === '') {
    return ''
  }
  if (!/^[A-Za-z0-9-]{3,30}$/.test(text)) {
    return 'A shop code uses letters, digits and dashes only, 3 to 30 characters.'
  }
  return ''
}

// The short line of a Saved item card: the quantity and the weight, such as "20 pieces · 2 kg"
export function getSavedItemLine(item) {
  const parts = [item.quantity]
  if (item.estimatedWeight) {
    parts.push(item.estimatedWeight + ' kg')
  }
  return parts.join(' · ')
}

// The line under a Saved item's name, such as "20 pieces · 2 kg · used 9 times"
export function getSavedItemSummary(item) {
  const parts = [getSavedItemLine(item)]
  let used = 'used ' + item.timesUsed + ' times'
  if (item.timesUsed === 1) {
    used = 'used 1 time'
  }
  if (!item.timesUsed) {
    used = 'not used yet'
  }
  parts.push(used)
  return parts.join(' · ')
}

// Is this the id of a Handover record made by the demo data? Those ids are a Claim id, a dash and the time of the
// reset, such as "C10-1795140158397" or "CVP3-1795140158397". A real Handover record has the random id Firebase
// gives a new Claim (20 letters and numbers, no dash), so a reset never deletes a tester's real record.
export function isDemoHandoverId(id) {
  return /^C[A-Z]*\d+-\d{13}$/.test(id)
}

// ---- Scan the expiry date first (Create Listing) ----

// The dates found on a label with each different date only once, oldest first (a label can print the same date twice).
// dates is the list from findDates, each { year, month, day }.
export function getDistinctLabelDates(dates) {
  const distinct = []
  dates.forEach((date) => {
    const same = distinct.some((entry) => entry.year === date.year && entry.month === date.month && entry.day === date.day)
    if (!same) {
      distinct.push(date)
    }
  })
  return distinct.sort((a, b) => getDateNumber(a) - getDateNumber(b))
}

// The date picked for the Food Partner when a label has several: the latest one (the others are likely a manufacture date).
// Gives null when there are no dates.
export function pickDefaultLabelDate(dates) {
  let latest = null
  dates.forEach((date) => {
    if (latest === null || getDateNumber(date) > getDateNumber(latest)) {
      latest = date
    }
  })
  return latest
}

// A date read from a label as the value of the date box ("2026-12-01"). A month with no day gives the last day of that month.
export function getLabelDateBoxValue(date) {
  let day = date.day
  if (day === 0) {
    day = daysInMonth(date.year, date.month)
  }
  return date.year + '-' + String(date.month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
}

// May a new scan fill the date box? Only when the box is empty, or still holds the date an earlier scan filled in.
// A date the Food Partner typed by hand is never overwritten. boxValue is the box now; scanFilledValue is what a scan
// last put there ('' when no scan did).
export function canScanFillDate(boxValue, scanFilledValue) {
  return boxValue === '' || boxValue === scanFilledValue
}

// The Date check while the date box and the date read from the label can both change. It is worked out again at every draw, never stored.
// scanned is true once a label photo was scanned. readDate is the date chosen from the scan (null when none could be read).
// Gives null before a scan or while the box is empty, otherwise the result of checkLabelDate against only the chosen date.
export function getLiveDateCheck(typedDate, scanned, readDate) {
  if (!scanned || typedDate === '') {
    return null
  }
  if (readDate === null) {
    return checkLabelDate(typedDate, [])
  }
  return checkLabelDate(typedDate, [readDate])
}

// The red sentence when the date box holds a different date from the label. typedDate looks like "2026-12-02".
export function getDateMismatchText(readDate, typedDate) {
  const typed = { year: Number(typedDate.slice(0, 4)), month: Number(typedDate.slice(5, 7)), day: Number(typedDate.slice(8, 10)) }
  return '⚠ The label seems to say ' + formatLabelDate(readDate) + ', but you typed ' + formatLabelDate(typed) + '.'
}

// The green line after a scan found a date: "Read from the label: 1 Dec 2026", or for a month on its own, with the last-day note.
// Returns { title, note }. filled is true while the date box still holds what the scan filled in.
export function getReadDateText(readDate, filled) {
  if (readDate.day === 0) {
    const title = 'Read from the label: ' + formatLabelDate(readDate) + ' (no day printed).'
    if (filled) {
      return { title: title, note: 'The last day of the month is filled in.' }
    }
    return { title: title, note: '' }
  }
  const title = '✓ Read from the label: ' + formatLabelDate(readDate)
  if (filled) {
    return { title: title, note: "Filled in below. Change it if it's wrong." }
  }
  return { title: title, note: '' }
}

// ---- Barcode checks: MealHub's own product list ----

// The shortest and longest product name, ingredients and allergens an Admin can add to the product list
const PRODUCT_NAME_MIN = 2
const PRODUCT_NAME_MAX = 80
const PRODUCT_INGREDIENTS_MAX = 500
const PRODUCT_ALLERGENS_MAX = 200

// Is this a real product barcode (8 to 14 digits), not a shop's own code such as SB-PANDAN-20?
export function isRealProductBarcode(code) {
  return checkBarcodeNumber(code) === ''
}

// Finds MealHub's own product with this barcode (the products list is checked after the Saved items, before Open Food Facts).
// Gives undefined when there is none.
export function findProductByBarcode(products, code) {
  const wanted = code.trim()
  if (wanted === '') {
    return undefined
  }
  return products.find((product) => product.barcode === wanted)
}

// What Barcode autofill puts in the form from one MealHub product (the same shape as getAutofill)
export function getProductAutofill(product) {
  return {
    itemName: product.itemName || '',
    foodCategory: product.foodCategory || '',
    ingredients: product.ingredients || '',
    allergens: product.allergens || '',
    packGrams: 0,
    image: '',
  }
}

// How complete an Open Food Facts answer was: 'Not found' (fill is null), 'Name only', 'No ingredients' or 'No allergens'.
// '' when it had both the ingredients and the allergens, so nothing needs sending to MealHub.
export function getOffStatus(fill) {
  if (fill === null) {
    return 'Not found'
  }
  if (fill.ingredients === '' && fill.allergens === '') {
    return 'Name only'
  }
  if (fill.ingredients === '') {
    return 'No ingredients'
  }
  if (fill.allergens === '') {
    return 'No allergens'
  }
  return ''
}

// What posting a listing does to the barcode checks: 'create' a new check, 'append' the listing to the check that is
// still To check, or 'none'. existing is the check with this barcode (or null), products is MealHub's product list,
// offStatus is how complete the Open Food Facts answer was ('' when complete or when there was no lookup).
export function getBarcodeCheckAction(existing, products, barcode, offStatus) {
  if (offStatus === '' || !isRealProductBarcode(barcode)) {
    return 'none'
  }
  if (findProductByBarcode(products, barcode) !== undefined) {
    return 'none'
  }
  if (existing === null) {
    return 'create'
  }
  if (existing.status === 'To check') {
    return 'append'
  }
  // Added or Not added: the Admin has decided already
  return 'none'
}

// Checks what the Admin typed for a product. Returns '' when fine, or a sentence saying what is wrong.
export function checkProductForm(form) {
  const name = form.itemName.trim()
  if (name.length < PRODUCT_NAME_MIN || name.length > PRODUCT_NAME_MAX) {
    return 'Please write a product name of ' + PRODUCT_NAME_MIN + ' to ' + PRODUCT_NAME_MAX + ' characters.'
  }
  if (form.ingredients.trim().length > PRODUCT_INGREDIENTS_MAX) {
    return 'Ingredients can be at most ' + PRODUCT_INGREDIENTS_MAX + ' characters.'
  }
  if (form.allergens.trim().length > PRODUCT_ALLERGENS_MAX) {
    return 'Allergens can be at most ' + PRODUCT_ALLERGENS_MAX + ' characters.'
  }
  return ''
}

// The barcode checks in the order the Admin sees them: To check first, then the rest, the most recently posted first in each
export function sortBarcodeChecks(checks) {
  const sorted = checks.slice()
  sorted.sort((a, b) => {
    if (a.status !== b.status) {
      if (a.status === 'To check') {
        return -1
      }
      if (b.status === 'To check') {
        return 1
      }
    }
    return new Date(b.lastPostedAt) - new Date(a.lastPostedAt)
  })
  return sorted
}

// The pill words and colour for the number of barcode checks still to check: "2 to check" in amber, "None to check" in green
export function getToCheckCountPill(count) {
  if (count === 0) {
    return { text: 'None to check', tone: 'green' }
  }
  return { text: count + ' to check', tone: 'amber' }
}

// The class of the Open Food Facts pill in the barcode checks table: red when the barcode was not found at all, amber when
// it was found but incomplete
export function getOffStatusPillClass(offStatus) {
  if (offStatus === 'Not found') {
    return 'status-pill status-pill-red'
  }
  return 'status-pill status-pill-amber'
}

// The words under the From column of a barcode check: when it was first posted and how many listings, such as "21 Nov, 2 listings"
export function getBarcodeCheckFromText(check) {
  const date = new Date(check.createdAt).toLocaleDateString('en-MY', { day: 'numeric', month: 'short' })
  const count = check.listingIds.length
  if (count === 1) {
    return date + ', 1 listing'
  }
  return date + ', ' + count + ' listings'
}

// ---- The layout refresh: Food Partner home, Claims waiting, My Listings, My Claims, Listing Detail, Create Listing ----

// The listings a Food Partner posted on one day (dayKey such as "2026-11-19"), newest first.
// A deleted listing is left out: it has left the Food Partner's pages.
export function getListingsOnDay(listings, foodPartnerId, dayKey) {
  return listings
    .filter((listing) => listing.foodPartnerId === foodPartnerId && listing.deleted !== true && getDayKey(listing.createdAt) === dayKey)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// The listings a Food Partner posted today that are still open: Available, Claim pending or Claimed
// (not handed over, not expired, not taken down, not deleted). Newest first.
export function getTodaysListings(listings, claims, foodPartnerId, now = new Date()) {
  const today = toDateText(now)
  return listings
    .filter((listing) => {
      if (listing.foodPartnerId !== foodPartnerId || listing.takenDown === true || listing.deleted === true) {
        return false
      }
      if (getDayKey(listing.createdAt) !== today) {
        return false
      }
      const status = getListingStatus(
        listing,
        claims.find((claim) => claim.id === listing.claimId)
      )
      return status === 'Available' || status === 'Claim pending' || status === 'Claimed'
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// The Claims waiting for one Food Partner to answer: Pending approval (not Timed out), the current Claim of one of its
// listings that is still shown (not taken down, not deleted). Each is { claim, listing }, the oldest Claim first.
export function getClaimsWaiting(claims, listings, foodPartnerId) {
  const waiting = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing || listing.foodPartnerId !== foodPartnerId || listing.claimId !== claim.id) {
      return
    }
    if (listing.takenDown === true || listing.deleted === true || !canDecideClaim(claim, listing)) {
      return
    }
    waiting.push({ claim: claim, listing: listing })
  })
  waiting.sort((a, b) => new Date(a.claim.createdAt) - new Date(b.claim.createdAt))
  return waiting
}

// The Approved self-pickup Claims of one Food Partner that are not handed over yet. Each is { claim, listing },
// the sooner pickup-by time first. A van Claim is left out: the van driver scans it.
export function getWaitingForPickup(claims, listings, foodPartnerId) {
  const waiting = []
  claims.forEach((claim) => {
    const listing = listings.find((entry) => entry.id === claim.listingId)
    if (!listing || listing.foodPartnerId !== foodPartnerId || listing.claimId !== claim.id) {
      return
    }
    if (listing.takenDown === true || listing.deleted === true || isVanClaim(claim)) {
      return
    }
    if (getClaimStatus(claim, listing) === 'Approved') {
      waiting.push({ claim: claim, listing: listing })
    }
  })
  waiting.sort((a, b) => new Date(a.listing.pickupBy) - new Date(b.listing.pickupBy))
  return waiting
}

// How full the "Answer within" bar is, from 0 to 100: the minutes left of the 30 minutes to answer
export function getAnswerPercent(claim, listing, now = new Date()) {
  return Math.round((getMinutesLeft(claim, listing, now) / APPROVAL_MINUTES) * 100)
}

// Adds up the Handover records that fall in the calendar month of now, as { kg, handovers, co2e } (see getImpactTotals)
export function getMonthTotals(records, now) {
  const month = getMonthKey(now)
  return getImpactTotals(records.filter((record) => isInPeriod(record.handedOverAt, month)))
}

// The words of the Reliability pill on Claims waiting, such as "Reliability 96% · 24 pickups" ("New, no history yet" with nothing to score).
// counts comes from getReliabilityCounts.
export function getReliabilityPillText(counts) {
  const percent = getReliabilityPercent(counts)
  if (percent === null) {
    return 'New, no history yet'
  }
  const word = counts.handedOver === 1 ? 'pickup' : 'pickups'
  return 'Reliability ' + percent + '% · ' + counts.handedOver + ' ' + word
}

// The colour meaning of the Reliability pill, for the class "badge-<meaning>": 'done' from 90%, 'pending' from 60%,
// 'attention' below that (the Admin's low Reliability line), and 'neutral' with no score yet
export function getReliabilityPillMeaning(counts) {
  const percent = getReliabilityPercent(counts)
  if (percent === null) {
    return 'neutral'
  }
  if (percent >= 90) {
    return 'done'
  }
  if (percent >= 60) {
    return 'pending'
  }
  return 'attention'
}

// The greeting on the Food Partner home: "Good morning" before noon, "Good afternoon" before 6 pm, otherwise "Good evening"
export function getGreeting(now) {
  if (now.getHours() < 12) {
    return 'Good morning'
  }
  if (now.getHours() < 18) {
    return 'Good afternoon'
  }
  return 'Good evening'
}

// The words in the small status pill of a listing card: "Claimed" reads "Approved" (an approved van Claim says it comes by van)
export function getListingPillText(status, claim) {
  if (status === 'Claimed') {
    if (claim && isVanClaim(claim)) {
      return 'Approved · by van'
    }
    return 'Approved'
  }
  return status
}

// The active Claims (Pending approval or Approved) of an Account, made on any day. Newest first.
export function getActiveClaims(claims, listings, accountId) {
  return claims
    .filter((claim) => {
      const listing = listings.find((entry) => entry.id === claim.listingId)
      return claim.receiverId === accountId && listing !== undefined && isActiveClaim(claim, listing)
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// The Claims of an Account made on one day that have ended (Handed over, Cancelled, Rejected, Timed out). Newest first.
export function getEndedClaimsOnDay(claims, listings, accountId, dayKey) {
  return claims
    .filter((claim) => {
      const listing = listings.find((entry) => entry.id === claim.listingId)
      return claim.receiverId === accountId && listing !== undefined && !isActiveClaim(claim, listing) && getDayKey(claim.createdAt) === dayKey
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

// The line above the active Claims: "You can hold up to 3 Claims at a time. You hold 2."
export function getClaimHoldText(cap, held) {
  const word = cap === 1 ? 'Claim' : 'Claims'
  return 'You can hold up to ' + cap + ' ' + word + ' at a time. You hold ' + held + '.'
}

// The allergens a Create Listing tick box stands for, in the order of the boxes
export const ALLERGEN_BOXES = ['Gluten', 'Nuts', 'Egg', 'Milk', 'Soy', 'Seafood']

// Cuts an allergen text into its parts at commas and semicolons: trimmed, empty parts and "None stated" left out
function getAllergenParts(text) {
  return text
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter((part) => part !== '' && part.toLowerCase() !== 'none stated')
}

// Splits the saved allergen text into the ticked boxes and the rest, as { ticked, other }.
// A part that matches a box name (any capitals) ticks that box; every other part goes into other, joined with ", ".
// ticked follows the order of ALLERGEN_BOXES.
export function splitAllergens(text) {
  const ticked = []
  const others = []
  getAllergenParts(text).forEach((part) => {
    const box = ALLERGEN_BOXES.find((name) => name.toLowerCase() === part.toLowerCase())
    if (box) {
      if (!ticked.includes(box)) {
        ticked.push(box)
      }
    } else {
      others.push(part)
    }
  })
  return {
    ticked: ALLERGEN_BOXES.filter((name) => ticked.includes(name)),
    other: others.join(', '),
  }
}

// Joins the ticked boxes and the Other text into the one text a listing saves, such as "Gluten, Egg, Milk, sesame".
// Gives '' when there is nothing (the page saves "None stated" then).
export function joinAllergens(ticked, other) {
  const parts = ALLERGEN_BOXES.filter((name) => ticked.includes(name))
  if (other.trim() !== '') {
    parts.push(other.trim())
  }
  return parts.join(', ')
}

// The allergens of a saved text as a list for the chips on Listing Detail. "None stated" and an empty text give an empty list.
// Each chip starts with a capital letter (the rest is unchanged), and a chip that repeats another ignoring capitals is dropped.
// The saved text itself is not changed.
export function getAllergenChips(text) {
  const chips = []
  getAllergenParts(text || '').forEach((part) => {
    const chip = part.charAt(0).toUpperCase() + part.slice(1)
    if (!chips.some((entry) => entry.toLowerCase() === chip.toLowerCase())) {
      chips.push(chip)
    }
  })
  return chips
}

// The Halal badge next to the name on Listing Detail: { text, className }.
// "Yes" is solid green, "No" is solid red ("Not halal"), anything else (Not sure) is amber.
export function getHalalBadge(halal) {
  if (halal === 'Yes') {
    return { text: 'Halal', className: 'halal-badge halal-badge-yes' }
  }
  if (halal === 'No') {
    return { text: 'Not halal', className: 'halal-badge halal-badge-no' }
  }
  return { text: 'Halal not sure', className: 'halal-badge halal-badge-unsure' }
}

// The boxes of Create Listing that must be filled in, as { key, label } in the order of the page
const REQUIRED_LISTING_FIELDS = [
  { key: 'itemName', label: 'Item name' },
  { key: 'expiryDate', label: 'Expiry date' },
  { key: 'quantity', label: 'Quantity' },
  { key: 'pickupBy', label: 'Pickup by' },
]

// The required boxes of Create Listing that are still empty, as { key, label } in the order of the page.
// form is { itemName, quantity, expiryDate, pickupBy }.
export function getMissingListingFields(form) {
  return REQUIRED_LISTING_FIELDS.filter((field) => String(form[field.key]).trim() === '')
}

// The sentence for the missing boxes: "Please fill in Quantity.", "Please fill in Quantity and Pickup by."
// or "Please fill in Item name, Expiry date and Pickup by." fields come from getMissingListingFields.
export function getMissingFieldsMessage(fields) {
  const labels = fields.map((field) => field.label)
  let list = labels.join(', ')
  if (labels.length >= 2) {
    list = labels.slice(0, -1).join(', ') + ' and ' + labels[labels.length - 1]
  }
  return 'Please fill in ' + list + '.'
}
