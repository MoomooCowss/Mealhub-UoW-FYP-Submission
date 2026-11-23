// Tests for the rules in rules.js. Run them with: npm test

import { describe, expect, test, vi } from 'vitest'
import {
  CLAIM_CAP,
  FAMILY_CLAIM_CAP,
  CANCEL_MINUTES,
  CO2E_PER_KG,
  ROWS_PER_PAGE,
  HANDOVER_CODE_CHARACTERS,
  HANDOVER_CODE_LENGTH,
  TAKEN_DOWN_REASON,
  canPostListing,
  canCreateFamilyCode,
  canReport,
  canTakeDown,
  checkRejectReason,
  checkReport,
  checkReviewNote,
  canViewFamily,
  filterFamilyCodes,
  getFamilyCodeCounts,
  getInitials,
  getRecentHandovers,
  getFamilyCodeGroups,
  getFlaggedListings,
  getHomeNotice,
  getLowReliabilityAccounts,
  getProfileStatus,
  getReliabilityPercent,
  getReportCategories,
  getRingDash,
  getVerification,
  getVerificationMessage,
  getWaitingAccounts,
  isClaimantRole,
  isListingVisible,
  isSuspended,
  makeReportId,
  showsNewPartnerLabel,
  sortReports,
  takeDownCancelsClaim,
  checkBarcodeNumber,
  checkLabelDate,
  findDates,
  formatLabelDate,
  getAutofill,
  getBarcodeLookupUrl,
  getCategoryFromTags,
  getDateCheckMessage,
  getPhotoSize,
  getSavedDateCheck,
  isDateCheckBlocking,
  canClaim,
  canClaimantCancel,
  canDecideClaim,
  canFoodPartnerCancel,
  canHandOver,
  canMarkLatePickup,
  canSeeFoodPartnerContact,
  canSeeReceiverPhone,
  checkAccountDetails,
  checkCancelReason,
  checkEmail,
  checkEstimatedWeight,
  checkFamilyCode,
  checkInspection,
  checkPassword,
  checkPhone,
  checkPostcode,
  checkRegisterForm,
  checkRegistrationNumber,
  getAddressText,
  getAdminCounts,
  getAdminStats,
  getAvailableListings,
  getCancelReasons,
  getCancelText,
  getClaimBlockReason,
  getClaimCap,
  formatCo2e,
  formatKg,
  getCertificateNumber,
  getCertificateRows,
  getFamilyLetter,
  shortenText,
  getClaimStatus,
  getCountedHandovers,
  getImpactTotals,
  getNextBadgeText,
  getPartnerBadge,
  getSharedWithText,
  getMonthOptions,
  getMonthlyKg,
  getNoShowClaims,
  getReceiversServed,
  isInPeriod,
  splitIntoPages,
  getInspectionResult,
  getListingStatus,
  getReliabilityCounts,
  getReliabilityText,
  getMinutesLeft,
  getOutcomeCards,
  getTimeLeftText,
  findHandoverClaim,
  isActiveClaim,
  isExpired,
  isSameInspection,
  isTrustedReceiver,
  isUrgent,
  makeHandoverCode,
} from './rules'
import {
  ANALYTICS_PERIODS,
  MAIN_OUTLET_ID,
  MAIN_OUTLET_NAME,
  WEEKDAYS,
  canRemoveOutlet,
  checkOutlet,
  getListingOutlet,
  getOutlets,
  PENANG_CENTRE,
  DEFAULT_MAP_ZOOM,
  hasPin,
  getDistanceKm,
  getAddressQuery,
  getShortPlaceName,
  checkPin,
  getSurplusByItem,
  getSurplusByOutlet,
  getSurplusByWeekday,
  getSurplusInsight,
  getSurplusListings,
  getSurplusOutcome,
  getSurplusTotals,
} from './rules'
import {
  filterHistory,
  getClaimHistory,
  getClaimHistoryTotals,
  getHistoryMonths,
  getListingHistory,
  getListingHistoryTotals,
  isRecentOutcome,
} from './rules'
import { demoAccounts, demoGroups, makeSeedData } from './seedData'
import { toDateText, toDateTimeText } from './dates'

// Small helpers to make dates before or after now
function daysFromNow(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDateText(date)
}

function hoursFromNow(hours) {
  const date = new Date()
  date.setMinutes(date.getMinutes() + hours * 60)
  return toDateTimeText(date)
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString()
}

// A listing that is still good. Each test changes only the part under test.
function makeListing(changes) {
  return {
    id: 'T1',
    foodPartnerId: 'fp1',
    expiryDate: daysFromNow(2),
    pickupBy: hoursFromNow(5),
    claimId: '',
    ...changes,
  }
}

// A Claim that was just made and is waiting for the Food Partner
function makeClaim(changes) {
  return {
    id: 'C1',
    listingId: 'T1',
    receiverId: 'r1',
    status: 'Pending approval',
    createdAt: minutesAgo(1),
    decidedAt: '',
    ...changes,
  }
}

// Makes some active Claims for one Receiver, each on its own listing.
// Returns the two lists that getClaimBlockReason needs.
function makeActiveClaims(receiverId, count) {
  const listings = []
  const claims = []
  for (let i = 0; i < count; i++) {
    listings.push(makeListing({ id: 'A' + i, claimId: 'AC' + i }))
    claims.push(makeClaim({ id: 'AC' + i, listingId: 'A' + i, receiverId: receiverId }))
  }
  return { listings: listings, claims: claims }
}

test('a listing with future dates is not expired', () => {
  expect(isExpired(makeListing({}))).toBe(false)
})

test('a listing is expired when its expiry date has passed', () => {
  expect(isExpired(makeListing({ expiryDate: daysFromNow(-1) }))).toBe(true)
})

test('a listing is expired when its pickup-by time has passed', () => {
  expect(isExpired(makeListing({ pickupBy: hoursFromNow(-1) }))).toBe(true)
})

test('a listing that expires today is still available', () => {
  expect(getListingStatus(makeListing({ expiryDate: daysFromNow(0) }), undefined)).toBe('Available')
})

test('status is "Expired" for an expired listing', () => {
  expect(getListingStatus(makeListing({ expiryDate: daysFromNow(-1) }), undefined)).toBe('Expired')
})

test('status is "Available" for a listing nobody has claimed', () => {
  expect(getListingStatus(makeListing({}), undefined)).toBe('Available')
})

test('status is "Claim pending" while the Claim waits for approval', () => {
  expect(getListingStatus(makeListing({ claimId: 'C1' }), makeClaim({}))).toBe('Claim pending')
})

test('status is "Claimed" when the Claim is Approved', () => {
  expect(getListingStatus(makeListing({ claimId: 'C1' }), makeClaim({ status: 'Approved' }))).toBe('Claimed')
})

test('a listing is Available again after its Claim was Rejected, Timed out or Cancelled', () => {
  const listing = makeListing({ claimId: 'C1' })
  expect(getListingStatus(listing, makeClaim({ status: 'Rejected' }))).toBe('Available')
  expect(getListingStatus(listing, makeClaim({ status: 'Cancelled' }))).toBe('Available')
  expect(getListingStatus(listing, makeClaim({ createdAt: minutesAgo(31) }))).toBe('Available')
})

test('a listing with a pending Claim shows "Expired" once its dates pass', () => {
  const listing = makeListing({ claimId: 'C1', pickupBy: hoursFromNow(-1) })
  expect(getListingStatus(listing, makeClaim({}))).toBe('Expired')
})

test('an Approved Claim keeps the listing "Claimed" after pickup-by has passed', () => {
  const listing = makeListing({ claimId: 'C1', pickupBy: hoursFromNow(-1) })
  expect(getListingStatus(listing, makeClaim({ status: 'Approved' }))).toBe('Claimed')
})

test('a Claim made 10 minutes ago is still Pending approval', () => {
  expect(getClaimStatus(makeClaim({ createdAt: minutesAgo(10) }), makeListing({}))).toBe('Pending approval')
})

test('a Claim made 31 minutes ago and still pending is Timed out', () => {
  expect(getClaimStatus(makeClaim({ createdAt: minutesAgo(31) }), makeListing({}))).toBe('Timed out')
})

test('a pending Claim is Timed out when its listing has expired', () => {
  const listing = makeListing({ pickupBy: hoursFromNow(-1) })
  expect(getClaimStatus(makeClaim({}), listing)).toBe('Timed out')
})

test('saved Claim statuses are returned unchanged, even after 30 minutes', () => {
  const listing = makeListing({})
  expect(getClaimStatus(makeClaim({ status: 'Approved', createdAt: minutesAgo(90) }), listing)).toBe('Approved')
  expect(getClaimStatus(makeClaim({ status: 'Rejected', createdAt: minutesAgo(90) }), listing)).toBe('Rejected')
  expect(getClaimStatus(makeClaim({ status: 'Cancelled', createdAt: minutesAgo(90) }), listing)).toBe('Cancelled')
})

test('only Pending approval and Approved Claims are active', () => {
  const listing = makeListing({})
  expect(isActiveClaim(makeClaim({}), listing)).toBe(true)
  expect(isActiveClaim(makeClaim({ status: 'Approved' }), listing)).toBe(true)
  expect(isActiveClaim(makeClaim({ status: 'Rejected' }), listing)).toBe(false)
  expect(isActiveClaim(makeClaim({ status: 'Cancelled' }), listing)).toBe(false)
  expect(isActiveClaim(makeClaim({ createdAt: minutesAgo(31) }), listing)).toBe(false)
})

test('a Claim made exactly 30 minutes ago is Timed out', () => {
  expect(getClaimStatus(makeClaim({ createdAt: minutesAgo(30) }), makeListing({}))).toBe('Timed out')
})

test('minutes left counts down from 30 and never goes below 0', () => {
  const listing = makeListing({})
  expect(getMinutesLeft(makeClaim({ createdAt: minutesAgo(10) }), listing)).toBe(20)
  expect(getMinutesLeft(makeClaim({ createdAt: minutesAgo(29.5) }), listing)).toBe(1)
  expect(getMinutesLeft(makeClaim({ createdAt: minutesAgo(45) }), listing)).toBe(0)
})

test('minutes left stops at the pickup-by time when that comes first', () => {
  // the listing must be picked up in about 10 minutes, so the Claim cannot wait the full 30
  const listing = makeListing({ pickupBy: hoursFromNow(0.2) })
  const minutesLeft = getMinutesLeft(makeClaim({ createdAt: minutesAgo(1) }), listing)
  expect(minutesLeft).toBeGreaterThan(0)
  expect(minutesLeft).toBeLessThanOrEqual(12)
})

test('minutes left is never more than 30, even if the clocks of two devices disagree', () => {
  // a Claim "made 5 minutes from now": the Receiver's clock is ahead of this one
  expect(getMinutesLeft(makeClaim({ createdAt: minutesAgo(-5) }), makeListing({}))).toBe(30)
})

test('a Food Partner can approve or reject only a pending Claim that has not Timed out', () => {
  const listing = makeListing({})
  expect(canDecideClaim(makeClaim({}), listing)).toBe(true)
  expect(canDecideClaim(makeClaim({ createdAt: minutesAgo(31) }), listing)).toBe(false)
  expect(canDecideClaim(makeClaim({ status: 'Approved' }), listing)).toBe(false)
  expect(canDecideClaim(makeClaim({ status: 'Rejected' }), listing)).toBe(false)
  expect(canDecideClaim(makeClaim({ status: 'Cancelled' }), listing)).toBe(false)
})

test('a Receiver can cancel a Pending approval Claim at any time, but not one that Timed out', () => {
  const listing = makeListing({})
  expect(canClaimantCancel(makeClaim({}), listing)).toBe(true)
  expect(canClaimantCancel(makeClaim({ createdAt: minutesAgo(31) }), listing)).toBe(false)
  expect(canClaimantCancel(makeClaim({ status: 'Rejected' }), listing)).toBe(false)
  expect(canClaimantCancel(makeClaim({ status: 'Cancelled' }), listing)).toBe(false)
})

test('a Receiver can cancel an Approved Claim only in the first 5 minutes after approval', () => {
  const listing = makeListing({})
  expect(CANCEL_MINUTES).toBe(5)
  expect(canClaimantCancel(makeClaim({ status: 'Approved', decidedAt: minutesAgo(4) }), listing)).toBe(true)
  expect(canClaimantCancel(makeClaim({ status: 'Approved', decidedAt: minutesAgo(6) }), listing)).toBe(false)
  // an old Claim without decidedAt counts from the moment it was made
  expect(canClaimantCancel(makeClaim({ status: 'Approved', createdAt: minutesAgo(2), decidedAt: '' }), listing)).toBe(true)
  expect(canClaimantCancel(makeClaim({ status: 'Approved', createdAt: minutesAgo(9), decidedAt: '' }), listing)).toBe(false)
})

test('a Receiver cannot cancel an Approved Claim once the pickup-by time has passed', () => {
  const listing = makeListing({ pickupBy: hoursFromNow(-1) })
  expect(canClaimantCancel(makeClaim({ status: 'Approved', decidedAt: minutesAgo(1) }), listing)).toBe(false)
})

test('a Food Partner can cancel an Approved Claim at any time, but not other Claims', () => {
  const listing = makeListing({})
  expect(canFoodPartnerCancel(makeClaim({ status: 'Approved', decidedAt: minutesAgo(600) }), listing)).toBe(true)
  expect(canFoodPartnerCancel(makeClaim({ status: 'Approved' }), makeListing({ pickupBy: hoursFromNow(-3) }))).toBe(true)
  expect(canFoodPartnerCancel(makeClaim({}), listing)).toBe(false)
  expect(canFoodPartnerCancel(makeClaim({ status: 'Cancelled' }), listing)).toBe(false)
})

test('the No-show reason is offered to a Food Partner only after the pickup-by time', () => {
  const before = getCancelReasons('Food Partner', makeListing({}))
  const after = getCancelReasons('Food Partner', makeListing({ pickupBy: hoursFromNow(-1) }))
  expect(before).not.toContain('Receiver did not show up')
  expect(after).toContain('Receiver did not show up')
  expect(getCancelReasons('Receiver', makeListing({}))).toEqual(['Cannot collect in time', 'No longer needed', 'Other'])
  expect(getCancelReasons('Family', makeListing({}))).not.toContain('Receiver did not show up')
})

test('a Cancel reason must be on the list, and "Other" needs 5 to 200 characters', () => {
  const listing = makeListing({})
  expect(checkCancelReason('Receiver', 'No longer needed', '', listing)).toBe('')
  expect(checkCancelReason('Receiver', '', '', listing)).not.toBe('')
  expect(checkCancelReason('Receiver', 'Receiver did not show up', '', listing)).not.toBe('')
  expect(checkCancelReason('Food Partner', 'Receiver did not show up', '', listing)).not.toBe('')
  expect(checkCancelReason('Receiver', 'Other', '  hi  ', listing)).not.toBe('')
  expect(checkCancelReason('Receiver', 'Other', 'Van broke down', listing)).toBe('')
  expect(checkCancelReason('Receiver', 'Other', 'x'.repeat(200), listing)).toBe('')
  expect(checkCancelReason('Receiver', 'Other', 'x'.repeat(201), listing)).not.toBe('')
})

test('the Cancelled text says who cancelled and why', () => {
  const base = { status: 'Cancelled', cancelledById: 'fp1' }
  expect(getCancelText(makeClaim({ ...base, cancelReason: 'No longer needed', cancelNote: '' }), 'Sunrise')).toBe(
    'Cancelled by Sunrise: No longer needed'
  )
  expect(getCancelText(makeClaim({ ...base, cancelReason: 'Other', cancelNote: 'Van broke down' }), 'Sunrise')).toBe(
    'Cancelled by Sunrise: Other \u2013 Van broke down'
  )
  expect(getCancelText(makeClaim({ ...base, cancelReason: '' }), 'Sunrise')).toBe('Cancelled by Sunrise')
  // an old Claim that did not save who cancelled it
  expect(getCancelText(makeClaim({ status: 'Cancelled' }), 'Sunrise')).toBe('')
})

test('a Receiver cannot claim again a listing whose Claim the Food Partner cancelled', () => {
  const listing = makeListing({ claimId: 'C1' })
  const cancelled = makeClaim({ status: 'Cancelled', cancelledById: 'fp1', cancelReason: 'Other' })
  expect(getClaimBlockReason(listing, 'r1', [cancelled], [listing], 3)).not.toBe('')
  // a Receiver who cancelled its own Claim may claim again
  const selfCancelled = makeClaim({ status: 'Cancelled', cancelledById: 'r1', cancelReason: '' })
  expect(getClaimBlockReason(listing, 'r1', [selfCancelled], [listing], 3)).toBe('')
})

test('outcome cards: the claimant sees Rejected, Timed out and Cancelled by the Food Partner', () => {
  const listing = makeListing({ id: 'T1' })
  const rejected = makeClaim({ id: 'A', status: 'Rejected', decidedAt: minutesAgo(45) })
  const timedOut = makeClaim({ id: 'B', createdAt: minutesAgo(90) })
  const cancelled = makeClaim({ id: 'C', status: 'Cancelled', decidedAt: minutesAgo(10), cancelledById: 'fp1', cancelReason: 'Other' })
  const own = makeClaim({ id: 'D', status: 'Cancelled', decidedAt: minutesAgo(5), cancelledById: 'r1', cancelReason: '' })
  const cards = getOutcomeCards([rejected, timedOut, cancelled, own], [listing], 'r1')
  // newest first; Timed out happened 60 minutes ago
  expect(cards.map((card) => card.label)).toEqual(['Cancelled by Food Partner', 'Rejected', 'Timed out'])
})

test('outcome cards: a Food Partner sees a claimant cancel an Approved Claim, not a Pending one', () => {
  const listing = makeListing({})
  const approvedCancel = makeClaim({ id: 'A', status: 'Cancelled', decidedAt: minutesAgo(5), cancelledById: 'r1', cancelReason: 'No longer needed' })
  const pendingCancel = makeClaim({ id: 'B', status: 'Cancelled', decidedAt: minutesAgo(5), cancelledById: 'r1', cancelReason: '' })
  const ownCancel = makeClaim({ id: 'C', status: 'Cancelled', decidedAt: minutesAgo(5), cancelledById: 'fp1', cancelReason: 'Other' })
  const cards = getOutcomeCards([approvedCancel, pendingCancel, ownCancel], [listing], 'fp1')
  expect(cards.map((card) => card.claim.id)).toEqual(['A'])
  expect(cards[0].label).toBe('Claim cancelled')
})

test('outcome cards last 24 hours and there are at most 3', () => {
  const listing = makeListing({})
  const old = makeClaim({ id: 'old', status: 'Rejected', decidedAt: minutesAgo(25 * 60) })
  const fresh = [1, 2, 3, 4].map((minutes) => makeClaim({ id: 'n' + minutes, status: 'Rejected', decidedAt: minutesAgo(minutes) }))
  const cards = getOutcomeCards([old].concat(fresh), [listing], 'r1')
  expect(cards.map((card) => card.claim.id)).toEqual(['n1', 'n2', 'n3'])
})

test('a Receiver is trusted only when the Food Partner has listed them', () => {
  const settings = { id: 'fp1', trustedReceiverIds: ['r1'] }
  expect(isTrustedReceiver(settings, 'r1')).toBe(true)
  expect(isTrustedReceiver(settings, 'r2')).toBe(false)
  // a Food Partner with no settings document has trusted nobody
  expect(isTrustedReceiver(undefined, 'r1')).toBe(false)
})

test('a Receiver with fewer than 3 active Claims can claim a listing', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('r1', CLAIM_CAP - 1)
  expect(getClaimBlockReason(target, 'r1', claims, [...listings, target], CLAIM_CAP)).toBe('')
})

test('a Receiver with 3 active Claims cannot claim another listing', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('r1', CLAIM_CAP)
  expect(getClaimBlockReason(target, 'r1', claims, [...listings, target], CLAIM_CAP)).toContain(String(CLAIM_CAP))
})

test('Approved Claims count towards the Claim cap', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('r1', CLAIM_CAP)
  claims.forEach((claim) => {
    claim.status = 'Approved'
  })
  expect(getClaimBlockReason(target, 'r1', claims, [...listings, target], CLAIM_CAP)).not.toBe('')
})

test('Claims that have ended do not count towards the Claim cap', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('r1', CLAIM_CAP)
  claims[0].status = 'Rejected'
  claims[1].status = 'Cancelled'
  claims[2].createdAt = minutesAgo(40)
  expect(getClaimBlockReason(target, 'r1', claims, [...listings, target], CLAIM_CAP)).toBe('')
})

test("another Receiver's active Claims do not count towards my Claim cap", () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('r2', CLAIM_CAP)
  expect(getClaimBlockReason(target, 'r1', claims, [...listings, target], CLAIM_CAP)).toBe('')
})

test('the Claim cap is 3 for a Receiver and 1 for a Family', () => {
  expect(FAMILY_CLAIM_CAP).toBe(1)
  expect(getClaimCap('Receiver')).toBe(CLAIM_CAP)
  expect(getClaimCap('Family')).toBe(FAMILY_CLAIM_CAP)
})

test('a Family with no active Claim can claim a listing', () => {
  const target = makeListing({ id: 'new' })
  expect(getClaimBlockReason(target, 'f1', [], [target], FAMILY_CLAIM_CAP)).toBe('')
})

test('a Family with 1 active Claim cannot claim another listing, and the sentence says 1 Claim', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('f1', 1)
  expect(getClaimBlockReason(target, 'f1', claims, [...listings, target], FAMILY_CLAIM_CAP)).toBe(
    'You already hold 1 active Claim. Cancel it before claiming another.'
  )
})

test('a Family whose only Claim has ended can claim again', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('f1', 1)
  claims[0].status = 'Cancelled'
  expect(getClaimBlockReason(target, 'f1', claims, [...listings, target], FAMILY_CLAIM_CAP)).toBe('')
})

test('the sentence for a Receiver at the cap still says 3 active Claims', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('r1', CLAIM_CAP)
  expect(getClaimBlockReason(target, 'r1', claims, [...listings, target], CLAIM_CAP)).toBe(
    'You already hold 3 active Claims. Cancel one before claiming another.'
  )
})

test('the same 2 active Claims are fine for a Receiver but too many for a Family', () => {
  const target = makeListing({ id: 'new' })
  const { listings, claims } = makeActiveClaims('x1', 2)
  expect(getClaimBlockReason(target, 'x1', claims, [...listings, target], CLAIM_CAP)).toBe('')
  expect(getClaimBlockReason(target, 'x1', claims, [...listings, target], FAMILY_CLAIM_CAP)).not.toBe('')
})

test('a listing already claimed by someone else gives a sentence that fits a Receiver or a Family', () => {
  const target = makeListing({ claimId: 'C1' })
  const claims = [makeClaim({ receiverId: 'r2' })]
  expect(getClaimBlockReason(target, 'f1', claims, [target], FAMILY_CLAIM_CAP)).toBe(
    'Someone else has already claimed this listing.'
  )
})

test('a Receiver cannot claim a listing that already has an active Claim', () => {
  const target = makeListing({ claimId: 'C1' })
  const claims = [makeClaim({ receiverId: 'r2' })]
  expect(getClaimBlockReason(target, 'r1', claims, [target], CLAIM_CAP)).not.toBe('')
})

test('a Receiver who already holds the active Claim on a listing is told so', () => {
  const target = makeListing({ claimId: 'C1' })
  const claims = [makeClaim({ receiverId: 'r1' })]
  expect(getClaimBlockReason(target, 'r1', claims, [target], CLAIM_CAP)).toMatch(/^You already hold/)
})

test('a listing that points to a Claim that no longer exists can be claimed', () => {
  const target = makeListing({ claimId: 'gone' })
  expect(getListingStatus(target, undefined)).toBe('Available')
  expect(getClaimBlockReason(target, 'r1', [], [target], CLAIM_CAP)).toBe('')
})

test('a Receiver cannot claim a listing that has expired', () => {
  const target = makeListing({ expiryDate: daysFromNow(-1) })
  expect(getClaimBlockReason(target, 'r1', [], [target], CLAIM_CAP)).not.toBe('')
})

test('a Receiver cannot claim a listing again after being Rejected for it', () => {
  const target = makeListing({ claimId: 'C1' })
  const claims = [makeClaim({ status: 'Rejected' })]
  expect(getClaimBlockReason(target, 'r1', claims, [target], CLAIM_CAP)).not.toBe('')
})

test('a Rejected Claim only blocks the Receiver who was rejected', () => {
  const target = makeListing({ claimId: 'C1' })
  const claims = [makeClaim({ status: 'Rejected' })]
  expect(getClaimBlockReason(target, 'r2', claims, [target], CLAIM_CAP)).toBe('')
})

test('a Receiver can claim a listing again after their Claim Timed out or was Cancelled', () => {
  const listing = makeListing({ claimId: 'C1' })
  const timedOut = [makeClaim({ createdAt: minutesAgo(31) })]
  const cancelled = [makeClaim({ status: 'Cancelled' })]
  expect(getClaimBlockReason(listing, 'r1', timedOut, [listing], CLAIM_CAP)).toBe('')
  expect(getClaimBlockReason(listing, 'r1', cancelled, [listing], CLAIM_CAP)).toBe('')
})

// The accounts the available-listings tests look the Food Partners up in
const testAccounts = [
  { id: 'fp1', role: 'Food Partner', foodPartnerType: 'Bakery' },
  { id: 'fp2', role: 'Food Partner', foodPartnerType: 'Supermarket' },
]

test('available listings: "All" gives every Food Partner type', () => {
  const data = {
    listings: [makeListing({ id: 'bakery' }), makeListing({ id: 'supermarket', foodPartnerId: 'fp2' })],
    claims: [],
    accounts: testAccounts,
  }
  expect(getAvailableListings(data, 'All').length).toBe(2)
})

test('available listings: a listing whose Food Partner has no account is left out of a type list but not of "All"', () => {
  const data = {
    listings: [makeListing({ id: 'orphan', foodPartnerId: 'gone' })],
    claims: [],
    accounts: testAccounts,
  }
  expect(getAvailableListings(data, 'Bakery').length).toBe(0)
  expect(getAvailableListings(data, 'All').length).toBe(1)
})

test('time left is shown in minutes, hours or days', () => {
  // half an hour is added so the test does not fail when a minute ticks over
  expect(getTimeLeftText(makeListing({ pickupBy: hoursFromNow(0.75) }))).toMatch(/min left$/)
  expect(getTimeLeftText(makeListing({ pickupBy: hoursFromNow(5.5) }))).toBe('5 h left')
  expect(getTimeLeftText(makeListing({ pickupBy: hoursFromNow(30.5) }))).toBe('1 day left')
  expect(getTimeLeftText(makeListing({ pickupBy: hoursFromNow(72.5) }))).toBe('3 days left')
})

test('a listing is urgent when pickup is within 24 hours', () => {
  expect(isUrgent(makeListing({ pickupBy: hoursFromNow(5) }))).toBe(true)
  expect(isUrgent(makeListing({ pickupBy: hoursFromNow(30) }))).toBe(false)
})

test('available listings: only the right Food Partner type, soonest pickup first', () => {
  const data = {
    listings: [
      makeListing({ id: 'later', pickupBy: hoursFromNow(8) }),
      makeListing({ id: 'sooner', pickupBy: hoursFromNow(2) }),
      makeListing({ id: 'expired', expiryDate: daysFromNow(-1) }),
      makeListing({ id: 'claimed', claimId: 'C1' }),
      // fp2 is a Supermarket, so it must not appear in the Bakery list
      makeListing({ id: 'supermarket', foodPartnerId: 'fp2' }),
    ],
    claims: [makeClaim({ id: 'C1', listingId: 'claimed' })],
    accounts: testAccounts,
  }

  const ids = getAvailableListings(data, 'Bakery').map((listing) => listing.id)
  expect(ids).toEqual(['sooner', 'later'])
})

// ---- Register and Profile: checks on the form boxes ----

// A Food Partner form that passes every check. Each test changes only the part under test.
function makeFoodPartnerForm(changes) {
  return {
    role: 'Food Partner',
    name: 'Sunrise Bakery',
    foodPartnerType: 'Bakery',
    registrationNumber: '201901000005',
    registrationType: 'ssm-company',
    phone: '012-345 6789',
    unit: '',
    street: 'Jalan Burma',
    area: 'George Town',
    postcode: '10050',
    state: 'Penang',
    country: 'Malaysia',
    email: 'sunrise@example.com',
    password: 'longenough',
    password2: 'longenough',
    ...changes,
  }
}

// A Receiver form that passes every check
function makeReceiverForm(changes) {
  return {
    role: 'Receiver',
    name: 'Pulau Harapan Food Bank',
    registrationNumber: 'PPM-001-07-01012010',
    registrationType: 'ros-society',
    area: 'Jelutong',
    phone: '0123456789',
    email: 'harapan@example.com',
    password: 'longenough',
    password2: 'longenough',
    ...changes,
  }
}

test('an email needs something, an @, and a dot after it', () => {
  expect(checkEmail('name@example.com')).toBe('')
  expect(checkEmail('name@example')).not.toBe('')
  expect(checkEmail('name.example.com')).not.toBe('')
  expect(checkEmail('na me@example.com')).not.toBe('')
  expect(checkEmail('@example.com')).not.toBe('')
})

test('a password needs at least 8 characters and both entries must match', () => {
  expect(checkPassword('12345678', '12345678')).toBe('')
  expect(checkPassword('1234567', '1234567')).not.toBe('')
  expect(checkPassword('12345678', '12345679')).not.toBe('')
})

test('a phone number has 9 to 11 digits, with spaces and dashes allowed', () => {
  expect(checkPhone('012-345 6789')).toBe('')
  expect(checkPhone('04 123 4567')).toBe('')
  expect(checkPhone('12345678')).not.toBe('')
  expect(checkPhone('123456789012')).not.toBe('')
  expect(checkPhone('123456789')).toBe('')
  expect(checkPhone('12345678901')).toBe('')
})

test('a phone number may not have letters or other signs', () => {
  expect(checkPhone('012-345 678a')).not.toBe('')
  expect(checkPhone('+60123456789')).not.toBe('')
  expect(checkPhone('(012) 3456789')).not.toBe('')
})

test('a postcode is exactly 5 digits', () => {
  expect(checkPostcode('10050')).toBe('')
  expect(checkPostcode('1005')).not.toBe('')
  expect(checkPostcode('100500')).not.toBe('')
  expect(checkPostcode('1005a')).not.toBe('')
})

test('Food Partner details: all boxes are needed except the unit or lot number', () => {
  expect(checkAccountDetails(makeFoodPartnerForm({}))).toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ unit: '12A' }))).toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ name: '  ' }))).not.toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ phone: '' }))).not.toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ street: '' }))).not.toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ area: '' }))).not.toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ postcode: '' }))).not.toBe('')
})

test('Food Partner details: the phone number and postcode are checked', () => {
  expect(checkAccountDetails(makeFoodPartnerForm({ phone: '123' }))).toBe(checkPhone('123'))
  expect(checkAccountDetails(makeFoodPartnerForm({ postcode: '12' }))).toBe(checkPostcode('12'))
})

test('Receiver details: name, Area and phone are needed, and there is no address to check', () => {
  expect(checkAccountDetails(makeReceiverForm({}))).toBe('')
  expect(checkAccountDetails(makeReceiverForm({ name: '' }))).not.toBe('')
  expect(checkAccountDetails(makeReceiverForm({ area: '' }))).not.toBe('')
  expect(checkAccountDetails(makeReceiverForm({ phone: '' }))).not.toBe('')
  expect(checkAccountDetails(makeReceiverForm({ phone: '123' }))).toBe(checkPhone('123'))
})

test('a registration number needs 5 to 25 characters', () => {
  expect(checkRegistrationNumber('201901000005')).toBe('')
  expect(checkRegistrationNumber('1312525-A')).toBe('')
  expect(checkRegistrationNumber(' PPM-001-07-01012010 ')).toBe('')
  expect(checkRegistrationNumber('123')).not.toBe('')
  expect(checkRegistrationNumber('12345678901234567890123456')).not.toBe('')
})

test('both roles need a registration number, and it is checked', () => {
  expect(checkAccountDetails(makeFoodPartnerForm({ registrationNumber: '' }))).not.toBe('')
  expect(checkAccountDetails(makeReceiverForm({ registrationNumber: ' ' }))).not.toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ registrationNumber: '12' }))).toBe(checkRegistrationNumber('12'))
  expect(checkAccountDetails(makeReceiverForm({ registrationNumber: '12' }))).toBe(checkRegistrationNumber('12'))
})

test('Register form: a complete Food Partner form or Receiver form passes', () => {
  expect(checkRegisterForm(makeFoodPartnerForm({}))).toBe('')
  expect(checkRegisterForm(makeReceiverForm({}))).toBe('')
})

test('Register form: the email and both passwords are needed too', () => {
  expect(checkRegisterForm(makeFoodPartnerForm({ email: '' }))).not.toBe('')
  expect(checkRegisterForm(makeFoodPartnerForm({ password: '' }))).not.toBe('')
  expect(checkRegisterForm(makeReceiverForm({ password2: '' }))).not.toBe('')
})

test('Register form: a bad email, a short password or different passwords are refused', () => {
  expect(checkRegisterForm(makeReceiverForm({ email: 'nope' }))).toBe(checkEmail('nope'))
  expect(checkRegisterForm(makeReceiverForm({ password: 'short', password2: 'short' }))).not.toBe('')
  expect(checkRegisterForm(makeReceiverForm({ password2: 'different1' }))).not.toBe('')
})

test('Register form: a bad phone number or postcode is refused', () => {
  expect(checkRegisterForm(makeFoodPartnerForm({ phone: '1' }))).not.toBe('')
  expect(checkRegisterForm(makeFoodPartnerForm({ postcode: '1' }))).not.toBe('')
})

// A Family form that passes every check. It has no registration number and no address.
function makeFamilyForm(changes) {
  return {
    role: 'Family',
    name: 'Lim family',
    area: 'Jelutong',
    phone: '012-000 0301',
    familyCode: 'K7QM-2XHP',
    email: 'lim@example.com',
    password: 'longenough',
    password2: 'longenough',
    ...changes,
  }
}

test('a Family code is two groups of four letters or digits with a dash between', () => {
  expect(checkFamilyCode('K7QM-2XHP')).toBe('')
  expect(checkFamilyCode('DEMO-FAM1')).toBe('')
  expect(checkFamilyCode('')).not.toBe('')
  expect(checkFamilyCode('K7QM2XHP')).not.toBe('')
  expect(checkFamilyCode('K7Q-2XHP')).not.toBe('')
  expect(checkFamilyCode('K7QM-2XHPZ')).not.toBe('')
  expect(checkFamilyCode('K7QM 2XHP')).not.toBe('')
  expect(checkFamilyCode('K7QM-2XH!')).not.toBe('')
})

test('a Family code is checked after trimming and in upper case', () => {
  expect(checkFamilyCode('  k7qm-2xhp  ')).toBe('')
})

test('Family details: name, phone and Area are needed, and there is no registration number or address', () => {
  expect(checkAccountDetails(makeFamilyForm({}))).toBe('')
  expect(checkAccountDetails(makeFamilyForm({ name: ' ' }))).toBe('Please fill in every box.')
  expect(checkAccountDetails(makeFamilyForm({ area: '' }))).toBe('Please fill in every box.')
  expect(checkAccountDetails(makeFamilyForm({ phone: '' }))).toBe('Please fill in every box.')
  expect(checkAccountDetails(makeFamilyForm({ phone: '123' }))).toBe(checkPhone('123'))
})

test('Family details do not include the Family code, which cannot be changed on Profile', () => {
  expect(checkAccountDetails(makeFamilyForm({ familyCode: '' }))).toBe('')
})

test('Register form: a complete Family form passes', () => {
  expect(checkRegisterForm(makeFamilyForm({}))).toBe('')
})

test('Register form: a Family needs the Family code, and it must have the right shape', () => {
  expect(checkRegisterForm(makeFamilyForm({ familyCode: '' }))).toBe('Please fill in every box.')
  expect(checkRegisterForm(makeFamilyForm({ familyCode: 'nope' }))).toBe(checkFamilyCode('nope'))
})

test('Register form: a Family still needs a good email, phone and password', () => {
  expect(checkRegisterForm(makeFamilyForm({ email: '' }))).not.toBe('')
  expect(checkRegisterForm(makeFamilyForm({ email: 'nope' }))).toBe(checkEmail('nope'))
  expect(checkRegisterForm(makeFamilyForm({ phone: '1' }))).toBe(checkPhone('1'))
  expect(checkRegisterForm(makeFamilyForm({ password2: 'different1' }))).not.toBe('')
})

// ---- Register and Profile: who sees contact details ----

test('the address lists the unit, street, Area, postcode, state and country, and skips an empty unit', () => {
  const withUnit = { unit: '12A', street: 'Jalan Burma', area: 'George Town', postcode: '10050', state: 'Penang', country: 'Malaysia' }
  const noUnit = { unit: '', street: 'Jalan Burma', area: 'George Town', postcode: '10050', state: 'Penang', country: 'Malaysia' }
  expect(getAddressText(withUnit)).toBe('12A, Jalan Burma, George Town, 10050, Penang, Malaysia')
  expect(getAddressText(noUnit)).toBe('Jalan Burma, George Town, 10050, Penang, Malaysia')
})

test('a Food Partner needs a state and a country', () => {
  expect(checkAccountDetails(makeFoodPartnerForm({ state: '' }))).not.toBe('')
  expect(checkAccountDetails(makeFoodPartnerForm({ country: ' ' }))).not.toBe('')
})

test('a Receiver sees the Food Partner contact only for their own Approved Claim on the listing', () => {
  const listing = makeListing({ claimId: 'C1' })
  const approved = makeClaim({ status: 'Approved' })
  expect(canSeeFoodPartnerContact(listing, approved, 'r1')).toBe(true)
})

test('a Receiver does not see the Food Partner contact before the Claim is Approved', () => {
  const listing = makeListing({ claimId: 'C1' })
  expect(canSeeFoodPartnerContact(listing, makeClaim({}), 'r1')).toBe(false)
  expect(canSeeFoodPartnerContact(listing, makeClaim({ status: 'Rejected' }), 'r1')).toBe(false)
  expect(canSeeFoodPartnerContact(listing, makeClaim({ status: 'Cancelled' }), 'r1')).toBe(false)
  expect(canSeeFoodPartnerContact(listing, makeClaim({ createdAt: minutesAgo(31) }), 'r1')).toBe(false)
})

test('another Receiver, or a missing Claim, or an old Claim gives no Food Partner contact', () => {
  const listing = makeListing({ claimId: 'C1' })
  const approved = makeClaim({ status: 'Approved' })
  expect(canSeeFoodPartnerContact(listing, approved, 'r2')).toBe(false)
  expect(canSeeFoodPartnerContact(listing, undefined, 'r1')).toBe(false)
  // the listing has moved on to a newer Claim, so this one is not the current Claim
  const newerListing = makeListing({ claimId: 'C2' })
  expect(canSeeFoodPartnerContact(newerListing, approved, 'r1')).toBe(false)
})

// The Accounts that claimed: a Receiver and a Family
const receiverAccount = { id: 'r1', role: 'Receiver' }
const familyAccount = { id: 'f1', role: 'Family' }

test('a Food Partner sees a Receiver phone as soon as the Claim is made, Pending approval or Approved', () => {
  const listing = makeListing({ claimId: 'C1' })
  expect(canSeeReceiverPhone(listing, makeClaim({}), 'fp1', receiverAccount)).toBe(true)
  expect(canSeeReceiverPhone(listing, makeClaim({ status: 'Approved' }), 'fp1', receiverAccount)).toBe(true)
})

test('a Food Partner sees a Family phone only once the Claim is Approved', () => {
  const listing = makeListing({ claimId: 'C1' })
  expect(canSeeReceiverPhone(listing, makeClaim({}), 'fp1', familyAccount)).toBe(false)
  expect(canSeeReceiverPhone(listing, makeClaim({ status: 'Approved' }), 'fp1', familyAccount)).toBe(true)
})

test('a Food Partner sees no claimant phone once the Claim has ended', () => {
  const listing = makeListing({ claimId: 'C1' })
  const ended = [{ status: 'Rejected' }, { status: 'Cancelled' }, { createdAt: minutesAgo(31) }]
  ended.forEach((changes) => {
    expect(canSeeReceiverPhone(listing, makeClaim(changes), 'fp1', receiverAccount)).toBe(false)
    expect(canSeeReceiverPhone(listing, makeClaim(changes), 'fp1', familyAccount)).toBe(false)
  })
})

test('only the Food Partner who owns the listing sees the claimant phone', () => {
  const listing = makeListing({ claimId: 'C1' })
  const approved = makeClaim({ status: 'Approved' })
  expect(canSeeReceiverPhone(listing, approved, 'fp2', receiverAccount)).toBe(false)
  expect(canSeeReceiverPhone(listing, approved, 'r1', receiverAccount)).toBe(false)
  expect(canSeeReceiverPhone(listing, approved, 'f1', familyAccount)).toBe(false)
  expect(canSeeReceiverPhone(listing, undefined, 'fp1', receiverAccount)).toBe(false)
})

test('a claimant of an unknown role is treated like a Family: the phone waits for Approval', () => {
  const listing = makeListing({ claimId: 'C1' })
  const unknown = { id: 'x', role: '' }
  expect(canSeeReceiverPhone(listing, makeClaim({}), 'fp1', unknown)).toBe(false)
  expect(canSeeReceiverPhone(listing, makeClaim({ status: 'Approved' }), 'fp1', unknown)).toBe(true)
})

// ---- Handover ----

// An inspection with all three boxes ticked. Each test changes only the part under test.
function makeInspection(changes) {
  return { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '', ...changes }
}

// An Approved Claim with a saved inspection and a Handover code
function makeApprovedClaim(changes) {
  return makeClaim({
    status: 'Approved',
    decidedAt: minutesAgo(30),
    handoverCode: 'K7M2QX',
    inspection: makeInspection({}),
    ...changes,
  })
}

test('a Handed over Claim has the status Handed over and is not active', () => {
  const listing = makeListing({})
  const claim = makeClaim({ status: 'Handed over', handedOverAt: minutesAgo(5) })
  expect(getClaimStatus(claim, listing)).toBe('Handed over')
  expect(isActiveClaim(claim, listing)).toBe(false)
})

test('a listing with a Handed over Claim is Handed over, also after it expired', () => {
  const claim = makeClaim({ status: 'Handed over' })
  expect(getListingStatus(makeListing({ claimId: 'C1' }), claim)).toBe('Handed over')
  expect(getListingStatus(makeListing({ claimId: 'C1', pickupBy: hoursFromNow(-3) }), claim)).toBe('Handed over')
})

test('a Handed over Claim does not count towards the Claim cap and its listing cannot be claimed again', () => {
  const listing = makeListing({ claimId: 'C1' })
  const claim = makeClaim({ status: 'Handed over' })
  expect(getClaimBlockReason(listing, 'r2', [claim], [listing], 3)).toBe('This listing has already been handed over.')
  const others = makeActiveClaims('r1', 2)
  const free = makeListing({ id: 'T2' })
  const claims = others.claims.concat(claim)
  const listings = others.listings.concat(listing, free)
  expect(getClaimBlockReason(free, 'r1', claims, listings, 3)).toBe('')
})

test('nobody can cancel a Handed over Claim, so there is no No-show', () => {
  const listing = makeListing({ pickupBy: hoursFromNow(-1) })
  const claim = makeClaim({ status: 'Handed over', decidedAt: minutesAgo(1) })
  expect(canClaimantCancel(claim, listing)).toBe(false)
  expect(canFoodPartnerCancel(claim, listing)).toBe(false)
})

test('outcome cards: a Handed over Claim gives no card to either side', () => {
  const listing = makeListing({})
  const claim = makeClaim({ status: 'Handed over', decidedAt: minutesAgo(5), handedOverAt: minutesAgo(1) })
  expect(getOutcomeCards([claim], [listing], 'r1')).toEqual([])
  expect(getOutcomeCards([claim], [listing], 'fp1')).toEqual([])
})

test('a Handover code has 6 characters, all from the allowed set', () => {
  // a pretend random function that counts up, so every character gets tried
  let next = 0
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = makeHandoverCode(() => next++)
    expect(code).toHaveLength(HANDOVER_CODE_LENGTH)
    for (const character of code) {
      expect(HANDOVER_CODE_CHARACTERS).toContain(character)
    }
  }
  expect(HANDOVER_CODE_CHARACTERS).not.toMatch(/[O01IL]/)
  expect(makeHandoverCode(() => 0)).toBe('AAAAAA')
})

test('an inspection with all three boxes ticked is Passed and needs no note', () => {
  expect(getInspectionResult(makeInspection({}))).toBe('Passed')
  expect(checkInspection(makeInspection({}))).toBe('')
  expect(checkInspection(makeInspection({ note: 'All fresh' }))).toBe('')
})

test('an inspection with an unticked box is Passed with concerns and needs a 5 to 200 character note', () => {
  const concern = makeInspection({ looksNormal: false })
  expect(getInspectionResult(concern)).toBe('Passed with concerns')
  expect(checkInspection(concern)).not.toBe('')
  expect(checkInspection({ ...concern, note: '  hi  ' })).not.toBe('')
  expect(checkInspection({ ...concern, note: 'Smells sour' })).toBe('')
  expect(checkInspection({ ...concern, note: 'x'.repeat(200) })).toBe('')
  expect(checkInspection({ ...concern, note: 'x'.repeat(201) })).not.toBe('')
  expect(getInspectionResult(makeInspection({ packagingIntact: false }))).toBe('Passed with concerns')
  expect(getInspectionResult(makeInspection({ withinExpiry: false }))).toBe('Passed with concerns')
})

test('an edited inspection is not the same as the saved one', () => {
  const saved = makeInspection({ note: 'Fine' })
  expect(isSameInspection(makeInspection({ note: ' Fine ' }), saved)).toBe(true)
  expect(isSameInspection(makeInspection({ note: 'Fine', looksNormal: false }), saved)).toBe(false)
  expect(isSameInspection(makeInspection({ note: 'Fine!' }), saved)).toBe(false)
})

test('a Handover is allowed after the pickup-by time, but not after the end of the expiry date', () => {
  const claim = makeApprovedClaim({})
  expect(canHandOver(claim, makeListing({}))).toBe(true)
  // the pickup-by time passed, the expiry date is still today
  expect(canHandOver(claim, makeListing({ pickupBy: hoursFromNow(-0.5), expiryDate: daysFromNow(0) }))).toBe(true)
  // the expiry date was yesterday
  expect(canHandOver(claim, makeListing({ pickupBy: hoursFromNow(-30), expiryDate: daysFromNow(-1) }))).toBe(false)
})

test('a Handover is allowed only for an Approved Claim', () => {
  const listing = makeListing({})
  expect(canHandOver(makeApprovedClaim({ status: 'Cancelled' }), listing)).toBe(false)
  expect(canHandOver(makeApprovedClaim({ status: 'Handed over' }), listing)).toBe(false)
  expect(canHandOver(makeApprovedClaim({ status: 'Rejected' }), listing)).toBe(false)
  expect(canHandOver(makeApprovedClaim({ status: 'Pending approval' }), listing)).toBe(false)
})

test('a Handover code finds the Food Partner own Approved Claim, ignoring case and spaces', () => {
  const listing = makeListing({ claimId: 'C1' })
  const claim = makeApprovedClaim({})
  const found = findHandoverClaim(' k7m 2qx ', 'fp1', [claim], [listing])
  expect(found.message).toBe('')
  expect(found.claim.id).toBe('C1')
  expect(found.listing.id).toBe('T1')
})

test('a Handover code gives a clear message for each kind of own Claim', () => {
  const listing = makeListing({ claimId: 'C1' })
  const look = (claim, theListing) => findHandoverClaim('K7M2QX', 'fp1', [claim], [theListing])
  expect(look(makeApprovedClaim({ status: 'Handed over' }), listing).message).toBe('Already handed over')
  expect(look(makeApprovedClaim({ status: 'Cancelled' }), listing).message).toBe('This Claim was cancelled')
  const expired = makeListing({ claimId: 'C1', pickupBy: hoursFromNow(-30), expiryDate: daysFromNow(-1) })
  expect(look(makeApprovedClaim({}), expired).message).toBe('The food is past its expiry date')
  expect(look(makeApprovedClaim({}), expired).claim).toBe(null)
})

test('any other Handover code gives the general message, also for another Food Partner Claim', () => {
  const general = "This code doesn't match any of your Approved Claims"
  const listing = makeListing({ claimId: 'C1' })
  const claim = makeApprovedClaim({})
  // a code nobody has, and an empty code
  expect(findHandoverClaim('ZZZZZZ', 'fp1', [claim], [listing]).message).toBe(general)
  expect(findHandoverClaim('', 'fp1', [claim], [listing]).message).toBe(general)
  // another Food Partner's Claim, whatever its status
  expect(findHandoverClaim('K7M2QX', 'fp2', [claim], [listing]).message).toBe(general)
  const otherHandedOver = makeApprovedClaim({ status: 'Handed over' })
  expect(findHandoverClaim('K7M2QX', 'fp2', [otherHandedOver], [listing]).message).toBe(general)
  // own Claims that were never Approved
  expect(findHandoverClaim('K7M2QX', 'fp1', [makeApprovedClaim({ status: 'Rejected' })], [listing]).message).toBe(general)
  expect(findHandoverClaim('K7M2QX', 'fp1', [makeApprovedClaim({ status: 'Pending approval' })], [listing]).message).toBe(general)
  const timedOut = makeApprovedClaim({ status: 'Pending approval', createdAt: minutesAgo(90) })
  expect(findHandoverClaim('K7M2QX', 'fp1', [timedOut], [listing]).message).toBe(general)
})

// ---- Reliability score ----

// A Claim of one Receiver, for the Reliability score tests
function makeScoreClaim(changes) {
  return makeClaim({ id: 'S' + Math.random(), ...changes })
}

// A Claim that was cancelled by the Food Partner with this Cancel reason
function makeCancelledClaim(reason, changes) {
  return makeScoreClaim({ status: 'Cancelled', cancelledById: 'fp1', cancelReason: reason, ...changes })
}

// Some Handed over Claims of one Receiver
function makeHandedOverClaims(count, changes) {
  const claims = []
  for (let i = 0; i < count; i++) {
    claims.push(makeScoreClaim({ status: 'Handed over', ...changes }))
  }
  return claims
}

// The score text of one Account for a list of Claims
function getScoreText(accountId, claims) {
  return getReliabilityText(getReliabilityCounts(accountId, claims))
}

test('an Account without counted Claims is new', () => {
  expect(getScoreText('r1', [])).toBe('New, no history yet')
  // a Rejected Claim does not count
  expect(getScoreText('r1', [makeScoreClaim({ status: 'Rejected' })])).toBe('New, no history yet')
})

test('the Reliability score drops after a No-show', () => {
  const claims = makeHandedOverClaims(3, {})
  expect(getScoreText('r1', claims)).toBe('100% (3 of 3 Handed over)')
  claims.push(makeCancelledClaim('Receiver did not show up'))
  expect(getScoreText('r1', claims)).toBe('75% (3 of 4 Handed over)')
})

test('a Late cancellation counts as a miss', () => {
  const claims = makeHandedOverClaims(1, {})
  claims.push(makeCancelledClaim('Receiver asked to cancel'))
  expect(getReliabilityCounts('r1', claims).lateCancellations).toBe(1)
  expect(getScoreText('r1', claims)).toBe('50% (1 of 2 Handed over)')
})

test('other cancels do not count', () => {
  const claims = makeHandedOverClaims(1, {})
  // the Food Partner cancelled for another reason
  claims.push(makeCancelledClaim('Food is no longer available'))
  claims.push(makeCancelledClaim('Other', { cancelNote: 'The shop closed early' }))
  // cancelled while Pending approval: no Cancel reason
  claims.push(makeScoreClaim({ status: 'Cancelled', cancelledById: 'r1' }))
  // the claimant's own cancel within its 5 minutes
  claims.push(makeScoreClaim({ status: 'Cancelled', cancelledById: 'r1', cancelReason: 'No longer needed' }))
  expect(getScoreText('r1', claims)).toBe('100% (1 of 1 Handed over)')
})

test('Rejected, Timed out, Pending approval and Approved Claims do not count', () => {
  const claims = makeHandedOverClaims(1, {})
  claims.push(makeScoreClaim({ status: 'Rejected' }))
  claims.push(makeScoreClaim({ status: 'Pending approval', createdAt: minutesAgo(90) }))
  claims.push(makeScoreClaim({ status: 'Pending approval' }))
  claims.push(makeScoreClaim({ status: 'Approved' }))
  expect(getScoreText('r1', claims)).toBe('100% (1 of 1 Handed over)')
})

test('only the given Account Claims are counted', () => {
  const claims = makeHandedOverClaims(2, {})
  claims.push(...makeHandedOverClaims(5, { receiverId: 'r2' }))
  claims.push(makeCancelledClaim('Receiver did not show up', { receiverId: 'r2' }))
  expect(getScoreText('r1', claims)).toBe('100% (2 of 2 Handed over)')
  expect(getScoreText('r2', claims)).toBe('83% (5 of 6 Handed over)')
  expect(getScoreText('f1', claims)).toBe('New, no history yet')
})

test('Late pickups are counted apart and do not change the percentage', () => {
  const claims = makeHandedOverClaims(3, {})
  claims.push(makeCancelledClaim('Receiver did not show up'))
  expect(getScoreText('r1', claims)).toBe('75% (3 of 4 Handed over)')

  claims[0].latePickup = true
  expect(getScoreText('r1', claims)).toBe('75% (3 of 4 Handed over) \u00b7 1 late pickup')

  claims[1].latePickup = true
  expect(getScoreText('r1', claims)).toBe('75% (3 of 4 Handed over) \u00b7 2 late pickups')
  expect(getReliabilityCounts('r1', claims).latePickups).toBe(2)
})

test('the percentage is rounded to a whole number', () => {
  const claims = makeHandedOverClaims(2, {})
  claims.push(makeCancelledClaim('Receiver did not show up'))
  expect(getScoreText('r1', claims)).toBe('67% (2 of 3 Handed over)')
})

test('"Picked up late" is offered only after the pickup-by time', () => {
  expect(canMarkLatePickup(makeListing({ pickupBy: hoursFromNow(2) }))).toBe(false)
  expect(canMarkLatePickup(makeListing({ pickupBy: hoursFromNow(-0.5) }))).toBe(true)
})

// ---- Impact dashboard and certificate ----

// A Handover record of one Food Partner. Its id is the id of its Claim.
function makeRecord(id, changes) {
  return {
    id: id,
    foodPartnerId: 'fp1',
    itemName: 'Wholemeal bread',
    foodCategory: 'Bread and pastries',
    estimatedWeightKg: 2,
    receiverId: 'r1',
    receiverName: 'Pulau Harapan Food Bank',
    receiverRole: 'Receiver',
    handedOverAt: minutesAgo(60),
    inspectionResult: 'Passed',
    latePickup: false,
    ...changes,
  }
}

// The Handed over Claims that go with some records
function makeHandedOverClaimsFor(records) {
  return records.map((record) => makeClaim({ id: record.id, status: 'Handed over' }))
}

// Counted records for one Food Partner, as the dashboard works them out
function getCounted(records, foodPartnerId) {
  return getCountedHandovers(foodPartnerId, records, makeHandedOverClaimsFor(records))
}

test('the dashboard totals match the Handover log', () => {
  const records = [
    makeRecord('H1', { estimatedWeightKg: 4.8 }),
    makeRecord('H2', { estimatedWeightKg: 2.4, inspectionResult: 'Passed with concerns' }),
    makeRecord('H3', { estimatedWeightKg: 3.1, latePickup: true }),
  ]
  const counted = getCounted(records, 'fp1')
  const totals = getImpactTotals(counted)
  let logKg = 0
  counted.forEach((record) => {
    logKg = logKg + record.estimatedWeightKg
  })
  expect(totals.handovers).toBe(counted.length)
  expect(totals.kg).toBeCloseTo(logKg, 5)
  expect(totals.co2e).toBeCloseTo(logKg * CO2E_PER_KG, 5)
  expect(formatKg(totals.kg)).toBe('10.3')
})

test('only the given Food Partner records count', () => {
  const records = [makeRecord('H1', {}), makeRecord('H2', { foodPartnerId: 'fp2' })]
  expect(getCounted(records, 'fp1').length).toBe(1)
  expect(getCounted(records, 'fp3').length).toBe(0)
})

test('a record whose Claim is missing or not Handed over is left out', () => {
  const records = [makeRecord('H1', {}), makeRecord('H2', {}), makeRecord('H3', {})]
  const claims = [makeClaim({ id: 'H1', status: 'Handed over' }), makeClaim({ id: 'H2', status: 'Approved' })]
  const counted = getCountedHandovers('fp1', records, claims)
  expect(counted.map((record) => record.id)).toEqual(['H1'])
})

test('a record with no weight counts as 0 kg', () => {
  const records = [makeRecord('H1', { estimatedWeightKg: undefined }), makeRecord('H2', { estimatedWeightKg: 3 })]
  const totals = getImpactTotals(getCounted(records, 'fp1'))
  expect(totals.kg).toBe(3)
  expect(totals.handovers).toBe(2)
})

test('Passed with concerns and Late pickup records count', () => {
  const records = [
    makeRecord('H1', { inspectionResult: 'Passed with concerns' }),
    makeRecord('H2', { latePickup: true }),
  ]
  expect(getImpactTotals(getCounted(records, 'fp1')).handovers).toBe(2)
})

test('a record from last month counts only in all time', () => {
  expect(isInPeriod(new Date(2026, 9, 1, 0, 5).toISOString(), '2026-10')).toBe(true)
  expect(isInPeriod(new Date(2026, 8, 30, 23, 55).toISOString(), '2026-10')).toBe(false)
  // the same month of another year is not this month
  expect(isInPeriod(new Date(2025, 9, 15).toISOString(), '2026-10')).toBe(false)
  expect(isInPeriod(new Date(2025, 9, 15).toISOString(), 'all')).toBe(true)

  const records = [
    makeRecord('H1', { estimatedWeightKg: 2, handedOverAt: new Date(2026, 9, 20).toISOString() }),
    makeRecord('H2', { estimatedWeightKg: 5, handedOverAt: new Date(2026, 8, 20).toISOString() }),
  ]
  const thisMonth = records.filter((record) => isInPeriod(record.handedOverAt, '2026-10'))
  expect(getImpactTotals(thisMonth).kg).toBe(2)
  expect(getImpactTotals(records).kg).toBe(7)
})

test('the month filter lists All time and each month from the first Handover, newest first', () => {
  const now = new Date(2026, 9, 28)
  const records = [
    makeRecord('H1', { handedOverAt: new Date(2026, 7, 5).toISOString() }),
    makeRecord('H2', { handedOverAt: new Date(2026, 9, 2).toISOString() }),
  ]
  expect(getMonthOptions(records, now)).toEqual([
    { value: 'all', label: 'All time' },
    { value: '2026-10', label: 'October 2026' },
    { value: '2026-09', label: 'September 2026' },
    { value: '2026-08', label: 'August 2026' },
  ])
  // no Handovers: only the current month
  expect(getMonthOptions([], now)).toEqual([
    { value: 'all', label: 'All time' },
    { value: '2026-10', label: 'October 2026' },
  ])
  // over a year change
  const oldRecords = [makeRecord('H3', { handedOverAt: new Date(2025, 11, 20).toISOString() })]
  const options = getMonthOptions(oldRecords, new Date(2026, 1, 3))
  expect(options.map((option) => option.value)).toEqual(['all', '2026-02', '2026-01', '2025-12'])
})

test('the chart has the last 6 months, oldest first, and the current month last', () => {
  const now = new Date(2026, 9, 28)
  const records = [
    makeRecord('H1', { estimatedWeightKg: 2.5, handedOverAt: new Date(2026, 9, 20).toISOString() }),
    makeRecord('H2', { estimatedWeightKg: 1.5, handedOverAt: new Date(2026, 9, 3).toISOString() }),
    makeRecord('H3', { estimatedWeightKg: 4, handedOverAt: new Date(2026, 8, 20).toISOString() }),
    // too old for the chart
    makeRecord('H4', { estimatedWeightKg: 9, handedOverAt: new Date(2026, 3, 20).toISOString() }),
  ]
  const months = getMonthlyKg(records, now, 6)
  expect(months.map((month) => month.label)).toEqual(['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'])
  expect(months.map((month) => month.kg)).toEqual([0, 0, 0, 0, 4, 4])
  expect(months.map((month) => month.key)).toEqual(['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'])
  // across a year change
  const early = getMonthlyKg([], new Date(2026, 1, 3), 6)
  expect(early.map((month) => month.label)).toEqual(['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'])
})

test('Receivers served counts each Receiver and Family once', () => {
  const records = [
    makeRecord('H1', { receiverId: 'r1' }),
    makeRecord('H2', { receiverId: 'r1' }),
    makeRecord('H3', { receiverId: 'f1', receiverRole: 'Family' }),
  ]
  expect(getReceiversServed(records)).toBe(2)
  expect(getReceiversServed([])).toBe(0)
})

test('No-shows are the Food Partner own Claims cancelled with the No-show reason', () => {
  const listings = [
    makeListing({ id: 'N1', foodPartnerId: 'fp1' }),
    makeListing({ id: 'N2', foodPartnerId: 'fp2' }),
  ]
  const claims = [
    makeClaim({ id: 'A', listingId: 'N1', status: 'Cancelled', cancelReason: 'Receiver did not show up' }),
    makeClaim({ id: 'B', listingId: 'N1', status: 'Cancelled', cancelReason: 'Receiver asked to cancel' }),
    makeClaim({ id: 'C', listingId: 'N1', status: 'Handed over' }),
    makeClaim({ id: 'D', listingId: 'N2', status: 'Cancelled', cancelReason: 'Receiver did not show up' }),
    makeClaim({ id: 'E', listingId: 'missing', status: 'Cancelled', cancelReason: 'Receiver did not show up' }),
  ]
  expect(getNoShowClaims('fp1', claims, listings).map((claim) => claim.id)).toEqual(['A'])
  expect(getNoShowClaims('fp3', claims, listings)).toEqual([])
})

test('the Partner badge changes at 10, 50 and 200 kg', () => {
  expect(getPartnerBadge(0)).toBe('')
  expect(getPartnerBadge(9.9)).toBe('')
  expect(getPartnerBadge(10)).toBe('Bronze')
  expect(getPartnerBadge(49.9)).toBe('Bronze')
  expect(getPartnerBadge(50)).toBe('Silver')
  expect(getPartnerBadge(199.9)).toBe('Silver')
  expect(getPartnerBadge(200)).toBe('Gold')
})

test('the next badge text says how far the next level is', () => {
  expect(getNextBadgeText(0)).toBe('10.0 kg to Bronze')
  expect(getNextBadgeText(9.9)).toBe('0.1 kg to Bronze')
  expect(getNextBadgeText(32)).toBe('18.0 kg to Silver')
  expect(getNextBadgeText(50)).toBe('150.0 kg to Gold')
  expect(getNextBadgeText(200)).toBe('')
  expect(getNextBadgeText(350)).toBe('')
})

test('kg and CO2e are shown with 1 decimal', () => {
  expect(formatKg(32)).toBe('32.0')
  expect(formatKg(2.46)).toBe('2.5')
  expect(formatCo2e(80)).toBe('80.0')
  // the US EPA WARM factor: 19.4 kg of food is about 11.5 kg CO2e
  expect(formatCo2e(19.4 * CO2E_PER_KG)).toBe('11.5')
  expect(formatCo2e(0.5 * CO2E_PER_KG)).toBe('0.3')
})

test('the shared-with line counts organisations and Families', () => {
  const org1 = makeRecord('H1', { receiverId: 'r1' })
  const org2 = makeRecord('H2', { receiverId: 'r2', receiverName: 'Seri Damai Shelter' })
  const family1 = makeRecord('H3', { receiverId: 'f1', receiverRole: 'Family', receiverName: 'Lim family' })
  const family2 = makeRecord('H4', { receiverId: 'f2', receiverRole: 'Family', receiverName: 'Tan family' })
  expect(getSharedWithText([org1, org2, family1, family2])).toBe('2 organisations and 2 Families')
  // the same Receiver twice is counted once
  expect(getSharedWithText([org1, org1, family1, family1])).toBe('1 organisation and 1 Family')
  // a part that is 0 is left out
  expect(getSharedWithText([org1, org2])).toBe('2 organisations')
  expect(getSharedWithText([family1])).toBe('1 Family')
  expect(getSharedWithText([family1, family2])).toBe('2 Families')
})

test('Families are numbered by first Handover and Receivers keep their names', () => {
  const records = [
    // out of order on purpose: the rows are sorted oldest first
    makeRecord('H3', { receiverId: 'f2', receiverRole: 'Family', receiverName: 'Tan family', handedOverAt: minutesAgo(100) }),
    makeRecord('H1', { receiverId: 'f1', receiverRole: 'Family', receiverName: 'Lim family', handedOverAt: minutesAgo(500) }),
    makeRecord('H2', { receiverId: 'r1', handedOverAt: minutesAgo(300) }),
    makeRecord('H4', { receiverId: 'f1', receiverRole: 'Family', receiverName: 'Lim family', handedOverAt: minutesAgo(50) }),
  ]
  const rows = getCertificateRows(records)
  expect(rows.map((row) => row.receiver)).toEqual(['Family A', 'Pulau Harapan Food Bank', 'Family B', 'Family A'])
  expect(rows[0].kg).toBe('2.0')
  expect(rows[0].category).toBe('Bread and pastries')
})

test('the certificate number has the Food Partner id and the issue date', () => {
  expect(getCertificateNumber('7f3k2a9xyz', new Date(2026, 9, 28))).toBe('MH-7F3K2A-20261028')
  expect(getCertificateNumber('abc', new Date(2026, 0, 5))).toBe('MH-ABC-20260105')
})

test('the certificate rows are split into pages of at most 18', () => {
  const rows = []
  for (let i = 0; i < 40; i++) {
    rows.push({ item: 'Row ' + i })
  }
  expect(ROWS_PER_PAGE).toBe(18)
  expect(splitIntoPages(rows.slice(0, 1), ROWS_PER_PAGE).length).toBe(1)
  expect(splitIntoPages(rows.slice(0, 18), ROWS_PER_PAGE).map((page) => page.length)).toEqual([18])
  expect(splitIntoPages(rows.slice(0, 19), ROWS_PER_PAGE).map((page) => page.length)).toEqual([18, 1])
  expect(splitIntoPages(rows, ROWS_PER_PAGE).map((page) => page.length)).toEqual([18, 18, 4])
  // the order is kept
  expect(splitIntoPages(rows, ROWS_PER_PAGE)[1][0].item).toBe('Row 18')
})

test('the Estimated weight must be more than 0 and at most 500', () => {
  expect(checkEstimatedWeight('0')).not.toBe('')
  expect(checkEstimatedWeight('-2')).not.toBe('')
  expect(checkEstimatedWeight('')).not.toBe('')
  expect(checkEstimatedWeight('   ')).not.toBe('')
  expect(checkEstimatedWeight('abc')).not.toBe('')
  expect(checkEstimatedWeight('500.1')).not.toBe('')
  expect(checkEstimatedWeight('0.04')).not.toBe('')
  expect(checkEstimatedWeight('0.1')).toBe('')
  expect(checkEstimatedWeight('2.5')).toBe('')
  expect(checkEstimatedWeight('500')).toBe('')
  expect(checkEstimatedWeight('0')).toBe('Please enter the estimated weight in kg (from 0.1 to 500).')
})

test('shortenText leaves short text alone and cuts long text with …', () => {
  expect(shortenText('Wholemeal bread', 20)).toBe('Wholemeal bread')
  expect(shortenText('12345678901234567890', 20)).toBe('12345678901234567890')
  expect(shortenText('Nasi lemak packs with a long name', 20)).toBe('Nasi lemak packs wi…')
  expect(shortenText('Nasi lemak packs with a long name', 20).length).toBe(20)
})

test('Family letters run A to Z, then AA, AB', () => {
  expect(getFamilyLetter(1)).toBe('A')
  expect(getFamilyLetter(2)).toBe('B')
  expect(getFamilyLetter(26)).toBe('Z')
  expect(getFamilyLetter(27)).toBe('AA')
  expect(getFamilyLetter(28)).toBe('AB')
  expect(getFamilyLetter(52)).toBe('AZ')
  expect(getFamilyLetter(53)).toBe('BA')
})

// ---- Barcode autofill ----

// Products copied from real Open Food Facts answers (fetched 29 Oct 2026), with only the asked-for fields
const munchys = {
  product_name: 'Oat krunch strawberry& blackct',
  product_name_en: 'Oat krunch strawberry& blackct',
  brands: "munchy's",
  quantity: '390g',
  product_quantity: '390',
  allergens_tags: ['en:gluten', 'en:milk', 'en:nuts'],
  traces_tags: [],
  categories_tags: ['en:snacks', 'en:sweet-snacks', 'en:biscuits-and-cakes', 'en:biscuits-and-crackers', 'en:biscuits'],
  ingredients_text: 'oat flake,wheat flour, vegetable fat,(palm oil) ,sugar, glucose, syrup,strawberry,milk  powder,hazelnut',
  ingredients_text_en: 'oat flake,wheat flour, vegetable fat,(palm oil) ,sugar, glucose, syrup,strawberry,milk  powder,hazelnut',
  image_front_url: 'https://images.openfoodfacts.org/images/products/955/643/988/5158/front_en.15.400.jpg',
}

const gardenia = {
  product_name: 'Breakthru Roti Gandum Penuh',
  product_name_en: 'Breakthru Roti Gandum Penuh',
  brands: 'Gardenia',
  quantity: '400 g',
  product_quantity: 400,
  allergens_tags: ['en:gluten', 'en:milk', 'en:Palm'],
  traces_tags: [
    'en:Contains Soy and Milk.',
    'en:Manufactured on equipment that processes products containing traces of sesame.',
  ],
  categories_tags: [
    'en:plant-based-foods-and-beverages',
    'en:plant-based-foods',
    'en:cereals-and-potatoes',
    'en:cereals-and-their-products',
    'en:breads',
  ],
  ingredients_text: '100% High Protein Whole _Wheat_ Flour, Filtered Water, _Wheat_ Protein, _Milk_ and _Milk_ Derivatives, Salt, Malt Extract (_Barley_).',
  image_front_url: 'https://images.openfoodfacts.org/images/products/955/623/111/1134/front_en.25.400.jpg',
}

const ayam = {
  product_name: 'Nouilles instantanées crevette',
  product_name_en: 'Nouilles instantanées crevette',
  brands: 'Ayam',
  allergens_tags: ['en:crustaceans', 'en:gluten', 'en:soybeans'],
  traces_tags: [],
  categories_tags: [
    'en:plant-based-foods-and-beverages',
    'en:plant-based-foods',
    'en:dried-products',
    'en:pastas',
    'en:dried-products-to-be-rehydrated',
    'en:noodles',
    'en:instant-noodles',
  ],
  ingredients_text: 'Sel, sucre, amidon de tapioca, extrait de levure, sauce soja en poudre (graines de soja, sel, blé, maltodextrines)',
  image_front_url: 'https://images.openfoodfacts.org/images/products/955/604/113/1810/front_en.5.400.jpg',
}

const maggi = {
  product_name: 'BIG curry flavour',
  product_name_en: 'BIG curry flavour',
  brands: 'Maggi',
  quantity: '95g',
  product_quantity: 95,
  allergens_tags: ['en:gluten'],
  traces_tags: [],
  categories_tags: ['en:plant-based-foods-and-beverages', 'en:dried-products', 'en:noodles', 'en:instant-noodles'],
  ingredients_text_en: 'Wheat Flour, Palm Oil, Salt, Stabilizers, Guar Gum, Sugar, Garlic, Coriander, Spices, Flavourings',
}

const julies = {
  product_name: 'Love Letters Chocolate',
  product_name_en: 'Love Letters Chocolate',
  brands: "Julie's",
  quantity: '705g, 15 serving per container',
  product_quantity: '705',
  allergens_tags: ['en:eggs', 'en:gluten', 'en:milk', 'en:soybeans'],
  traces_tags: [],
  categories_tags: ['en:Chocolate Cream Wafer Rolls'],
  ingredients_text_en: 'Sugar, Wheat Flour, Vegetable Oil (Palm Oil), Skimmed Milk Powder, Egg, Salt. A F A 7',
  image_front_url: 'https://images.openfoodfacts.org/images/products/955/612/102/2601/front_en.16.400.jpg',
}

test('getAutofill fills every field of a full product', () => {
  const fill = getAutofill(munchys)
  expect(fill.itemName).toBe("Munchy's Oat krunch strawberry& blackct")
  expect(fill.foodCategory).toBe('Snacks')
  expect(fill.ingredients).toBe(munchys.ingredients_text)
  expect(fill.allergens).toBe('gluten, milk, nuts')
  expect(fill.packGrams).toBe(390)
  expect(fill.image).toBe(munchys.image_front_url)
})

test('getAutofill puts the brand in front, unless the name already has it', () => {
  expect(getAutofill(maggi).itemName).toBe('Maggi BIG curry flavour')
  expect(getAutofill(julies).itemName).toBe("Julie's Love Letters Chocolate")
  const named = { ...maggi, product_name_en: 'Maggi BIG curry flavour' }
  expect(getAutofill(named).itemName).toBe('Maggi BIG curry flavour')
  const upper = { ...maggi, product_name_en: 'MAGGI Curry' }
  expect(getAutofill(upper).itemName).toBe('MAGGI Curry')
})

test('getAutofill uses the first brand only, and falls back to product_name', () => {
  const product = { product_name: 'Cream crackers', brands: 'Khong Guan, Other' }
  expect(getAutofill(product).itemName).toBe('Khong Guan Cream crackers')
})

test('getAutofill leaves the name empty when there is none', () => {
  expect(getAutofill({ brands: 'Maggi' }).itemName).toBe('')
})

test('getAutofill cleans messy trace tags', () => {
  const fill = getAutofill(gardenia)
  // the two messy traces are dropped: one ends in ".", the other is far too long
  expect(fill.allergens).toBe('gluten, milk, palm')
  expect(fill.foodCategory).toBe('Bread and pastries')
})

test('getAutofill adds simple trace tags as "may contain"', () => {
  const product = { allergens_tags: ['en:milk'], traces_tags: ['en:sesame-seeds', 'en:tree-nuts'] }
  expect(getAutofill(product).allergens).toBe('milk; may contain: sesame seeds, tree nuts')
  const onlyTraces = { allergens_tags: [], traces_tags: ['en:sesame'] }
  expect(getAutofill(onlyTraces).allergens).toBe('may contain: sesame')
})

test('getAutofill takes the ingredients without the underscores', () => {
  expect(getAutofill(gardenia).ingredients).toBe(
    '100% High Protein Whole Wheat Flour, Filtered Water, Wheat Protein, Milk and Milk Derivatives, Salt, Malt Extract (Barley).'
  )
})

test('getAutofill uses the other-language ingredients when there is no English text', () => {
  expect(getAutofill(ayam).ingredients.startsWith('Sel, sucre')).toBe(true)
  expect(getAutofill(ayam).allergens).toBe('crustaceans, gluten, soybeans')
  expect(getAutofill(ayam).foodCategory).toBe('Canned and dry goods')
})

test('getAutofill leaves unknown things empty and never touches halal', () => {
  const fill = getAutofill({ product_name: 'Mystery', categories_tags: ['en:something-else'] })
  expect(fill.foodCategory).toBe('')
  expect(fill.ingredients).toBe('')
  expect(fill.allergens).toBe('')
  expect(fill.packGrams).toBe(0)
  expect(fill.image).toBe('')
  expect(fill.halal).toBe(undefined)
  expect(fill.estimatedWeight).toBe(undefined)
})

test('getAutofill reads the pack size from a number or a text', () => {
  expect(getAutofill(gardenia).packGrams).toBe(400)
  expect(getAutofill(julies).packGrams).toBe(705)
  expect(getAutofill({ product_quantity: 'abc' }).packGrams).toBe(0)
})

test('getCategoryFromTags maps the tags to a Food category', () => {
  expect(getCategoryFromTags(['en:beverages'])).toBe('Drinks')
  expect(getCategoryFromTags(['en:mineral-waters'])).toBe('Drinks')
  expect(getCategoryFromTags(['en:Chocolate Cream Wafer Rolls'])).toBe('Snacks')
  expect(getCategoryFromTags(['en:cakes'])).toBe('Bread and pastries')
  expect(getCategoryFromTags(['en:instant-noodles'])).toBe('Canned and dry goods')
  expect(getCategoryFromTags(['en:something-else'])).toBe('')
  expect(getCategoryFromTags([])).toBe('')
})

test('getCategoryFromTags lets the first rule win, and skips the general "foods and beverages" tag', () => {
  // a biscuit tag and a bread tag: Snacks comes before Bread and pastries
  expect(getCategoryFromTags(['en:breads', 'en:biscuits'])).toBe('Snacks')
  expect(getCategoryFromTags(['en:plant-based-foods-and-beverages', 'en:noodles'])).toBe('Canned and dry goods')
  expect(getCategoryFromTags(['en:plant-based-foods-and-beverages'])).toBe('')
})

test('checkBarcodeNumber accepts 8 to 14 digits only', () => {
  expect(checkBarcodeNumber('9556439885158')).toBe('')
  expect(checkBarcodeNumber(' 96385074 ')).toBe('')
  expect(checkBarcodeNumber('1234567')).not.toBe('')
  expect(checkBarcodeNumber('123456789012345')).not.toBe('')
  expect(checkBarcodeNumber('95564398851ab')).not.toBe('')
  expect(checkBarcodeNumber('')).not.toBe('')
})

test('getBarcodeLookupUrl asks for the barcode and the fields', () => {
  const url = getBarcodeLookupUrl('9556439885158')
  expect(url.startsWith('https://world.openfoodfacts.org/api/v2/product/9556439885158?fields=')).toBe(true)
  expect(url).toContain('image_front_url')
})

// ---- Listing photo ----

test('getPhotoSize scales down to the longest side and never up', () => {
  expect(getPhotoSize(4000, 3000, 800)).toEqual({ width: 800, height: 600 })
  expect(getPhotoSize(3000, 4000, 800)).toEqual({ width: 600, height: 800 })
  expect(getPhotoSize(500, 400, 800)).toEqual({ width: 500, height: 400 })
  expect(getPhotoSize(800, 800, 800)).toEqual({ width: 800, height: 800 })
})

// ---- Date check ----

const nov12 = { year: 2026, month: 11, day: 12 }

test('findDates reads day-first dates with different separators', () => {
  expect(findDates('EXP 12/11/2026')).toEqual([nov12])
  expect(findDates('12.11.26')).toEqual([nov12])
  expect(findDates('12-11-2026')).toEqual([nov12])
  expect(findDates('1/2/2027')).toEqual([{ year: 2027, month: 2, day: 1 }])
})

test('findDates does not read numbers with spaces between them as a date', () => {
  expect(findDates('12 11 2026')).toEqual([])
  expect(findDates('Energy 12 3 45 kcal EXP 12/11/2026')).toEqual([nov12])
})

test('findDates reads dates with a month name', () => {
  expect(findDates('12 NOV 2026')).toEqual([nov12])
  expect(findDates('12NOV26')).toEqual([nov12])
  expect(findDates('12 Nov 26')).toEqual([nov12])
  expect(findDates('BEST BEFORE: 12 November 2026')).toEqual([nov12])
})

test('findDates reads Malay month names', () => {
  expect(findDates('12 OGO 2026')).toEqual([{ year: 2026, month: 8, day: 12 }])
  expect(findDates('3 MEI 27')).toEqual([{ year: 2027, month: 5, day: 3 }])
  expect(findDates('15 DIS 2026')).toEqual([{ year: 2026, month: 12, day: 15 }])
  expect(findDates('01 MAC 2027')).toEqual([{ year: 2027, month: 3, day: 1 }])
  expect(findDates('20 OKT 2026')).toEqual([{ year: 2026, month: 10, day: 20 }])
  expect(findDates('12 OGOS 2026')).toEqual([{ year: 2026, month: 8, day: 12 }])
})

test('findDates reads year-first dates', () => {
  expect(findDates('2026-11-12')).toEqual([nov12])
  expect(findDates('2026/11/12')).toEqual([nov12])
})

test('findDates keeps a month and year as a month', () => {
  expect(findDates('11/2026')).toEqual([{ year: 2026, month: 11, day: 0 }])
  expect(findDates('NOV 2026')).toEqual([{ year: 2026, month: 11, day: 0 }])
  expect(findDates('EXP NOV26')).toEqual([{ year: 2026, month: 11, day: 0 }])
})

test('findDates does not read one date twice', () => {
  expect(findDates('12 NOV 2026')).toHaveLength(1)
  expect(findDates('12/11/2026')).toHaveLength(1)
})

test('findDates skips impossible dates', () => {
  expect(findDates('31/02/2026')).toEqual([])
  expect(findDates('12/13/2026')).toEqual([])
  expect(findDates('30 FEB 2026')).toEqual([])
  expect(findDates('29/02/2028')).toEqual([{ year: 2028, month: 2, day: 29 }])
})

test('findDates fixes common OCR slips inside dates only', () => {
  expect(findDates('I2/11/2O26')).toEqual([nov12])
  expect(findDates('l2.ll.26')).toEqual([nov12])
  expect(findDates('12 N0V 2026')).toEqual([])
  expect(findDates('BOOK COOL LOOL')).toEqual([])
})

test('findDates returns every date found, oldest first, and nothing for plain text', () => {
  const text = 'MFG 01/05/2026\nEXP 12 NOV 2026\nLot A123'
  expect(findDates(text)).toEqual([{ year: 2026, month: 5, day: 1 }, nov12])
  expect(findDates('no dates here')).toEqual([])
  expect(findDates('')).toEqual([])
})

test('formatLabelDate shows a day or only a month', () => {
  expect(formatLabelDate(nov12)).toBe('12 Nov 2026')
  expect(formatLabelDate({ year: 2026, month: 11, day: 0 })).toBe('Nov 2026')
})

test('checkLabelDate says Unreadable when no date was found', () => {
  expect(checkLabelDate('2026-11-12', [])).toEqual({ result: 'Unreadable', date: null })
})

test('checkLabelDate says Matched when the typed date is the date read', () => {
  expect(checkLabelDate('2026-11-12', [nov12])).toEqual({ result: 'Matched', date: nov12 })
})

test('checkLabelDate says Mismatch with the date it read', () => {
  expect(checkLabelDate('2026-11-13', [nov12])).toEqual({ result: 'Mismatch', date: nov12 })
})

test('checkLabelDate counts the latest date as the expiry date', () => {
  const made = { year: 2026, month: 5, day: 1 }
  expect(checkLabelDate('2026-11-12', [made, nov12]).result).toBe('Matched')
  expect(checkLabelDate('2026-11-12', [nov12, made]).result).toBe('Matched')
  // typing the manufacture date is a mismatch
  expect(checkLabelDate('2026-05-01', [made, nov12]).result).toBe('Mismatch')
})

test('checkLabelDate for a month only needs the typed date to be in that month', () => {
  const novOnly = { year: 2026, month: 11, day: 0 }
  expect(checkLabelDate('2026-11-30', [novOnly]).result).toBe('Matched')
  expect(checkLabelDate('2026-11-01', [novOnly]).result).toBe('Matched')
  expect(checkLabelDate('2026-12-01', [novOnly])).toEqual({ result: 'Mismatch', date: novOnly })
})

test('checkLabelDate counts a month only as its last day when finding the latest', () => {
  const novOnly = { year: 2026, month: 11, day: 0 }
  const nov5 = { year: 2026, month: 11, day: 5 }
  // Nov 2026 (ends 30 Nov) is later than 5 Nov, so it is the expiry date
  expect(checkLabelDate('2026-11-28', [nov5, novOnly]).result).toBe('Matched')
})

test('getDateCheckMessage words each result', () => {
  expect(getDateCheckMessage({ result: 'Matched', date: nov12 })).toBe('✓ Matches the label.')
  expect(getDateCheckMessage({ result: 'Mismatch', date: nov12 })).toBe(
    '⚠ The label seems to say 12 Nov 2026. Please check the expiry date.'
  )
  expect(getDateCheckMessage({ result: 'Mismatch', date: { year: 2026, month: 11, day: 0 } })).toContain('say Nov 2026.')
  expect(getDateCheckMessage({ result: 'Unreadable', date: null })).toBe(
    "Couldn't read a date. Try a closer, sharper photo."
  )
})

test('getSavedDateCheck gives the value saved on the Listing', () => {
  expect(getSavedDateCheck(null, false)).toBe('Not checked')
  expect(getSavedDateCheck({ result: 'Matched', date: nov12 }, false)).toBe('Matched')
  expect(getSavedDateCheck({ result: 'Unreadable', date: null }, false)).toBe('Unreadable')
  expect(getSavedDateCheck({ result: 'Mismatch', date: nov12 }, true)).toBe('Mismatch confirmed')
})

test('isDateCheckBlocking blocks only a Mismatch that is not ticked', () => {
  const mismatch = { result: 'Mismatch', date: nov12 }
  expect(isDateCheckBlocking(mismatch, false)).toBe(true)
  expect(isDateCheckBlocking(mismatch, true)).toBe(false)
  expect(isDateCheckBlocking({ result: 'Matched', date: nov12 }, false)).toBe(false)
  expect(isDateCheckBlocking({ result: 'Unreadable', date: null }, false)).toBe(false)
  expect(isDateCheckBlocking(null, false)).toBe(false)
})

// ---- Admin, Verification, Suspension and Problem reports ----

test('only a Receiver or a Family counts as a claimant role', () => {
  expect(isClaimantRole('Receiver')).toBe(true)
  expect(isClaimantRole('Family')).toBe(true)
  expect(isClaimantRole('Food Partner')).toBe(false)
  expect(isClaimantRole('Admin')).toBe(false)
})

test('a missing verification counts as Verified and a missing suspended as not suspended', () => {
  expect(getVerification({ role: 'Receiver' })).toBe('Verified')
  expect(getVerification({ role: 'Receiver', verification: 'Waiting' })).toBe('Waiting')
  expect(isSuspended({ role: 'Receiver' })).toBe(false)
  expect(isSuspended({ role: 'Receiver', suspended: true })).toBe(true)
})

test('canClaim: a Receiver must be Verified (verify-before), an old Account without the field can claim', () => {
  expect(canClaim({ role: 'Receiver', verification: 'Verified' })).toBe(true)
  expect(canClaim({ role: 'Receiver' })).toBe(true)
  expect(canClaim({ role: 'Receiver', verification: 'Waiting' })).toBe(false)
  expect(canClaim({ role: 'Receiver', verification: 'Rejected', rejectReason: 'No such number' })).toBe(false)
})

test('canClaim: a Family can claim without Verification, a Food Partner and an Admin cannot', () => {
  expect(canClaim({ role: 'Family' })).toBe(true)
  expect(canClaim({ role: 'Food Partner', verification: 'Verified' })).toBe(false)
  expect(canClaim({ role: 'Admin' })).toBe(false)
})

test('canClaim: a Suspended Receiver or Family cannot claim', () => {
  expect(canClaim({ role: 'Receiver', verification: 'Verified', suspended: true })).toBe(false)
  expect(canClaim({ role: 'Family', suspended: true })).toBe(false)
  expect(canClaim({ role: 'Family', suspended: false })).toBe(true)
})

test('canPostListing: a Waiting Food Partner can post (verify-after), a Rejected or Suspended one cannot', () => {
  expect(canPostListing({ role: 'Food Partner' })).toBe(true)
  expect(canPostListing({ role: 'Food Partner', verification: 'Waiting' })).toBe(true)
  expect(canPostListing({ role: 'Food Partner', verification: 'Verified' })).toBe(true)
  expect(canPostListing({ role: 'Food Partner', verification: 'Rejected' })).toBe(false)
  expect(canPostListing({ role: 'Food Partner', verification: 'Verified', suspended: true })).toBe(false)
  expect(canPostListing({ role: 'Receiver', verification: 'Verified' })).toBe(false)
})

test('canCreateFamilyCode: only a Verified Receiver that is not Suspended', () => {
  expect(canCreateFamilyCode({ role: 'Receiver', verification: 'Verified' })).toBe(true)
  expect(canCreateFamilyCode({ role: 'Receiver' })).toBe(true)
  expect(canCreateFamilyCode({ role: 'Receiver', verification: 'Waiting' })).toBe(false)
  expect(canCreateFamilyCode({ role: 'Receiver', verification: 'Rejected' })).toBe(false)
  expect(canCreateFamilyCode({ role: 'Receiver', verification: 'Verified', suspended: true })).toBe(false)
  expect(canCreateFamilyCode({ role: 'Family' })).toBe(false)
  expect(canCreateFamilyCode({ role: 'Food Partner' })).toBe(false)
})

test('getVerificationMessage gives the sentence for each state', () => {
  expect(getVerificationMessage({ role: 'Receiver', verification: 'Waiting' })).toBe(
    'Your organisation is waiting for verification by MealHub.'
  )
  expect(getVerificationMessage({ role: 'Receiver', verification: 'Rejected', rejectReason: 'No such number' })).toBe(
    'Not verified: No such number. Contact BridgePlate.'
  )
  expect(getVerificationMessage({ role: 'Receiver', verification: 'Verified', suspended: true })).toBe(
    'Your account is suspended. Contact BridgePlate.'
  )
  expect(getVerificationMessage({ role: 'Receiver', verification: 'Verified' })).toBe('')
  expect(getVerificationMessage({ role: 'Receiver' })).toBe('')
  expect(getVerificationMessage({ role: 'Family' })).toBe('')
  expect(getVerificationMessage({ role: 'Family', suspended: true })).toBe('Your account is suspended. Contact BridgePlate.')
})

test('the Home notice: Waiting shows, Verified and Rejected show for 24 hours', () => {
  const now = new Date()
  expect(getHomeNotice({ role: 'Receiver', verification: 'Waiting' }, now)).toBe('Your organisation is waiting for verification.')
  expect(getHomeNotice({ role: 'Receiver', verification: 'Verified', verificationDecidedAt: minutesAgo(60) }, now)).toBe(
    'Your organisation is verified. You can now claim food.'
  )
  expect(getHomeNotice({ role: 'Food Partner', verification: 'Verified', verificationDecidedAt: minutesAgo(60) }, now)).toBe(
    'Your organisation is verified.'
  )
  expect(
    getHomeNotice({ role: 'Receiver', verification: 'Rejected', rejectReason: 'No such number', verificationDecidedAt: minutesAgo(60) }, now)
  ).toBe('Not verified: No such number.')
  // after 24 hours the card goes, and an Account with no decision time never had one
  expect(getHomeNotice({ role: 'Receiver', verification: 'Verified', verificationDecidedAt: minutesAgo(25 * 60) }, now)).toBe('')
  expect(getHomeNotice({ role: 'Receiver', verification: 'Verified' }, now)).toBe('')
  expect(getHomeNotice({ role: 'Family' }, now)).toBe('')
  expect(getHomeNotice({ role: 'Family', suspended: true }, now)).toBe('Your account is suspended. Contact BridgePlate.')
})

test('the "not yet verified" label shows only for a Waiting Food Partner', () => {
  expect(showsNewPartnerLabel({ role: 'Food Partner', verification: 'Waiting' })).toBe(true)
  expect(showsNewPartnerLabel({ role: 'Food Partner', verification: 'Verified' })).toBe(false)
  expect(showsNewPartnerLabel({ role: 'Food Partner' })).toBe(false)
  expect(showsNewPartnerLabel(undefined)).toBe(false)
})

test('isListingVisible hides a Taken down listing and a Suspended or Rejected Food Partner\'s listings', () => {
  const listing = makeListing({})
  expect(isListingVisible(listing, { role: 'Food Partner' })).toBe(true)
  expect(isListingVisible(listing, { role: 'Food Partner', verification: 'Waiting' })).toBe(true)
  expect(isListingVisible(listing, undefined)).toBe(true)
  expect(isListingVisible(makeListing({ takenDown: true }), { role: 'Food Partner' })).toBe(false)
  expect(isListingVisible(makeListing({ takenDown: false }), { role: 'Food Partner' })).toBe(true)
  expect(isListingVisible(listing, { role: 'Food Partner', suspended: true })).toBe(false)
  expect(isListingVisible(listing, { role: 'Food Partner', verification: 'Rejected' })).toBe(false)
})

test('available listings: Taken down and Suspended Food Partner listings are hidden, and return when restored', () => {
  const accounts = [
    { id: 'fp1', role: 'Food Partner', foodPartnerType: 'Bakery' },
    { id: 'fp2', role: 'Food Partner', foodPartnerType: 'Bakery', suspended: true },
  ]
  const data = {
    listings: [
      makeListing({ id: 'ok' }),
      makeListing({ id: 'down', takenDown: true }),
      makeListing({ id: 'suspended', foodPartnerId: 'fp2' }),
    ],
    claims: [],
    accounts: accounts,
  }
  expect(getAvailableListings(data, 'All').map((listing) => listing.id)).toEqual(['ok'])
  accounts[1].suspended = false
  expect(getAvailableListings(data, 'All').length).toBe(2)
})

test('a Taken down listing cannot be claimed', () => {
  const listing = makeListing({ takenDown: true })
  expect(getClaimBlockReason(listing, 'r1', [], [listing], CLAIM_CAP)).toBe('This listing has been taken down by MealHub.')
})

test('a Claim cancelled by a take-down is a MealHub card, not a Food Partner cancel, and does not block a new Claim', () => {
  const listing = makeListing({ claimId: 'C1' })
  const claim = makeClaim({
    status: 'Cancelled',
    decidedAt: minutesAgo(10),
    cancelledById: 'admin1',
    cancelReason: TAKEN_DOWN_REASON,
    cancelNote: '',
  })
  const cards = getOutcomeCards([claim], [listing], 'r1')
  expect(cards.map((card) => card.label)).toEqual(['Cancelled by MealHub'])
  // restored, the Receiver may claim it again
  expect(getClaimBlockReason(listing, 'r1', [claim], [listing], CLAIM_CAP)).toBe('')
  // no Reliability hit
  expect(getReliabilityCounts('r1', [claim])).toEqual({ handedOver: 0, noShows: 0, lateCancellations: 0, latePickups: 0 })
})

test('a Reject reason and a Reviewed note need 5 to 200 characters', () => {
  expect(checkRejectReason('Number not found')).toBe('')
  expect(checkRejectReason('abcd')).not.toBe('')
  expect(checkRejectReason('     ab     ')).not.toBe('')
  expect(checkRejectReason('a'.repeat(200))).toBe('')
  expect(checkRejectReason('a'.repeat(201))).not.toBe('')
  expect(checkReviewNote('Spoke to the Food Partner')).toBe('')
  expect(checkReviewNote('abcd')).not.toBe('')
  expect(checkReviewNote('a'.repeat(201))).not.toBe('')
})

test('the Verification queue has Waiting Receivers and Food Partners, never a Family', () => {
  const accounts = [
    { id: 'a', role: 'Receiver', verification: 'Waiting' },
    { id: 'b', role: 'Food Partner', verification: 'Waiting' },
    { id: 'c', role: 'Receiver', verification: 'Verified' },
    { id: 'd', role: 'Receiver' },
    { id: 'e', role: 'Receiver', verification: 'Rejected' },
    { id: 'f', role: 'Family' },
  ]
  expect(getWaitingAccounts(accounts).map((account) => account.id)).toEqual(['a', 'b'])
})

test('flagged listings are the ones with a confirmed date mismatch', () => {
  const listings = [
    makeListing({ id: 'a', dateCheck: 'Mismatch confirmed' }),
    makeListing({ id: 'b', dateCheck: 'Matched' }),
    makeListing({ id: 'c' }),
  ]
  expect(getFlaggedListings(listings).map((listing) => listing.id)).toEqual(['a'])
})

test('a listing can be Taken down unless it is Handed over or already Taken down', () => {
  const listing = makeListing({ claimId: 'C1' })
  expect(canTakeDown(listing, undefined)).toBe(true)
  expect(canTakeDown(listing, makeClaim({ status: 'Approved' }))).toBe(true)
  expect(canTakeDown(listing, makeClaim({ status: 'Handed over' }))).toBe(false)
  expect(canTakeDown(makeListing({ takenDown: true }), undefined)).toBe(false)
})

test('taking a listing down cancels only an active Claim', () => {
  const listing = makeListing({ claimId: 'C1' })
  expect(takeDownCancelsClaim(listing, makeClaim({}))).toBe(true)
  expect(takeDownCancelsClaim(listing, makeClaim({ status: 'Approved' }))).toBe(true)
  expect(takeDownCancelsClaim(listing, makeClaim({ status: 'Rejected' }))).toBe(false)
  expect(takeDownCancelsClaim(listing, makeClaim({ createdAt: minutesAgo(40) }))).toBe(false)
  expect(takeDownCancelsClaim(listing, undefined)).toBe(false)
})

// n Handed over Claims and m No-shows for one account
function makeScoredClaims(accountId, handedOver, noShows) {
  const claims = []
  for (let i = 0; i < handedOver; i++) {
    claims.push(makeClaim({ id: accountId + 'h' + i, receiverId: accountId, status: 'Handed over' }))
  }
  for (let i = 0; i < noShows; i++) {
    claims.push(
      makeClaim({ id: accountId + 'n' + i, receiverId: accountId, status: 'Cancelled', cancelReason: 'Receiver did not show up' })
    )
  }
  return claims
}

test('low reliability: under 60% with at least 3 scored Claims', () => {
  const accounts = [
    { id: 'low', role: 'Receiver' },
    { id: 'few', role: 'Receiver' },
    { id: 'edge', role: 'Family' },
    { id: 'good', role: 'Receiver' },
    { id: 'fp', role: 'Food Partner' },
  ]
  const claims = [
    ...makeScoredClaims('low', 1, 2),
    // 2 scored Claims is too few, even at 0%
    ...makeScoredClaims('few', 0, 2),
    // exactly 60% is not under 60%
    ...makeScoredClaims('edge', 3, 2),
    ...makeScoredClaims('good', 5, 0),
    ...makeScoredClaims('fp', 0, 5),
  ]
  const low = getLowReliabilityAccounts(accounts, claims)
  expect(low.map((entry) => entry.account.id)).toEqual(['low'])
  expect(low[0].scored).toBe(3)
})

test('low reliability: an Account just under 60% is flagged, and a Reject or Timed out Claim is not scored', () => {
  const accounts = [{ id: 'r', role: 'Receiver' }]
  const claims = [...makeScoredClaims('r', 4, 3), makeClaim({ id: 'rej', receiverId: 'r', status: 'Rejected' })]
  // 4 of 7 is 57%
  expect(getLowReliabilityAccounts(accounts, claims).length).toBe(1)
  expect(getLowReliabilityAccounts(accounts, makeScoredClaims('r', 4, 2)).length).toBe(0)
})

test('Family codes are grouped by Receiver with unused and used counts, and can be filtered', () => {
  const codes = [
    { id: 'A', receiverId: 'r1', usedById: '' },
    { id: 'B', receiverId: 'r1', usedById: 'f1' },
    { id: 'C', receiverId: 'r2', usedById: '' },
  ]
  const accounts = [{ id: 'r1', name: 'Receiver One' }, { id: 'r2', name: 'Receiver Two' }]
  const groups = getFamilyCodeGroups(codes, accounts)
  expect(groups.length).toBe(2)
  expect(groups[0].receiver.name).toBe('Receiver One')
  expect(groups[0].unused).toBe(1)
  expect(groups[0].used).toBe(1)
  expect(groups[1].unused).toBe(1)
  expect(groups[1].used).toBe(0)
  expect(filterFamilyCodes(codes, 'All').length).toBe(3)
  expect(filterFamilyCodes(codes, 'Unused').map((code) => code.id)).toEqual(['A', 'C'])
  expect(filterFamilyCodes(codes, 'Used').map((code) => code.id)).toEqual(['B'])
})

test('a Problem report id is the Claim id and the reporter role', () => {
  expect(makeReportId('C10', 'Receiver')).toBe('C10-Receiver')
  expect(makeReportId('C10', 'Food Partner')).toBe('C10-Food Partner')
})

test('Problem report categories differ for the two sides', () => {
  expect(getReportCategories('Receiver')).toEqual(['Spoiled', 'Wrong item', 'Short quantity', 'Other'])
  expect(getReportCategories('Family')).toEqual(['Spoiled', 'Wrong item', 'Short quantity', 'Other'])
  expect(getReportCategories('Food Partner')).toEqual(['Behaviour at pickup', 'Suspected reselling', 'Other'])
})

test('a Problem report needs a category of its side and a note of 5 to 300 characters', () => {
  expect(checkReport('Receiver', 'Spoiled', 'Smelled sour')).toBe('')
  expect(checkReport('Receiver', 'Suspected reselling', 'Smelled sour')).not.toBe('')
  expect(checkReport('Receiver', '', 'Smelled sour')).not.toBe('')
  expect(checkReport('Food Partner', 'Suspected reselling', 'Sold it on')).toBe('')
  expect(checkReport('Food Partner', 'Spoiled', 'Sold it on')).not.toBe('')
  expect(checkReport('Receiver', 'Spoiled', 'abcd')).not.toBe('')
  expect(checkReport('Receiver', 'Spoiled', 'a'.repeat(300))).toBe('')
  expect(checkReport('Receiver', 'Spoiled', 'a'.repeat(301))).not.toBe('')
})

// A Handover record for the report tests
function makeHandover(changes) {
  return {
    id: 'C10',
    foodPartnerId: 'fp1',
    receiverId: 'r1',
    handedOverAt: minutesAgo(60),
    ...changes,
  }
}

test('canReport: only the two sides of the Handover', () => {
  const now = new Date()
  expect(canReport(makeHandover({}), { id: 'r1', role: 'Receiver' }, now, [])).toBe(true)
  expect(canReport(makeHandover({}), { id: 'fp1', role: 'Food Partner' }, now, [])).toBe(true)
  expect(canReport(makeHandover({}), { id: 'r2', role: 'Receiver' }, now, [])).toBe(false)
  expect(canReport(makeHandover({}), { id: 'admin1', role: 'Admin' }, now, [])).toBe(false)
})

test('canReport: up to 48 hours after the Handover', () => {
  const now = new Date()
  const receiver = { id: 'r1', role: 'Receiver' }
  expect(canReport(makeHandover({ handedOverAt: minutesAgo(47 * 60) }), receiver, now, [])).toBe(true)
  expect(canReport(makeHandover({ handedOverAt: minutesAgo(49 * 60) }), receiver, now, [])).toBe(false)
})

test('canReport: once for each side', () => {
  const now = new Date()
  const reports = [{ id: 'C10-Receiver', status: 'Open' }]
  expect(canReport(makeHandover({}), { id: 'r1', role: 'Receiver' }, now, reports)).toBe(false)
  // the Food Partner has not reported yet
  expect(canReport(makeHandover({}), { id: 'fp1', role: 'Food Partner' }, now, reports)).toBe(true)
  // a report on another Handover does not count
  expect(canReport(makeHandover({ id: 'C11' }), { id: 'r1', role: 'Receiver' }, now, reports)).toBe(true)
  // a Family reports as 'Family'
  expect(canReport(makeHandover({ receiverId: 'f1' }), { id: 'f1', role: 'Family' }, now, [{ id: 'C10-Family' }])).toBe(false)
})

test('Problem reports: Open first, then Reviewed, newest first', () => {
  const reports = [
    { id: 'a', status: 'Reviewed', createdAt: minutesAgo(10) },
    { id: 'b', status: 'Open', createdAt: minutesAgo(30) },
    { id: 'c', status: 'Open', createdAt: minutesAgo(20) },
    { id: 'd', status: 'Reviewed', createdAt: minutesAgo(40) },
  ]
  expect(sortReports(reports).map((report) => report.id)).toEqual(['c', 'b', 'a', 'd'])
})

test('getAdminStats counts accounts, live listings and only Handed over records', () => {
  const data = {
    accounts: [
      { id: 'a', role: 'Admin' },
      { id: 'fp1', role: 'Food Partner', verification: 'Verified' },
      { id: 'r1', role: 'Receiver', verification: 'Verified' },
      { id: 'r2', role: 'Receiver', verification: 'Waiting' },
      { id: 'r3', role: 'Receiver' },
      { id: 'f1', role: 'Family' },
    ],
    listings: [
      makeListing({ id: 'L1' }),
      makeListing({ id: 'L2', takenDown: true }),
      makeListing({ id: 'L3', expiryDate: daysFromNow(-1) }),
    ],
    claims: [
      makeClaim({ id: 'C1', status: 'Handed over' }),
      makeClaim({ id: 'C2', status: 'Cancelled' }),
    ],
    handovers: [
      { id: 'C1', foodPartnerId: 'fp1', estimatedWeightKg: 2.5, handedOverAt: new Date().toISOString() },
      { id: 'C2', foodPartnerId: 'fp1', estimatedWeightKg: 9, handedOverAt: new Date().toISOString() },
    ],
  }
  const stats = getAdminStats(data)
  expect(stats.foodPartners).toBe(1)
  expect(stats.receivers).toBe(3)
  expect(stats.families).toBe(1)
  expect(stats.receiversWaiting).toBeUndefined()
  expect(stats.receiversVerified).toBeUndefined()
  expect(stats.liveListings).toBe(1)
  expect(stats.handovers).toBe(1)
  expect(stats.kg).toBe(2.5)
  expect(stats.co2e).toBe(2.5 * CO2E_PER_KG)
  expect(stats.records.length).toBe(1)
})

// ---- Slice 7: Outlets ----

// A Food Partner Account with an address, and any extra outlets given
function makeFoodPartnerAccount(outlets) {
  return {
    id: 'fp1',
    role: 'Food Partner',
    name: 'Tanjung Fresh Mart',
    unit: '12',
    street: 'Jalan Tanjung Bungah',
    area: 'Tanjung Bungah',
    postcode: '11200',
    state: 'Penang',
    country: 'Malaysia',
    outlets: outlets,
  }
}

const gurneyOutlet = {
  id: 'O1',
  name: 'Gurney outlet',
  unit: '',
  street: 'Persiaran Gurney',
  area: 'Pulau Tikus',
  postcode: '10250',
  state: 'Penang',
  country: 'Malaysia',
}

// A filled-in outlet form
function makeOutletForm(changes) {
  return { name: 'Bayan Baru outlet', unit: '', street: 'Jalan Mahsuri', area: 'Bayan Baru', postcode: '11950', ...changes }
}

test('getOutlets: the main outlet is the Account address, then the extra outlets', () => {
  const account = makeFoodPartnerAccount([gurneyOutlet])
  const outlets = getOutlets(account)
  expect(outlets.length).toBe(2)
  expect(outlets[0].id).toBe(MAIN_OUTLET_ID)
  expect(outlets[0].name).toBe(MAIN_OUTLET_NAME)
  expect(getAddressText(outlets[0])).toBe(getAddressText(account))
  expect(outlets[1]).toEqual(gurneyOutlet)
})

test('getOutlets: an Account with no outlets field has only the main outlet', () => {
  const account = makeFoodPartnerAccount(undefined)
  expect(getOutlets(account).length).toBe(1)
  expect(getOutlets(account)[0].id).toBe('main')
})

test('getListingOutlet: no outletId, or an outlet that no longer exists, means the main outlet', () => {
  const account = makeFoodPartnerAccount([gurneyOutlet])
  expect(getListingOutlet({ id: 'L1' }, account).id).toBe('main')
  expect(getListingOutlet({ id: 'L1', outletId: 'main' }, account).id).toBe('main')
  expect(getListingOutlet({ id: 'L1', outletId: 'O1' }, account).name).toBe('Gurney outlet')
  expect(getListingOutlet({ id: 'L1', outletId: 'O-gone' }, account).id).toBe('main')
})

test('checkOutlet: a complete form is fine, and the unit is optional', () => {
  expect(checkOutlet(makeOutletForm({}), [])).toBe('')
  expect(checkOutlet(makeOutletForm({ unit: 'Lot 3' }), [gurneyOutlet])).toBe('')
})

test('checkOutlet: the name, street, area and postcode are needed', () => {
  expect(checkOutlet(makeOutletForm({ name: '  ' }), [])).toContain('Please fill in')
  expect(checkOutlet(makeOutletForm({ street: '' }), [])).toContain('Please fill in')
  expect(checkOutlet(makeOutletForm({ area: ' ' }), [])).toContain('Please fill in')
  expect(checkOutlet(makeOutletForm({ postcode: '' }), [])).toContain('Please fill in')
})

test('checkOutlet: the name is 2 to 40 characters', () => {
  expect(checkOutlet(makeOutletForm({ name: 'A' }), [])).toContain('2 to 40')
  expect(checkOutlet(makeOutletForm({ name: 'AB' }), [])).toBe('')
  expect(checkOutlet(makeOutletForm({ name: 'A'.repeat(40) }), [])).toBe('')
  expect(checkOutlet(makeOutletForm({ name: 'A'.repeat(41) }), [])).toContain('2 to 40')
})

test('checkOutlet: the name cannot repeat another outlet or Main outlet, whatever the capitals', () => {
  expect(checkOutlet(makeOutletForm({ name: 'gurney OUTLET ' }), [gurneyOutlet])).toContain('already has that name')
  expect(checkOutlet(makeOutletForm({ name: 'main outlet' }), [])).toContain('already has that name')
  // the outlet being edited is not in otherOutlets, so it may keep its own name
  expect(checkOutlet(makeOutletForm({ name: 'Gurney outlet' }), [])).toBe('')
})

test('checkOutlet: the postcode is 5 digits', () => {
  expect(checkOutlet(makeOutletForm({ postcode: '1195' }), [])).toBe(checkPostcode('1195'))
  expect(checkOutlet(makeOutletForm({ postcode: '1195A' }), [])).toContain('5 digits')
})

// A listing of one outlet that is still open, or has ended
function makeOutletListing(id, outletId, changes) {
  return makeListing({ id: id, outletId: outletId, ...changes })
}

test('canRemoveOutlet: never the main outlet', () => {
  expect(canRemoveOutlet('main', [], [])).toBe(false)
})

test('canRemoveOutlet: an outlet with no listings can be removed', () => {
  expect(canRemoveOutlet('O1', [], [])).toBe(true)
})

test('canRemoveOutlet: not while a listing of that outlet is Available, Claim pending or Claimed', () => {
  const available = makeOutletListing('L1', 'O1', {})
  expect(canRemoveOutlet('O1', [available], [])).toBe(false)

  const pending = makeOutletListing('L2', 'O1', { claimId: 'C1' })
  expect(canRemoveOutlet('O1', [pending], [makeClaim({ id: 'C1' })])).toBe(false)

  const claimed = makeOutletListing('L3', 'O1', { claimId: 'C2' })
  expect(canRemoveOutlet('O1', [claimed], [makeClaim({ id: 'C2', status: 'Approved' })])).toBe(false)
})

test('canRemoveOutlet: fine when its listings are Handed over, Expired, Taken down or from another outlet', () => {
  const handedOver = makeOutletListing('L1', 'O1', { claimId: 'C1', expiryDate: daysFromNow(-3), pickupBy: hoursFromNow(-60) })
  const expired = makeOutletListing('L2', 'O1', { expiryDate: daysFromNow(-1) })
  const takenDown = makeOutletListing('L3', 'O1', { takenDown: true })
  const otherOutlet = makeOutletListing('L4', 'O2', {})
  const mainListing = makeOutletListing('L5', undefined, {})
  const claims = [makeClaim({ id: 'C1', status: 'Handed over' })]
  expect(canRemoveOutlet('O1', [handedOver, expired, takenDown, otherOutlet, mainListing], claims)).toBe(true)
})

// ---- Slice 7: Listing analytics ----

// The moment the analytics are worked out at, in these tests: Wednesday 11 November 2026, 12:00 (local time)
const ANALYTICS_NOW = new Date(2026, 10, 11, 12, 0)

// The ISO text of a local date and hour, such as the createdAt of a listing
function localIso(year, month, day, hour) {
  return new Date(year, month - 1, day, hour).toISOString()
}

// A listing for the analytics. By default it is Not collected: it Expired long ago and has no Claim.
function makeSurplusListing(changes) {
  return {
    id: 'S1',
    foodPartnerId: 'fp1',
    itemName: 'Bread loaves',
    estimatedWeightKg: 1,
    createdAt: localIso(2026, 11, 9, 10),
    expiryDate: '2020-01-02',
    pickupBy: '2020-01-01T20:00',
    claimId: '',
    ...changes,
  }
}

// What a listing looks like while it is still open: its dates are far in the future
const stillOpen = { expiryDate: '2099-01-02', pickupBy: '2099-01-01T20:00' }

// A Handed over Claim
function makeHandedOverClaim(id) {
  return { id: id, status: 'Handed over', receiverId: 'r1', createdAt: '2026-11-01T09:00:00.000Z', decidedAt: '2026-11-01T09:10:00.000Z' }
}

// The fixed set the analytics tests use (all Food Partner fp1 unless said). Weekday and period in brackets.
//  A  Bread loaves        5.0 kg  Mon 9 Nov    Handed over          (4 weeks and 3 months)
//  B  bread loaves        3.0 kg  Mon 2 Nov    Not collected        (same item as A, other capitals and a space)
//  C  Canned sardines     4.5 kg  Wed 4 Nov    Still open
//  D  Rice                2.0 kg  Sun 1 Nov    Not collected        outlet O1 (renamed since)
//  E  Rice                2.5 kg  Fri 9 Oct    Handed over          outlet O9, which no longer exists (4 weeks: no)
//  H  Bread loaves        1.0 kg  100 days ago Not collected        (3 months: no)
//  F  Bread loaves       10.0 kg  Mon 9 Nov    Taken down: never counted
//  G  Bread loaves        6.0 kg  Mon 9 Nov    posted by fp2: never counted
function makeAnalyticsData() {
  const listings = [
    makeSurplusListing({ id: 'A', itemName: 'Bread loaves', estimatedWeightKg: 5, createdAt: localIso(2026, 11, 9, 10), claimId: 'CA' }),
    makeSurplusListing({ id: 'B', itemName: ' bread loaves ', estimatedWeightKg: 3, createdAt: localIso(2026, 11, 2, 18) }),
    makeSurplusListing({ id: 'C', itemName: 'Canned sardines', estimatedWeightKg: 4.5, createdAt: localIso(2026, 11, 4, 9), ...stillOpen }),
    makeSurplusListing({ id: 'D', itemName: 'Rice', estimatedWeightKg: 2, createdAt: localIso(2026, 11, 1, 15), outletId: 'O1', outletName: 'Gurney outlet before the rename' }),
    makeSurplusListing({ id: 'E', itemName: 'Rice', estimatedWeightKg: 2.5, createdAt: localIso(2026, 10, 9, 11), outletId: 'O9', outletName: 'Old outlet', claimId: 'CE' }),
    makeSurplusListing({ id: 'H', itemName: 'Bread loaves', estimatedWeightKg: 1, createdAt: new Date(ANALYTICS_NOW.getTime() - 100 * 24 * 60 * 60 * 1000).toISOString() }),
    makeSurplusListing({ id: 'F', itemName: 'Bread loaves', estimatedWeightKg: 10, takenDown: true }),
    makeSurplusListing({ id: 'G', foodPartnerId: 'fp2', itemName: 'Bread loaves', estimatedWeightKg: 6 }),
  ]
  const claims = [makeHandedOverClaim('CA'), makeHandedOverClaim('CE')]
  return { listings: listings, claims: claims, account: makeFoodPartnerAccount([gurneyOutlet]) }
}

// the listings of Food Partner fp1 in a period, as the page gets them
function getAnalyticsListings(period) {
  return getSurplusListings('fp1', makeAnalyticsData().listings, period, ANALYTICS_NOW)
}

test('the analytics periods are the three choices, with 3 months in the middle', () => {
  expect(ANALYTICS_PERIODS.map((period) => period.value)).toEqual(['4w', '3m', 'all'])
  expect(WEEKDAYS.length).toBe(7)
  expect(WEEKDAYS[0]).toBe('Monday')
  expect(WEEKDAYS[6]).toBe('Sunday')
})

test('getSurplusListings: only this Food Partner, and never a Taken down listing', () => {
  const ids = getAnalyticsListings('all').map((listing) => listing.id)
  expect(ids).toEqual(['A', 'B', 'C', 'D', 'E', 'H'])
})

test('getSurplusListings: the period filters', () => {
  expect(getAnalyticsListings('4w').map((listing) => listing.id)).toEqual(['A', 'B', 'C', 'D'])
  expect(getAnalyticsListings('3m').map((listing) => listing.id)).toEqual(['A', 'B', 'C', 'D', 'E'])
})

test('getSurplusListings: the 4 week and 3 month periods are exactly 28 and 91 days', () => {
  const day = 24 * 60 * 60 * 1000
  const exactly28 = makeSurplusListing({ id: 'X1', createdAt: new Date(ANALYTICS_NOW.getTime() - 28 * day).toISOString() })
  const justOver28 = makeSurplusListing({ id: 'X2', createdAt: new Date(ANALYTICS_NOW.getTime() - 28 * day - 1).toISOString() })
  const exactly91 = makeSurplusListing({ id: 'X3', createdAt: new Date(ANALYTICS_NOW.getTime() - 91 * day).toISOString() })
  const justOver91 = makeSurplusListing({ id: 'X4', createdAt: new Date(ANALYTICS_NOW.getTime() - 91 * day - 1).toISOString() })
  const all = [exactly28, justOver28, exactly91, justOver91]
  expect(getSurplusListings('fp1', all, '4w', ANALYTICS_NOW).map((listing) => listing.id)).toEqual(['X1'])
  expect(getSurplusListings('fp1', all, '3m', ANALYTICS_NOW).map((listing) => listing.id)).toEqual(['X1', 'X2', 'X3'])
  expect(getSurplusListings('fp1', all, 'all', ANALYTICS_NOW).length).toBe(4)
})

test('getSurplusOutcome: Handed over, Not collected or Still open', () => {
  expect(getSurplusOutcome(makeSurplusListing({ claimId: 'CA' }), makeHandedOverClaim('CA'))).toBe('Handed over')
  expect(getSurplusOutcome(makeSurplusListing({}), undefined)).toBe('Not collected')
  expect(getSurplusOutcome(makeSurplusListing({ ...stillOpen }), undefined)).toBe('Still open')
  // an Approved Claim that is not handed over yet is still open
  const approved = { id: 'C9', status: 'Approved', receiverId: 'r1', createdAt: minutesAgo(20), decidedAt: minutesAgo(10) }
  expect(getSurplusOutcome(makeSurplusListing({ ...stillOpen, claimId: 'C9' }), approved)).toBe('Still open')
})

test('getSurplusTotals: kg, listings and the outcome split', () => {
  const data = makeAnalyticsData()
  expect(getSurplusTotals(getAnalyticsListings('all'), data.claims)).toEqual({
    count: 6,
    kg: 18,
    handedOverKg: 7.5,
    notCollectedKg: 6,
    openKg: 4.5,
    handedOverPercent: 56,
  })
  // 3 months: A, B, C, D, E. Handed over 7.5 kg, Not collected 5 kg: 7.5 of 12.5 is 60%
  expect(getSurplusTotals(getAnalyticsListings('3m'), data.claims)).toEqual({
    count: 5,
    kg: 17,
    handedOverKg: 7.5,
    notCollectedKg: 5,
    openKg: 4.5,
    handedOverPercent: 60,
  })
  // 4 weeks: A, B, C, D. Handed over 5 kg, Not collected 5 kg: 50%
  const fourWeeks = getSurplusTotals(getAnalyticsListings('4w'), data.claims)
  expect(fourWeeks.kg).toBe(14.5)
  expect(fourWeeks.handedOverPercent).toBe(50)
})

test('getSurplusTotals: no percent while no outcome is known, and a listing with no weight counts as 0 kg', () => {
  const onlyOpen = [makeSurplusListing({ ...stillOpen, estimatedWeightKg: 3 })]
  const totals = getSurplusTotals(onlyOpen, [])
  expect(totals.handedOverPercent).toBe(null)
  expect(totals.openKg).toBe(3)
  const empty = getSurplusTotals([], [])
  expect(empty.count).toBe(0)
  expect(empty.kg).toBe(0)
  expect(empty.handedOverPercent).toBe(null)
  expect(getSurplusTotals([makeSurplusListing({ estimatedWeightKg: undefined })], []).kg).toBe(0)
})

test('getSurplusTotals: kg are tidied to 1 decimal', () => {
  const listings = [
    makeSurplusListing({ id: 'X1', estimatedWeightKg: 0.1 }),
    makeSurplusListing({ id: 'X2', estimatedWeightKg: 0.2 }),
  ]
  // 0.1 + 0.2 is 0.30000000000000004 in JavaScript
  expect(getSurplusTotals(listings, []).kg).toBe(0.3)
})

test('getSurplusByItem: item names are merged without capitals or end spaces, biggest kg first, ties A to Z', () => {
  const data = makeAnalyticsData()
  const rows = getSurplusByItem(getAnalyticsListings('3m'), data.claims)
  expect(rows.map((row) => row.label)).toEqual(['Bread loaves', 'Canned sardines', 'Rice'])
  // A and B are one row, shown with the first spelling: 5.0 kg handed over and 3.0 kg not collected
  expect(rows[0]).toMatchObject({ count: 2, kg: 8, handedOverKg: 5, notCollectedKg: 3 })
  // Canned sardines and Rice are both 4.5 kg, so they are in A to Z order; sardines are still open
  expect(rows[1]).toMatchObject({ count: 1, kg: 4.5, handedOverKg: 0, notCollectedKg: 0 })
  expect(rows[2]).toMatchObject({ count: 2, kg: 4.5, handedOverKg: 2.5, notCollectedKg: 2 })
})

test('getSurplusByWeekday: always all 7 weekdays in order, with the empty ones at 0', () => {
  const data = makeAnalyticsData()
  const rows = getSurplusByWeekday(getAnalyticsListings('3m'), data.claims)
  expect(rows.map((row) => row.label)).toEqual(WEEKDAYS)
  expect(rows.map((row) => row.kg)).toEqual([8, 0, 4.5, 0, 2.5, 0, 2])
  expect(rows.map((row) => row.count)).toEqual([2, 0, 1, 0, 1, 0, 1])
  // Monday: A handed over, B not collected
  expect(rows[0]).toMatchObject({ handedOverKg: 5, notCollectedKg: 3 })
  expect(getSurplusByWeekday([], []).length).toBe(7)
})

test('getSurplusByOutlet: no outletId is the Main outlet, a renamed outlet shows its current name, a removed one its saved name', () => {
  const data = makeAnalyticsData()
  const rows = getSurplusByOutlet(getAnalyticsListings('3m'), data.claims, data.account)
  expect(rows.map((row) => row.label)).toEqual(['Main outlet', 'Old outlet', 'Gurney outlet'])
  // A, B and C have no outletId
  expect(rows[0]).toMatchObject({ count: 3, kg: 12.5, handedOverKg: 5, notCollectedKg: 3 })
  // E is from O9, which the Account no longer has
  expect(rows[1]).toMatchObject({ count: 1, kg: 2.5, handedOverKg: 2.5 })
  // D is from O1, which still exists: its current name is used, not the saved one
  expect(rows[2]).toMatchObject({ count: 1, kg: 2, notCollectedKg: 2 })
})

test('getSurplusInsight: the top item and the busiest weekday, by kg', () => {
  const data = makeAnalyticsData()
  expect(getSurplusInsight(getAnalyticsListings('3m'), data.claims)).toBe(
    'Most surplus: Bread loaves, and Mondays are your busiest day for surplus.'
  )
})

test('getSurplusInsight: nothing without listings, and the earlier weekday wins a tie', () => {
  expect(getSurplusInsight([], [])).toBe('')
  const listings = [
    makeSurplusListing({ id: 'X1', itemName: 'Rice', estimatedWeightKg: 2, createdAt: localIso(2026, 11, 10, 10) }),
    makeSurplusListing({ id: 'X2', itemName: 'Rice', estimatedWeightKg: 2, createdAt: localIso(2026, 11, 5, 10) }),
  ]
  // 10 Nov 2026 is a Tuesday and 5 Nov is a Thursday
  expect(getSurplusInsight(listings, [])).toBe('Most surplus: Rice, and Tuesdays are your busiest day for surplus.')
})

// The seed data has a story for Tanjung Fresh Mart (fp2). The expected numbers are worked out by hand from seedData.js,
// at Wednesday 11 November 2026, 12:00, over the last 3 months:
//  Recent listings of fp2 (15): 39.6 kg. Handed over 8.9 kg (L13, L15, L16, L18), not collected 1.0 kg (LT4, Expired),
//  still open 29.7 kg (L4 9.6, L5 6.0, L6 3.0, L26 1.6, LT1 2.0, LT2 1.5, LT3 1.5, LT5 1.0, LV1 2.0, LV2 1.5).
//  L6 (3.0 kg, still open) is posted from the Bayan Baru outlet; the others are from the Main outlet.
//  LV1 and LV2 (3.5 kg) are the demo van Claims' listings, made at every reset while a van window is left (it is, at 12:00).
//  Four older Handovers of fp2 (L21 to L24, 12.4 kg, all Handed over) were posted on Tuesdays 2 to 7 weeks ago, on the Main outlet.
//  Gurney outlet (9 listings, all on Mondays): 52.5 kg. Handed over 25.0 kg, not collected 27.5 kg.
//  Main outlet (8 listings in the 3 months; the 9th is 13 weeks old): 42.0 kg. Handed over 39.0 kg, not collected 3.0 kg.
//  Bayan Baru outlet (7 listings): 39.0 kg. Handed over 24.0 kg, not collected 15.0 kg.
//  Together 43 listings, 185.5 kg, handed over 109.3 kg, not collected 46.5 kg, still open 29.7 kg.
//  Handed over percent: 109.3 of (109.3 + 46.5) is 70%.
//  By weekday (count, kg): Mon 9 and 52.5 (Gurney), Tue 6 and 15.4 (L13, LT4 and the four older Handovers), Wed 14 and 50.1 (the listings made today, so Wednesday), Thu 3 and 16.8, Fri 2 and 7.8,
//  Sat 5 and 22.5 (three water listings, L16 and L18), Sun 4 and 20.4 (three water listings and L15).
//  Wholemeal bread loaves are the top item (6 Gurney listings, 39.0 kg) and Monday is the busiest day (52.5 kg).
test('the seed data gives the analytics for Tanjung Fresh Mart that the demo story needs', () => {
  vi.useFakeTimers()
  vi.setSystemTime(ANALYTICS_NOW)
  try {
    const uids = {}
    demoAccounts.forEach((demo) => {
      uids[demo.key] = demo.key
    })
    const seed = makeSeedData(uids)
    const fp2 = { ...demoAccounts.find((demo) => demo.key === 'fp2'), id: 'fp2' }
    const listings = getSurplusListings('fp2', seed.listings, '3m', new Date())

    expect(getSurplusTotals(listings, seed.claims)).toEqual({
      count: 43,
      kg: 185.5,
      handedOverKg: 109.3,
      notCollectedKg: 46.5,
      openKg: 29.7,
      handedOverPercent: 70,
    })

    const outletRows = getSurplusByOutlet(listings, seed.claims, fp2)
    expect(outletRows.map((row) => [row.label, row.count, row.kg, row.handedOverKg, row.notCollectedKg])).toEqual([
      ['Main outlet', 26, 91, 60.3, 4],
      ['Gurney outlet', 9, 52.5, 25, 27.5],
      ['Bayan Baru outlet', 8, 42, 24, 15],
    ])

    const weekdayRows = getSurplusByWeekday(listings, seed.claims)
    expect(weekdayRows.map((row) => [row.count, row.kg])).toEqual([
      [9, 52.5],
      [6, 15.4],
      [14, 50.1],
      [3, 16.8],
      [2, 7.8],
      [5, 22.5],
      [4, 20.4],
    ])

    const itemRows = getSurplusByItem(listings, seed.claims)
    expect(itemRows[0]).toMatchObject({ label: 'Wholemeal bread loaves', count: 6, kg: 39 })
    expect(getSurplusInsight(listings, seed.claims)).toBe(
      'Most surplus: Wholemeal bread loaves, and Mondays are your busiest day for surplus.'
    )

    // "All time" also has the 13 week old canned listing (4.8 kg, handed over)
    expect(getSurplusListings('fp2', seed.listings, 'all', new Date()).length).toBe(44)

    // every Handed over Claim of the seed has a Handover record
    const handedOverClaims = seed.claims.filter((claim) => claim.status === 'Handed over')
    expect(seed.handovers.length).toBe(handedOverClaims.length)
  } finally {
    vi.useRealTimers()
  }
})

test('getAdminCounts counts waiting accounts, open reports, flagged listings, low reliability and Receivers with codes', () => {
  const data = {
    accounts: [
      { id: 'fp', role: 'Food Partner', verification: 'Waiting' },
      { id: 'r1', role: 'Receiver', verification: 'Waiting' },
      { id: 'r2', role: 'Receiver', verification: 'Verified' },
    ],
    reports: [{ status: 'Open' }, { status: 'Reviewed' }, { status: 'Open' }],
    listings: [makeListing({ id: 'a', dateCheck: 'Mismatch confirmed' }), makeListing({ id: 'b', dateCheck: 'Matched' })],
    claims: makeScoredClaims('r2', 1, 3),
    familyCodes: [
      { id: 'A', receiverId: 'r1', usedById: '' },
      { id: 'B', receiverId: 'r1', usedById: '' },
      { id: 'C', receiverId: 'r2', usedById: '' },
    ],
  }
  expect(getAdminCounts(data)).toEqual({ waiting: 2, openReports: 2, flagged: 1, barcodeChecks: 0, lowReliability: 1, familyCodes: 2, vansNeeded: 0, foodRequests: 0 })
})

test('getAdminCounts is all zero when there is nothing to look at', () => {
  const data = { accounts: [], reports: [], listings: [], claims: [], familyCodes: [] }
  expect(getAdminCounts(data)).toEqual({ waiting: 0, openReports: 0, flagged: 0, barcodeChecks: 0, lowReliability: 0, familyCodes: 0, vansNeeded: 0, foodRequests: 0 })
  // food requests that are not done count
  const withRequests = { ...data, foodRequests: [{ id: 'a', done: false }, { id: 'b', done: true }, { id: 'c', done: false }] }
  expect(getAdminCounts(withRequests).foodRequests).toBe(2)
})

// ---- Slice 8: Map pins and distance ----

test('hasPin: true only when lat and lng are numbers', () => {
  expect(hasPin({ lat: 5.4, lng: 100.3 })).toBe(true)
  expect(hasPin({ lat: 0, lng: 0 })).toBe(true)
  expect(hasPin({ lat: 5.4 })).toBe(false)
  expect(hasPin({ lat: '5.4', lng: '100.3' })).toBe(false)
  expect(hasPin({})).toBe(false)
  expect(hasPin(null)).toBe(false)
})

test('the map starts on Penang Island', () => {
  expect(hasPin(PENANG_CENTRE)).toBe(true)
  expect(DEFAULT_MAP_ZOOM).toBeGreaterThan(8)
})

test('getDistanceKm: the same point is 0 km', () => {
  expect(getDistanceKm(PENANG_CENTRE, PENANG_CENTRE)).toBe(0)
})

test('getDistanceKm: George Town to Bayan Lepas is about 15 km in a straight line', () => {
  const georgeTown = { lat: 5.4164, lng: 100.3327 }
  const bayanLepas = { lat: 5.2945, lng: 100.2593 }
  const km = getDistanceKm(georgeTown, bayanLepas)
  expect(km).toBeGreaterThan(14)
  expect(km).toBeLessThan(17)
  expect(getDistanceKm(bayanLepas, georgeTown)).toBe(km)
})

test('getDistanceKm: one degree of latitude is about 111.2 km', () => {
  expect(getDistanceKm({ lat: 5, lng: 100 }, { lat: 6, lng: 100 })).toBe(111.2)
})

test('getDistanceKm: null when either one has no pin', () => {
  expect(getDistanceKm({ lat: 5.4, lng: 100.3 }, {})).toBe(null)
  expect(getDistanceKm(undefined, { lat: 5.4, lng: 100.3 })).toBe(null)
})

test('getAddressQuery: a Food Partner address is joined with commas', () => {
  const form = { unit: '12', street: 'Lebuh Campbell', area: 'George Town', postcode: '10100', state: 'Penang', country: 'Malaysia' }
  expect(getAddressQuery(form)).toBe('12, Lebuh Campbell, George Town, 10100, Penang, Malaysia')
})

test('getAddressQuery: empty boxes are left out', () => {
  const form = { unit: '', street: ' Jalan Mahsuri ', area: 'Bayan Baru', postcode: '', state: 'Penang', country: 'Malaysia' }
  expect(getAddressQuery(form)).toBe('Jalan Mahsuri, Bayan Baru, Penang, Malaysia')
})

test('getAddressQuery: a Receiver with only an Area gets Penang, Malaysia added', () => {
  expect(getAddressQuery({ area: 'Jelutong' })).toBe('Jelutong, Penang, Malaysia')
})

test('checkPin: fine with a pin, a sentence without', () => {
  expect(checkPin({ lat: 5.4, lng: 100.3 })).toBe('')
  expect(checkPin({ lat: null, lng: null })).toBe(
    'Please put your location on the map. Search for your place, or tap the map to place the pin.'
  )
  expect(checkPin({})).not.toBe('')
})

test('getOutlets: the main outlet carries the Account pin, so a listing outlet has one', () => {
  const account = { ...makeFoodPartnerAccount([gurneyOutlet]), lat: 5.4, lng: 100.3 }
  expect(getOutlets(account)[0].lat).toBe(5.4)
  expect(getListingOutlet({ outletId: 'main' }, account).lng).toBe(100.3)
})

test('seed data: Food Partners, extra outlets and Receivers have a pin on Penang Island, Families and the Admin none', () => {
  demoAccounts.forEach((demo) => {
    const places = [demo, ...(demo.outlets || [])]
    places.forEach((place) => {
      if (demo.role === 'Food Partner' || demo.role === 'Receiver') {
        expect(hasPin(place)).toBe(true)
        expect(place.lat).toBeGreaterThan(5.26)
        expect(place.lat).toBeLessThan(5.48)
        expect(place.lng).toBeGreaterThan(100.19)
        expect(place.lng).toBeLessThan(100.34)
      } else {
        expect(hasPin(place)).toBe(false)
      }
    })
  })
})

test('getShortPlaceName: keeps the first 3 parts of a long display name', () => {
  expect(getShortPlaceName('Gurney Plaza, 170, Persiaran Gurney, Pulau Tikus, George Town, Penang, 10250, Malaysia')).toBe(
    'Gurney Plaza, 170, Persiaran Gurney'
  )
})

test('getShortPlaceName: a short name is kept whole, and spaces are trimmed', () => {
  expect(getShortPlaceName('  Batu Ferringhi ,Penang ')).toBe('Batu Ferringhi, Penang')
  expect(getShortPlaceName('')).toBe('')
})

test('getReliabilityPercent: the share Handed over, or null with no history', () => {
  expect(getReliabilityPercent({ handedOver: 0, noShows: 0, lateCancellations: 0, latePickups: 0 })).toBe(null)
  expect(getReliabilityPercent({ handedOver: 12, noShows: 1, lateCancellations: 0, latePickups: 2 })).toBe(92)
  expect(getReliabilityPercent({ handedOver: 0, noShows: 2, lateCancellations: 0, latePickups: 0 })).toBe(0)
})

test('getRingDash: arc length then circumference', () => {
  expect(getRingDash(0, 50)).toBe('0.0 314.2')
  expect(getRingDash(50, 50)).toBe('157.1 314.2')
  expect(getRingDash(100, 50)).toBe('314.2 314.2')
})

test('getProfileStatus: colour by Verification, red when Suspended, none for Family and Admin', () => {
  expect(getProfileStatus({ role: 'Receiver', verification: 'Waiting' })).toEqual({ text: 'Waiting to be verified', colour: 'plum' })
  expect(getProfileStatus({ role: 'Food Partner' })).toEqual({ text: 'Verified', colour: 'green' })
  expect(getProfileStatus({ role: 'Receiver', verification: 'Rejected' })).toEqual({ text: 'Rejected', colour: 'red' })
  expect(getProfileStatus({ role: 'Food Partner', verification: 'Verified', suspended: true })).toEqual({ text: 'Suspended', colour: 'red' })
  expect(getProfileStatus({ role: 'Family' })).toBe(null)
  expect(getProfileStatus({ role: 'Admin' })).toBe(null)
})

test('getFamilyCodeCounts: created, used and not used yet', () => {
  expect(getFamilyCodeCounts([])).toEqual({ created: 0, used: 0, unused: 0 })
  const codes = [{ usedById: 'f1' }, { usedById: '' }, { usedById: '' }]
  expect(getFamilyCodeCounts(codes)).toEqual({ created: 3, used: 1, unused: 2 })
})

test('canViewFamily: only the Admin and the vouching Receiver, and only for a Family', () => {
  const family = { id: 'f1', role: 'Family', vouchedById: 'r1' }
  expect(canViewFamily({ id: 'a1', role: 'Admin' }, family)).toBe(true)
  expect(canViewFamily({ id: 'r1', role: 'Receiver' }, family)).toBe(true)
  expect(canViewFamily({ id: 'r2', role: 'Receiver' }, family)).toBe(false)
  expect(canViewFamily({ id: 'fp1', role: 'Food Partner' }, family)).toBe(false)
  expect(canViewFamily({ id: 'f1', role: 'Family' }, family)).toBe(false)
  expect(canViewFamily({ id: 'a1', role: 'Admin' }, { id: 'r1', role: 'Receiver' })).toBe(false)
  expect(canViewFamily({ id: 'a1', role: 'Admin' }, undefined)).toBe(false)
})

test('getRecentHandovers: newest first, only Handed over Claims of that account, limited', () => {
  const claims = [
    { id: 'c1', status: 'Handed over' },
    { id: 'c2', status: 'Handed over' },
    { id: 'c3', status: 'Handed over' },
    { id: 'c4', status: 'Cancelled' },
  ]
  const handovers = [
    { id: 'c1', receiverId: 'f1', handedOverAt: '2026-11-01T10:00:00Z' },
    { id: 'c2', receiverId: 'f1', handedOverAt: '2026-11-03T10:00:00Z' },
    { id: 'c3', receiverId: 'f2', handedOverAt: '2026-11-04T10:00:00Z' },
    { id: 'c4', receiverId: 'f1', handedOverAt: '2026-11-05T10:00:00Z' },
    { id: 'c9', receiverId: 'f1', handedOverAt: '2026-11-06T10:00:00Z' },
  ]
  expect(getRecentHandovers('f1', handovers, claims, 5).map((record) => record.id)).toEqual(['c2', 'c1'])
  expect(getRecentHandovers('f1', handovers, claims, 1).map((record) => record.id)).toEqual(['c2'])
})

test('getInitials: first letters of the first two words', () => {
  expect(getInitials('Lim family')).toBe('LF')
  expect(getInitials('Sunrise Bakery Sdn Bhd')).toBe('SB')
  expect(getInitials('  tan ')).toBe('T')
})

// ---- History ----

// The Accounts of the History tests: a Food Partner with one extra outlet, and two Receivers
const historyAccounts = [
  { id: 'fp1', name: 'Sunrise Bakery', role: 'Food Partner', area: 'Georgetown', outlets: [{ id: 'O1', name: 'Gurney outlet', area: 'Gurney' }] },
  { id: 'r1', name: 'Pulau Harapan Food Bank', role: 'Receiver' },
  { id: 'f1', name: 'Lim family', role: 'Family' },
]

// A listing that has already Expired, so a Claim on it that was not Handed over is past
function makeExpiredListing(id, changes) {
  return makeListing({ id: id, itemName: 'Bread ' + id, expiryDate: '2020-01-02', pickupBy: '2020-01-01T20:00', ...changes })
}

// A Claim that ended a while ago, with the given status
function makeEndedClaim(id, listingId, status, changes) {
  return makeClaim({ id: id, listingId: listingId, status: status, createdAt: '2026-10-05T09:00:00.000Z', decidedAt: '2026-10-05T09:10:00.000Z', ...changes })
}

test('getClaimHistory: leaves out active Claims and shows each outcome', () => {
  const listings = [
    makeExpiredListing('L1', { outletId: 'O1' }),
    makeExpiredListing('L2'),
    makeExpiredListing('L3'),
    makeListing({ id: 'L4' }),
    makeListing({ id: 'L5' }),
    makeExpiredListing('L6'),
  ]
  const claims = [
    makeEndedClaim('C1', 'L1', 'Handed over', { handedOverAt: '2026-10-06T10:00:00.000Z' }),
    makeEndedClaim('C2', 'L2', 'Cancelled', { cancelReason: 'Receiver did not show up', decidedAt: '2026-10-07T10:00:00.000Z' }),
    makeEndedClaim('C3', 'L3', 'Cancelled', { cancelReason: 'Receiver asked to cancel', decidedAt: '2026-10-08T10:00:00.000Z' }),
    makeClaim({ id: 'C4', listingId: 'L4', status: 'Approved' }),
    makeClaim({ id: 'C5', listingId: 'L5' }),
    makeEndedClaim('C6', 'L6', 'Rejected', { receiverId: 'r2' }),
  ]
  const handovers = [{ id: 'C1', estimatedWeightKg: 2.5 }]
  const rows = getClaimHistory('r1', claims, listings, handovers, historyAccounts)
  // C4 and C5 are active, C6 is another Receiver's
  expect(rows.map((row) => row.id)).toEqual(['C3', 'C2', 'C1'])
  expect(rows[0]).toMatchObject({ outcome: 'Cancelled', late: true, link: '/listing/L3', outletName: '' })
  expect(rows[1]).toMatchObject({ outcome: 'No-show', late: false })
  expect(rows[2]).toMatchObject({
    outcome: 'Handed over',
    kg: 2.5,
    link: '/handover-record/C1',
    foodPartnerName: 'Sunrise Bakery',
    outletName: 'Gurney outlet',
    date: '2026-10-06T10:00:00.000Z',
  })
})

test('getClaimHistory: a Pending approval Claim that Timed out is past', () => {
  const listings = [makeListing({ id: 'L1' })]
  const claims = [makeClaim({ id: 'C1', listingId: 'L1', createdAt: minutesAgo(60) })]
  const rows = getClaimHistory('r1', claims, listings, [], historyAccounts)
  expect(rows.map((row) => row.outcome)).toEqual(['Timed out'])
})

test('isRecentOutcome: only an ended Claim from the last 24 hours', () => {
  const listing = makeExpiredListing('L1')
  expect(isRecentOutcome(makeEndedClaim('C1', 'L1', 'Rejected', { decidedAt: minutesAgo(60) }), listing)).toBe(true)
  expect(isRecentOutcome(makeEndedClaim('C1', 'L1', 'Rejected', { decidedAt: minutesAgo(25 * 60) }), listing)).toBe(false)
  expect(isRecentOutcome(makeClaim({ status: 'Approved' }), makeListing({}))).toBe(false)
  expect(isRecentOutcome(makeEndedClaim('C1', 'L1', 'Handed over', { handedOverAt: minutesAgo(30) }), listing)).toBe(true)
})

// The History rows of Food Partner fp1, for a fixed set of listings and Claims
function makeListingHistoryRows() {
  const listings = [
    makeExpiredListing('L1', { claimId: 'C1', estimatedWeightKg: 3 }),
    makeExpiredListing('L2', { outletId: 'O1', estimatedWeightKg: 4 }),
    makeExpiredListing('L3', { claimId: 'C3', estimatedWeightKg: 1.5 }),
    makeListing({ id: 'L4' }),
    makeListing({ id: 'L5', claimId: 'C5' }),
    makeListing({ id: 'L6', takenDown: true, createdAt: '2026-09-20T08:00:00.000Z', estimatedWeightKg: 2 }),
    makeExpiredListing('L7', { foodPartnerId: 'fp2' }),
  ]
  const claims = [
    makeEndedClaim('C1', 'L1', 'Handed over', { handedOverAt: '2026-10-06T10:00:00.000Z' }),
    makeEndedClaim('C3', 'L3', 'Cancelled', { cancelReason: 'Receiver did not show up', receiverId: 'f1', decidedAt: '2026-10-08T10:00:00.000Z' }),
    makeClaim({ id: 'C5', listingId: 'L5', status: 'Approved' }),
  ]
  const handovers = [{ id: 'C1', estimatedWeightKg: 2.8, receiverName: 'Lim family' }]
  return getListingHistory('fp1', listings, claims, handovers, historyAccounts)
}

test('getListingHistory: only Handed over, Expired and Taken down listings of this Food Partner', () => {
  // L4 is Available, L5 is Claimed, L7 is another Food Partner's.
  // Newest first: L3 (8 Oct), L1 (6 Oct), L6 (taken down, dated 20 Sep), L2 (Not collected, dated by its pickup-by in 2020)
  expect(makeListingHistoryRows().map((row) => row.id)).toEqual(['L3', 'L1', 'L6', 'L2'])
})

test('getListingHistory: outcomes, names, kg and links', () => {
  const rows = makeListingHistoryRows()
  const byId = (id) => rows.find((row) => row.id === id)
  expect(byId('L1')).toMatchObject({ outcome: 'Handed over', kg: 2.8, collectedBy: 'Lim family', link: '/handover-record/C1' })
  expect(byId('L2')).toMatchObject({ outcome: 'Not collected', kg: 4, outletName: 'Gurney outlet', collectedBy: '', link: '/listing/L2' })
  expect(byId('L3')).toMatchObject({ outcome: 'No-show', collectedBy: 'Lim family', link: '/listing/L3' })
  expect(byId('L6')).toMatchObject({ outcome: 'Taken down', link: '/listing/L6' })
})

test('filterHistory and getHistoryMonths: period and outcome', () => {
  const rows = makeListingHistoryRows()
  expect(filterHistory(rows, 'all', 'all').length).toBe(4)
  expect(filterHistory(rows, 'all', 'No-show').map((row) => row.id)).toEqual(['L3'])
  expect(filterHistory(rows, '2026-10', 'all').map((row) => row.id)).toEqual(['L3', 'L1'])
  expect(filterHistory(rows, '2026-10', 'Handed over').map((row) => row.id)).toEqual(['L1'])
  expect(getHistoryMonths(rows).map((option) => option.value)).toEqual(['all', '2026-10', '2026-09', '2020-01'])
  expect(getHistoryMonths(rows)[1].label).toBe('October 2026')
  expect(getHistoryMonths([])).toEqual([{ value: 'all', label: 'All time' }])
})

test('getListingHistoryTotals and getClaimHistoryTotals', () => {
  expect(getListingHistoryTotals(makeListingHistoryRows())).toEqual({ listings: 4, kg: 2.8, noShows: 1 })
  const rows = [
    { outcome: 'Handed over', kg: 1.2 },
    { outcome: 'Handed over', kg: 2.1 },
    { outcome: 'No-show', kg: 0 },
    { outcome: 'Rejected', kg: 0 },
  ]
  expect(getClaimHistoryTotals(rows)).toEqual({ handovers: 2, kg: 3.3, noShows: 1 })
  expect(getClaimHistoryTotals([])).toEqual({ handovers: 0, kg: 0, noShows: 0 })
})

test('filterHistory: Picked up late and Late cancellation pick rows by their flags', () => {
  const rows = [
    { id: 'C1', outcome: 'Handed over', latePickup: true, late: false, date: '2026-11-01T10:00:00.000Z' },
    { id: 'C2', outcome: 'Handed over', latePickup: false, late: false, date: '2026-11-02T10:00:00.000Z' },
    { id: 'C3', outcome: 'Cancelled', latePickup: false, late: true, date: '2026-11-03T10:00:00.000Z' },
    { id: 'C4', outcome: 'Cancelled', latePickup: false, late: false, date: '2026-11-04T10:00:00.000Z' },
  ]
  expect(filterHistory(rows, 'all', 'Picked up late').map((row) => row.id)).toEqual(['C1'])
  expect(filterHistory(rows, 'all', 'Late cancellation').map((row) => row.id)).toEqual(['C3'])
  expect(filterHistory(rows, 'all', 'Handed over').map((row) => row.id)).toEqual(['C1', 'C2'])
})

// ---- Slice 8 Part B: vans ----

import {
  CLAIMS_PER_VAN,
  VAN_HANDOVER_MESSAGE,
  checkVanForm,
  countVanClaimsToDeliver,
  getActiveVans,
  getNextVanNumber,
  getVanPlaces,
  canRequestVan,
  checkVanRequest,
  findVanDropoffClaim,
  findVanPickupClaim,
  getDriverRuns,
  getRoleLabel,
  getRunProgress,
  getRunStops,
  getVanBoardClaims,
  getVanLine,
  getVanLoad,
  getVanPlacesLeft,
  getVanPlacesTaken,
  getVanStage,
  getVanWindowLabel,
  getVanWindows,
  getVanHours,
  getVanHoursText,
  toggleVanWindow,
  getVanHourWindows,
  checkVanHours,
} from './rules'

// Wednesday 11 November 2026, 12:00 local time: the moment these tests run at
const VAN_NOW = new Date(2026, 10, 11, 12, 0)

// The three vans of the demo data, all Active
const testVans = [
  { id: '1', number: 1, plate: 'PKT 4821', vehicle: 'Toyota Hiace', status: 'Active' },
  { id: '2', number: 2, plate: 'PPQ 1907', vehicle: 'Nissan NV200', status: 'Active' },
  { id: '3', number: 3, plate: 'PRD 3365', vehicle: '', status: 'Active' },
]

// A local time on that day as an ISO text
function vanTime(hour, minute = 0) {
  return new Date(2026, 10, 11, hour, minute).toISOString()
}

// Runs a test with the clock set to VAN_NOW
function atVanNow(test) {
  vi.useFakeTimers()
  vi.setSystemTime(VAN_NOW)
  try {
    test()
  } finally {
    vi.useRealTimers()
  }
}

// A listing that can be taken by van today: picked up by 8 pm, from the Food Partner fp1
function makeVanListing(changes) {
  return makeListing({ id: 'V1', pickupBy: toDateTimeText(new Date(2026, 10, 11, 20, 0)), ...changes })
}

// A van Claim in the 6 pm window. Each test changes only the part under test.
function makeVanClaim(changes) {
  return makeClaim({
    id: 'VC1',
    listingId: 'V1',
    pickupMethod: 'van',
    vanWindowStart: vanTime(18),
    vanNumber: null,
    vanPickupCode: '',
    vanPickedUpAt: '',
    createdAt: new Date(VAN_NOW.getTime() - 60000).toISOString(),
    ...changes,
  })
}

// n Approved van Claims in the 6 pm window that hold a place, each on a listing of its own
function makeVanClaims(count) {
  const listings = []
  const claims = []
  for (let i = 0; i < count; i++) {
    listings.push(makeVanListing({ id: 'VL' + i, claimId: 'VCX' + i }))
    claims.push(makeVanClaim({ id: 'VCX' + i, listingId: 'VL' + i, receiverId: 'rx' + i, status: 'Approved' }))
  }
  return { listings, claims }
}

test('getVanWindowLabel: the window names, with am and pm', () => {
  expect(getVanWindowLabel(vanTime(8))).toBe('8–10 am')
  expect(getVanWindowLabel(vanTime(10))).toBe('10 am–12 pm')
  expect(getVanWindowLabel(vanTime(12))).toBe('12–2 pm')
  expect(getVanWindowLabel(vanTime(20))).toBe('8–10 pm')
})

test('getVanWindows: today windows that have not ended and start before the pickup-by time', () => {
  const listing = makeVanListing()
  // at 12:00 the 8-10 and 10-12 windows have ended; the pickup-by time is 8 pm, so the 8-10 pm window starts too late
  expect(getVanWindows(listing, VAN_NOW).map((window) => window.label)).toEqual(['12–2 pm', '2–4 pm', '4–6 pm', '6–8 pm'])
  expect(getVanWindows(listing, VAN_NOW)[0].start).toBe(vanTime(12))
  expect(getVanWindows(listing, VAN_NOW)[0].end).toBe(vanTime(14))
})

test('getVanWindows: the window we are in still counts, and a window that ended at this minute does not', () => {
  const listing = makeVanListing()
  expect(getVanWindows(listing, new Date(2026, 10, 11, 13, 59))[0].label).toBe('12–2 pm')
  expect(getVanWindows(listing, new Date(2026, 10, 11, 14, 0))[0].label).toBe('2–4 pm')
})

test('getVanWindows: only the windows inside van hours, from 8 am to 10 pm', () => {
  const late = makeVanListing({ pickupBy: toDateTimeText(new Date(2026, 10, 11, 23, 0)) })
  expect(getVanWindows(late, new Date(2026, 10, 11, 5, 0))).toHaveLength(7)
  expect(getVanWindows(late, new Date(2026, 10, 11, 5, 0))[0].label).toBe('8–10 am')
  expect(getVanWindows(late, new Date(2026, 10, 11, 5, 0))[6].label).toBe('8–10 pm')
  // after 10 pm there is nothing left
  expect(getVanWindows(late, new Date(2026, 10, 11, 22, 30))).toEqual([])
})

test('getVanWindows: a pickup-by time before the next window gives none', () => {
  const listing = makeVanListing({ pickupBy: toDateTimeText(new Date(2026, 10, 11, 12, 0)) })
  expect(getVanWindows(listing, VAN_NOW)).toEqual([])
  // 12:30: the window we are in starts before the pickup-by time
  const later = makeVanListing({ pickupBy: toDateTimeText(new Date(2026, 10, 11, 12, 30)) })
  expect(getVanWindows(later, VAN_NOW).map((window) => window.label)).toEqual(['12–2 pm'])
})

test('getVanPlacesTaken: counts Pending approval, Approved and Handed over, and frees the others', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1' })]
    const claims = [
      makeVanClaim({ id: 'A', status: 'Pending approval' }),
      makeVanClaim({ id: 'B', status: 'Approved' }),
      makeVanClaim({ id: 'C', status: 'Handed over' }),
      makeVanClaim({ id: 'D', status: 'Cancelled' }),
      makeVanClaim({ id: 'E', status: 'Rejected' }),
      // Pending approval for 45 minutes: Timed out, so its place is free
      makeVanClaim({ id: 'F', status: 'Pending approval', createdAt: minutesAgo(45) }),
      // another window, and a self-pickup
      makeVanClaim({ id: 'G', status: 'Approved', vanWindowStart: vanTime(16) }),
      makeClaim({ id: 'H', status: 'Approved' }),
    ]
    expect(getVanPlacesTaken(vanTime(18), claims, listings)).toBe(3)
    expect(getVanPlacesTaken(vanTime(16), claims, listings)).toBe(1)
    expect(getVanPlacesTaken(vanTime(14), claims, listings)).toBe(0)
  })
})

test('getVanPlacesLeft: a window holds 9 places, first come, first served, with none kept back', () => {
  atVanNow(() => {
    expect(getVanPlaces(testVans)).toBe(9)
    const none = makeVanClaims(0)
    expect(getVanPlacesLeft(vanTime(18), none.claims, none.listings, testVans)).toEqual({ left: 9, full: false })
    // 7 taken: 2 places are left for everyone, whatever the Reliability score
    const seven = makeVanClaims(7)
    expect(getVanPlacesLeft(vanTime(18), seven.claims, seven.listings, testVans)).toEqual({ left: 2, full: false })
    const nine = makeVanClaims(9)
    expect(getVanPlacesLeft(vanTime(18), nine.claims, nine.listings, testVans)).toEqual({ left: 0, full: true })
    // a van In repair takes 3 places away: only 6 places are left, so 7 taken is full
    const inRepair = [testVans[0], testVans[1], { ...testVans[2], status: 'In repair' }]
    expect(getVanPlacesLeft(vanTime(18), seven.claims, seven.listings, inRepair)).toEqual({ left: 0, full: true })
    expect(getVanPlacesLeft(vanTime(18), none.claims, none.listings, inRepair)).toEqual({ left: 6, full: false })
    // no vans in the list: no places
    expect(getVanPlacesLeft(vanTime(18), none.claims, none.listings, [])).toEqual({ left: 0, full: true })
  })
})

// A Food Partner Account with a map pin, and a Receiver with one
const vanFoodPartner = { id: 'fp1', name: 'Sunrise Bakery', role: 'Food Partner', lat: 5.4177, lng: 100.3379, outlets: [] }
const vanReceiver = { id: 'r1', name: 'Pulau Harapan Food Bank', role: 'Receiver', lat: 5.39, lng: 100.313 }

test('canRequestVan: a Receiver with a pin, an outlet with a pin and a window', () => {
  expect(canRequestVan(vanReceiver, makeVanListing(), vanFoodPartner, VAN_NOW)).toBe(true)
})

test('canRequestVan: never a Family', () => {
  expect(canRequestVan({ ...vanReceiver, role: 'Family' }, makeVanListing(), vanFoodPartner, VAN_NOW)).toBe(false)
})

test('canRequestVan: not when the Receiver or the outlet has no pin', () => {
  expect(canRequestVan({ id: 'r1', role: 'Receiver' }, makeVanListing(), vanFoodPartner, VAN_NOW)).toBe(false)
  expect(canRequestVan(vanReceiver, makeVanListing(), { ...vanFoodPartner, lat: undefined, lng: undefined }, VAN_NOW)).toBe(false)
})

test('canRequestVan: not when no window is offered', () => {
  const tooSoon = makeVanListing({ pickupBy: toDateTimeText(new Date(2026, 10, 11, 11, 0)) })
  expect(canRequestVan(vanReceiver, tooSoon, vanFoodPartner, VAN_NOW)).toBe(false)
})

test('checkVanRequest: fine, window gone, not allowed and fully booked', () => {
  atVanNow(() => {
    const listing = makeVanListing()
    expect(checkVanRequest(vanReceiver, listing, vanFoodPartner, vanTime(16), [], [], VAN_NOW, testVans)).toBe('')
    expect(checkVanRequest(vanReceiver, listing, vanFoodPartner, vanTime(10), [], [], VAN_NOW, testVans)).toContain('no longer available')
    expect(checkVanRequest({ ...vanReceiver, role: 'Family' }, listing, vanFoodPartner, vanTime(16), [], [], VAN_NOW, testVans)).toContain('not available')
    // 7 taken still has room; 9 taken is full
    const seven = makeVanClaims(7)
    expect(checkVanRequest(vanReceiver, listing, vanFoodPartner, vanTime(18), seven.claims, seven.listings, VAN_NOW, testVans)).toBe('')
    const nine = makeVanClaims(9)
    expect(checkVanRequest(vanReceiver, listing, vanFoodPartner, vanTime(18), nine.claims, nine.listings, VAN_NOW, testVans)).toContain('fully booked')
  })
})

test('getVanStage: the six stages of a van Claim', () => {
  atVanNow(() => {
    const listing = makeVanListing()
    expect(getVanStage(makeVanClaim({ status: 'Pending approval' }), listing)).toBe('Waiting for Food Partner')
    expect(getVanStage(makeVanClaim({ status: 'Approved' }), listing)).toBe('Needs a van')
    expect(getVanStage(makeVanClaim({ status: 'Approved', vanNumber: 2 }), listing)).toBe('Van assigned')
    expect(getVanStage(makeVanClaim({ status: 'Approved', vanNumber: 2, vanPickedUpAt: vanTime(12) }), listing)).toBe('With the van')
    expect(getVanStage(makeVanClaim({ status: 'Handed over', vanNumber: 2, vanPickedUpAt: vanTime(12) }), listing)).toBe('Delivered')
    expect(getVanStage(makeVanClaim({ status: 'Cancelled' }), listing)).toBe('Cancelled')
    expect(getVanStage(makeVanClaim({ status: 'Rejected' }), listing)).toBe('Cancelled')
    expect(getVanStage(makeVanClaim({ status: 'Pending approval', createdAt: minutesAgo(45) }), listing)).toBe('Cancelled')
  })
})

test('getVanLine: the window and where the van is', () => {
  atVanNow(() => {
    const listing = makeVanListing()
    expect(getVanLine(makeVanClaim({ status: 'Approved', vanNumber: 1 }), listing)).toBe('Van · 6–8 pm · Van 1 assigned')
    expect(getVanLine(makeVanClaim({ status: 'Approved' }), listing)).toBe('Van · 6–8 pm · Van booked')
  })
})

test('getRoleLabel: a Van Driver also says its van', () => {
  expect(getRoleLabel({ role: 'Van Driver', vanNumber: 1 })).toBe('Van Driver · Van 1')
  expect(getRoleLabel({ role: 'Receiver' })).toBe('Receiver')
})

test('getCancelReasons: no No-show on a van Claim, even after the pickup-by time', () => {
  const listing = makeVanListing({ pickupBy: toDateTimeText(new Date(2020, 0, 1, 10, 0)) })
  expect(getCancelReasons('Food Partner', listing)).toContain('Receiver did not show up')
  expect(getCancelReasons('Food Partner', listing, makeVanClaim({}))).not.toContain('Receiver did not show up')
  expect(getCancelReasons('Food Partner', listing, makeClaim({}))).toContain('Receiver did not show up')
})

test('getVanLoad: the Claims a van already has in a window, not counting the one being moved', () => {
  const claims = [
    makeVanClaim({ id: 'A', status: 'Approved', vanNumber: 1 }),
    makeVanClaim({ id: 'B', status: 'Handed over', vanNumber: 1 }),
    makeVanClaim({ id: 'C', status: 'Cancelled', vanNumber: 1 }),
    makeVanClaim({ id: 'D', status: 'Approved', vanNumber: 2 }),
    makeVanClaim({ id: 'E', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(16) }),
  ]
  expect(getVanLoad(1, vanTime(18), claims, '')).toBe(2)
  expect(getVanLoad(1, vanTime(18), claims, 'A')).toBe(1)
  expect(getVanLoad(3, vanTime(18), claims, '')).toBe(0)
  expect(CLAIMS_PER_VAN).toBe(3)
})

test('getVanBoardClaims: today van Claims by window, without early cancels, Rejected and Timed out', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1' })]
    const claims = [
      makeVanClaim({ id: 'A', status: 'Approved', vanWindowStart: vanTime(18) }),
      makeVanClaim({ id: 'B', status: 'Pending approval', vanWindowStart: vanTime(14) }),
      makeVanClaim({ id: 'C', status: 'Cancelled', vanNumber: 2, vanWindowStart: vanTime(14) }),
      makeVanClaim({ id: 'D', status: 'Cancelled' }),
      makeVanClaim({ id: 'E', status: 'Rejected' }),
      makeVanClaim({ id: 'F', status: 'Approved', vanWindowStart: new Date(2026, 10, 12, 10).toISOString() }),
      makeClaim({ id: 'G', status: 'Approved' }),
    ]
    expect(getVanBoardClaims(claims, listings, VAN_NOW).map((entry) => entry.claim.id)).toEqual(['B', 'C', 'A'])
  })
})

// The Accounts of the run sheet tests
const runAccounts = [
  { id: 'fp1', name: 'Sunrise Bakery', role: 'Food Partner', phone: '012-1', area: 'George Town', lat: 5.4177, lng: 100.3379, outlets: [] },
  { id: 'fp3', name: 'Kapitan Kitchen', role: 'Food Partner', phone: '012-3', area: 'Bayan Lepas', lat: 5.296, lng: 100.263, outlets: [] },
  { id: 'r1', name: 'Harapan Food Bank', role: 'Receiver', phone: '012-5', area: 'Jelutong', lat: 5.39, lng: 100.313 },
  { id: 'r2', name: 'Seri Damai Shelter', role: 'Receiver', phone: '012-6', area: 'Air Itam', lat: 5.403, lng: 100.276 },
]

// A run of Van 1 in the 6 pm window with three Claims, in the order they were given to the van:
// RA is picked up, RB is Approved and waiting, RC was cancelled by Sunrise Bakery after the van was given
function makeRunData() {
  const listings = [
    makeVanListing({ id: 'VA', foodPartnerId: 'fp1', itemName: 'Bread', quantity: '20 loaves', estimatedWeightKg: 8 }),
    makeVanListing({ id: 'VB', foodPartnerId: 'fp3', itemName: 'Crackers', quantity: '8 cartons', estimatedWeightKg: 6 }),
    makeVanListing({ id: 'VC', foodPartnerId: 'fp1', itemName: 'Buns', quantity: '30 pieces' }),
  ]
  const claims = [
    makeVanClaim({ id: 'RA', listingId: 'VA', receiverId: 'r1', status: 'Approved', vanNumber: 1, vanAssignedAt: vanTime(11, 0), vanPickedUpAt: vanTime(11, 42) }),
    makeVanClaim({ id: 'RB', listingId: 'VB', receiverId: 'r2', status: 'Approved', vanNumber: 1, vanAssignedAt: vanTime(11, 5) }),
    makeVanClaim({
      id: 'RC',
      listingId: 'VC',
      receiverId: 'r1',
      status: 'Cancelled',
      vanNumber: 1,
      vanAssignedAt: vanTime(11, 10),
      decidedAt: vanTime(11, 40),
      cancelledById: 'fp1',
      cancelReason: 'Food is no longer available',
    }),
    // another van's Claim, and a Claim cancelled before it had a van: neither is on this sheet
    makeVanClaim({ id: 'RD', listingId: 'VA', status: 'Approved', vanNumber: 2 }),
    makeVanClaim({ id: 'RE', listingId: 'VA', status: 'Cancelled' }),
  ]
  return { listings, claims }
}

test('getRunStops: all the pickups first, then all the drop-offs, numbered in the order given to the van', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const stops = getRunStops(1, vanTime(18), claims, listings, runAccounts)
    expect(stops.map((stop) => [stop.number, stop.kind, stop.claimId])).toEqual([
      [1, 'pickup', 'RA'],
      [2, 'pickup', 'RB'],
      [3, 'pickup', 'RC'],
      [4, 'dropoff', 'RA'],
      [5, 'dropoff', 'RB'],
      [6, 'dropoff', 'RC'],
    ])
    expect(stops[0].name).toBe('Sunrise Bakery')
    expect(stops[0].detail).toBe('Bread · 20 loaves · 8 kg')
    expect(stops[3].name).toBe('Harapan Food Bank')
  })
})

test('getRunStops: Picked up, Next, Waiting and Cancelled', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const stops = getRunStops(1, vanTime(18), claims, listings, runAccounts)
    expect(stops.map((stop) => stop.status)).toEqual(['Picked up 11:42', 'Next', 'Cancelled', 'Waiting', 'Waiting', 'Cancelled'])
    expect(stops.map((stop) => stop.state)).toEqual(['done', 'next', 'cancelled', 'waiting', 'waiting', 'cancelled'])
    expect(stops[2].cancelText).toBe('Cancelled by Sunrise Bakery at 11:40: "Food is no longer available". Skip this stop.')
    expect(stops[5].cancelText).toBe('Goes with stop 3, which was cancelled.')
  })
})

test('getRunStops: the Next stop moves on to the drop-offs, and a delivery is Delivered', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    // RB is picked up too, and RA is delivered
    claims[1] = { ...claims[1], vanPickedUpAt: vanTime(11, 50) }
    claims[0] = { ...claims[0], status: 'Handed over', handedOverAt: vanTime(12, 5) }
    const stops = getRunStops(1, vanTime(18), claims, listings, runAccounts)
    expect(stops.map((stop) => stop.status)).toEqual(['Picked up 11:42', 'Picked up 11:50', 'Cancelled', 'Delivered 12:05', 'Next', 'Cancelled'])
    expect(getRunProgress(stops)).toEqual({ done: 3, total: 4 })
  })
})

test('getDriverRuns: the windows of a van today, the ones that have not ended first', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    claims.push(makeVanClaim({ id: 'RF', listingId: 'VA', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(8) }))
    claims.push(makeVanClaim({ id: 'RG', listingId: 'VA', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(14) }))
    const runs = getDriverRuns(1, claims, listings, VAN_NOW)
    expect(runs.map((run) => [run.label, run.ended])).toEqual([
      ['2–4 pm', false],
      ['6–8 pm', false],
      ['8–10 am', true],
    ])
    expect(getDriverRuns(3, claims, listings, VAN_NOW)).toEqual([])
  })
})

test('findVanPickupClaim: finds the Approved van Claim of this Food Partner, in any case and with spaces', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1', foodPartnerId: 'fp1' })]
    const claims = [makeVanClaim({ status: 'Approved', vanNumber: 1, vanPickupCode: 'VQK7M2' })]
    const found = findVanPickupClaim(' vqk 7m2 ', 'fp1', claims, listings)
    expect(found.message).toBe('')
    expect(found.claim.id).toBe('VC1')
    expect(found.listing.id).toBe('V1')
  })
})

test('findVanPickupClaim: refuses an empty, unknown or other Food Partner code with the general sentence', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1', foodPartnerId: 'fp1' })]
    const claims = [makeVanClaim({ status: 'Approved', vanNumber: 1, vanPickupCode: 'VQK7M2' })]
    const general = "This code doesn't match any of your Approved Claims"
    expect(findVanPickupClaim('', 'fp1', claims, listings).message).toBe(general)
    expect(findVanPickupClaim('ZZZZZZ', 'fp1', claims, listings).message).toBe(general)
    expect(findVanPickupClaim('VQK7M2', 'fp2', claims, listings).message).toBe(general)
  })
})

test('findVanPickupClaim: refuses a Claim already given to the van, handed over or cancelled', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1', foodPartnerId: 'fp1' })]
    const pickedUp = [makeVanClaim({ status: 'Approved', vanNumber: 1, vanPickupCode: 'VQK7M2', vanPickedUpAt: vanTime(11) })]
    expect(findVanPickupClaim('VQK7M2', 'fp1', pickedUp, listings).message).toBe('Already given to the van')
    const handedOver = [makeVanClaim({ status: 'Handed over', vanNumber: 1, vanPickupCode: 'VQK7M2' })]
    expect(findVanPickupClaim('VQK7M2', 'fp1', handedOver, listings).message).toBe('Already handed over')
    const cancelled = [makeVanClaim({ status: 'Cancelled', vanNumber: 1, vanPickupCode: 'VQK7M2' })]
    expect(findVanPickupClaim('VQK7M2', 'fp1', cancelled, listings).message).toBe('This Claim was cancelled')
  })
})

test('findHandoverClaim: the Food Partner cannot hand over a van Claim, it goes by van', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1', foodPartnerId: 'fp1' })]
    const claims = [makeVanClaim({ status: 'Approved', vanNumber: 1, handoverCode: 'K7M2QX', inspection: makeInspection({}) })]
    const found = findHandoverClaim('K7M2QX', 'fp1', claims, listings)
    expect(found.claim).toBe(null)
    expect(found.message).toBe(VAN_HANDOVER_MESSAGE)
    expect(VAN_HANDOVER_MESSAGE).toBe('This Claim goes by van. The van driver scans this QR at drop-off.')
  })
})

test('findVanDropoffClaim: the driver of the van, after the pickup', () => {
  atVanNow(() => {
    const listings = [makeVanListing({ id: 'V1' })]
    const base = { status: 'Approved', vanNumber: 1, handoverCode: 'K7M2QX', inspection: makeInspection({}), vanPickedUpAt: vanTime(11) }
    const found = findVanDropoffClaim('k7m2qx', 1, [makeVanClaim(base)], listings)
    expect(found.message).toBe('')
    expect(found.claim.id).toBe('VC1')
    // another van, a Claim not picked up yet, and a self-pickup Claim
    expect(findVanDropoffClaim('K7M2QX', 2, [makeVanClaim(base)], listings).claim).toBe(null)
    expect(findVanDropoffClaim('K7M2QX', 1, [makeVanClaim({ ...base, vanPickedUpAt: '' })], listings).message).toContain('not given this food')
    expect(findVanDropoffClaim('K7M2QX', 1, [makeVanClaim({ ...base, pickupMethod: 'self' })], listings).claim).toBe(null)
    expect(findVanDropoffClaim('', 1, [makeVanClaim(base)], listings).claim).toBe(null)
  })
})

test('seed data: three Van Drivers, one for each van', () => {
  const drivers = demoAccounts.filter((demo) => demo.role === 'Van Driver')
  expect(drivers.map((driver) => [driver.name, driver.email, driver.vanNumber])).toEqual([
    ['Ahmad', 'driver1@mealhub.demo', 1],
    ['Siva', 'driver2@mealhub.demo', 2],
    ['Mei Ling', 'driver3@mealhub.demo', 3],
  ])
  drivers.forEach((driver) => {
    expect(driver.verification).toBe('Verified')
    expect(driver.phone).not.toBe('')
  })
})

// The seed's van Claims need a window that has not ended today, so they depend on the reset time
test('seed data: the van Claims sit in the current or next van window, or tomorrow morning when none is left today', () => {
  const uids = {}
  demoAccounts.forEach((demo) => {
    uids[demo.key] = demo.key
  })
  vi.useFakeTimers()
  try {
    // 12:00: the current 12-2 window has 2 hours left
    vi.setSystemTime(VAN_NOW)
    let seed = makeSeedData(uids)
    // the van Claims of the window (the van history on earlier days has listings LVP1 and up)
    const vanClaims = seed.claims.filter((claim) => claim.pickupMethod === 'van' && !claim.listingId.startsWith('LVP'))
    // CV1 to CV3 are the three stages the Admin sees first, CV4 and CV5 are assigned to a van, and the last four are delivered
    expect(vanClaims.map((claim) => getVanStage(claim, seed.listings.find((entry) => entry.id === claim.listingId)))).toEqual([
      'With the van',
      'Needs a van',
      'Waiting for Food Partner',
      'Van assigned',
      'Delivered',
      'Delivered',
      'Delivered',
      'Delivered',
      'Delivered',
    ])
    vanClaims.forEach((claim) => {
      const listing = seed.listings.find((entry) => entry.id === claim.listingId)
      expect(claim.vanWindowStart).toBe(vanTime(12))
      // the listing is picked up after the window starts, so the van fits it
      expect(new Date(listing.pickupBy) > new Date(claim.vanWindowStart)).toBe(true)
    })
    expect(vanClaims[0].vanNumber).toBe(1)
    expect(vanClaims[0].vanPickupCode).toHaveLength(HANDOVER_CODE_LENGTH)

    // 13:45: only 15 minutes left of 12-2, so the next window is used
    vi.setSystemTime(new Date(2026, 10, 11, 13, 45))
    seed = makeSeedData(uids)
    expect(seed.claims.find((claim) => claim.id === 'CV1').vanWindowStart).toBe(vanTime(14))

    // 21:45: no window is left today, so tomorrow's first window (8-10 am) is used
    vi.setSystemTime(new Date(2026, 10, 11, 21, 45))
    seed = makeSeedData(uids)
    expect(seed.claims.find((claim) => claim.id === 'CV1').vanWindowStart).toBe(new Date(2026, 10, 12, 8).toISOString())
  } finally {
    vi.useRealTimers()
  }
})

// ---- Admin van pages: Van requests and Van status ----

import {
  filterVanRequests,
  getDayLabel,
  getDayWindows,
  getDefaultVanSelection,
  getValidDay,
  getVanCell,
  getVanChangePreview,
  getVanChoices,
  getVanDayTotals,
  getVanRequestAction,
  getVanRequestCounts,
  getVanRequestGroups,
  getVanRequestStatusText,
  getVanRun,
  moveDay,
} from './rules'

test('getDayLabel: Today, Yesterday, Tomorrow, or just the date', () => {
  expect(getDayLabel('2026-11-11', VAN_NOW)).toBe('Today, Wed 11 Nov')
  expect(getDayLabel('2026-11-10', VAN_NOW)).toBe('Yesterday, Tue 10 Nov')
  expect(getDayLabel('2026-11-12', VAN_NOW)).toBe('Tomorrow, Thu 12 Nov')
  expect(getDayLabel('2026-11-09', VAN_NOW)).toBe('Mon 9 Nov')
})

test('moveDay and getValidDay: arrows move one day, a bad address day becomes today', () => {
  expect(moveDay('2026-11-30', 1)).toBe('2026-12-01')
  expect(moveDay('2026-11-01', -1)).toBe('2026-10-31')
  expect(getValidDay('2026-11-05', VAN_NOW)).toBe('2026-11-05')
  expect(getValidDay('2026-02-31', VAN_NOW)).toBe('2026-11-11')
  expect(getValidDay('tomorrow', VAN_NOW)).toBe('2026-11-11')
  expect(getValidDay(null, VAN_NOW)).toBe('2026-11-11')
})

test('getDayWindows: seven windows, the one that is on now is current and earlier ones have ended', () => {
  const windows = getDayWindows('2026-11-11', VAN_NOW)
  expect(windows.map((window) => window.label)).toEqual(['8–10 am', '10 am–12 pm', '12–2 pm', '2–4 pm', '4–6 pm', '6–8 pm', '8–10 pm'])
  expect(windows.map((window) => window.ended)).toEqual([true, true, false, false, false, false, false])
  expect(windows.filter((window) => window.current).map((window) => window.hour)).toEqual([12])
  // a past day has only ended windows, a future day has none that ended or are on
  expect(getDayWindows('2026-11-10', VAN_NOW).every((window) => window.ended && !window.current)).toBe(true)
  expect(getDayWindows('2026-11-12', VAN_NOW).every((window) => !window.ended && !window.current)).toBe(true)
})

// Van Claims for the Van requests page: one waiting, two needing a van, one with a van, one cancelled after it had a van
function makeRequestData() {
  const listings = [
    makeVanListing({ id: 'Q1', itemName: 'One' }),
    makeVanListing({ id: 'Q2', itemName: 'Two' }),
    makeVanListing({ id: 'Q3', itemName: 'Three' }),
    makeVanListing({ id: 'Q4', itemName: 'Four' }),
    makeVanListing({ id: 'Q5', itemName: 'Five' }),
  ]
  const claims = [
    makeVanClaim({ id: 'QA', listingId: 'Q1', vanWindowStart: vanTime(14) }),
    makeVanClaim({ id: 'QB', listingId: 'Q2', status: 'Approved', vanWindowStart: vanTime(14), createdAt: vanTime(11, 1) }),
    makeVanClaim({ id: 'QC', listingId: 'Q3', status: 'Approved', vanWindowStart: vanTime(16), createdAt: vanTime(11, 2) }),
    makeVanClaim({ id: 'QD', listingId: 'Q4', status: 'Approved', vanNumber: 2, vanWindowStart: vanTime(14), createdAt: vanTime(11, 3) }),
    makeVanClaim({ id: 'QE', listingId: 'Q5', status: 'Cancelled', vanNumber: 1, vanWindowStart: vanTime(16), createdAt: vanTime(11, 4) }),
  ]
  return { listings, claims }
}

test('getVanRequestCounts and filterVanRequests: the tabs of the Van requests page', () => {
  atVanNow(() => {
    const { listings, claims } = makeRequestData()
    const board = getVanBoardClaims(claims, listings, VAN_NOW)
    expect(getVanRequestCounts(board)).toEqual({ needs: 2, waiting: 1, has: 2, all: 5 })
    expect(filterVanRequests(board, 'needs').map((entry) => entry.claim.id)).toEqual(['QB', 'QC'])
    expect(filterVanRequests(board, 'waiting').map((entry) => entry.claim.id)).toEqual(['QA'])
    expect(filterVanRequests(board, 'has').map((entry) => entry.claim.id)).toEqual(['QD', 'QE'])
    expect(filterVanRequests(board, 'all')).toHaveLength(5)
  })
})

test('getVanRequestGroups: grouped by window with places taken and the window that is on', () => {
  atVanNow(() => {
    const { listings, claims } = makeRequestData()
    const board = getVanBoardClaims(claims, listings, VAN_NOW)
    const groups = getVanRequestGroups(board, claims, listings, new Date(2026, 10, 11, 14, 30))
    expect(groups.map((group) => [group.label, group.taken, group.current, group.ended])).toEqual([
      ['2–4 pm', 3, true, false],
      ['4–6 pm', 1, false, false],
    ])
  })
})

test('getVanRequestAction and getVanRequestStatusText: assign, move, or words', () => {
  atVanNow(() => {
    const { listings, claims } = makeRequestData()
    const find = (id) => claims.find((claim) => claim.id === id)
    const listingOf = (claim) => listings.find((listing) => listing.id === claim.listingId)
    expect(getVanRequestAction(find('QB'), listingOf(find('QB')), VAN_NOW)).toBe('assign')
    expect(getVanRequestAction(find('QD'), listingOf(find('QD')), VAN_NOW)).toBe('move')
    expect(getVanRequestAction(find('QA'), listingOf(find('QA')), VAN_NOW)).toBe('none')
    expect(getVanRequestStatusText(find('QA'), listingOf(find('QA')), VAN_NOW)).toMatch(/Waiting for the Food Partner/)
    expect(getVanRequestStatusText(find('QE'), listingOf(find('QE')), VAN_NOW)).toMatch(/Cancelled/)
    // once the 2-4 pm window has ended nothing can change
    const later = new Date(2026, 10, 11, 16, 0)
    expect(getVanRequestAction(find('QB'), listingOf(find('QB')), later)).toBe('none')
    expect(getVanRequestStatusText(find('QB'), listingOf(find('QB')), later)).toMatch(/window has ended/)
  })
})

test('getVanChoices: only Active vans are offered, but the van that already has the Claim stays in the list', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const accounts = [...runAccounts]
    const vans = [testVans[0], { ...testVans[1], status: 'In repair' }, testVans[2]]
    const claim = makeVanClaim({ id: 'RN', listingId: 'VA', receiverId: 'r2', status: 'Approved' })
    expect(getVanChoices(claim, claims, listings, accounts, vans).map((choice) => choice.number)).toEqual([1, 3])
    // a Claim already on the van that went In repair keeps it in the list
    const onRepair = { ...claim, vanNumber: 2 }
    expect(getVanChoices(onRepair, claims, listings, accounts, vans).map((choice) => choice.number)).toEqual([1, 2, 3])
    expect(getVanChoices(claim, claims, listings, accounts, [])).toEqual([])
  })
})

test('getActiveVans and getVanPlaces: only Active vans count, lowest number first, and no list means no places', () => {
  const vans = [
    { number: 3, plate: 'C', vehicle: '', status: 'Active' },
    { number: 2, plate: 'B', vehicle: '', status: 'In repair' },
    { number: 1, plate: 'A', vehicle: '', status: 'Active' },
  ]
  expect(getActiveVans(vans).map((van) => van.number)).toEqual([1, 3])
  expect(getVanPlaces(vans)).toBe(6)
  expect(getVanPlaces([])).toBe(0)
  expect(getVanPlaces(undefined)).toBe(0)
})

test('getNextVanNumber: one more than the highest number, or 1 when there are no vans', () => {
  expect(getNextVanNumber([])).toBe(1)
  expect(getNextVanNumber(testVans)).toBe(4)
  // a gap is not filled: after Van 1 and Van 5 comes Van 6
  expect(getNextVanNumber([{ number: 1 }, { number: 5 }])).toBe(6)
})

test('checkVanForm: the plate is needed (2 to 12 characters) and unique, the vehicle is up to 60 characters', () => {
  const fine = { number: 4, plate: 'abc 123', vehicle: '' }
  expect(checkVanForm(fine, testVans, true)).toBe('')
  expect(checkVanForm({ ...fine, plate: '' }, testVans, true)).toContain('2 to 12')
  expect(checkVanForm({ ...fine, plate: '   ' }, testVans, true)).toContain('2 to 12')
  expect(checkVanForm({ ...fine, plate: 'A' }, testVans, true)).toContain('2 to 12')
  expect(checkVanForm({ ...fine, plate: 'AB' }, testVans, true)).toBe('')
  expect(checkVanForm({ ...fine, plate: '1234567890123' }, testVans, true)).toContain('2 to 12')
  expect(checkVanForm({ ...fine, plate: ' 123456789012 ' }, testVans, true)).toBe('')
  expect(checkVanForm({ ...fine, vehicle: 'x'.repeat(60) }, testVans, true)).toBe('')
  expect(checkVanForm({ ...fine, vehicle: 'x'.repeat(61) }, testVans, true)).toContain('60')
  // another van has the plate, in any case and with spaces around it
  expect(checkVanForm({ ...fine, plate: ' pkt 4821 ' }, testVans, true)).toContain('already has the plate PKT 4821')
  // a van keeps its own plate when it is edited
  expect(checkVanForm({ number: 1, plate: 'pkt 4821', vehicle: 'New vehicle' }, testVans, false)).toBe('')
  // a new van cannot take the number of a van that exists
  expect(checkVanForm({ ...fine, number: 2 }, testVans, true)).toContain('already exists')
})

test('countVanClaimsToDeliver: Claims on the van still to deliver, in windows that have not ended', () => {
  atVanNow(() => {
    // 12:00 now. The 12-2 pm window is on, 8-10 am has ended
    const listings = [1, 2, 3, 4, 5, 6].map((n) => makeVanListing({ id: 'DL' + n, claimId: 'DC' + n }))
    const claims = [
      // assigned, window on: counts
      makeVanClaim({ id: 'DC1', listingId: 'DL1', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(12) }),
      // with the van (picked up): counts
      makeVanClaim({ id: 'DC2', listingId: 'DL2', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(14), vanPickedUpAt: '2026-11-11T12:30:00.000Z' }),
      // delivered: does not count
      makeVanClaim({ id: 'DC3', listingId: 'DL3', status: 'Handed over', vanNumber: 1, vanWindowStart: vanTime(12) }),
      // cancelled: does not count
      makeVanClaim({ id: 'DC4', listingId: 'DL4', status: 'Cancelled', vanNumber: 1, vanWindowStart: vanTime(12) }),
      // window already ended: does not count
      makeVanClaim({ id: 'DC5', listingId: 'DL5', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(8) }),
      // another van: does not count
      makeVanClaim({ id: 'DC6', listingId: 'DL6', status: 'Approved', vanNumber: 2, vanWindowStart: vanTime(12) }),
    ]
    expect(countVanClaimsToDeliver(1, claims, listings, VAN_NOW)).toBe(2)
    expect(countVanClaimsToDeliver(2, claims, listings, VAN_NOW)).toBe(1)
    expect(countVanClaimsToDeliver(3, claims, listings, VAN_NOW)).toBe(0)
  })
})

test('getRoleLabel: a Van Driver with no van is just Van Driver', () => {
  expect(getRoleLabel({ role: 'Van Driver', vanNumber: 2 })).toBe('Van Driver · Van 2')
  expect(getRoleLabel({ role: 'Van Driver', vanNumber: null })).toBe('Van Driver')
  expect(getDriverRuns(null, [{ id: 'x', listingId: 'L', pickupMethod: 'van', vanNumber: null, vanWindowStart: vanTime(12) }], [{ id: 'L' }], VAN_NOW)).toEqual([])
})

test('getVanChoices and getVanChangePreview: the load of each van and what a change does to its run', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const accounts = [
      ...runAccounts,
      { id: 'd1', name: 'Ahmad', role: 'Van Driver', vanNumber: 1 },
      { id: 'd2', name: 'Siva', role: 'Van Driver', vanNumber: 2 },
    ]
    // a new Claim in the same window that needs a van
    claims.push(makeVanClaim({ id: 'RN', listingId: 'VA', receiverId: 'r2', status: 'Approved' }))
    const claim = claims.find((entry) => entry.id === 'RN')
    const choices = getVanChoices(claim, claims, listings, accounts, testVans)
    // Van 1 has RA and RB (RC is cancelled and does not count): 2 of 3, next stop is RB's Food Partner
    expect(choices[0]).toMatchObject({ number: 1, driverName: 'Ahmad', load: 2, full: false, current: false })
    expect(choices[0].detail).toBe('2 of 3 · next stop Kapitan Kitchen')
    expect(choices[1]).toMatchObject({ number: 2, driverName: 'Siva', load: 1 })
    expect(choices[2]).toMatchObject({ number: 3, driverName: '', load: 0, detail: '0 of 3 · free' })
    // Van 1: RA and RB are 4 stops, RN makes 6 stops and 3 Claims
    expect(getVanChangePreview(claim, 1, claims, listings, accounts)).toEqual({ stops: 6, claims: 3 })
    expect(getVanChangePreview(claim, 3, claims, listings, accounts)).toEqual({ stops: 2, claims: 1 })
    // a van with 3 Claims is full
    claims.push(makeVanClaim({ id: 'RM', listingId: 'VA', status: 'Approved', vanNumber: 1 }))
    expect(getVanChoices(claim, claims, listings, accounts, testVans)[0]).toMatchObject({ load: 3, full: true, detail: 'Full · 3 of 3' })
  })
})

// Van 1 on 11 Nov at 12:00: the 10 am run finished (2 delivered, 1 cancelled), the 12 pm run has one pickup done, one is booked for 4 pm
function makeStatusData() {
  const listings = [
    makeVanListing({ id: 'SA', foodPartnerId: 'fp1', estimatedWeightKg: 5 }),
    makeVanListing({ id: 'SB', foodPartnerId: 'fp3', estimatedWeightKg: 3 }),
    makeVanListing({ id: 'SC', foodPartnerId: 'fp1' }),
    makeVanListing({ id: 'SD', foodPartnerId: 'fp3' }),
    makeVanListing({ id: 'SE', foodPartnerId: 'fp1' }),
    makeVanListing({ id: 'SF', foodPartnerId: 'fp1' }),
  ]
  const at10 = { vanNumber: 1, vanWindowStart: vanTime(10) }
  const at12 = { vanNumber: 1, vanWindowStart: vanTime(12) }
  const claims = [
    makeVanClaim({ id: 'S1', listingId: 'SA', receiverId: 'r1', status: 'Handed over', handedOverAt: vanTime(10, 40), vanPickedUpAt: vanTime(10, 20), vanAssignedAt: vanTime(9), ...at10 }),
    makeVanClaim({ id: 'S2', listingId: 'SB', receiverId: 'r2', status: 'Handed over', handedOverAt: vanTime(11, 48), vanPickedUpAt: vanTime(10, 25), vanAssignedAt: vanTime(9, 1), ...at10 }),
    makeVanClaim({ id: 'S3', listingId: 'SC', receiverId: 'r1', status: 'Cancelled', cancelledById: 'fp1', decidedAt: vanTime(9, 30), vanAssignedAt: vanTime(9, 2), ...at10 }),
    makeVanClaim({ id: 'S4', listingId: 'SD', receiverId: 'r1', status: 'Approved', vanPickedUpAt: vanTime(11, 30), vanAssignedAt: vanTime(11), ...at12 }),
    makeVanClaim({ id: 'S5', listingId: 'SE', receiverId: 'r2', status: 'Approved', vanAssignedAt: vanTime(11, 1), ...at12 }),
    makeVanClaim({ id: 'S6', listingId: 'SF', receiverId: 'r2', status: 'Approved', vanNumber: 1, vanWindowStart: vanTime(16), vanAssignedAt: vanTime(11, 2) }),
  ]
  return { listings, claims }
}

test('getVanRun and getVanCell: ended, current, booked and empty cells', () => {
  atVanNow(() => {
    const { listings, claims } = makeStatusData()
    const windows = getDayWindows('2026-11-11', VAN_NOW)
    const windowAt = (hour) => windows.find((window) => window.hour === hour)
    const run = (hour, van = 1) => getVanRun(van, windowAt(hour), claims, listings, runAccounts)
    const cell = (hour, van = 1) => getVanCell(run(hour, van), windowAt(hour))

    expect(cell(10)).toEqual({ kind: 'ended', top: '2 delivered', bottom: '1 cancelled' })
    expect(run(10).sentence).toBe('Finished at 11:48 am: 2 delivered, 1 cancelled')
    expect(run(10).state).toBe('Finished')

    // the 12 pm run: one pickup done, so the van is on the road and 1 of 4 stops are done
    expect(cell(12)).toEqual({ kind: 'current', top: 'On the road', bottom: '1 of 4 stops' })
    expect(run(12).sentence).toBe('Next: collect from Sunrise Bakery')

    expect(cell(16)).toEqual({ kind: 'booked', top: '1 booked', bottom: '' })
    expect(cell(8)).toEqual({ kind: 'empty', top: '—', bottom: '' })
    // an empty van in the window that is on is Free, with its three places
    expect(cell(12, 2)).toEqual({ kind: 'current', top: 'Free', bottom: '3 places' })
    expect(run(12, 2).sentence).toBe('Free: 3 places')
    // the same 12 pm run once its window has ended with nothing delivered: amber, not green
    const endedNoon = { ...windowAt(12), current: false, ended: true }
    expect(getVanCell(run(12), endedNoon)).toEqual({ kind: 'missed', top: '2 not delivered', bottom: '' })
  })
})

test('getVanRun: driving to a drop-off once every pickup is done, and a run not started', () => {
  atVanNow(() => {
    const { listings, claims } = makeStatusData()
    const windows = getDayWindows('2026-11-11', VAN_NOW)
    const noon = windows.find((window) => window.hour === 12)
    const picked = claims.map((claim) => (claim.id === 'S5' ? { ...claim, vanPickedUpAt: vanTime(11, 45) } : claim))
    const driving = getVanRun(1, noon, picked, listings, runAccounts)
    expect(driving.sentence).toBe('Now: driving to drop-off at Harapan Food Bank')
    expect(driving.state).toBe('On the road')
    const waiting = claims.map((claim) => (claim.id === 'S4' ? { ...claim, vanPickedUpAt: '' } : claim))
    const notStarted = getVanRun(1, noon, waiting, listings, runAccounts)
    expect(notStarted.state).toBe('Not started')
    expect(getVanCell(notStarted, noon)).toEqual({ kind: 'current', top: 'Not started', bottom: '2 Claims' })
  })
})

test('getVanDayTotals: delivered, cancelled, kg moved and booked later', () => {
  atVanNow(() => {
    const { listings, claims } = makeStatusData()
    expect(getVanDayTotals(1, '2026-11-11', claims, listings, VAN_NOW)).toEqual({ delivered: 2, cancelled: 1, kg: 8, bookedLater: 1 })
    expect(getVanDayTotals(2, '2026-11-11', claims, listings, VAN_NOW)).toEqual({ delivered: 0, cancelled: 0, kg: 0, bookedLater: 0 })
  })
})

test('getDefaultVanSelection: the window that is on, or the first window with a Claim on another day', () => {
  atVanNow(() => {
    const { listings, claims } = makeStatusData()
    expect(getDefaultVanSelection('2026-11-11', claims, listings, VAN_NOW, testVans)).toEqual({ van: 1, hour: 12 })
    const tomorrow = claims.map((claim) => ({ ...claim, vanWindowStart: new Date(new Date(claim.vanWindowStart).getTime() + 86400000).toISOString() }))
    expect(getDefaultVanSelection('2026-11-12', tomorrow, listings, VAN_NOW, testVans)).toEqual({ van: 1, hour: 10 })
    expect(getDefaultVanSelection('2026-11-20', claims, listings, VAN_NOW, testVans)).toEqual({ van: 1, hour: 8 })
  })
})

// ---- Slice 9: Smart matching and Notifications ----

import {
  formatNotificationTime,
  getApprovedNotice,
  getBestMatches,
  getCancelledNotice,
  getClaimCapNote,
  getMatchChips,
  getMatchScore,
  getNeededCategories,
  getNewClaimNotice,
  getNewMatchNotice,
  getNotificationChoices,
  getNotificationIcon,
  getNotificationItems,
  getReminders,
  getTopClaimants,
  getUnreadCount,
  groupNotifications,
  isNotificationOn,
  needsCategory,
} from './rules'

const MATCH_NOW = new Date(2026, 10, 18, 12, 0)

// Runs a test body with the clock at MATCH_NOW, because listings expire by the clock
function atMatchNow(body) {
  vi.useFakeTimers()
  vi.setSystemTime(MATCH_NOW)
  try {
    body()
  } finally {
    vi.useRealTimers()
  }
}

const matchFoodPartner = { id: 'fp', role: 'Food Partner', name: 'Sunrise Bakery', verification: 'Verified', lat: 5.4177, lng: 100.3379 }

// A Receiver with a pin: lat is how far north it is (5.4200 is about 0.3 km away, 5.4717 about 6 km, 5.6 more than 15 km)
function makeMatchReceiver(id, lat, needed) {
  return { id: id, role: 'Receiver', name: id, verification: 'Verified', lat: lat, lng: 100.3379, neededCategories: needed }
}

function makeMatchListing(id, category, pickupBy) {
  return {
    id: id,
    foodPartnerId: 'fp',
    itemName: 'Item ' + id,
    foodCategory: category,
    quantity: '5',
    expiryDate: '2026-11-19',
    pickupBy: pickupBy || '2026-11-18T18:00',
    claimId: '',
  }
}

// An active (Approved) Claim by one claimant on a listing of its own
function makeActiveClaim(id, receiverId) {
  return { id: 'c' + id, listingId: 'old' + id, receiverId: receiverId, status: 'Approved', createdAt: '2026-11-18T09:00:00.000Z', decidedAt: '' }
}

test('getMatchScore: category 40, distance up to 40 and spare capacity up to 20 for a Receiver', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const near = makeMatchReceiver('near', 5.42, ['Bread and pastries'])
    expect(getMatchScore(listing, near, matchFoodPartner, [], [])).toEqual({ score: 100, needed: true, ticked: true, km: 0.3, spare: 3 })

    // about 6 km: 40 * (15 - 6) / 13 = 27.7 distance points, 20 for capacity, 40 for the category
    const middle = makeMatchReceiver('middle', 5.4717, ['Bread and pastries'])
    const middleMatch = getMatchScore(listing, middle, matchFoodPartner, [], [])
    expect(middleMatch.km).toBe(6)
    expect(middleMatch.score).toBe(Math.round(40 + (40 * 9) / 13 + 20))

    // 15 km or more gives no distance points
    const far = makeMatchReceiver('far', 5.6, ['Bread and pastries'])
    expect(getMatchScore(listing, far, matchFoodPartner, [], []).score).toBe(60)

    // a category that is not needed gives no category points
    const other = makeMatchReceiver('other', 5.42, ['Drinks'])
    const otherMatch = getMatchScore(listing, other, matchFoodPartner, [], [])
    expect(otherMatch.score).toBe(60)
    expect(otherMatch.needed).toBe(false)
  })
})

test('getMatchScore: a Receiver with no pin gets no distance points, and the km is null', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const noPin = { id: 'nopin', role: 'Receiver', name: 'No pin', verification: 'Verified', neededCategories: ['Bread and pastries'] }
    expect(getMatchScore(listing, noPin, matchFoodPartner, [], [])).toEqual({ score: 60, needed: true, ticked: true, km: null, spare: 3 })
    // the Food Partner having no pin gives the same
    const noPinPartner = { ...matchFoodPartner, lat: undefined, lng: undefined }
    const near = makeMatchReceiver('near', 5.42, ['Bread and pastries'])
    expect(getMatchScore(listing, near, noPinPartner, [], []).km).toBe(null)
  })
})

test('getMatchScore: spare Claim capacity is worth 20 times spare over the cap', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const near = makeMatchReceiver('near', 5.42, ['Bread and pastries'])
    const old = [{ id: 'old1', foodPartnerId: 'fp', expiryDate: '2026-11-19', pickupBy: '2026-11-18T18:00' }]
    // one of three Claims in use: 40 + 40 + 20 * 2 / 3 = 93
    const one = getMatchScore(listing, near, matchFoodPartner, [makeActiveClaim('1', 'near')], old)
    expect(one.spare).toBe(2)
    expect(one.score).toBe(93)
    // a Claim of somebody else does not count
    expect(getMatchScore(listing, near, matchFoodPartner, [makeActiveClaim('1', 'someone')], old).spare).toBe(3)
    // a Handed over Claim frees the cap
    const handedOver = { ...makeActiveClaim('1', 'near'), status: 'Handed over' }
    expect(getMatchScore(listing, near, matchFoodPartner, [handedOver], old).spare).toBe(3)
  })
})

test('getMatchScore: a Family is scored on food and capacity only, scaled to 100', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const family = { id: 'fam', role: 'Family', name: 'Lim family', neededCategories: ['Bread and pastries'] }
    expect(getMatchScore(listing, family, matchFoodPartner, [], [])).toEqual({ score: 100, needed: true, ticked: true, km: null, spare: 1 })
    const otherFood = { ...family, neededCategories: ['Drinks'] }
    // 20 * 100 / 60 = 33
    expect(getMatchScore(listing, otherFood, matchFoodPartner, [], []).score).toBe(33)
    // its one Claim is in use: only the category is left, 40 * 100 / 60 = 67
    const old = [{ id: 'old1', foodPartnerId: 'fp', expiryDate: '2026-11-19', pickupBy: '2026-11-18T18:00' }]
    const busy = getMatchScore(listing, family, matchFoodPartner, [makeActiveClaim('1', 'fam')], old)
    expect(busy.spare).toBe(0)
    expect(busy.score).toBe(67)
  })
})

test('needsCategory: nothing ticked, or no field at all, needs every category', () => {
  expect(needsCategory({ neededCategories: [] }, 'Drinks')).toBe(true)
  expect(needsCategory({}, 'Drinks')).toBe(true)
  expect(needsCategory({ neededCategories: ['Snacks'] }, 'Drinks')).toBe(false)
  expect(needsCategory({ neededCategories: ['Drinks'] }, 'Drinks')).toBe(true)
  expect(getNeededCategories({})).toEqual([])

  // with nothing ticked the category counts for the score, but it is not "Food you need"
  const match = getMatchScore(makeMatchListing('L1', 'Drinks'), makeMatchReceiver('r', 5.42, []), matchFoodPartner, [], [])
  expect(match.needed).toBe(true)
  expect(match.ticked).toBe(false)
  expect(getMatchChips(match).map((chip) => chip.text)).toEqual(['0.3 km', '3 Claims free'])
})

test('getTopClaimants: the nearest Receiver that needs the food and has room ranks first', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const accounts = [
      matchFoodPartner,
      makeMatchReceiver('far', 5.6, ['Bread and pastries']),
      makeMatchReceiver('middle', 5.4717, ['Bread and pastries']),
      makeMatchReceiver('near-wrong-food', 5.42, ['Drinks']),
      makeMatchReceiver('near', 5.42, ['Bread and pastries']),
      makeMatchReceiver('near-full', 5.42, ['Bread and pastries']),
      { id: 'waiting', role: 'Receiver', name: 'waiting', verification: 'Waiting', lat: 5.42, lng: 100.3379 },
      { ...makeMatchReceiver('suspended', 5.42, []), suspended: true },
    ]
    const old = [1, 2, 3].map((n) => ({ id: 'old' + n, foodPartnerId: 'fp', expiryDate: '2026-11-19', pickupBy: '2026-11-18T18:00' }))
    // near-full holds 3 active Claims, so it cannot claim
    const claims = [makeActiveClaim('1', 'near-full'), makeActiveClaim('2', 'near-full'), makeActiveClaim('3', 'near-full')]

    const top = getTopClaimants(listing, accounts, claims, old, 3)
    expect(top.map((entry) => entry.account.id)).toEqual(['near', 'middle', 'near-wrong-food'])
    expect(top[0].match.score).toBe(100)
    expect(getTopClaimants(listing, accounts, claims, old, 1).map((entry) => entry.account.id)).toEqual(['near'])
  })
})

test('getTopClaimants: a Receiver that was rejected on the listing is left out, and a Family is included', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const accounts = [
      matchFoodPartner,
      makeMatchReceiver('rejected', 5.42, ['Bread and pastries']),
      { id: 'fam', role: 'Family', name: 'Lim family', neededCategories: ['Bread and pastries'] },
    ]
    const rejectedClaim = { id: 'c9', listingId: 'L1', receiverId: 'rejected', status: 'Rejected', createdAt: '2026-11-18T09:00:00.000Z', decidedAt: '' }
    const top = getTopClaimants(listing, accounts, [rejectedClaim], [listing], 3)
    expect(top.map((entry) => entry.account.id)).toEqual(['fam'])
  })
})

test('getBestMatches: the best 3 listings the account can claim, a tie going to the sooner pickup-by', () => {
  atMatchNow(() => {
    const receiver = makeMatchReceiver('r', 5.42, ['Bread and pastries'])
    const listings = [
      makeMatchListing('Ldrinks', 'Drinks', '2026-11-18T14:00'),
      makeMatchListing('Lbread-late', 'Bread and pastries', '2026-11-18T20:00'),
      makeMatchListing('Lbread-soon', 'Bread and pastries', '2026-11-18T15:00'),
      makeMatchListing('Lsnacks', 'Snacks', '2026-11-18T16:00'),
      makeMatchListing('Lexpired', 'Bread and pastries', '2026-11-18T09:00'),
      { ...makeMatchListing('Lgone', 'Bread and pastries'), takenDown: true },
    ]
    const data = { listings: listings, claims: [], accounts: [matchFoodPartner, receiver] }
    const best = getBestMatches(data, receiver, 3)
    expect(best.map((entry) => entry.listing.id)).toEqual(['Lbread-soon', 'Lbread-late', 'Ldrinks'])
    expect(best[0].match.score).toBe(100)

    // an account that cannot claim gets none
    expect(getBestMatches(data, { ...receiver, suspended: true }, 3)).toEqual([])
    expect(getBestMatches(data, matchFoodPartner, 3)).toEqual([])
    // a claimed listing is not Available
    const claimed = { ...listings[2], claimId: 'cx' }
    const claim = { id: 'cx', listingId: claimed.id, receiverId: 'other', status: 'Approved', createdAt: '2026-11-18T09:00:00.000Z', decidedAt: '' }
    const taken = getBestMatches({ ...data, listings: [claimed, listings[1]], claims: [claim] }, receiver, 3)
    expect(taken.map((entry) => entry.listing.id)).toEqual(['Lbread-late'])
  })
})

test('getBestMatches: an account at its Claim cap still gets its matches, but never a listing it cannot claim for another reason', () => {
  atMatchNow(() => {
    const receiver = makeMatchReceiver('r', 5.42, ['Bread and pastries'])
    // the three listings it holds Claims on (each points at its Claim)
    const old = [1, 2, 3].map((n) => ({ id: 'old' + n, foodPartnerId: 'fp', expiryDate: '2026-11-19', pickupBy: '2026-11-18T18:00', claimId: 'c' + n }))
    const full = [makeActiveClaim('1', 'r'), makeActiveClaim('2', 'r'), makeActiveClaim('3', 'r')]
    const open = makeMatchListing('Lopen', 'Bread and pastries', '2026-11-18T15:00')
    const rejected = makeMatchListing('Lrejected', 'Bread and pastries', '2026-11-18T16:00')
    const rejectedClaim = { id: 'cr', listingId: 'Lrejected', receiverId: 'r', status: 'Rejected', createdAt: '2026-11-18T09:00:00.000Z', decidedAt: '' }
    const data = { listings: [...old, open, rejected], claims: [...full, rejectedClaim], accounts: [matchFoodPartner, receiver] }

    // at the cap: the open listing is still ranked, the one it was rejected on is not, and its own claimed listings are not
    const best = getBestMatches(data, receiver, Infinity)
    expect(best.map((entry) => entry.listing.id)).toEqual(['Lopen'])
    // no spare Claims: the capacity points are 0 and no "Claims free" chip shows
    expect(best[0].match.spare).toBe(0)
    expect(best[0].match.score).toBe(80)
    expect(getMatchChips(best[0].match).map((chip) => chip.text)).toEqual(['Food you need', '0.3 km'])

    // an account that cannot claim at all still gets none, at its cap or not
    expect(getBestMatches(data, { ...receiver, suspended: true }, Infinity)).toEqual([])
  })
})

test('getTopClaimants: an account at its Claim cap is still left out, so it is not told about new matches', () => {
  atMatchNow(() => {
    const listing = makeMatchListing('L1', 'Bread and pastries')
    const accounts = [matchFoodPartner, makeMatchReceiver('full', 5.42, ['Bread and pastries']), makeMatchReceiver('free', 5.42, ['Bread and pastries'])]
    const old = [1, 2, 3].map((n) => ({ id: 'old' + n, foodPartnerId: 'fp', expiryDate: '2026-11-19', pickupBy: '2026-11-18T18:00' }))
    const claims = [makeActiveClaim('1', 'full'), makeActiveClaim('2', 'full'), makeActiveClaim('3', 'full')]
    expect(getTopClaimants(listing, accounts, claims, [...old, listing], 5).map((entry) => entry.account.id)).toEqual(['free'])
  })
})

test('getClaimCapNote: the note appears only at the cap, with the real numbers for each role', () => {
  atMatchNow(() => {
    const old = [1, 2, 3].map((n) => ({ id: 'old' + n, foodPartnerId: 'fp', expiryDate: '2026-11-19', pickupBy: '2026-11-18T18:00' }))
    const three = [makeActiveClaim('1', 'r'), makeActiveClaim('2', 'r'), makeActiveClaim('3', 'r')]
    const receiver = makeMatchReceiver('r', 5.42, [])
    expect(getClaimCapNote(receiver, three, old).boldText).toBe('3 of 3 Claims')
    expect(getClaimCapNote(receiver, three.slice(0, 2), old)).toBe(null)
    const family = { id: 'fam', role: 'Family', name: 'Lim family' }
    expect(getClaimCapNote(family, [makeActiveClaim('1', 'fam')], old).boldText).toBe('1 of 1 Claims')
    expect(getClaimCapNote(family, [], old)).toBe(null)
  })
})

test('getMatchChips: Food you need, the distance and the Claims free', () => {
  expect(getMatchChips({ ticked: true, km: 2.1, spare: 2 })).toEqual([
    { text: 'Food you need', green: true },
    { text: '2.1 km', green: false },
    { text: '2 Claims free', green: false },
  ])
  expect(getMatchChips({ ticked: false, km: null, spare: 1 })).toEqual([{ text: '1 Claim free', green: false }])
  expect(getMatchChips({ ticked: false, km: 4, spare: 0 })).toEqual([{ text: '4.0 km', green: false }])
})

test('notification settings: a missing setting is on, and each role has its own switches', () => {
  expect(isNotificationOn({}, 'claims')).toBe(true)
  expect(isNotificationOn({ notificationSettings: {} }, 'matches')).toBe(true)
  expect(isNotificationOn({ notificationSettings: { matches: false } }, 'matches')).toBe(false)
  expect(isNotificationOn({ notificationSettings: { matches: false } }, 'claims')).toBe(true)
  expect(getNotificationChoices('Receiver').map((choice) => choice.type)).toEqual(['claims', 'matches', 'vans'])
  expect(getNotificationChoices('Family').map((choice) => choice.type)).toEqual(['claims', 'matches', 'vans'])
  expect(getNotificationChoices('Food Partner').map((choice) => choice.type)).toEqual(['claims', 'vans'])
  expect(getNotificationChoices('Admin').map((choice) => choice.type)).toEqual(['vans', 'admin'])
  expect(getNotificationChoices('Van Driver').map((choice) => choice.type)).toEqual(['vans'])
})

test('notification wording', () => {
  const listing = { id: 'L1', itemName: 'Wholemeal bread loaves', pickupBy: '2026-11-18T18:00' }
  expect(getNewClaimNotice(listing, 'Harapan Food Bank', '2-4 pm', 92)).toEqual({
    type: 'claims',
    title: 'New Claim: Wholemeal bread loaves',
    body: 'Harapan Food Bank wants it, with the BridgePlate van (2-4 pm). Reliability 92%.',
    link: '/listing/L1',
  })
  expect(getNewClaimNotice(listing, 'Lim family', '', null).body).toBe('Lim family wants it. No Reliability score yet.')
  expect(getApprovedNotice(listing, 'Sunrise Bakery', 'C1', false).body).toBe('Sunrise Bakery approved your Claim. Pick up by 6:00 pm.')
  expect(getApprovedNotice(listing, 'Sunrise Bakery', 'C1', true).body).toBe('Sunrise Bakery approved your Claim. MealHub will arrange the van.')
  expect(getCancelledNotice(listing, 'Sunrise Bakery', 'Food is no longer available').body).toBe(
    'Sunrise Bakery cancelled it: "Food is no longer available".'
  )
  expect(getNewMatchNotice(listing, 'Sunrise Bakery', { km: 2.1, ticked: true }, '5 h left').body).toBe(
    'Sunrise Bakery, 2.1 km away. Food you need, 5 h left to pick up.'
  )
  expect(getNewMatchNotice(listing, 'Sunrise Bakery', { km: null, ticked: false }, '5 h left').body).toBe(
    'Sunrise Bakery. 5 h left to pick up.'
  )
})

// A Pending approval Claim made some minutes before MATCH_NOW, on a listing that is picked up in the evening
function makePendingClaim(minutesAgo) {
  return {
    id: 'C1',
    listingId: 'L1',
    receiverId: 'r',
    status: 'Pending approval',
    createdAt: new Date(MATCH_NOW.getTime() - minutesAgo * 60000).toISOString(),
    decidedAt: '',
  }
}

test('getReminders: a Pending approval Claim with 10 minutes or fewer left, until it is decided or Times out', () => {
  const listing = { ...makeMatchListing('L1', 'Bread and pastries'), claimId: 'C1' }
  const partner = { ...matchFoodPartner }
  // 8 minutes left
  const reminders = getReminders(partner, [makePendingClaim(22)], [listing], MATCH_NOW)
  expect(reminders).toHaveLength(1)
  expect(reminders[0]).toMatchObject({ id: 'reminder-C1', type: 'claims', title: '10 min left: Item L1', link: '/listing/L1', readAt: '', derived: true })
  // it was reached 20 minutes after the Claim, which is 2 minutes ago
  expect(reminders[0].createdAt).toBe(new Date(MATCH_NOW.getTime() - 2 * 60000).toISOString())
  // exactly 10 minutes left still counts; 11 does not
  expect(getReminders(partner, [makePendingClaim(20)], [listing], MATCH_NOW)).toHaveLength(1)
  expect(getReminders(partner, [makePendingClaim(19)], [listing], MATCH_NOW)).toHaveLength(0)
  // Timed out
  expect(getReminders(partner, [makePendingClaim(31)], [listing], MATCH_NOW)).toHaveLength(0)
  // decided
  expect(getReminders(partner, [{ ...makePendingClaim(22), status: 'Approved' }], [listing], MATCH_NOW)).toHaveLength(0)
  expect(getReminders(partner, [{ ...makePendingClaim(22), status: 'Rejected' }], [listing], MATCH_NOW)).toHaveLength(0)
  // only the Food Partner of the listing, and only with Claim updates on
  expect(getReminders({ ...partner, id: 'other' }, [makePendingClaim(22)], [listing], MATCH_NOW)).toHaveLength(0)
  expect(getReminders({ ...partner, notificationSettings: { claims: false } }, [makePendingClaim(22)], [listing], MATCH_NOW)).toHaveLength(0)
  expect(getReminders({ id: 'r', role: 'Receiver' }, [makePendingClaim(22)], [listing], MATCH_NOW)).toHaveLength(0)
})

test('getReminders: the pickup-by time can end the Claim sooner than 30 minutes', () => {
  // the listing is picked up in 5 minutes, so only 5 minutes are left
  const listing = { ...makeMatchListing('L1', 'Bread and pastries', '2026-11-18T12:05'), claimId: 'C1' }
  expect(getReminders(matchFoodPartner, [makePendingClaim(1)], [listing], MATCH_NOW)).toHaveLength(1)
})

test('getNotificationItems: reminders first, then the last 30 days newest first; unread count includes reminders', () => {
  const listing = { ...makeMatchListing('L1', 'Bread and pastries'), claimId: 'C1' }
  const at = (daysAgo, hour) => new Date(2026, 10, 18 - daysAgo, hour, 0).toISOString()
  const stored = [
    { id: 'a', accountId: 'fp', type: 'claims', title: 'A', body: '', link: '/', createdAt: at(1, 9), readAt: '' },
    { id: 'b', accountId: 'fp', type: 'claims', title: 'B', body: '', link: '/', createdAt: at(0, 9), readAt: at(0, 10) },
    { id: 'old', accountId: 'fp', type: 'claims', title: 'Old', body: '', link: '/', createdAt: at(31, 9), readAt: '' },
    { id: 'c', accountId: 'fp', type: 'claims', title: 'C', body: '', link: '/', createdAt: at(29, 9), readAt: '' },
  ]
  const items = getNotificationItems(matchFoodPartner, stored, [makePendingClaim(22)], [listing], MATCH_NOW)
  expect(items.map((item) => item.id)).toEqual(['reminder-C1', 'b', 'a', 'c'])
  expect(getUnreadCount(items)).toBe(3)
  expect(getUnreadCount([])).toBe(0)

  const groups = groupNotifications(items, MATCH_NOW)
  expect(groups.today.map((item) => item.id)).toEqual(['reminder-C1', 'b'])
  expect(groups.earlier.map((item) => item.id)).toEqual(['a', 'c'])
})

test('formatNotificationTime: just now, minutes, hours, yesterday and older', () => {
  const ago = (minutes) => new Date(MATCH_NOW.getTime() - minutes * 60000).toISOString()
  expect(formatNotificationTime(ago(0), MATCH_NOW)).toBe('Just now')
  expect(formatNotificationTime(ago(2), MATCH_NOW)).toBe('2 min ago')
  expect(formatNotificationTime(ago(59), MATCH_NOW)).toBe('59 min ago')
  expect(formatNotificationTime(ago(90), MATCH_NOW)).toBe('1 h ago')
  expect(formatNotificationTime(new Date(2026, 10, 17, 16, 12).toISOString(), MATCH_NOW)).toBe('Yesterday, 4:12 pm')
  expect(formatNotificationTime(new Date(2026, 10, 12, 16, 12).toISOString(), MATCH_NOW)).toContain('4:12 pm')
})

test('getNotificationIcon: each kind has its own icon and colour', () => {
  expect(getNotificationIcon({ type: 'matches', title: 'New match: X' })).toEqual({ icon: 'star', tone: 'match' })
  expect(getNotificationIcon({ type: 'vans', title: 'Van 2 is coming' })).toEqual({ icon: 'truck', tone: 'van' })
  expect(getNotificationIcon({ type: 'vans', title: 'Van place opened: X' })).toEqual({ icon: 'truck', tone: 'van' })
  expect(getNotificationIcon({ type: 'admin', title: 'Problem report: X' })).toEqual({ icon: 'shield', tone: 'admin' })
  expect(getNotificationIcon({ type: 'claims', title: 'Claim approved: X' })).toEqual({ icon: 'check', tone: 'approved' })
  expect(getNotificationIcon({ type: 'claims', title: 'Claim rejected: X' })).toEqual({ icon: 'close', tone: 'rejected' })
  expect(getNotificationIcon({ type: 'claims', title: 'Claim cancelled: X' })).toEqual({ icon: 'close', tone: 'cancelled' })
  expect(getNotificationIcon({ type: 'vans', title: 'Receiver not there: X' })).toEqual({ icon: 'close', tone: 'cancelled' })
  expect(getNotificationIcon({ type: 'claims', title: '10 min left: X', derived: true })).toEqual({ icon: 'clock', tone: 'reminder' })
  expect(getNotificationIcon({ type: 'claims', title: 'New Claim: X' })).toEqual({ icon: 'hand', tone: 'claim' })
})

test('seed data: the demo Receivers and Family say what food they need, and some notifications are unread', () => {
  const uids = {}
  demoAccounts.forEach((demo) => {
    uids[demo.key] = demo.key
  })
  const seed = makeSeedData(uids)
  expect(demoAccounts.find((demo) => demo.key === 'r1').neededCategories).toEqual(['Bread and pastries', 'Canned and dry goods'])
  expect(seed.notifications.length).toBeGreaterThan(0)
  expect(seed.notifications.filter((notice) => notice.readAt === '').length).toBeGreaterThanOrEqual(2)
  seed.notifications.forEach((notice) => {
    expect(['claims', 'matches', 'vans', 'admin']).toContain(notice.type)
    expect(Object.keys(uids)).toContain(notice.accountId)
  })
})

// ---- Slice 9, second round: waitlist, Receiver not there, unverified Food Partners, matches page, requests ----

import {
  HOME_MATCH_COUNT,
  MATCH_GROUP_AFTER,
  NOTIFICATION_TABS,
  NOT_THERE_REASON,
  canMarkNotThere,
  checkFoodRequest,
  checkWaitlistJoin,
  collapseMatchNotices,
  filterNotifications,
  getAdminProfileStats,
  getFoodPartnerStatusText,
  getFoodRequestNotice,
  getNotThereAdminNotice,
  getNotThereNotice,
  getNotificationAction,
  getNotificationTypeLabel,
  getPlaceText,
  getVanPlaceOpenedNotice,
  getVanRunPreview,
  getVanWaitlist,
  getWaitlistOrder,
  getWaitlistPosition,
  isNoShowReason,
  isWaitlistEntryValid,
  pickWaitlistPromotion,
  sortFoodRequests,
} from './rules'

// Reliability scores for the waitlist tests: rhigh has 90% (9 handed over, 1 no-show), rmid 50% (1 and 1), rnew has none
function makeWaitlistClaims() {
  const claims = []
  for (let i = 0; i < 9; i++) {
    claims.push(makeClaim({ id: 'WH' + i, listingId: 'old', receiverId: 'rhigh', status: 'Handed over' }))
  }
  claims.push(makeClaim({ id: 'WN', listingId: 'old', receiverId: 'rhigh', status: 'Cancelled', cancelReason: 'Receiver did not show up' }))
  claims.push(makeClaim({ id: 'WM1', listingId: 'old', receiverId: 'rmid', status: 'Handed over' }))
  claims.push(makeClaim({ id: 'WM2', listingId: 'old', receiverId: 'rmid', status: 'Cancelled', cancelReason: 'Receiver did not show up' }))
  return claims
}

function makeWaitlistEntry(id, receiverId, minutes, listingId = 'W1') {
  return { id: id, listingId: listingId, receiverId: receiverId, windowStart: vanTime(18), createdAt: vanTime(11, minutes) }
}

const waitlistAccounts = [
  { id: 'rhigh', name: 'High', role: 'Receiver', verification: 'Verified' },
  { id: 'rmid', name: 'Mid', role: 'Receiver', verification: 'Verified' },
  { id: 'rnew', name: 'New', role: 'Receiver', verification: 'Verified' },
]

test('getWaitlistOrder: highest Reliability score first, no score last, then the earlier entry', () => {
  const claims = makeWaitlistClaims()
  const entries = [
    makeWaitlistEntry('E1', 'rnew', 1),
    makeWaitlistEntry('E2', 'rmid', 2),
    makeWaitlistEntry('E3', 'rhigh', 5),
    makeWaitlistEntry('E4', 'rhigh', 3),
    makeWaitlistEntry('E5', 'rnew', 0),
  ]
  expect(getWaitlistOrder(entries, claims).map((entry) => entry.id)).toEqual(['E4', 'E3', 'E2', 'E5', 'E1'])
  // the list that was given is left as it was
  expect(entries[0].id).toBe('E1')
})

test('getWaitlistPosition: the place an entry has, or would have for a Receiver that is not on the list yet', () => {
  const claims = makeWaitlistClaims()
  const entries = [makeWaitlistEntry('E1', 'rhigh', 1), makeWaitlistEntry('E2', 'rnew', 2)]
  expect(getWaitlistPosition(entries, claims, 'rhigh', vanTime(11, 1))).toBe(1)
  expect(getWaitlistPosition(entries, claims, 'rnew', vanTime(11, 2))).toBe(2)
  // rmid (50%) would be between the 90% and the new Receiver
  expect(getWaitlistPosition(entries, claims, 'rmid', vanTime(11, 9))).toBe(2)
  // nobody on the list: 1st
  expect(getWaitlistPosition([], claims, 'rnew', vanTime(11, 9))).toBe(1)
})

test('getPlaceText: 1st, 2nd, 3rd, 4th, 11th, 12th and 22nd', () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101].map(getPlaceText)).toEqual([
    '1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st',
  ])
})

// Waitlist data: listings W1 and W2 can go by van in the 6 pm window; the window holds n other Claims
function makeWaitlistData(windowClaims) {
  const others = makeVanClaims(windowClaims)
  const listings = others.listings.concat(makeVanListing({ id: 'W1' }), makeVanListing({ id: 'W2' }))
  return { listings: listings, claims: others.claims.concat(makeWaitlistClaims()) }
}

test('pickWaitlistPromotion: nobody is promoted while the window is full, the first valid entry once a place is free', () => {
  atVanNow(() => {
    const entries = [makeWaitlistEntry('E1', 'rnew', 1), makeWaitlistEntry('E2', 'rhigh', 5, 'W2')]
    const full = makeWaitlistData(9)
    expect(pickWaitlistPromotion(vanTime(18), entries, full.claims, full.listings, waitlistAccounts, VAN_NOW, testVans)).toEqual({ promote: null, drop: [] })
    const free = makeWaitlistData(8)
    const pick = pickWaitlistPromotion(vanTime(18), entries, free.claims, free.listings, waitlistAccounts, VAN_NOW, testVans)
    // rhigh (90%) comes before rnew, although it joined later
    expect(pick.promote.id).toBe('E2')
    expect(pick.drop).toEqual([])
  })
})

test('pickWaitlistPromotion: entries that are no longer valid are dropped and skipped', () => {
  atVanNow(() => {
    const data = makeWaitlistData(8)
    // W1 was claimed by someone else
    const taken = data.listings.map((listing) => (listing.id === 'W1' ? { ...listing, claimId: 'CX' } : listing))
    const claims = data.claims.concat(makeVanClaim({ id: 'CX', listingId: 'W1', receiverId: 'rzzz', status: 'Approved', vanWindowStart: vanTime(14) }))
    const accounts = waitlistAccounts.map((account) => (account.id === 'rmid' ? { ...account, suspended: true } : account))
    const entries = [
      makeWaitlistEntry('E1', 'rhigh', 1, 'W1'),
      makeWaitlistEntry('E2', 'rmid', 2, 'W2'),
      makeWaitlistEntry('E3', 'rnew', 3, 'W2'),
      makeWaitlistEntry('E4', 'rnew', 4, 'gone'),
    ]
    const pick = pickWaitlistPromotion(vanTime(18), entries, claims, taken, accounts, VAN_NOW, testVans)
    expect(pick.promote.id).toBe('E3')
    expect(pick.drop).toEqual(['E1', 'E2', 'E4'])
  })
})

test('isWaitlistEntryValid: not once the window has ended, nor when the Receiver is at its Claim cap', () => {
  atVanNow(() => {
    const data = makeWaitlistData(8)
    const entry = makeWaitlistEntry('E1', 'rnew', 1)
    expect(isWaitlistEntryValid(entry, data.claims, data.listings, waitlistAccounts, VAN_NOW)).toBe(true)
    expect(isWaitlistEntryValid(entry, data.claims, data.listings, waitlistAccounts, new Date(2026, 10, 11, 20, 0))).toBe(false)
    const capped = makeActiveClaims('rnew', 3)
    expect(isWaitlistEntryValid(entry, data.claims.concat(capped.claims), data.listings.concat(capped.listings), waitlistAccounts, VAN_NOW)).toBe(false)
  })
})

test('getVanWaitlist: only the valid entries of one window, in order', () => {
  atVanNow(() => {
    const data = makeWaitlistData(9)
    const entries = [
      makeWaitlistEntry('E1', 'rnew', 1),
      makeWaitlistEntry('E2', 'rhigh', 2),
      { ...makeWaitlistEntry('E3', 'rmid', 3), windowStart: vanTime(16) },
    ]
    expect(getVanWaitlist(vanTime(18), entries, data.claims, data.listings, waitlistAccounts, VAN_NOW).map((entry) => entry.id)).toEqual(['E2', 'E1'])
  })
})

test('checkWaitlistJoin: only for a full window, once, and only for a Receiver that can claim', () => {
  atVanNow(() => {
    const full = makeWaitlistData(9)
    const listing = full.listings.find((entry) => entry.id === 'W1')
    const receiver = { ...vanReceiver, id: 'rnew' }
    expect(checkWaitlistJoin(receiver, listing, vanFoodPartner, vanTime(18), full.claims, full.listings, [], VAN_NOW, testVans)).toBe('')
    // there is room, so no waitlist
    const room = makeWaitlistData(8)
    expect(checkWaitlistJoin(receiver, listing, vanFoodPartner, vanTime(18), room.claims, room.listings, [], VAN_NOW, testVans)).toContain('room')
    // already on it
    const entries = [makeWaitlistEntry('E1', 'rnew', 1)]
    expect(checkWaitlistJoin(receiver, listing, vanFoodPartner, vanTime(18), full.claims, full.listings, entries, VAN_NOW, testVans)).toContain('already')
    // a window that is not offered, and a Family
    expect(checkWaitlistJoin(receiver, listing, vanFoodPartner, vanTime(10), full.claims, full.listings, [], VAN_NOW, testVans)).toContain('no longer available')
    expect(checkWaitlistJoin({ ...receiver, role: 'Family' }, listing, vanFoodPartner, vanTime(18), full.claims, full.listings, [], VAN_NOW, testVans)).toContain('not available')
  })
})

test('Receiver not there: counts as a No-show, like "Receiver did not show up"', () => {
  expect(isNoShowReason(NOT_THERE_REASON)).toBe(true)
  expect(isNoShowReason('Receiver did not show up')).toBe(true)
  expect(isNoShowReason('Receiver asked to cancel')).toBe(false)
  const claims = [
    makeClaim({ id: 'A', receiverId: 'r1', status: 'Handed over' }),
    makeClaim({ id: 'B', receiverId: 'r1', status: 'Cancelled', cancelReason: NOT_THERE_REASON }),
  ]
  expect(getReliabilityCounts('r1', claims)).toEqual({ handedOver: 1, noShows: 1, lateCancellations: 0, latePickups: 0 })
  expect(getReliabilityPercent(getReliabilityCounts('r1', claims))).toBe(50)
})

test('canMarkNotThere: an Approved van Claim of this van that the van has already picked up', () => {
  atVanNow(() => {
    const listing = makeVanListing()
    const picked = makeVanClaim({ status: 'Approved', vanNumber: 1, vanPickedUpAt: vanTime(11, 40) })
    expect(canMarkNotThere(picked, listing, 1)).toBe(true)
    expect(canMarkNotThere(picked, listing, 2)).toBe(false)
    expect(canMarkNotThere({ ...picked, vanPickedUpAt: '' }, listing, 1)).toBe(false)
    expect(canMarkNotThere({ ...picked, status: 'Handed over' }, listing, 1)).toBe(false)
    expect(canMarkNotThere({ ...picked, pickupMethod: 'self' }, listing, 1)).toBe(false)
  })
})

test('a Claim cancelled by the driver: the pickup stays done, the drop-off is cancelled, and the listing is not offered again', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const cancelled = claims.map((claim) =>
      claim.id === 'RA'
        ? { ...claim, status: 'Cancelled', cancelledById: 'd1', cancelReason: NOT_THERE_REASON, decidedAt: vanTime(12, 5) }
        : claim
    )
    const accounts = [...runAccounts, { id: 'd1', name: 'Ahmad', role: 'Van Driver', vanNumber: 1 }]
    const stops = getRunStops(1, vanTime(18), cancelled, listings, accounts)
    const pickup = stops.find((stop) => stop.kind === 'pickup' && stop.claimId === 'RA')
    const dropoff = stops.find((stop) => stop.kind === 'dropoff' && stop.claimId === 'RA')
    expect(pickup.state).toBe('done')
    expect(dropoff.state).toBe('cancelled')
    expect(dropoff.cancelText).toContain('Receiver not there')
    expect(dropoff.cancelText).toContain('Ahmad')
    // the listing is "Not collected", and nobody else can claim it
    const claim = cancelled.find((entry) => entry.id === 'RA')
    expect(getListingStatus(listings[0], claim)).toBe('Not collected')
    expect(getClaimBlockReason({ ...listings[0], claimId: 'RA' }, 'r2', cancelled, listings, 3)).toContain('van could not deliver')
  })
})

test('a cancelled stop has the Admin fields: who, reason, the food and reliability', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const accounts = [...runAccounts, { id: 'd1', name: 'Ahmad', role: 'Van Driver', vanNumber: 1 }]
    // a Receiver not there, marked by the driver
    const notThere = claims.map((claim) =>
      claim.id === 'RA'
        ? { ...claim, status: 'Cancelled', cancelledById: 'd1', cancelReason: NOT_THERE_REASON, decidedAt: vanTime(12, 5) }
        : claim
    )
    const stops = getRunStops(1, vanTime(18), notThere, listings, accounts)
    const dropoff = stops.find((stop) => stop.kind === 'dropoff' && stop.claimId === 'RA')
    expect(dropoff.adminStatus).toBe('Receiver not there · 12:05')
    expect(dropoff.cancelledBy).toBe('Ahmad, the Van Driver (Van 1), at 12:05 pm')
    expect(dropoff.cancelReasonText).toBe('Receiver not there')
    expect(dropoff.cancelReasonMore).toBe(': nobody at Harapan Food Bank took the food at the drop-off')
    expect(dropoff.foodText).toBe('Was picked up at 11:42 and stayed on the van. It was not delivered.')
    expect(dropoff.reliabilityText).toBe('Counts as a no-show for Harapan Food Bank')
    // the Van Driver's own text is unchanged
    expect(dropoff.cancelText).toContain('marked by Ahmad')

    // a pickup cancelled by the Food Partner, and the drop-off that goes with it
    const other = getRunStops(1, vanTime(18), claims, listings, accounts)
    const pickup = other.find((stop) => stop.kind === 'pickup' && stop.claimId === 'RC')
    const goesWith = other.find((stop) => stop.kind === 'dropoff' && stop.claimId === 'RC')
    expect(pickup.adminStatus).toBe('Cancelled · 11:40')
    expect(pickup.cancelledBy).toBe('Sunrise Bakery, the Food Partner, at 11:40 am')
    expect(pickup.cancelReasonText).toBe('Food is no longer available')
    expect(pickup.foodText).toBe('Was not picked up.')
    expect(goesWith.foodText).toBe('Not needed: the pickup was cancelled.')
    expect(goesWith.cancelledBy).toBe('')
  })
})

test('a finished run ends at the latest delivered or cancelled time, and names a Receiver who was not there', () => {
  atVanNow(() => {
    const { listings, claims } = makeStatusData()
    const windows = getDayWindows('2026-11-11', VAN_NOW)
    const window10 = windows.find((window) => window.hour === 10)
    // S3 becomes a not-there at 11:55, later than the last delivery at 11:48
    const changed = claims.map((claim) =>
      claim.id === 'S3' ? { ...claim, cancelReason: NOT_THERE_REASON, decidedAt: vanTime(11, 55), vanPickedUpAt: vanTime(10, 30) } : claim
    )
    const run = getVanRun(1, window10, changed, listings, runAccounts)
    expect(run.sentence).toBe('Finished at 11:55 am: 2 delivered, 1 Receiver not there')
  })
})

test('getVanRunPreview: the run as it would be, with this Claim numbered and marked new', () => {
  atVanNow(() => {
    const { listings, claims } = makeRunData()
    const accounts = [...runAccounts, { id: 'd1', name: 'Ahmad', role: 'Van Driver', vanNumber: 1 }]
    claims.push(makeVanClaim({ id: 'RN', listingId: 'VA', receiverId: 'r2', status: 'Approved' }))
    const claim = claims.find((entry) => entry.id === 'RN')
    const preview = getVanRunPreview(claim, 1, claims, listings, accounts)
    // Van 1 has RA and RB (RC is cancelled and left out): 2 pickups, 2 drop-offs, then this Claim's two
    expect(preview.map((stop) => [stop.number, stop.kind, stop.isNew])).toEqual([
      [1, 'pickup', false],
      [2, 'pickup', false],
      [3, 'pickup', true],
      [4, 'dropoff', false],
      [5, 'dropoff', false],
      [6, 'dropoff', true],
    ])
    expect(preview[2].name).toBe('Sunrise Bakery')
    expect(preview[5].name).toBe('Seri Damai Shelter')
    // an empty van: only this Claim
    expect(getVanRunPreview(claim, 3, claims, listings, accounts).map((stop) => stop.number)).toEqual([1, 2])
    // the lists that were given are left as they were
    expect(claim.vanNumber).toBe(null)
  })
})

test('Food Partners that are not verified: left out of Best matches and of new match notifications', () => {
  atMatchNow(() => {
    const unverified = { ...matchFoodPartner, id: 'fpnew', verification: 'Waiting' }
    const receiver = makeMatchReceiver('r', 5.42, ['Bread and pastries'])
    const fromNew = { ...makeMatchListing('Lnew', 'Bread and pastries'), foodPartnerId: 'fpnew' }
    const fromOld = makeMatchListing('Lold', 'Bread and pastries')
    const data = { listings: [fromNew, fromOld], claims: [], accounts: [matchFoodPartner, unverified, receiver] }
    expect(getBestMatches(data, receiver, Infinity).map((entry) => entry.listing.id)).toEqual(['Lold'])
    expect(getTopClaimants(fromNew, data.accounts, [], data.listings, 3)).toEqual([])
    expect(getTopClaimants(fromOld, data.accounts, [], data.listings, 3)).toHaveLength(1)
  })
})

test('getBestMatches: Infinity gives every match, and the Home row shows 5', () => {
  atMatchNow(() => {
    const receiver = makeMatchReceiver('r', 5.42, ['Bread and pastries'])
    const listings = []
    for (let i = 0; i < 7; i++) {
      listings.push(makeMatchListing('M' + i, 'Bread and pastries', '2026-11-18T' + String(14 + i).padStart(2, '0') + ':00'))
    }
    const data = { listings: listings, claims: [], accounts: [matchFoodPartner, receiver] }
    expect(getBestMatches(data, receiver, Infinity)).toHaveLength(7)
    expect(HOME_MATCH_COUNT).toBe(5)
    expect(getBestMatches(data, receiver, HOME_MATCH_COUNT)).toHaveLength(5)
  })
})

test('collapseMatchNotices: more than 3 unread New match notifications become one row', () => {
  const match = (id, minutes, readAt = '') => ({
    id: id, type: 'matches', title: 'New match: ' + id, body: 'x', link: '/listing/' + id, createdAt: vanTime(11, minutes), readAt: readAt,
  })
  const claimNotice = { id: 'c1', type: 'claims', title: 'Claim approved: X', body: 'x', link: '/my-claims', createdAt: vanTime(11, 30), readAt: '' }
  // 3 unread: left as they are
  const few = [match('a', 50), match('b', 40), match('c', 30)]
  expect(MATCH_GROUP_AFTER).toBe(3)
  expect(collapseMatchNotices(few)).toBe(few)

  // 5 unread and 1 read: one row where the newest was, the read one and the other notices stay
  const items = [match('a', 59), claimNotice, match('b', 50), match('c', 45), match('read', 44, 'yes'), match('d', 40), match('e', 35)]
  const result = collapseMatchNotices(items)
  expect(result.map((item) => item.id)).toEqual(['matches-group', 'c1', 'read'])
  expect(result[0]).toMatchObject({ title: '5 new best matches', body: 'Tap to see them all', link: '/matches', group: true, readAt: '' })
  expect(result[0].ids).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(result[0].createdAt).toBe(vanTime(11, 59))
})

test('the Admin notifications page: tabs with counts, a label and a link text for each type', () => {
  expect(NOTIFICATION_TABS.map((tab) => tab.label)).toEqual(['All', 'Vans', 'Admin queue'])
  const items = [
    { id: '1', type: 'vans', link: '/admin/van-requests/C1' },
    { id: '2', type: 'admin', link: '/admin/verification' },
    { id: '3', type: 'admin', link: '/admin/requests' },
  ]
  expect(filterNotifications(items, 'all')).toHaveLength(3)
  expect(filterNotifications(items, 'vans').map((item) => item.id)).toEqual(['1'])
  expect(filterNotifications(items, 'admin').map((item) => item.id)).toEqual(['2', '3'])
  expect(getNotificationTypeLabel('vans')).toBe('Vans')
  expect(getNotificationTypeLabel('admin')).toBe('Admin queue')
  expect(getNotificationAction(items[0])).toBe('Open request')
  expect(getNotificationAction(items[1])).toBe('Open Verification')
  expect(getNotificationAction(items[2])).toBe('Open Requests')
  expect(getNotificationAction({ link: '/admin/reports' })).toBe('Open report')
})

test('food requests: the text is checked, and the Admin sees those not done first, newest first', () => {
  expect(checkFoodRequest('')).not.toBe('')
  expect(checkFoodRequest('ab')).not.toBe('')
  expect(checkFoodRequest('Baby food and formula')).toBe('')
  expect(checkFoodRequest('x'.repeat(101))).not.toBe('')
  const requests = [
    { id: 'a', createdAt: vanTime(9), done: true },
    { id: 'b', createdAt: vanTime(8), done: false },
    { id: 'c', createdAt: vanTime(10), done: false },
  ]
  expect(sortFoodRequests(requests).map((request) => request.id)).toEqual(['c', 'b', 'a'])
})

test('getFoodPartnerStatusText: an Approved Claim waiting for collection is not called Claimed', () => {
  expect(getFoodPartnerStatusText('Claimed')).toBe('Approved · waiting for pickup')
  expect(getFoodPartnerStatusText('Available')).toBe('Available')
})

test('getAdminProfileStats: Receivers and Food Partners that are Verified, and Problem reports that are Reviewed', () => {
  const data = {
    accounts: [
      { id: 'a', role: 'Receiver', verification: 'Verified' },
      { id: 'b', role: 'Food Partner' },
      { id: 'c', role: 'Receiver', verification: 'Waiting' },
      { id: 'd', role: 'Family' },
      { id: 'e', role: 'Admin' },
    ],
    reports: [{ status: 'Open' }, { status: 'Reviewed' }, { status: 'Reviewed' }],
  }
  expect(getAdminProfileStats(data)).toEqual({ accountsVerified: 2, reportsReviewed: 2 })
})

test('the new notice wordings: van place opened, not there (Receiver and Admins) and food request', () => {
  const listing = makeVanListing({ itemName: 'Wholemeal bread' })
  const claim = makeVanClaim({ vanNumber: 2 })
  expect(getVanPlaceOpenedNotice(listing, claim)).toMatchObject({ type: 'vans', title: 'Van place opened: Wholemeal bread', link: '/my-claims' })
  expect(getVanPlaceOpenedNotice(listing, claim).body).toContain('first on the waitlist')
  expect(getVanPlaceOpenedNotice(listing, claim).body).toContain('6–8 pm')
  const receiverNotice = getNotThereNotice(listing, 'Ahmad')
  expect(receiverNotice).toMatchObject({ type: 'claims', title: 'Claim cancelled: Wholemeal bread' })
  expect(receiverNotice.body).toContain('no-show')
  const adminNotice = getNotThereAdminNotice(listing, claim, 'Harapan Food Bank', 'Ahmad')
  expect(adminNotice).toMatchObject({ type: 'vans', title: 'Receiver not there: Wholemeal bread' })
  expect(adminNotice.body).toContain('Van 2')
  expect(getFoodRequestNotice('Harapan Food Bank', 'Baby food')).toEqual({
    type: 'admin',
    title: 'Food type request',
    body: 'Harapan Food Bank asked for "Baby food".',
    link: '/admin/requests',
  })
})

test('seed data: food requests, and one Receiver on the waitlist of the full van window', () => {
  const uids = {}
  demoAccounts.forEach((demo) => {
    uids[demo.key] = demo.key
  })
  // the van data depends on the time of the reset, so the test pretends it is 12:00
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 11, 12, 0))
  const seed = makeSeedData(uids)
  vi.useRealTimers()
  // at 12:00 a window is left, so one Receiver (r2) waits for it; the full check is in "demo data showcase" below
  expect(seed.vanWaitlist.map((entry) => entry.receiverId)).toEqual(['r2'])
  expect(seed.foodRequests.length).toBeGreaterThanOrEqual(2)
  expect(seed.foodRequests.some((request) => request.done === false)).toBe(true)
  seed.foodRequests.forEach((request) => {
    expect(Object.keys(uids)).toContain(request.accountId)
    expect(checkFoodRequest(request.text)).toBe('')
  })
})

// ---- Van hours per outlet ----

test('getVanHours: no van hours means on, every window; picked windows are kept in time order', () => {
  const all = [8, 10, 12, 14, 16, 18, 20]
  expect(getVanHours(undefined)).toEqual({ on: true, windows: all })
  expect(getVanHours({})).toEqual({ on: true, windows: all })
  expect(getVanHours({ vanHours: { on: false, windows: [10] } })).toEqual({ on: false, windows: [10] })
  expect(getVanHours({ vanHours: { windows: [14, 10, 9] } })).toEqual({ on: true, windows: [10, 14] })
  // hours saved the older way become the windows that fit inside them
  expect(getVanHours({ vanHours: { on: true, from: 10, until: 18 } })).toEqual({ on: true, windows: [10, 12, 14, 16] })
  expect(getVanHours({ vanHours: { on: true, from: 9, until: 13 } })).toEqual({ on: true, windows: [10] })
})

test('getVanHoursText: a time range when the windows follow on, else how many, or No van pickups', () => {
  expect(getVanHoursText({ vanHours: { on: true, windows: [10, 12, 14, 16, 18] } })).toBe('10 am–8 pm')
  expect(getVanHoursText({ vanHours: { on: true, windows: [8, 10] } })).toBe('8 am–12 pm')
  expect(getVanHoursText({})).toBe('8 am–10 pm')
  expect(getVanHoursText({ vanHours: { on: true, windows: [8, 14, 20] } })).toBe('3 van windows')
  expect(getVanHoursText({ vanHours: { on: false, windows: [8] } })).toBe('No van pickups')
  expect(getVanHoursText({ vanHours: { on: true, windows: [] } })).toBe('No van pickups')
})

test('getVanHourWindows: the 7 windows, each picked or not', () => {
  const windows = getVanHourWindows({ on: true, windows: [10, 12, 14, 16] })
  expect(windows).toHaveLength(7)
  expect(windows.map((window) => window.inside)).toEqual([false, true, true, true, true, false, false])
  expect(windows[1].label).toBe('10 am–12 pm')
  expect(getVanHourWindows({ on: false, windows: [8, 10] }).some((window) => window.inside)).toBe(false)
  expect(getVanHourWindows(undefined).every((window) => window.inside)).toBe(true)
})

test('toggleVanWindow: turns a window on or off, keeping time order', () => {
  expect(toggleVanWindow([10, 14], 12)).toEqual([10, 12, 14])
  expect(toggleVanWindow([10, 12, 14], 12)).toEqual([10, 14])
  expect(toggleVanWindow([], 20)).toEqual([20])
})

test('checkVanHours: at least one window while the van is on', () => {
  expect(checkVanHours({ on: true, windows: [10] })).toBe('')
  expect(checkVanHours({ on: true, windows: [] })).toBe('Pick at least one van window, or turn the van off for this outlet.')
  // the van may not collect: nothing to check
  expect(checkVanHours({ on: false, windows: [] })).toBe('')
})

test('getOutlets: the main outlet carries the Account van hours', () => {
  const account = { ...vanFoodPartner, vanHours: { on: true, windows: [10, 12] } }
  expect(getOutlets(account)[0].vanHours).toEqual({ on: true, windows: [10, 12] })
})

test('getVanWindows: an outlet with van hours offers only the windows that fit inside them', () => {
  const listing = makeVanListing({ pickupBy: toDateTimeText(new Date(2026, 10, 11, 23, 0)) })
  const early = new Date(2026, 10, 11, 5, 0)
  const outlet = { vanHours: { on: true, windows: [10, 12, 14, 16] } }
  expect(getVanWindows(listing, early, outlet).map((window) => window.label)).toEqual(['10 am–12 pm', '12–2 pm', '2–4 pm', '4–6 pm'])
  // no outlet, or no van hours: every window, as before
  expect(getVanWindows(listing, early)).toHaveLength(7)
  expect(getVanWindows(listing, early, {})).toHaveLength(7)
  // the van may not collect: none
  expect(getVanWindows(listing, early, { vanHours: { on: false, windows: [8, 10] } })).toEqual([])
})

test('canRequestVan and checkVanRequest: follow the van hours of the listing outlet', () => {
  const closed = { ...vanFoodPartner, vanHours: { on: false, windows: [8, 10] } }
  expect(canRequestVan(vanReceiver, makeVanListing(), closed, VAN_NOW)).toBe(false)
  // 12:00 now, listing until 8 pm: windows 12-2 to 6-8 pm; picking only 12 keeps only the 12-2 pm window
  const narrow = { ...vanFoodPartner, vanHours: { on: true, windows: [12] } }
  expect(canRequestVan(vanReceiver, makeVanListing(), narrow, VAN_NOW)).toBe(true)
  expect(checkVanRequest(vanReceiver, makeVanListing(), narrow, vanTime(12), [], [], VAN_NOW, testVans)).toBe('')
  expect(checkVanRequest(vanReceiver, makeVanListing(), narrow, vanTime(14), [], [], VAN_NOW, testVans)).toBe(
    'That van window is no longer available. Please pick another.'
  )
})

import { getStatusMeaning } from './rules'

test('a status badge takes the colour of its meaning', () => {
  expect(getStatusMeaning('Pending approval', false)).toBe('pending')
  expect(getStatusMeaning('Claim pending', false)).toBe('pending')
  expect(getStatusMeaning('Approved', false)).toBe('done')
  expect(getStatusMeaning('Claimed', false)).toBe('done')
  expect(getStatusMeaning('Handed over', true)).toBe('done')
  expect(getStatusMeaning('Rejected', false)).toBe('stop')
  expect(getStatusMeaning('Cancelled', true)).toBe('stop')
  expect(getStatusMeaning('Timed out', false)).toBe('neutral')
  expect(getStatusMeaning('Available', false)).toBe('neutral')
})

test('an approved van Claim shows as with the van', () => {
  expect(getStatusMeaning('Approved', true)).toBe('van')
  expect(getStatusMeaning('Claimed', true)).toBe('van')
})

import { getClaimBadgeText, getFoodPartnerStatusText as getStatusTextForPartner } from './rules'

test('an approved van Claim says so on its badge', () => {
  const vanClaim = { pickupMethod: 'van', vanWindowStart: new Date(2026, 10, 19, 14).toISOString() }
  const selfClaim = { pickupMethod: 'self' }
  expect(getStatusTextForPartner('Claimed', vanClaim)).toBe('Approved · van pickup 2–4 pm')
  expect(getStatusTextForPartner('Claimed', selfClaim)).toBe('Approved · waiting for pickup')
  expect(getClaimBadgeText('Approved', vanClaim)).toBe('Approved · by van')
  expect(getClaimBadgeText('Approved', selfClaim)).toBe('Approved')
  expect(getClaimBadgeText('Pending approval', vanClaim)).toBe('Pending approval')
})

// ---- Demo data showcase ----
// The seed data shows each feature from a few showcase accounts (Tanjung Fresh Mart, Pulau Harapan Food Bank, the Lim family,
// Ahmad and the Admin), and has two clean accounts that own nothing. These tests check that with the real rules.

import * as rules from './rules'
import { afterEach } from 'vitest'

describe('demo data showcase', () => {
  const uids = {}
  demoAccounts.forEach((demo) => {
    uids[demo.key] = demo.key
  })
  const accounts = demoAccounts.map((demo) => ({ ...demo, id: demo.key }))

  // the seed made at a chosen time of 11 Nov 2026 (12:00 has a van window left, 21:45 has none)
  function seedAt(hour, minute = 0) {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 11, hour, minute))
    return makeSeedData(uids)
  }
  afterEach(() => {
    vi.useRealTimers()
  })

  function listingOf(seed, claim) {
    return seed.listings.find((entry) => entry.id === claim.listingId)
  }
  function activeClaimsOf(seed, accountId) {
    return seed.claims.filter((claim) => claim.receiverId === accountId && isActiveClaim(claim, listingOf(seed, claim)))
  }
  function statusesOf(seed, accountId) {
    return seed.claims.filter((claim) => claim.receiverId === accountId).map((claim) => rules.getClaimStatus(claim, listingOf(seed, claim)))
  }

  test('Pulau Harapan Food Bank holds 2 active Claims (one slot free to claim), the Lim family none', () => {
    const seed = seedAt(12)
    expect(rules.getClaimCap('Receiver')).toBe(3)
    expect(rules.getClaimCap('Family')).toBe(1)
    const r1Claims = activeClaimsOf(seed, 'r1')
    expect(r1Claims.length).toBe(2)
    // one Approved self-pickup and one van Claim With the van, both on Tanjung Fresh Mart's listings
    expect(r1Claims.map((claim) => rules.getClaimStatus(claim, listingOf(seed, claim))).sort()).toEqual(['Approved', 'Approved'])
    expect(r1Claims.map((claim) => rules.getVanStage(claim, listingOf(seed, claim))).filter((stage) => stage === 'With the van')).toHaveLength(1)
    r1Claims.forEach((claim) => {
      expect(listingOf(seed, claim).foodPartnerId).toBe('fp2')
    })
    // the Lim family holds no active Claim (only ended ones)
    expect(activeClaimsOf(seed, 'f1').length).toBe(0)
  })

  test('late in the evening the van Claims move to tomorrow morning, so Pulau Harapan Food Bank still holds 2 active Claims', () => {
    const seed = seedAt(21, 45)
    expect(activeClaimsOf(seed, 'r1').length).toBe(2)
    expect(activeClaimsOf(seed, 'f1').length).toBe(0)
  })

  test('before the window starts, nothing in it is delivered yet: Van 2 and Van 3 still have to collect', () => {
    // 21:45: the window is tomorrow at 8 am
    const seed = seedAt(21, 45)
    const windowClaims = seed.claims.filter((claim) => rules.isVanClaim(claim) && !claim.listingId.startsWith('LVP'))
    expect(windowClaims).toHaveLength(9)
    expect(windowClaims.some((claim) => claim.status === 'Handed over')).toBe(false)
    expect(windowClaims.filter((claim) => claim.vanNumber === 2 || claim.vanNumber === 3).every((claim) => claim.vanPickedUpAt === '')).toBe(true)
  })

  test('today has finished van runs for the windows that have already ended, and none before 10 am', () => {
    const todayRuns = (seed) =>
      seed.claims.filter((claim) => claim.listingId.startsWith('LVP') && toDateText(new Date(claim.vanWindowStart)) === '2026-11-11')
    // 9:00: no window has ended yet
    expect(todayRuns(seedAt(9, 0))).toHaveLength(0)
    // 12:30: the 8-10 am and 10 am-12 pm runs are finished
    const midday = todayRuns(seedAt(12, 30))
    expect(midday).toHaveLength(3)
    // 21:45: every run of the day has finished, all delivered, with Handover records
    const seed = seedAt(21, 45)
    const evening = todayRuns(seed)
    expect(evening).toHaveLength(7)
    evening.forEach((claim) => {
      expect(claim.status).toBe('Handed over')
      expect(new Date(claim.handedOverAt) <= new Date()).toBe(true)
      expect(seed.handovers.some((record) => record.id === claim.id)).toBe(true)
    })
    // so the Admin's Van requests for today is not empty after a late reset
    expect(rules.getVanBoardClaims(seed.claims, seed.listings, new Date()).length).toBe(7)
  })

  test('the van history has finished runs on each of the three days before the reset, at any reset time', () => {
    ;[[8, 0], [12, 0], [21, 45]].forEach(([hour, minute]) => {
      const seed = seedAt(hour, minute)
      // the runs before today (today's finished runs are tested below)
      const history = seed.claims.filter(
        (claim) => claim.listingId.startsWith('LVP') && toDateText(new Date(claim.vanWindowStart)) !== '2026-11-11'
      )
      expect(history).toHaveLength(10)
      // one day, two days and three days ago
      const days = [...new Set(history.map((claim) => toDateText(new Date(claim.vanWindowStart))))].sort()
      expect(days).toEqual(['2026-11-08', '2026-11-09', '2026-11-10'])
      // all three vans worked
      expect([1, 2, 3].every((number) => history.some((claim) => claim.vanNumber === number))).toBe(true)
      // every delivered one has a Handover record, and one Receiver was not there
      const delivered = history.filter((claim) => claim.status === 'Handed over')
      expect(delivered).toHaveLength(9)
      delivered.forEach((claim) => {
        expect(seed.handovers.some((record) => record.id === claim.id)).toBe(true)
      })
      const notThere = history.filter((claim) => claim.status === 'Cancelled')
      expect(notThere).toHaveLength(1)
      expect(notThere[0].cancelReason).toBe(rules.NOT_THERE_REASON)
      expect(notThere[0].receiverId).toBe('r4')
      // Pulau Harapan Food Bank only has delivered ones
      expect(history.filter((claim) => claim.receiverId === 'r1').every((claim) => claim.status === 'Handed over')).toBe(true)
    })
  })

  test('Pulau Harapan Food Bank has finished Claims of every kind and a high Reliability score with a late pickup', () => {
    const seed = seedAt(12)
    const statuses = statusesOf(seed, 'r1')
    expect(statuses).toContain('Handed over')
    expect(statuses).toContain('Rejected')
    expect(statuses).toContain('Timed out')
    expect(seed.claims.some((claim) => claim.receiverId === 'r1' && claim.status === 'Cancelled' && claim.cancelledById === 'fp3')).toBe(true)
    const counts = getReliabilityCounts('r1', seed.claims)
    expect(counts.latePickups).toBeGreaterThanOrEqual(1)
    expect(getReliabilityPercent(counts)).toBe(100)
    // the Lim family has one Rejected Claim and Handed over Claims with records
    const f1Statuses = statusesOf(seed, 'f1')
    expect(f1Statuses).toContain('Rejected')
    expect(f1Statuses).toContain('Handed over')
  })

  test('the clean accounts are Verified and own nothing', () => {
    const seed = seedAt(12)
    const clean = demoAccounts.filter((demo) => demo.key === 'rNew' || demo.key === 'fpNew')
    expect(clean.map((demo) => demo.role)).toEqual(['Receiver', 'Food Partner'])
    clean.forEach((demo) => {
      expect(demo.verification).toBe('Verified')
      const id = demo.key
      expect(seed.listings.filter((listing) => listing.foodPartnerId === id)).toEqual([])
      expect(seed.claims.filter((claim) => claim.receiverId === id)).toEqual([])
      expect(seed.handovers.filter((record) => record.receiverId === id || record.foodPartnerId === id)).toEqual([])
      expect(seed.notifications.filter((notice) => notice.accountId === id)).toEqual([])
      expect(seed.foodRequests.filter((request) => request.accountId === id)).toEqual([])
      expect(seed.reports.filter((report) => report.reporterId === id || report.reportedId === id)).toEqual([])
      expect(seed.familyCodes.filter((code) => code.receiverId === id || code.usedById === id)).toEqual([])
      expect(seed.settings.filter((setting) => setting.id === id)).toEqual([])
      expect(seed.vanWaitlist.filter((entry) => entry.receiverId === id)).toEqual([])
    })
    // the clean Food Partner has only its main outlet and no van hours saved
    const fpNew = demoAccounts.find((demo) => demo.key === 'fpNew')
    expect(fpNew.outlets).toEqual([])
    expect(rules.getOutlets(fpNew)).toHaveLength(1)
    expect(rules.getVanHours(rules.getOutlets(fpNew)[0])).toEqual({ on: true, windows: [8, 10, 12, 14, 16, 18, 20] })
    expect(seed.settings).toEqual([])
  })

  test('the clean Receiver can claim at least 5 listings, at any time of day', () => {
    ;[[8, 0], [12, 0], [17, 0], [21, 45]].forEach(([hour, minute]) => {
      const seed = seedAt(hour, minute)
      const claimable = seed.listings.filter(
        (listing) => getClaimBlockReason(listing, 'rNew', seed.claims, seed.listings, getClaimCap('Receiver')) === ''
      )
      expect(claimable.length).toBeGreaterThanOrEqual(5)
      // from more than one category
      expect(new Set(claimable.map((listing) => listing.foodCategory)).size).toBeGreaterThanOrEqual(3)
    })
  })

  test('Tanjung Fresh Mart shows listings, a Pending Claim, a flagged listing and different van hours per outlet', () => {
    const seed = seedAt(12)
    const mine = seed.listings.filter((listing) => listing.foodPartnerId === 'fp2')
    const statuses = mine.map((listing) => getListingStatus(listing, seed.claims.find((claim) => claim.id === listing.claimId)))
    const availableCount = statuses.filter((status) => status === 'Available').length
    expect(availableCount).toBeGreaterThanOrEqual(3)
    expect(availableCount).toBeLessThanOrEqual(5)
    expect(statuses).toContain('Expired')
    expect(statuses).toContain('Claimed')
    expect(statuses).toContain('Handed over')
    // a Pending Claim from another Receiver (r2), and Pulau Harapan Food Bank's Approved self-pickup one
    const pending = seed.claims.filter(
      (claim) => listingOf(seed, claim).foodPartnerId === 'fp2' && rules.getClaimStatus(claim, listingOf(seed, claim)) === 'Pending approval'
    )
    expect(pending.some((claim) => claim.receiverId === 'r2')).toBe(true)
    expect(seed.claims.some((claim) => claim.receiverId === 'r1' && claim.status === 'Approved' && !claim.pickupMethod && listingOf(seed, claim).foodPartnerId === 'fp2')).toBe(true)
    // one flagged listing of its own, which the Admin sees (the other flagged listings are Sunrise Bakery's and Kapitan Corner Kitchen's)
    const flagged = getFlaggedListings(seed.listings).filter((listing) => listing.foodPartnerId === 'fp2')
    expect(flagged.length).toBe(1)
    // van hours: all windows, 10 am to 4 pm, and none
    const fp2 = accounts.find((account) => account.id === 'fp2')
    expect(rules.getOutlets(fp2).map((outlet) => rules.getVanHoursText(outlet))).toEqual(['8 am–10 pm', '10 am–4 pm', 'No van pickups'])
    // the Trusted Receivers list stays empty
    expect(seed.settings).toEqual([])
    // the older Handovers for the Impact dashboard: this month and last month
    const old = seed.handovers.filter((record) => record.foodPartnerId === 'fp2' && new Date(record.handedOverAt) < new Date(2026, 10, 7))
    expect(old.length).toBeGreaterThanOrEqual(4)
  })

  test('Tanjung Fresh Mart has an Approved Claim past its pickup-by time from another Receiver, so the No-show shows', () => {
    const seed = seedAt(12)
    const late = seed.claims.filter((claim) => {
      const listing = listingOf(seed, claim)
      return listing.foodPartnerId === 'fp2' && claim.status === 'Approved' && !rules.isVanClaim(claim) && new Date(listing.pickupBy) < new Date()
    })
    expect(late.length).toBeGreaterThanOrEqual(1)
    late.forEach((claim) => {
      const listing = listingOf(seed, claim)
      expect(claim.receiverId).toBe('r2')
      expect(rules.canFoodPartnerCancel(claim, listing)).toBe(true)
      expect(rules.getCancelReasons('Food Partner', listing, claim)).toContain('Receiver did not show up')
    })
    // it is still an active Claim, so r2 holds 2 and its waitlist entry stays valid
    expect(activeClaimsOf(seed, 'r2').length).toBe(2)
  })

  test('the van Claims fit the van hours of their outlet, at any reset time within van hours', () => {
    ;[[8, 0], [9, 29], [12, 0], [13, 45], [15, 10], [19, 30], [20, 0], [21, 45]].forEach(([hour, minute]) => {
      const seed = seedAt(hour, minute)
      // late in the evening the window is tomorrow morning, so check the van hours as they are early tomorrow
      const now = hour >= 21 ? new Date(2026, 10, 12, 7, 0) : new Date()
      // the window's van Claims (not the van history on earlier days)
      const vanClaims = seed.claims.filter((claim) => rules.isVanClaim(claim) && !claim.listingId.startsWith('LVP'))
      expect(vanClaims.length).toBe(9)
      vanClaims.forEach((claim) => {
        const listing = listingOf(seed, claim)
        const foodPartner = accounts.find((account) => account.id === listing.foodPartnerId)
        const offered = rules.getVanWindows(listing, now, rules.getListingOutlet(listing, foodPartner)).map((window) => new Date(window.start).getTime())
        expect(offered).toContain(new Date(claim.vanWindowStart).getTime())
      })
    })
  })

  test('the Admin and Ahmad see van Claims in every stage, and the full window has a valid waitlist', () => {
    ;[[8, 0], [12, 0], [13, 45], [19, 30]].forEach(([hour, minute]) => {
      const seed = seedAt(hour, minute)
      const now = new Date()
      const board = rules.getVanBoardClaims(seed.claims, seed.listings, now)
      const stages = board.map((entry) => rules.getVanStage(entry.claim, entry.listing))
      expect(stages.filter((stage) => stage === 'Needs a van')).toHaveLength(1)
      expect(stages.filter((stage) => stage === 'Waiting for Food Partner')).toHaveLength(1)
      // all three vans have a Claim
      expect([1, 2, 3].every((number) => board.some((entry) => entry.claim.vanNumber === number))).toBe(true)

      // the window is full, and the one waitlist entry (Seri Damai Shelter) is valid, so opening Van requests does not promote it
      // the window of the open van Claims (earlier windows today only hold finished runs)
      const windowStart = seed.claims.find((claim) => claim.id === 'CV1').vanWindowStart
      expect(rules.getVanPlacesLeft(windowStart, seed.claims, seed.listings, seed.vans).full).toBe(true)
      expect(seed.vanWaitlist).toHaveLength(1)
      expect(rules.isWaitlistEntryValid(seed.vanWaitlist[0], seed.claims, seed.listings, accounts, now)).toBe(true)
      expect(rules.getVanWaitlist(windowStart, seed.vanWaitlist, seed.claims, seed.listings, accounts, now).map((entry) => entry.receiverId)).toEqual(['r2'])
      expect(rules.pickWaitlistPromotion(windowStart, seed.vanWaitlist, seed.claims, seed.listings, accounts, now, seed.vans)).toEqual({ promote: null, drop: [] })

      // Ahmad's run: Pulau Harapan's pickup is done once the window has started, and one more is still to collect
      const runs = rules.getDriverRuns(1, seed.claims, seed.listings, now).filter((run) => new Date(run.start).getTime() === new Date(windowStart).getTime())
      expect(runs).toHaveLength(1)
      const stops = rules.getRunStops(1, runs[0].start, seed.claims, seed.listings, accounts)
      expect(stops.filter((stop) => stop.kind === 'pickup')).toHaveLength(2)
      expect(stops.some((stop) => stop.state === 'next')).toBe(true)
      if (new Date(windowStart) <= now) {
        expect(stops.filter((stop) => stop.kind === 'pickup' && stop.state === 'done')).toHaveLength(1)
      }
    })
  })

  test('the Admin has things to look at: waiting accounts, reports, low reliability and food requests', () => {
    const seed = seedAt(12)
    expect(getWaitingAccounts(accounts).map((account) => account.id)).toEqual(['r3', 'fp4', 'r5', 'fp5', 'r6'])
    expect(seed.reports.map((report) => report.status).sort()).toEqual(['Open', 'Open', 'Open', 'Open', 'Reviewed', 'Reviewed'])
    expect(getLowReliabilityAccounts(accounts, seed.claims).map((entry) => entry.account.id)).toEqual(['r2'])
    const r2Counts = getReliabilityCounts('r2', seed.claims)
    expect(r2Counts.noShows).toBe(1)
    expect(r2Counts.lateCancellations).toBe(1)
    expect(seed.foodRequests.map((request) => request.done).sort()).toEqual([false, true])
    // the Family codes: DEMO-FAM1 used by the Lim family, two free
    expect(seed.familyCodes.filter((code) => code.usedById === '').length).toBe(2)
  })

  test('the Admin tables have enough rows: Waiting accounts, Problem reports and flagged listings in every tab', () => {
    const seed = seedAt(12)
    // at least 4 Waiting accounts, with both roles and more than 3 registration types
    const waiting = getWaitingAccounts(accounts)
    expect(waiting.length).toBeGreaterThanOrEqual(4)
    expect(new Set(waiting.map((account) => account.role))).toEqual(new Set(['Receiver', 'Food Partner']))
    expect(new Set(waiting.map((account) => account.registrationType)).size).toBeGreaterThanOrEqual(4)
    waiting.forEach((account) => expect(account.email.endsWith('@mealhub.demo')).toBe(true))
    // at least 3 Open and 2 Reviewed Problem reports, in the three categories; each one has a Claim and a Handover record
    expect(seed.reports.filter((report) => report.status === 'Open').length).toBeGreaterThanOrEqual(3)
    expect(seed.reports.filter((report) => report.status === 'Reviewed').length).toBeGreaterThanOrEqual(2)
    expect(new Set(seed.reports.map((report) => report.category))).toEqual(new Set(['Spoiled', 'Short quantity', 'Wrong item']))
    seed.reports.forEach((report) => {
      expect(seed.claims.some((claim) => claim.id === report.claimId)).toBe(true)
      expect(seed.handovers.some((record) => record.id === report.claimId)).toBe(true)
    })
    // the flagged listings: at least 4 To check, 1 Taken down and 1 Dismissed
    const flagged = getFlaggedListings(seed.listings)
    expect(flagged.filter((listing) => rules.getFlagTab(listing) === 'To check').length).toBeGreaterThanOrEqual(4)
    expect(flagged.filter((listing) => rules.getFlagTab(listing) === 'Taken down').length).toBe(1)
    expect(flagged.filter((listing) => rules.getFlagTab(listing) === 'Dismissed').length).toBe(1)
    // the NOW column shows an open listing with no Claim, one with a Claim and a Claimed one
    const nowTexts = flagged.map((listing) => rules.getFlagNow(listing, seed.claims.find((claim) => claim.id === listing.claimId)).text)
    expect(nowTexts).toContain('Open, 0 Claims')
    expect(nowTexts).toContain('Open, 1 Claim')
    expect(nowTexts).toContain('Claimed')
    // every flagged listing keeps the date the label seemed to say
    flagged.forEach((listing) => expect(listing.labelDate).not.toBe(''))
    // Tanjung Fresh Mart keeps its two reports and gets no new flagged listing
    expect(seed.reports.filter((report) => report.reportedId === 'fp2').length).toBe(2)
  })

  test('Saved items: Sunrise Bakery has four, Kapitan Corner Kitchen two, Tanjung Fresh Mart one', () => {
    const seed = seedAt(12)
    const itemsOf = (id) => seed.savedItems.filter((item) => item.foodPartnerId === id)
    expect(itemsOf('fp1').map((item) => item.itemName)).toEqual(['Pandan buns', 'Sliced white bread', 'Day-old muffins', 'Cinnamon rolls'])
    expect(itemsOf('fp3').map((item) => item.itemName)).toEqual(['Imported biscuits', 'Canned sardines'])
    expect(itemsOf('fp2').map((item) => item.itemName)).toEqual(['Canned baked beans'])
    expect(seed.savedItems.length).toBe(7)
    const pandan = itemsOf('fp1')[0]
    expect(pandan.barcode).toBe('SB-PANDAN-20')
    expect(pandan.timesUsed).toBe(9)
    expect(pandan.quantity).toBe('20 pieces')
    expect(itemsOf('fp1')[1].barcode).toBe('9556001234567')
    // every Saved item has all the fields, and a shop code passes the shop code check
    seed.savedItems.forEach((item) => {
      ;['id', 'foodPartnerId', 'itemName', 'photo', 'foodCategory', 'quantity', 'estimatedWeight', 'halal', 'ingredients', 'allergens', 'outletId', 'barcode', 'timesUsed', 'lastUsedAt', 'createdAt'].forEach((field) => {
        expect(item[field]).not.toBeUndefined()
      })
      expect(rules.checkShopCode(item.barcode)).toBe('')
    })
    // the most used comes first
    expect(rules.sortSavedItems(itemsOf('fp1')).map((item) => item.itemName)[0]).toBe('Pandan buns')
  })

  test('the showcase accounts have notifications, some read and some unread', () => {
    ;[seedAt(12), seedAt(21, 45)].forEach((seed, index) => {
      const keys = ['fp2', 'r1', 'f1', 'admin']
      if (index === 0) {
        keys.push('driver1')
      }
      keys.forEach((key) => {
        expect(seed.notifications.filter((notice) => notice.accountId === key).length).toBeGreaterThanOrEqual(1)
      })
    })
    const seed = seedAt(12)
    ;['fp2', 'r1'].forEach((key) => {
      const mine = seed.notifications.filter((notice) => notice.accountId === key)
      expect(mine.some((notice) => notice.readAt === '')).toBe(true)
      expect(mine.some((notice) => notice.readAt !== '')).toBe(true)
    })
  })
})

// The demo account chooser on the login page lists the demo accounts by group
test('every demo account is in exactly one group of the login chooser', () => {
  const grouped = demoGroups.flatMap((group) => group.keys)
  expect(grouped.slice().sort()).toEqual(demoAccounts.map((demo) => demo.key).sort())
})

// Registration types and the Admin's lookup
import {
  getCertificateRequestLink,
  getRegistrationLookup,
  getRegistrationTypeLabel,
  getRegistrationTypeShortLabel,
  getRegistrationTypes,
  getVerificationChecks,
  checkRegistrationType,
} from './rules'

describe('registration type', () => {
  test('each role has its own list of types', () => {
    expect(getRegistrationTypes('Food Partner')).toEqual(['ssm-company', 'ssm-business'])
    expect(getRegistrationTypes('Receiver')).toContain('ros-society')
    expect(getRegistrationTypes('Receiver')).toContain('jkm-home')
    expect(getRegistrationTypes('Family')).toEqual([])
  })

  test('the label is read from the short value, and a missing type is Not given', () => {
    expect(getRegistrationTypeLabel('ros-society')).toBe('ROS society (Registry of Societies)')
    expect(getRegistrationTypeLabel('ssm-business')).toBe('SSM business (sole owner or partnership)')
    expect(getRegistrationTypeLabel(undefined)).toBe('Not given')
    // the short label for the Admin's table leaves out the part in brackets
    expect(getRegistrationTypeShortLabel('ros-society')).toBe('ROS society')
    expect(getRegistrationTypeShortLabel(undefined)).toBe('Not given')
    expect(getRegistrationTypeLabel('')).toBe('Not given')
  })

  test('the type must be one of the options of the role', () => {
    expect(checkRegistrationType('Food Partner', 'ssm-company')).toBe('')
    expect(checkRegistrationType('Food Partner', 'ros-society')).not.toBe('')
    expect(checkRegistrationType('Receiver', 'jkm-home')).toBe('')
    expect(checkRegistrationType('Receiver', '')).not.toBe('')
  })

  test('the Register and Profile checks need a type for a Food Partner and a Receiver', () => {
    expect(checkRegisterForm(makeFoodPartnerForm({ registrationType: '' }))).not.toBe('')
    expect(checkRegisterForm(makeFoodPartnerForm({ registrationType: 'jkm-home' }))).toBe(checkRegistrationType('Food Partner', 'jkm-home'))
    expect(checkAccountDetails(makeReceiverForm({ registrationType: undefined }))).not.toBe('')
    expect(checkRegisterForm(makeReceiverForm({}))).toBe('')
  })

  test('the lookup points to the right official register, and a JKM home has none', () => {
    expect(getRegistrationLookup('ssm-company').url).toBe('https://www.ssm.com.my/Pages/e-Search.aspx')
    expect(getRegistrationLookup('ssm-business').label).toBe('Look up on SSM e-Search')
    expect(getRegistrationLookup('ssm-clbg').url).toContain('ssm.com.my')
    expect(getRegistrationLookup('ros-society').url).toBe('https://www.eroses.gov.my/')
    expect(getRegistrationLookup('jkm-home')).toBeNull()
    expect(getRegistrationLookup(undefined)).toBeNull()
  })

  test('the certificate request is a mailto link to the account', () => {
    const link = getCertificateRequestLink('a@b.com')
    expect(link.startsWith('mailto:a@b.com?subject=')).toBe(true)
    expect(decodeURIComponent(link)).toContain('MealHub verification: your registration certificate')
  })

  test('the three checks depend on the role', () => {
    const receiver = getVerificationChecks({ role: 'Receiver', name: 'Seri Damai' })
    expect(receiver[0]).toBe('The name matches: Seri Damai')
    expect(receiver[2]).toBe('It is a charity, food bank, shelter or soup kitchen')
    expect(getVerificationChecks({ role: 'Food Partner', name: 'X' })[2]).toBe('It is a food business')
    expect(receiver).toHaveLength(3)
  })

  test('every demo Food Partner and Receiver has a valid type and number', () => {
    demoAccounts
      .filter((demo) => demo.role === 'Food Partner' || demo.role === 'Receiver')
      .forEach((demo) => {
        expect(checkRegistrationType(demo.role, demo.registrationType)).toBe('')
        expect(checkRegistrationNumber(demo.registrationNumber)).toBe('')
      })
  })
})

// The day stepper on My Listings and My Claims
import {
  getDayCountText,
  getDayKey,
  getStepperDayLabel,
  getOpenEarlierClaims,
  getOpenEarlierListings,
} from './rules'

describe('day stepper', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  // Thu 19 Nov 2026, 3 pm local time
  const now = new Date(2026, 10, 19, 15, 0)

  test('getDayKey gives the local calendar day', () => {
    expect(getDayKey(new Date(2026, 10, 19, 0, 5).toISOString())).toBe('2026-11-19')
    expect(getDayKey(new Date(2026, 10, 19, 23, 55).toISOString())).toBe('2026-11-19')
  })

  test('moveDay goes across month and year ends', () => {
    expect(moveDay('2026-11-19', -1)).toBe('2026-11-18')
    expect(moveDay('2026-11-30', 1)).toBe('2026-12-01')
    expect(moveDay('2027-01-01', -1)).toBe('2026-12-31')
    expect(moveDay('2026-11-19', 0)).toBe('2026-11-19')
  })

  test('the stepper label says Today and Yesterday, and adds the year only when it is not this year', () => {
    expect(getStepperDayLabel('2026-11-19', now)).toBe('Today, Thu 19 Nov')
    expect(getStepperDayLabel('2026-11-18', now)).toBe('Yesterday, Wed 18 Nov')
    expect(getStepperDayLabel('2026-11-17', now)).toBe('Tue 17 Nov')
    expect(getStepperDayLabel('2025-12-29', now)).toBe('Mon 29 Dec 2025')
  })

  test('the label follows the faked clock when no time is passed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    expect(getStepperDayLabel('2026-11-19')).toBe('Today, Thu 19 Nov')
  })

  test('the count text uses the singular for one', () => {
    expect(getDayCountText(4, 'listing', 'listings', 'posted')).toBe('4 listings posted')
    expect(getDayCountText(1, 'listing', 'listings', 'posted')).toBe('1 listing posted')
    expect(getDayCountText(5, 'Claim', 'Claims', 'made')).toBe('5 Claims made')
    expect(getDayCountText(1, 'Claim', 'Claims', 'made')).toBe('1 Claim made')
  })

  const hours = (count) => new Date(now.getTime() + count * 3600000).toISOString()
  function listing(id, daysAgo, extra) {
    return {
      id: id,
      foodPartnerId: 'fp',
      createdAt: new Date(2026, 10, 19 - daysAgo, 9, 0).toISOString(),
      expiryDate: '2026-11-25',
      pickupBy: hours(48),
      claimId: '',
      ...extra,
    }
  }

  test('open earlier listings are the older ones that are Available, Claim pending or Claimed', () => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    const listings = [
      listing('today', 0),
      listing('old-available', 2),
      listing('old-expired', 3, { expiryDate: '2026-11-10', pickupBy: hours(-200) }),
      listing('old-pending', 1, { claimId: 'c1' }),
      listing('old-approved', 4, { claimId: 'c2' }),
      listing('old-handed', 5, { claimId: 'c3' }),
      listing('old-down', 2, { takenDown: true }),
      listing('other', 2, { foodPartnerId: 'someone-else' }),
    ]
    const claims = [
      { id: 'c1', status: 'Pending approval', createdAt: hours(-1) },
      { id: 'c2', status: 'Approved', createdAt: hours(-30) },
      { id: 'c3', status: 'Handed over', createdAt: hours(-30) },
    ]
    const open = getOpenEarlierListings(listings, claims, 'fp', now)
    expect(open.map((entry) => entry.id)).toEqual(['old-pending', 'old-available', 'old-approved'])
  })

  test('open earlier claims are the older Pending approval or Approved ones of that account', () => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
    const listings = [listing('l1', 3), listing('l2', 3)]
    const claim = (id, daysAgo, status, receiverId = 'r1') => ({
      id: id,
      listingId: 'l1',
      receiverId: receiverId,
      status: status,
      createdAt: new Date(2026, 10, 19 - daysAgo, 10, 0).toISOString(),
    })
    const claims = [
      claim('c-today', 0, 'Approved'),
      claim('c-approved', 2, 'Approved'),
      claim('c-rejected', 2, 'Rejected'),
      claim('c-handed', 3, 'Handed over'),
      claim('c-other', 2, 'Approved', 'r2'),
    ]
    const open = getOpenEarlierClaims(claims, listings, 'r1', now)
    expect(open.map((entry) => entry.id)).toEqual(['c-approved'])
  })
})

// ---- Admin tables: search, tabs and batch actions ----

describe('Admin table helpers', () => {
  test('matchesSearch ignores case, trims, and matches any of the parts', () => {
    expect(rules.matchesSearch('', ['Sunrise Bakery'])).toBe(true)
    expect(rules.matchesSearch('   ', ['Sunrise Bakery'])).toBe(true)
    expect(rules.matchesSearch('sunrise', ['Sunrise Bakery', 'a@b.com'])).toBe(true)
    expect(rules.matchesSearch('A@B', ['Sunrise Bakery', 'a@b.com'])).toBe(true)
    expect(rules.matchesSearch('2020', ['Sunrise', undefined, '202003045612'])).toBe(true)
    expect(rules.matchesSearch('zzz', ['Sunrise Bakery', 'a@b.com'])).toBe(false)
  })

  test('getAllRegistrationTypes lists each type once', () => {
    const types = rules.getAllRegistrationTypes()
    expect(types).toEqual(['ssm-company', 'ssm-business', 'ros-society', 'ssm-clbg', 'jkm-home'])
  })

  test('the batch Reject reason is the picked text, plus the note when there is one', () => {
    const reasons = rules.BATCH_REJECT_REASONS
    expect(reasons).toHaveLength(5)
    expect(rules.makeBatchRejectReason(reasons[0], '')).toBe('The number is not on the register')
    expect(rules.makeBatchRejectReason(reasons[0], '  Check the digits  ')).toBe('The number is not on the register: Check the digits')
    // Other is only the note
    expect(rules.makeBatchRejectReason(reasons[4], 'Looks like a personal account')).toBe('Looks like a personal account')
  })

  test('checkBatchRejectReason needs a reason, and a note for Other', () => {
    const reasons = rules.BATCH_REJECT_REASONS
    expect(rules.checkBatchRejectReason('', '')).toBe('Please pick one reason.')
    expect(rules.checkBatchRejectReason(reasons[1], '')).toBe('')
    expect(rules.checkBatchRejectReason(reasons[4], '')).toBe('Please say why in the note.')
    expect(rules.checkBatchRejectReason(reasons[4], 'abc')).not.toBe('')
    expect(rules.checkBatchRejectReason(reasons[4], 'It is a private person')).toBe('')
    expect(rules.checkBatchRejectReason(reasons[1], 'x'.repeat(190))).not.toBe('')
  })

  test('formatDayMonth gives the day and the short month', () => {
    expect(rules.formatDayMonth('2026-11-17')).toBe('17 Nov')
    expect(rules.formatDayMonth(new Date(2026, 0, 5, 14, 30).toISOString())).toBe('5 Jan')
  })

  test('getReportOpenText counts whole days', () => {
    const now = new Date(2026, 10, 20, 12, 0)
    const report = (hoursOld) => ({ createdAt: new Date(now.getTime() - hoursOld * 60 * 60 * 1000).toISOString() })
    expect(rules.getReportOpenText(report(2), now)).toBe('Open for less than a day')
    expect(rules.getReportOpenText(report(23), now)).toBe('Open for less than a day')
    expect(rules.getReportOpenText(report(24), now)).toBe('Open for 1 day')
    expect(rules.getReportOpenText(report(47), now)).toBe('Open for 1 day')
    expect(rules.getReportOpenText(report(72), now)).toBe('Open for 3 days')
  })

  test('getReportReviewedText says when it was reviewed', () => {
    expect(rules.getReportReviewedText({ reviewedAt: new Date(2026, 10, 17, 9, 0).toISOString() })).toBe('Reviewed 17 Nov')
  })

  test('each Problem report category has its own pill colour', () => {
    expect(rules.getReportPillClass('Spoiled')).toBe('badge badge-stop')
    expect(rules.getReportPillClass('Short quantity')).toBe('badge badge-pending')
    expect(rules.getReportPillClass('Wrong item')).toBe('badge badge-system')
    expect(rules.getReportPillClass('Other')).toBe('badge badge-neutral')
  })

  test('the Receiver categories of a Problem report are the four of the filter', () => {
    expect(rules.getReportCategories('Receiver')).toEqual(['Spoiled', 'Wrong item', 'Short quantity', 'Other'])
  })

  test('a flagged listing is on the To check, Taken down or Dismissed tab', () => {
    expect(rules.getFlagTab({})).toBe('To check')
    expect(rules.getFlagTab({ takenDown: false, flagDismissed: false })).toBe('To check')
    expect(rules.getFlagTab({ takenDown: true })).toBe('Taken down')
    expect(rules.getFlagTab({ flagDismissed: true })).toBe('Dismissed')
    // taken down wins over dismissed
    expect(rules.getFlagTab({ takenDown: true, flagDismissed: true })).toBe('Taken down')
  })

  test('getAdminCounts counts only the flagged listings still To check', () => {
    const data = {
      accounts: [],
      reports: [],
      claims: [],
      familyCodes: [],
      listings: [
        makeListing({ id: 'a', dateCheck: 'Mismatch confirmed' }),
        makeListing({ id: 'b', dateCheck: 'Mismatch confirmed', takenDown: true }),
        makeListing({ id: 'c', dateCheck: 'Mismatch confirmed', flagDismissed: true }),
      ],
    }
    expect(rules.getAdminCounts(data).flagged).toBe(1)
  })

  test('the NOW pill of a flagged listing', () => {
    const open = makeListing({ id: 'a', claimId: '' })
    expect(rules.getFlagNow(open, undefined)).toEqual({ text: 'Open, 0 Claims', className: 'badge badge-van' })
    const pending = makeClaim({ id: 'c1', listingId: 'a', status: 'Pending approval', createdAt: new Date().toISOString() })
    expect(rules.getFlagNow({ ...open, claimId: 'c1' }, pending).text).toBe('Open, 1 Claim')
    const approved = makeClaim({ id: 'c2', listingId: 'a', status: 'Approved', createdAt: new Date().toISOString() })
    expect(rules.getFlagNow({ ...open, claimId: 'c2' }, approved)).toEqual({ text: 'Claimed', className: 'badge badge-pending' })
    expect(rules.getFlagNow({ ...open, takenDown: true }, undefined).text).toBe('Taken down')
    const expired = { ...open, expiryDate: daysFromNow(-2) }
    expect(rules.getFlagNow(expired, undefined).text).toBe('Expired')
  })

  test('isListingStillOpen is false once handed over or expired', () => {
    const open = makeListing({ id: 'a', claimId: '' })
    expect(rules.isListingStillOpen(open, undefined)).toBe(true)
    expect(rules.isListingStillOpen({ ...open, expiryDate: daysFromNow(-2) }, undefined)).toBe(false)
    const handed = makeClaim({ id: 'c3', listingId: 'a', status: 'Handed over' })
    expect(rules.isListingStillOpen({ ...open, claimId: 'c3' }, handed)).toBe(false)
  })

  test('the label date is saved as text and shown short', () => {
    expect(rules.getLabelDateText({ year: 2026, month: 11, day: 20 })).toBe('2026-11-20')
    expect(rules.getLabelDateText({ year: 2026, month: 3, day: 0 })).toBe('2026-03')
    expect(rules.getLabelDateText(null)).toBe('')
    expect(rules.formatFlagDate('2026-11-20')).toBe('20 Nov')
    expect(rules.formatFlagDate('2026-03')).toBe('Mar 2026')
    expect(rules.formatFlagDate('')).toBe('-')
    expect(rules.formatFlagDate(undefined)).toBe('-')
  })

  test('the Score filter splits under 60% into under 40% and 40 to 59%', () => {
    const entry = (handedOver, noShows) => ({ counts: { handedOver: handedOver, noShows: noShows, lateCancellations: 0, latePickups: 0 } })
    // 1 of 3 is 33%, 2 of 4 is 50%, 3 of 5 is 60% (not under 60%)
    expect(rules.matchesScoreFilter(entry(1, 2), 'all')).toBe(true)
    expect(rules.matchesScoreFilter(entry(1, 2), 'under40')).toBe(true)
    expect(rules.matchesScoreFilter(entry(1, 2), 'between')).toBe(false)
    expect(rules.matchesScoreFilter(entry(2, 2), 'under40')).toBe(false)
    expect(rules.matchesScoreFilter(entry(2, 2), 'between')).toBe(true)
    // 2 of 5 is exactly 40%
    expect(rules.matchesScoreFilter(entry(2, 3), 'under40')).toBe(false)
    expect(rules.matchesScoreFilter(entry(2, 3), 'between')).toBe(true)
  })

  test('the batch Take down starts with the label photo reason', () => {
    expect(rules.FLAG_TAKE_DOWN_REASON).toBe('The expiry date does not match the label photo')
  })

  test('the Take down notices', () => {
    const listing = { itemName: 'Pandan buns' }
    const toFoodPartner = rules.getTakenDownFoodPartnerNotice(listing, 'The date is wrong')
    expect(toFoodPartner.title).toBe('Listing taken down: Pandan buns')
    expect(toFoodPartner.body).toBe('MealHub took it down: "The date is wrong".')
    expect(rules.getTakenDownFoodPartnerNotice(listing, '').body).toBe('MealHub took it down.')
    const toClaimant = rules.getTakenDownClaimantNotice(listing)
    expect(toClaimant.title).toBe('Claim cancelled: Pandan buns')
    expect(toClaimant.link).toBe('/my-claims')
  })
})

// ---- Saved items ----

describe('Saved items', () => {
  const item = (fields) => ({
    id: 'x',
    foodPartnerId: 'fp1',
    itemName: 'Pandan buns',
    photo: '/photos/sweet-buns.jpg',
    foodCategory: 'Bread and pastries',
    quantity: '20 pieces',
    estimatedWeight: 2,
    halal: 'Yes',
    ingredients: 'Flour',
    allergens: 'Gluten',
    outletId: 'main',
    barcode: '',
    timesUsed: 0,
    lastUsedAt: '',
    createdAt: '2026-10-01T00:00:00.000Z',
    ...fields,
  })

  test('sortSavedItems puts the most used first, then the most recently used', () => {
    const items = [
      item({ id: 'a', timesUsed: 2, lastUsedAt: '2026-11-01T00:00:00.000Z' }),
      item({ id: 'b', timesUsed: 9, lastUsedAt: '2026-10-01T00:00:00.000Z' }),
      item({ id: 'c', timesUsed: 2, lastUsedAt: '2026-11-10T00:00:00.000Z' }),
      item({ id: 'd', timesUsed: 0, lastUsedAt: '' }),
    ]
    expect(rules.sortSavedItems(items).map((entry) => entry.id)).toEqual(['b', 'c', 'a', 'd'])
    // the list that came in is not changed
    expect(items.map((entry) => entry.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  test('sortSavedItems puts the newest first when use is equal', () => {
    const items = [item({ id: 'old', createdAt: '2026-09-01T00:00:00.000Z' }), item({ id: 'new', createdAt: '2026-11-01T00:00:00.000Z' })]
    expect(rules.sortSavedItems(items).map((entry) => entry.id)).toEqual(['new', 'old'])
  })

  test('findSavedItemByBarcode matches exactly after trimming, ignoring case', () => {
    const items = [item({ id: 'shop', barcode: 'SB-PANDAN-20' }), item({ id: 'pack', barcode: '9556001234567' }), item({ id: 'none', barcode: '' })]
    expect(rules.findSavedItemByBarcode(items, 'sb-pandan-20').id).toBe('shop')
    expect(rules.findSavedItemByBarcode(items, '  SB-PANDAN-20 ').id).toBe('shop')
    expect(rules.findSavedItemByBarcode(items, '9556001234567').id).toBe('pack')
    expect(rules.findSavedItemByBarcode(items, 'SB-PANDAN')).toBeUndefined()
    expect(rules.findSavedItemByBarcode(items, '955600123456')).toBeUndefined()
  })

  test('an empty code never matches a Saved item, even one with no barcode', () => {
    const items = [item({ id: 'none', barcode: '' })]
    expect(rules.findSavedItemByBarcode(items, '')).toBeUndefined()
    expect(rules.findSavedItemByBarcode(items, '   ')).toBeUndefined()
  })

  test('getSavedItemFields gives the form values and never the expiry date or pickup time', () => {
    const fields = rules.getSavedItemFields(item({ barcode: 'SB-PANDAN-20', expiryDate: '2026-12-01', pickupBy: '2026-12-01T10:00' }))
    expect(fields).toEqual({
      itemName: 'Pandan buns',
      photo: '/photos/sweet-buns.jpg',
      foodCategory: 'Bread and pastries',
      quantity: '20 pieces',
      estimatedWeight: '2',
      halal: 'Yes',
      ingredients: 'Flour',
      allergens: 'Gluten',
      outletId: 'main',
      barcode: 'SB-PANDAN-20',
    })
    expect(fields).not.toHaveProperty('expiryDate')
    expect(fields).not.toHaveProperty('pickupBy')
  })

  test('getSavedItemFields gives empty text for missing details, and empty allergens for "None stated"', () => {
    const fields = rules.getSavedItemFields({ itemName: 'Tea', foodCategory: 'Drinks', quantity: '5 boxes', halal: 'Yes', allergens: 'None stated' })
    expect(fields.estimatedWeight).toBe('')
    expect(fields.ingredients).toBe('')
    expect(fields.allergens).toBe('')
    expect(fields.barcode).toBe('')
    expect(fields.outletId).toBe('main')
  })

  test('checkShopCode accepts letters, digits and dashes, 3 to 30 characters, or nothing', () => {
    expect(rules.checkShopCode('')).toBe('')
    expect(rules.checkShopCode('   ')).toBe('')
    expect(rules.checkShopCode('SB-PANDAN-20')).toBe('')
    expect(rules.checkShopCode('abc')).toBe('')
    expect(rules.checkShopCode('9556001234567')).toBe('')
    expect(rules.checkShopCode('x'.repeat(30))).toBe('')
    expect(rules.checkShopCode('ab')).not.toBe('')
    expect(rules.checkShopCode('x'.repeat(31))).not.toBe('')
    expect(rules.checkShopCode('SB PANDAN')).not.toBe('')
    expect(rules.checkShopCode('SB_PANDAN')).not.toBe('')
  })

  test('getSavedItemLine gives the quantity and the weight when there is one', () => {
    expect(rules.getSavedItemLine(item({}))).toBe('20 pieces · 2 kg')
    expect(rules.getSavedItemLine(item({ estimatedWeight: 0 }))).toBe('20 pieces')
  })

  test('getSavedItemSummary reads like "20 pieces · 2 kg · used 9 times"', () => {
    expect(rules.getSavedItemSummary(item({ timesUsed: 9 }))).toBe('20 pieces · 2 kg · used 9 times')
    expect(rules.getSavedItemSummary(item({ timesUsed: 1 }))).toBe('20 pieces · 2 kg · used 1 time')
    expect(rules.getSavedItemSummary(item({ timesUsed: 0, estimatedWeight: 0 }))).toBe('20 pieces · not used yet')
  })
})

import { isDemoHandoverId } from './rules'

describe('demo Handover records at a reset', () => {
  test('every demo Handover record id is seen as demo, so a reset deletes it', () => {
    const uids = {}
    demoAccounts.forEach((demo) => {
      uids[demo.key] = 'uid-' + demo.key
    })
    const seed = makeSeedData(uids)
    expect(seed.handovers.length).toBeGreaterThan(0)
    seed.handovers.forEach((record) => {
      expect(isDemoHandoverId(record.id)).toBe(true)
    })
  })

  test('a real Handover record (the random id of a Claim) is kept', () => {
    expect(isDemoHandoverId('aB3dE5fG7hJ9kL1mN2pQ')).toBe(false)
    expect(isDemoHandoverId('C10')).toBe(false)
    expect(isDemoHandoverId('C10-123')).toBe(false)
    expect(isDemoHandoverId('CVP3-1795140158397')).toBe(true)
  })
})

// ---- Label photo, better date reading, barcode message, Inactive vans and drivers ----

import {
  VAN_STATUSES,
  checkDriverForm,
  getBarcodeFillMessage,
  getContrastRange,
  getDriverVanText,
  getDrivers,
  getLabelSize,
  getOtsuThreshold,
  getSavedLabelPhoto,
  getVanOptionText,
} from './rules'

describe('getSavedLabelPhoto', () => {
  test('the photo is kept only for a Mismatch that the Food Partner confirmed', () => {
    const mismatch = { result: 'Mismatch', date: { year: 2026, month: 11, day: 20 } }
    expect(getSavedLabelPhoto(mismatch, true, 'data:image/jpeg;base64,abc')).toBe('data:image/jpeg;base64,abc')
    expect(getSavedLabelPhoto(mismatch, false, 'data:image/jpeg;base64,abc')).toBe('')
    expect(getSavedLabelPhoto({ result: 'Matched', date: null }, true, 'data:abc')).toBe('')
    expect(getSavedLabelPhoto({ result: 'Unreadable', date: null }, true, 'data:abc')).toBe('')
    expect(getSavedLabelPhoto(null, true, 'data:abc')).toBe('')
    expect(getSavedLabelPhoto(mismatch, true, '')).toBe('')
  })
})

describe('getLabelSize', () => {
  test('a small photo is made bigger, up to the largest scale', () => {
    expect(getLabelSize(900, 450, 1800, 4)).toEqual({ width: 1800, height: 900 })
    expect(getLabelSize(300, 200, 1800, 3)).toEqual({ width: 900, height: 600 })
  })
  test('a big photo is made smaller', () => {
    expect(getLabelSize(4000, 3000, 2000, 3)).toEqual({ width: 2000, height: 1500 })
  })
})

describe('getContrastRange', () => {
  test('ignores the darkest and lightest 1% and finds where the grey really is', () => {
    const histogram = new Array(256).fill(0)
    histogram[0] = 5
    histogram[255] = 5
    for (let grey = 100; grey <= 150; grey++) {
      histogram[grey] = 100
    }
    expect(getContrastRange(histogram)).toEqual({ low: 100, high: 150 })
  })
  test('a photo with almost no contrast is left as it is', () => {
    const histogram = new Array(256).fill(0)
    histogram[120] = 500
    histogram[125] = 500
    expect(getContrastRange(histogram)).toEqual({ low: 0, high: 255 })
  })
})

describe('getOtsuThreshold', () => {
  test('splits two groups of grey between them', () => {
    const histogram = new Array(256).fill(0)
    histogram[40] = 300
    histogram[200] = 700
    const threshold = getOtsuThreshold(histogram)
    expect(threshold).toBeGreaterThanOrEqual(40)
    expect(threshold).toBeLessThan(200)
  })
  test('one grey only gives the middle', () => {
    const histogram = new Array(256).fill(0)
    histogram[90] = 100
    expect(getOtsuThreshold(histogram)).toBe(128)
  })
})

describe('getBarcodeFillMessage', () => {
  const full = { itemName: 'Gardenia Bread', ingredients: 'flour', allergens: 'gluten' }
  test('nothing missing', () => {
    expect(getBarcodeFillMessage(full, '123')).toBe('Filled from Open Food Facts: Gardenia Bread. Check every detail before posting.')
  })
  test('ingredients and allergens missing', () => {
    expect(getBarcodeFillMessage({ ...full, ingredients: '', allergens: '' }, '123')).toBe(
      'Filled from Open Food Facts: Gardenia Bread. It has no ingredients or allergens for this product, so please type them in. Check every detail before posting.'
    )
  })
  test('only one missing', () => {
    expect(getBarcodeFillMessage({ ...full, ingredients: '' }, '123')).toContain('It has no ingredients for this product')
    expect(getBarcodeFillMessage({ ...full, allergens: '' }, '123')).toContain('It has no allergens for this product')
  })
  test('no name uses the barcode', () => {
    expect(getBarcodeFillMessage({ ...full, itemName: '' }, '9556')).toContain('barcode 9556.')
  })
})

describe('Inactive vans', () => {
  test('Inactive is a status and takes no Claims', () => {
    expect(VAN_STATUSES).toEqual(['Active', 'In repair', 'Inactive'])
    const vans = [
      { number: 1, status: 'Active' },
      { number: 2, status: 'Inactive' },
      { number: 3, status: 'In repair' },
    ]
    expect(getActiveVans(vans).map((van) => van.number)).toEqual([1])
    expect(getVanPlaces(vans)).toBe(CLAIMS_PER_VAN)
  })
})

describe('drivers', () => {
  const accounts = [
    { id: 'a', role: 'Van Driver', name: 'Siva', vanNumber: 2 },
    { id: 'b', role: 'Receiver', name: 'Zed' },
    { id: 'c', role: 'Van Driver', name: 'Ahmad', vanNumber: null },
  ]
  test('getDrivers gives the Van Drivers by name', () => {
    expect(getDrivers(accounts).map((driver) => driver.name)).toEqual(['Ahmad', 'Siva'])
  })
  test('getDriverVanText', () => {
    expect(getDriverVanText(accounts[0])).toBe('Van 2')
    expect(getDriverVanText(accounts[2])).toBe('No van yet')
  })
  test('getVanOptionText shows the status when not Active', () => {
    expect(getVanOptionText({ number: 1, status: 'Active' })).toBe('Van 1')
    expect(getVanOptionText({ number: 4, status: 'Inactive' })).toBe('Van 4 (Inactive)')
  })
  test('checkDriverForm', () => {
    const good = { name: 'Rizal', email: 'rizal@example.com', phone: '012-345 6789', password: 'secret1' }
    expect(checkDriverForm(good, true)).toBe('')
    expect(checkDriverForm({ ...good, name: 'R' }, true)).toContain('name')
    expect(checkDriverForm({ ...good, name: 'x'.repeat(61) }, true)).toContain('name')
    expect(checkDriverForm({ ...good, email: 'nope' }, true)).toContain('email')
    expect(checkDriverForm({ ...good, phone: 'abc' }, true)).toContain('phone')
    expect(checkDriverForm({ ...good, password: '12345' }, true)).toContain('password')
  })
  test('an existing driver needs no email or password', () => {
    expect(checkDriverForm({ name: 'Rizal', email: '', phone: '012-345 6789', password: '' }, false)).toBe('')
  })
})

// ---- Scan the expiry date first, and the barcode checks ----

import {
  canScanFillDate,
  checkProductForm,
  findProductByBarcode,
  getBarcodeCheckAction,
  getBarcodeCheckFromText,
  getBarcodeNotFoundMessage,
  getDateMismatchText,
  getDistinctLabelDates,
  getLabelDateBoxValue,
  getLiveDateCheck,
  getOffStatus,
  getOffStatusPillClass,
  getProductAutofill,
  getReadDateText,
  getToCheckCountPill,
  isRealProductBarcode,
  pickDefaultLabelDate,
  sortBarcodeChecks,
} from './rules'

describe('scanning the expiry date first', () => {
  const nov = { year: 2026, month: 11, day: 3 }
  const dec = { year: 2026, month: 12, day: 1 }
  const decMonth = { year: 2026, month: 12, day: 0 }

  test('getDistinctLabelDates drops repeats and sorts oldest first', () => {
    expect(getDistinctLabelDates([dec, nov, { ...dec }])).toEqual([nov, dec])
    expect(getDistinctLabelDates([])).toEqual([])
  })
  test('pickDefaultLabelDate gives the latest date, or null', () => {
    expect(pickDefaultLabelDate([nov, dec])).toEqual(dec)
    expect(pickDefaultLabelDate([dec, nov])).toEqual(dec)
    expect(pickDefaultLabelDate([nov, decMonth])).toEqual(decMonth)
    expect(pickDefaultLabelDate([])).toBe(null)
  })
  test('getLabelDateBoxValue gives yyyy-mm-dd, and the last day for a month on its own', () => {
    expect(getLabelDateBoxValue(dec)).toBe('2026-12-01')
    expect(getLabelDateBoxValue({ year: 2026, month: 2, day: 5 })).toBe('2026-02-05')
    expect(getLabelDateBoxValue(decMonth)).toBe('2026-12-31')
    expect(getLabelDateBoxValue({ year: 2028, month: 2, day: 0 })).toBe('2028-02-29')
  })
  test('canScanFillDate: only an empty box or one an earlier scan filled', () => {
    expect(canScanFillDate('', '')).toBe(true)
    expect(canScanFillDate('2026-12-01', '2026-12-01')).toBe(true)
    expect(canScanFillDate('2026-12-02', '2026-12-01')).toBe(false)
    expect(canScanFillDate('2026-12-02', '')).toBe(false)
  })
  test('getLiveDateCheck compares the box with only the chosen date', () => {
    expect(getLiveDateCheck('2026-12-01', false, null)).toBe(null)
    expect(getLiveDateCheck('', true, dec)).toBe(null)
    expect(getLiveDateCheck('2026-12-01', true, dec).result).toBe('Matched')
    expect(getLiveDateCheck('2026-12-02', true, dec).result).toBe('Mismatch')
    // a non-latest date can be the chosen one
    expect(getLiveDateCheck('2026-11-03', true, nov).result).toBe('Matched')
    // a month on its own matches any day of that month
    expect(getLiveDateCheck('2026-12-31', true, decMonth).result).toBe('Matched')
    expect(getLiveDateCheck('2026-12-02', true, null).result).toBe('Unreadable')
  })
  test('getDateMismatchText names both dates', () => {
    expect(getDateMismatchText(dec, '2026-12-02')).toBe('⚠ The label seems to say 1 Dec 2026, but you typed 2 Dec 2026.')
  })
  test('getReadDateText', () => {
    expect(getReadDateText(dec, true)).toEqual({ title: '✓ Read from the label: 1 Dec 2026', note: "Filled in below. Change it if it's wrong." })
    expect(getReadDateText(decMonth, true).title).toBe('Read from the label: Dec 2026 (no day printed).')
    expect(getReadDateText(decMonth, true).note).toBe('The last day of the month is filled in.')
    expect(getReadDateText(dec, false).note).toBe('')
  })
})

describe('barcode checks', () => {
  const full = { itemName: 'Bread', foodCategory: 'Bread and pastries', ingredients: 'Flour', allergens: 'gluten', packGrams: 0, image: '' }
  const products = [{ id: '9556001234567', barcode: '9556001234567', itemName: 'Gardenia Butterscotch loaf' }]

  test('isRealProductBarcode: 8 to 14 digits only', () => {
    expect(isRealProductBarcode('9556001234567')).toBe(true)
    expect(isRealProductBarcode('SB-PANDAN-20')).toBe(false)
    expect(isRealProductBarcode('1234567')).toBe(false)
  })
  test('findProductByBarcode matches the barcode', () => {
    expect(findProductByBarcode(products, ' 9556001234567 ').itemName).toBe('Gardenia Butterscotch loaf')
    expect(findProductByBarcode(products, '9550000000000')).toBe(undefined)
    expect(findProductByBarcode(products, '')).toBe(undefined)
  })
  test('getProductAutofill gives the fill shape', () => {
    expect(getProductAutofill({ itemName: 'A', foodCategory: 'Snacks' })).toEqual({ itemName: 'A', foodCategory: 'Snacks', ingredients: '', allergens: '', packGrams: 0, image: '' })
  })
  test('getOffStatus', () => {
    expect(getOffStatus(null)).toBe('Not found')
    expect(getOffStatus({ ...full, ingredients: '', allergens: '' })).toBe('Name only')
    expect(getOffStatus({ ...full, ingredients: '' })).toBe('No ingredients')
    expect(getOffStatus({ ...full, allergens: '' })).toBe('No allergens')
    expect(getOffStatus(full)).toBe('')
  })
  test('getBarcodeCheckAction', () => {
    const code = '9557001234568'
    expect(getBarcodeCheckAction(null, products, code, 'Not found')).toBe('create')
    expect(getBarcodeCheckAction({ status: 'To check' }, products, code, 'Name only')).toBe('append')
    expect(getBarcodeCheckAction({ status: 'Added' }, products, code, 'Not found')).toBe('none')
    expect(getBarcodeCheckAction({ status: 'Not added' }, products, code, 'Not found')).toBe('none')
    // complete answer, a shop code or a product MealHub already has: nothing to send
    expect(getBarcodeCheckAction(null, products, code, '')).toBe('none')
    expect(getBarcodeCheckAction(null, products, 'SB-PANDAN-20', 'Not found')).toBe('none')
    expect(getBarcodeCheckAction(null, products, '9556001234567', 'Not found')).toBe('none')
  })
  test('the send note is only added for real product barcodes', () => {
    expect(getBarcodeNotFoundMessage('9557001234568', true)).toContain("we'll send these details to MealHub")
    expect(getBarcodeNotFoundMessage('9557001234568', false)).toBe('Not found in Open Food Facts. Please fill in the details by hand.')
    expect(getBarcodeNotFoundMessage('SB-PANDAN-20', true)).not.toContain('MealHub')
    expect(getBarcodeFillMessage({ ...full, allergens: '' }, '9557001234568', true)).toContain("we'll send these details to MealHub")
    expect(getBarcodeFillMessage(full, '9557001234568', true)).not.toContain('MealHub')
    expect(getBarcodeFillMessage({ ...full, allergens: '' }, '9557001234568', false)).not.toContain('MealHub')
  })
  test('checkProductForm', () => {
    const good = { itemName: 'Butterscotch loaf', ingredients: 'Flour', allergens: 'gluten' }
    expect(checkProductForm(good)).toBe('')
    expect(checkProductForm({ ...good, itemName: 'A' })).toContain('product name')
    expect(checkProductForm({ ...good, itemName: 'x'.repeat(81) })).toContain('product name')
    expect(checkProductForm({ ...good, ingredients: 'x'.repeat(501) })).toContain('Ingredients')
    expect(checkProductForm({ ...good, ingredients: 'x'.repeat(500) })).toBe('')
    expect(checkProductForm({ ...good, allergens: 'x'.repeat(201) })).toContain('Allergens')
  })
  test('getToCheckCountPill', () => {
    expect(getToCheckCountPill(0)).toEqual({ text: 'None to check', tone: 'green' })
    expect(getToCheckCountPill(3)).toEqual({ text: '3 to check', tone: 'amber' })
  })
  test('getOffStatusPillClass and getBarcodeCheckFromText', () => {
    expect(getOffStatusPillClass('Not found')).toContain('red')
    expect(getOffStatusPillClass('Name only')).toContain('amber')
    expect(getBarcodeCheckFromText({ createdAt: '2026-11-21T10:00:00', listingIds: ['a'] })).toContain('1 listing')
    expect(getBarcodeCheckFromText({ createdAt: '2026-11-21T10:00:00', listingIds: ['a', 'b'] })).toContain('2 listings')
  })
  test('sortBarcodeChecks puts To check first, newest first', () => {
    const sorted = sortBarcodeChecks([
      { id: 'a', status: 'Added', lastPostedAt: '2026-11-20T10:00:00' },
      { id: 'b', status: 'To check', lastPostedAt: '2026-11-18T10:00:00' },
      { id: 'c', status: 'To check', lastPostedAt: '2026-11-19T10:00:00' },
    ])
    expect(sorted.map((check) => check.id)).toEqual(['c', 'b', 'a'])
  })
  test('getAdminCounts counts the barcode checks still To check', () => {
    const data = { accounts: [], reports: [], listings: [], claims: [], familyCodes: [], barcodeChecks: [{ status: 'To check' }, { status: 'Added' }] }
    expect(getAdminCounts(data).barcodeChecks).toBe(1)
  })
})

// ---- The layout refresh ----

import {
  getMissingFieldsMessage,
  getMissingListingFields,
  ALLERGEN_BOXES,
  canDeleteListing,
  getActiveClaims,
  getAllergenChips,
  getAnswerPercent,
  getClaimHoldText,
  getClaimsWaiting,
  getDeleteBlockReason,
  getEndedClaimsOnDay,
  getGreeting,
  getHalalBadge,
  getListingPillText,
  getListingsOnDay,
  getMonthTotals,
  getReliabilityPillMeaning,
  getReliabilityPillText,
  getTodaysListings,
  getWaitingForPickup,
  joinAllergens,
  splitAllergens,
} from './rules'

describe('deleting a listing', () => {
  test('canDeleteListing allows a listing with no Claim, an expired one and one whose Claim ended', () => {
    expect(canDeleteListing(makeListing(), undefined)).toBe(true)
    expect(canDeleteListing(makeListing({ expiryDate: daysFromNow(-1) }), undefined)).toBe(true)
    for (const status of ['Rejected', 'Cancelled']) {
      expect(canDeleteListing(makeListing({ claimId: 'C1' }), makeClaim({ status: status }))).toBe(true)
    }
    // a Pending approval Claim that Timed out
    expect(canDeleteListing(makeListing({ claimId: 'C1' }), makeClaim({ createdAt: minutesAgo(45) }))).toBe(true)
  })

  test('canDeleteListing refuses a Claim that is Pending approval or Approved, and a Handed over one', () => {
    const listing = makeListing({ claimId: 'C1' })
    expect(canDeleteListing(listing, makeClaim())).toBe(false)
    expect(canDeleteListing(listing, makeClaim({ status: 'Approved' }))).toBe(false)
    expect(canDeleteListing(listing, makeClaim({ status: 'Handed over' }))).toBe(false)
    expect(getDeleteBlockReason(listing, makeClaim())).toBe('Someone has just claimed this listing.')
  })

  test('canDeleteListing refuses a listing that is already deleted or taken down', () => {
    expect(canDeleteListing(makeListing({ deleted: true }), undefined)).toBe(false)
    expect(canDeleteListing(makeListing({ takenDown: true }), undefined)).toBe(false)
  })

  test('a deleted listing is left out of browsing, Best matches rules, analytics, History, flagged dates and the Admin take down', () => {
    const accounts = [{ id: 'fp1', role: 'Food Partner', verification: 'Verified', foodPartnerType: 'Bakery' }]
    const data = {
      accounts: accounts,
      claims: [],
      listings: [makeListing({ id: 'L1' }), makeListing({ id: 'L2', deleted: true })],
    }
    expect(getAvailableListings(data, 'All').map((listing) => listing.id)).toEqual(['L1'])
    expect(isListingVisible(makeListing({ deleted: true }), accounts[0])).toBe(false)
    expect(getClaimBlockReason(makeListing({ deleted: true }), 'r1', [], [], 3)).toBe('This listing was deleted by the Food Partner.')
    expect(canRemoveOutlet('gurney', [makeListing({ outletId: 'gurney', deleted: true })], [])).toBe(true)
    const old = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
    const listings = [makeListing({ id: 'A', createdAt: old }), makeListing({ id: 'B', createdAt: old, deleted: true })]
    expect(getSurplusListings('fp1', listings, 'all', new Date()).map((listing) => listing.id)).toEqual(['A'])
    expect(getOpenEarlierListings(listings, [], 'fp1').map((listing) => listing.id)).toEqual(['A'])
    expect(getListingHistory('fp1', [makeListing({ id: 'D', expiryDate: daysFromNow(-1), deleted: true })], [], [], accounts)).toEqual([])
    expect(getFlaggedListings([makeListing({ dateCheck: 'Mismatch confirmed', deleted: true })])).toEqual([])
    expect(canTakeDown(makeListing({ deleted: true }), undefined)).toBe(false)
  })

  test('an old Claim on a deleted listing still counts in the Claim History', () => {
    const listing = makeListing({ id: 'T1', deleted: true, claimId: 'C1', itemName: 'Bread' })
    const claim = makeClaim({ status: 'Rejected', decidedAt: minutesAgo(1) })
    const rows = getClaimHistory('r1', [claim], [listing], [], [])
    expect(rows.length).toBe(1)
    expect(rows[0].itemName).toBe('Bread')
  })

  test('getListingsOnDay leaves out deleted listings and other Food Partners', () => {
    const today = toDateText(new Date())
    const listings = [
      makeListing({ id: 'A', createdAt: new Date().toISOString() }),
      makeListing({ id: 'B', createdAt: new Date().toISOString(), deleted: true }),
      makeListing({ id: 'C', createdAt: new Date().toISOString(), foodPartnerId: 'fp2' }),
    ]
    expect(getListingsOnDay(listings, 'fp1', today).map((listing) => listing.id)).toEqual(['A'])
  })
})

describe('the Food Partner home and Claims waiting', () => {
  test('getTodaysListings lists today\'s open listings, newest first, without deleted, taken down or handed over ones', () => {
    const now = new Date()
    const listings = [
      makeListing({ id: 'A', createdAt: new Date(now.getTime() - 60000).toISOString() }),
      makeListing({ id: 'B', createdAt: now.toISOString() }),
      makeListing({ id: 'C', createdAt: now.toISOString(), deleted: true }),
      makeListing({ id: 'D', createdAt: now.toISOString(), takenDown: true }),
      makeListing({ id: 'E', createdAt: now.toISOString(), claimId: 'CE' }),
      makeListing({ id: 'F', createdAt: new Date(now.getTime() - 3 * 86400000).toISOString() }),
    ]
    const claims = [makeClaim({ id: 'CE', listingId: 'E', status: 'Handed over' })]
    expect(getTodaysListings(listings, claims, 'fp1', now).map((listing) => listing.id)).toEqual(['B', 'A'])
  })

  test('getClaimsWaiting gives the Pending approval Claims of the Food Partner, oldest first', () => {
    const listings = [
      makeListing({ id: 'L1', claimId: 'C1' }),
      makeListing({ id: 'L2', claimId: 'C2' }),
      makeListing({ id: 'L3', claimId: 'C3', deleted: true }),
      makeListing({ id: 'L4', claimId: 'C4', foodPartnerId: 'fp2' }),
      makeListing({ id: 'L5', claimId: 'C5' }),
    ]
    const claims = [
      makeClaim({ id: 'C1', listingId: 'L1', createdAt: minutesAgo(5) }),
      makeClaim({ id: 'C2', listingId: 'L2', createdAt: minutesAgo(20) }),
      makeClaim({ id: 'C3', listingId: 'L3' }),
      makeClaim({ id: 'C4', listingId: 'L4' }),
      makeClaim({ id: 'C5', listingId: 'L5', status: 'Approved' }),
    ]
    expect(getClaimsWaiting(claims, listings, 'fp1').map((entry) => entry.claim.id)).toEqual(['C2', 'C1'])
  })

  test('getClaimsWaiting leaves out a Claim that Timed out and one the listing no longer points to', () => {
    const listings = [makeListing({ id: 'L1', claimId: 'C9' })]
    const claims = [makeClaim({ id: 'C1', listingId: 'L1', createdAt: minutesAgo(45) }), makeClaim({ id: 'C2', listingId: 'L1' })]
    expect(getClaimsWaiting(claims, listings, 'fp1')).toEqual([])
  })

  test('getWaitingForPickup gives the Approved self-pickup Claims, not van Claims and not handed over ones', () => {
    const listings = [
      makeListing({ id: 'L1', claimId: 'C1' }),
      makeListing({ id: 'L2', claimId: 'C2' }),
      makeListing({ id: 'L3', claimId: 'C3' }),
    ]
    const claims = [
      makeClaim({ id: 'C1', listingId: 'L1', status: 'Approved' }),
      makeClaim({ id: 'C2', listingId: 'L2', status: 'Approved', pickupMethod: 'van', vanWindowStart: new Date().toISOString() }),
      makeClaim({ id: 'C3', listingId: 'L3', status: 'Handed over' }),
    ]
    expect(getWaitingForPickup(claims, listings, 'fp1').map((entry) => entry.claim.id)).toEqual(['C1'])
  })

  test('getAnswerPercent is the share of the 30 minutes that is left', () => {
    const listing = makeListing()
    expect(getAnswerPercent(makeClaim({ createdAt: minutesAgo(0) }), listing)).toBe(100)
    expect(getAnswerPercent(makeClaim({ createdAt: minutesAgo(15) }), listing)).toBe(50)
    expect(getAnswerPercent(makeClaim({ createdAt: minutesAgo(40) }), listing)).toBe(0)
  })

  test('getMonthTotals adds up only the Handovers of the month of now', () => {
    const now = new Date(2026, 10, 25, 12, 0)
    const records = [
      { id: 'a', estimatedWeightKg: 2, handedOverAt: new Date(2026, 10, 3, 10, 0).toISOString() },
      { id: 'b', estimatedWeightKg: 3, handedOverAt: new Date(2026, 10, 20, 10, 0).toISOString() },
      { id: 'c', estimatedWeightKg: 9, handedOverAt: new Date(2026, 9, 28, 10, 0).toISOString() },
    ]
    const totals = getMonthTotals(records, now)
    expect(totals.kg).toBe(5)
    expect(totals.handovers).toBe(2)
    expect(totals.co2e).toBe(5 * CO2E_PER_KG)
  })

  test('getGreeting follows the hour', () => {
    expect(getGreeting(new Date(2026, 10, 25, 8))).toBe('Good morning')
    expect(getGreeting(new Date(2026, 10, 25, 14))).toBe('Good afternoon')
    expect(getGreeting(new Date(2026, 10, 25, 20))).toBe('Good evening')
  })

  test('the Reliability pill says the score and the pickups, with a colour by score', () => {
    const counts = (handedOver, noShows) => ({ handedOver: handedOver, noShows: noShows, lateCancellations: 0, latePickups: 0 })
    expect(getReliabilityPillText(counts(24, 1))).toBe('Reliability 96% · 24 pickups')
    expect(getReliabilityPillText(counts(1, 0))).toBe('Reliability 100% · 1 pickup')
    expect(getReliabilityPillText(counts(0, 0))).toBe('New, no history yet')
    expect(getReliabilityPillMeaning(counts(24, 1))).toBe('done')
    expect(getReliabilityPillMeaning(counts(8, 2))).toBe('pending')
    expect(getReliabilityPillMeaning(counts(1, 2))).toBe('attention')
    expect(getReliabilityPillMeaning(counts(0, 0))).toBe('neutral')
  })

  test('getListingPillText says Approved for a Claimed listing', () => {
    expect(getListingPillText('Claimed', makeClaim())).toBe('Approved')
    expect(getListingPillText('Claimed', makeClaim({ pickupMethod: 'van', vanWindowStart: new Date().toISOString() }))).toBe('Approved · by van')
    expect(getListingPillText('Available', undefined)).toBe('Available')
  })
})

describe('My Claims tabs', () => {
  test('getActiveClaims gives the open Claims of every day, newest first', () => {
    const listings = [makeListing({ id: 'L1' }), makeListing({ id: 'L2' }), makeListing({ id: 'L3' })]
    const claims = [
      makeClaim({ id: 'C1', listingId: 'L1', createdAt: minutesAgo(10) }),
      makeClaim({ id: 'C2', listingId: 'L2', status: 'Approved', createdAt: minutesAgo(3000) }),
      makeClaim({ id: 'C3', listingId: 'L3', status: 'Rejected' }),
      makeClaim({ id: 'C4', listingId: 'L1', receiverId: 'r2' }),
    ]
    expect(getActiveClaims(claims, listings, 'r1').map((claim) => claim.id)).toEqual(['C1', 'C2'])
  })

  test('getEndedClaimsOnDay gives the ended Claims made on that day only', () => {
    const listings = [makeListing({ id: 'L1' }), makeListing({ id: 'L2' }), makeListing({ id: 'L3' })]
    const claims = [
      makeClaim({ id: 'C1', listingId: 'L1', status: 'Rejected' }),
      makeClaim({ id: 'C2', listingId: 'L2', status: 'Approved' }),
      makeClaim({ id: 'C3', listingId: 'L3', status: 'Handed over', createdAt: minutesAgo(3000) }),
      makeClaim({ id: 'C4', listingId: 'L1', createdAt: minutesAgo(45) }),
    ]
    const today = toDateText(new Date())
    const ids = getEndedClaimsOnDay(claims, listings, 'r1', today).map((claim) => claim.id)
    expect(ids).toContain('C1')
    expect(ids).not.toContain('C2')
    expect(ids).not.toContain('C3')
  })

  test('getClaimHoldText says the cap and how many are held', () => {
    expect(getClaimHoldText(3, 2)).toBe('You can hold up to 3 Claims at a time. You hold 2.')
    expect(getClaimHoldText(1, 0)).toBe('You can hold up to 1 Claim at a time. You hold 0.')
  })
})

describe('allergens and the Halal badge', () => {
  test('splitAllergens ticks the boxes that match, in any capitals, and puts the rest in Other', () => {
    expect(splitAllergens('Gluten, Egg, Milk, sesame')).toEqual({ ticked: ['Gluten', 'Egg', 'Milk'], other: 'sesame' })
    expect(splitAllergens('milk, GLUTEN')).toEqual({ ticked: ['Gluten', 'Milk'], other: '' })
    expect(splitAllergens('gluten, tree nuts, peanuts')).toEqual({ ticked: ['Gluten'], other: 'tree nuts, peanuts' })
    expect(splitAllergens('milk; may contain: sesame')).toEqual({ ticked: ['Milk'], other: 'may contain: sesame' })
  })

  test('splitAllergens gives nothing for an empty text or "None stated"', () => {
    expect(splitAllergens('')).toEqual({ ticked: [], other: '' })
    expect(splitAllergens('None stated')).toEqual({ ticked: [], other: '' })
  })

  test('joinAllergens puts the ticked names in box order, then the Other text', () => {
    expect(joinAllergens(['Milk', 'Gluten', 'Egg'], 'sesame')).toBe('Gluten, Egg, Milk, sesame')
    expect(joinAllergens([], '  ')).toBe('')
    expect(joinAllergens(['Soy'], '')).toBe('Soy')
  })

  test('splitting and joining again keeps the text', () => {
    const parts = splitAllergens('Gluten, Egg, Milk, sesame')
    expect(joinAllergens(parts.ticked, parts.other)).toBe('Gluten, Egg, Milk, sesame')
    expect(ALLERGEN_BOXES.length).toBe(6)
  })

  test('getAllergenChips splits the text into chips and leaves out None stated', () => {
    expect(getAllergenChips('Gluten, Egg,  sesame')).toEqual(['Gluten', 'Egg', 'Sesame'])
    expect(getAllergenChips('gluten, milk, may contain: sesame')).toEqual(['Gluten', 'Milk', 'May contain: sesame'])
    expect(getAllergenChips('Milk, milk, MILK, egg')).toEqual(['Milk', 'Egg'])
    expect(getAllergenChips('None stated')).toEqual([])
    expect(getAllergenChips('')).toEqual([])
    expect(getAllergenChips(undefined)).toEqual([])
  })

  test('getHalalBadge has a green, a red and an amber badge', () => {
    expect(getHalalBadge('Yes').text).toBe('Halal')
    expect(getHalalBadge('Yes').className).toBe('halal-badge halal-badge-yes')
    expect(getHalalBadge('No').text).toBe('Not halal')
    expect(getHalalBadge('No').className).toBe('halal-badge halal-badge-no')
    expect(getHalalBadge('Not sure').text).toBe('Halal not sure')
    expect(getHalalBadge('Not sure').className).toBe('halal-badge halal-badge-unsure')
  })
})

describe('missing Create Listing boxes', () => {
  const full = { itemName: 'Bread', quantity: '4 loaves', expiryDate: '2026-12-01', pickupBy: '2026-12-01T17:00' }

  test('getMissingListingFields lists the empty boxes in page order', () => {
    expect(getMissingListingFields(full)).toEqual([])
    expect(getMissingListingFields({ ...full, quantity: '  ', pickupBy: '' }).map((field) => field.label)).toEqual(['Quantity', 'Pickup by'])
    expect(getMissingListingFields({ itemName: '', quantity: '', expiryDate: '', pickupBy: '' }).map((field) => field.key)).toEqual([
      'itemName',
      'expiryDate',
      'quantity',
      'pickupBy',
    ])
  })

  test('getMissingFieldsMessage joins the labels with commas and "and"', () => {
    const fields = (labels) => labels.map((label) => ({ label: label }))
    expect(getMissingFieldsMessage(fields(['Quantity']))).toBe('Please fill in Quantity.')
    expect(getMissingFieldsMessage(fields(['Quantity', 'Pickup by']))).toBe('Please fill in Quantity and Pickup by.')
    expect(getMissingFieldsMessage(fields(['Item name', 'Expiry date', 'Pickup by']))).toBe('Please fill in Item name, Expiry date and Pickup by.')
  })
})
