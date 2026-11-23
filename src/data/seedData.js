// Dummy data for the prototype. Mainly used for reseting data to a saved state.
// The dates are worked out from the moment the data is created, so a fresh set
// has available listings, one expired listing, and Claims in several statuses
// (pending, Approved, Handed over, Rejected, Timed out and Cancelled).
// The photos are sample photos kept in public/photos.
// Press "Reset demo data" on the login screen just before a demo to get a fresh set:
// the pending Claims have about 20 minutes left at the reset, then they Timed out.
//
// The demo accounts come in four groups, so each feature is shown from a few accounts instead of being scattered:
//   Showcase: Tanjung Fresh Mart (fp2, Food Partner), Pulau Harapan Food Bank (r1, Receiver), Lim family (f1, Family),
//             Ahmad (driver1, Van Driver) and the Admin. They hold the Claims, listings, notifications and reports to demo.
//   Clean:    Komtar Care Centre (rNew, Receiver) and Jelutong Family Bakery (fpNew, Food Partner). Verified, with nothing of their own,
//             so the whole flow can be run from empty (they may claim the other accounts' listings).
//   Waiting:  Bayan Baru Community Kitchen (r3), Gelugor Bakehouse (fp4), Kasih Welfare Home (r5), Batu Ferringhi Deli (fp5)
//             and Hidayah Food Aid (r6), waiting for the Admin's Verification (enough for the Admin's table, filters and batch Reject).
//   Filler:   Sunrise Bakery (fp1), Kapitan Corner Kitchen (fp3), Seri Damai Shelter (r2), Sungai Pinang Soup Kitchen (r4), Siva (driver2)
//             and Mei Ling (driver3). Background only: the other side of the shared data and extra listings to browse.

import { toDateText, toDateTimeText } from './dates'
import { NOT_THERE_REASON, VAN_FIRST_HOUR, VAN_LAST_HOUR, VAN_WINDOW_HOURS, getVanWindowLabel } from './rules'

// The kinds of Food Partner. The homepage has one row for each type.
export const foodPartnerTypes = ['Bakery', 'Supermarket', 'Restaurant']

// The kinds of food. The Food Partner picks one when creating a listing.
export const foodCategories = ['Bread and pastries', 'Canned and dry goods', 'Snacks', 'Drinks', 'Other']

// A few words about each food category, shown on the Food we need page
export const foodCategoryHints = {
  'Bread and pastries': 'Bread, buns, cakes',
  'Canned and dry goods': 'Rice, noodles, canned food',
  Snacks: 'Biscuits, crackers, chips',
  Drinks: 'Water, juice, milk drinks',
  Other: 'Anything else',
}

// The demo accounts. Each one logs in with its email and the demo password below.
// Real Accounts are kept in the database (the "accounts" collection). These are the details
// that "Reset demo data" saves for the demo accounts. The phone numbers and addresses are made up.
// The Family is vouched for by a Receiver, so it must stay after the Receivers in this list:
// the Receiver's login id has to be known before the Family's details are saved (see resetData).
// vouchedByKey is the short key of that Receiver; resetData swaps it for the Receiver's login id.
// registeredDaysAgo (optional) says how many days before the reset the Account registered; resetData turns it into createdAt.
// verification, rejectReason, verificationDecidedAt and suspended can only be changed by the Admin (see firestore.rules),
// so resetData saves them while logged in as the Admin. The Admin is the one account that is not a Food Partner, Receiver or Family.
// The key ('fp1', 'r1'...) is only a short name used in this file: in the database, an Account's
// id is its login id, which is only known at reset time (see makeSeedData).
export const DEMO_PASSWORD = 'mealhub'

export const demoAccounts = [
  {
    key: 'fp1',
    email: 'sunrise@mealhub.demo',
    name: 'Sunrise Bakery',
    role: 'Food Partner',
    foodPartnerType: 'Bakery',
    registrationNumber: '202003045612', registrationType: 'ssm-company',
    verification: 'Verified',
    phone: '012-000 0101',
    unit: '12',
    street: 'Lebuh Campbell',
    area: 'George Town',
    postcode: '10100',
    state: 'Penang',
    country: 'Malaysia',
    lat: 5.4177,
    lng: 100.3379,
    // only the main outlet (its own address)
    outlets: [],
  },
  {
    key: 'fp2',
    email: 'tanjung@mealhub.demo',
    name: 'Tanjung Fresh Mart',
    role: 'Food Partner',
    foodPartnerType: 'Supermarket',
    registrationNumber: '201801022334', registrationType: 'ssm-company',
    verification: 'Verified',
    phone: '012-000 0102',
    unit: '',
    street: 'Jalan Tanjung Bungah',
    area: 'Tanjung Bungah',
    postcode: '11200',
    state: 'Penang',
    country: 'Malaysia',
    lat: 5.4650,
    lng: 100.2790,
    // van hours of the main outlet: the van may collect in every window
    vanHours: { on: true, windows: [8, 10, 12, 14, 16, 18, 20] },
    // two extra outlets besides the main one (Tanjung Bungah), for the Listing analytics "By outlet" section.
    // Each outlet has its own van hours: Gurney only 10 am to 4 pm, Bayan Baru no van pickups at all.
    outlets: [
      { id: 'O-gurney', name: 'Gurney outlet', unit: '', street: 'Persiaran Gurney', area: 'Pulau Tikus', postcode: '10250', state: 'Penang', country: 'Malaysia', lat: 5.4370, lng: 100.3100, vanHours: { on: true, windows: [10, 12, 14] } },
      { id: 'O-bayanbaru', name: 'Bayan Baru outlet', unit: '', street: 'Jalan Mahsuri', area: 'Bayan Baru', postcode: '11950', state: 'Penang', country: 'Malaysia', lat: 5.3270, lng: 100.2840, vanHours: { on: false, windows: [] } },
    ],
  },
  {
    key: 'fp3',
    email: 'kapitan@mealhub.demo',
    name: 'Kapitan Corner Kitchen',
    role: 'Food Partner',
    foodPartnerType: 'Restaurant',
    registrationNumber: '002514873-K', registrationType: 'ssm-business',
    verification: 'Verified',
    phone: '012-000 0103',
    unit: 'Lot 5',
    street: 'Jalan Sultan Azlan Shah',
    area: 'Bayan Lepas',
    postcode: '11900',
    state: 'Penang',
    country: 'Malaysia',
    lat: 5.2960,
    lng: 100.2630,
    outlets: [],
  },
  { key: 'r1', email: 'harapan@mealhub.demo', name: 'Pulau Harapan Food Bank', role: 'Receiver', registrationNumber: 'PPM-007-07-20031234', registrationType: 'ros-society', verification: 'Verified', phone: '012-000 0201', area: 'Jelutong', lat: 5.3900, lng: 100.3130, neededCategories: ['Bread and pastries', 'Canned and dry goods'] },
  { key: 'r2', email: 'seridamai@mealhub.demo', name: 'Seri Damai Shelter', role: 'Receiver', registrationNumber: 'JKM-PP-0202-2015', registrationType: 'jkm-home', verification: 'Verified', phone: '012-000 0202', area: 'Air Itam', lat: 5.4030, lng: 100.2760, neededCategories: ['Canned and dry goods', 'Drinks'] },
  // holds most of the demo van Claims (filler), so Pulau Harapan Food Bank keeps its places under the Claim cap
  { key: 'r4', email: 'sungaipinang@mealhub.demo', name: 'Sungai Pinang Soup Kitchen', role: 'Receiver', registrationNumber: 'PPM-012-07-15062009', registrationType: 'ros-society', verification: 'Verified', phone: '012-000 0204', area: 'Sungai Pinang', lat: 5.3930, lng: 100.3220, neededCategories: ['Snacks', 'Bread and pastries'] },
  { key: 'f1', email: 'lim.family@mealhub.demo', name: 'Lim family', role: 'Family', phone: '012-000 0301', area: 'Jelutong', familyCode: 'DEMO-FAM1', vouchedByKey: 'r1', neededCategories: ['Bread and pastries', 'Canned and dry goods'] },
  // Waiting for the Admin: a Receiver (cannot claim yet) and a Food Partner (can post, with the "not yet verified" label)
  { key: 'r3', email: 'bayanbaru@mealhub.demo', name: 'Bayan Baru Community Kitchen', role: 'Receiver', registrationNumber: 'PPM-021-07-08112018', registrationType: 'ros-society', verification: 'Waiting', registeredDaysAgo: 2, phone: '012-000 0203', area: 'Bayan Baru', lat: 5.3340, lng: 100.2800 },
  {
    key: 'fp4',
    email: 'gelugor@mealhub.demo',
    name: 'Gelugor Bakehouse',
    role: 'Food Partner',
    foodPartnerType: 'Bakery',
    registrationNumber: '202503123456', registrationType: 'ssm-company',
    verification: 'Waiting',
    // registered a day before the reset, after Bayan Baru Community Kitchen, so the queue has an order
    registeredDaysAgo: 1,
    phone: '012-000 0104',
    unit: '8',
    street: 'Jalan Gelugor',
    area: 'Gelugor',
    postcode: '11700',
    state: 'Penang',
    country: 'Malaysia',
    lat: 5.3560,
    lng: 100.3000,
    outlets: [],
  },
  // Three more waiting accounts with other registration types, so the Admin's Verification page has a queue to filter and Reject in a batch
  { key: 'r5', email: 'kasih@mealhub.demo', name: 'Kasih Welfare Home', role: 'Receiver', registrationNumber: 'JKM-PP-0411-2017', registrationType: 'jkm-home', verification: 'Waiting', registeredDaysAgo: 5, phone: '012-000 0206', area: 'Air Itam', lat: 5.4010, lng: 100.2790 },
  {
    key: 'fp5',
    email: 'ferringhi@mealhub.demo',
    name: 'Batu Ferringhi Deli',
    role: 'Food Partner',
    foodPartnerType: 'Restaurant',
    registrationNumber: '002876543-X', registrationType: 'ssm-business',
    verification: 'Waiting',
    registeredDaysAgo: 3,
    phone: '012-000 0106',
    unit: '17',
    street: 'Jalan Batu Ferringhi',
    area: 'Batu Ferringhi',
    postcode: '11100',
    state: 'Penang',
    country: 'Malaysia',
    lat: 5.4720,
    lng: 100.2430,
    outlets: [],
  },
  { key: 'r6', email: 'hidayah@mealhub.demo', name: 'Hidayah Food Aid', role: 'Receiver', registrationNumber: '202401017766', registrationType: 'ssm-clbg', verification: 'Waiting', registeredDaysAgo: 4, phone: '012-000 0207', area: 'Bayan Lepas', lat: 5.2950, lng: 100.2650 },
  // Two clean accounts, Verified but with nothing of their own (no Claims, listings, notifications, history, requests, reports or Family codes),
  // for running the whole flow from empty. A reset also puts their settings and van hours back to nothing.
  { key: 'rNew', email: 'new.receiver@mealhub.demo', name: 'Komtar Care Centre', role: 'Receiver', registrationNumber: '202301009871', registrationType: 'ssm-clbg', verification: 'Verified', phone: '012-000 0205', area: 'Komtar, George Town', lat: 5.4146, lng: 100.3327, neededCategories: [] },
  {
    key: 'fpNew',
    email: 'new.partner@mealhub.demo',
    name: 'Jelutong Family Bakery',
    role: 'Food Partner',
    foodPartnerType: 'Bakery',
    registrationNumber: '003187452-W', registrationType: 'ssm-business',
    verification: 'Verified',
    phone: '012-000 0105',
    unit: '31',
    street: 'Jalan Jelutong',
    area: 'Jelutong',
    postcode: '11600',
    state: 'Penang',
    country: 'Malaysia',
    lat: 5.3925,
    lng: 100.3085,
    // only the main outlet, and no van hours saved (null puts any hours a tester saved back to the default)
    outlets: [],
    vanHours: null,
  },
  // The one Admin. It has no registration number: it is BridgePlate staff, not an organisation.
  { key: 'admin', email: 'admin@mealhub.demo', name: 'MealHub Admin', role: 'Admin', phone: '012-000 0001', area: 'George Town' },
  // The three Van Drivers, one for each BridgePlate van. They cannot register: only this reset makes them.
  { key: 'driver1', email: 'driver1@mealhub.demo', name: 'Ahmad', role: 'Van Driver', vanNumber: 1, verification: 'Verified', phone: '012-000 0401', area: 'George Town' },
  { key: 'driver2', email: 'driver2@mealhub.demo', name: 'Siva', role: 'Van Driver', vanNumber: 2, verification: 'Verified', phone: '012-000 0402', area: 'George Town' },
  { key: 'driver3', email: 'driver3@mealhub.demo', name: 'Mei Ling', role: 'Van Driver', vanNumber: 3, verification: 'Verified', phone: '012-000 0403', area: 'George Town' },
]

// The groups of the demo account chooser on the login page, in the order shown.
// keys are the short names from demoAccounts above; every demo account is in exactly one group.
export const demoGroups = [
  { title: 'Ready to show', hint: 'Filled in with Claims, notifications and history.', keys: ['fp2', 'r1', 'f1', 'driver1', 'admin'] },
  { title: 'Start from empty', hint: 'Verified, with nothing of their own yet.', keys: ['rNew', 'fpNew'] },
  { title: 'Waiting for verification', hint: 'For showing the Admin verifying them.', keys: ['r3', 'fp4', 'r5', 'fp5', 'r6'] },
  { title: 'Other accounts', hint: '', keys: ['fp1', 'fp3', 'r2', 'r4', 'driver2', 'driver3'] },
]

function daysFromNow(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDateText(date)
}

// A made-up picture of a printed date label for a flagged demo listing, so the Admin has a label photo to compare.
// It is an SVG written as text, so no image file is needed. dateText is like "2026-12-02".
function makeSampleLabelPhoto(dateText) {
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
  const parts = dateText.split('-')
  const printedDate = parts[2] + ' ' + months[Number(parts[1]) - 1] + ' ' + parts[0]
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">' +
    '<rect width="800" height="500" fill="#d9d4c7"/>' +
    '<rect x="70" y="70" width="660" height="360" rx="14" fill="#ffffff" stroke="#333333" stroke-width="4"/>' +
    '<text x="400" y="185" text-anchor="middle" font-family="Arial, sans-serif" font-size="44" font-weight="700" fill="#222222">BEST BEFORE</text>' +
    '<text x="400" y="285" text-anchor="middle" font-family="Courier New, monospace" font-size="72" font-weight="700" fill="#111111">' +
    printedDate +
    '</text>' +
    '<text x="400" y="380" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" fill="#777777">Sample label for the demo</text>' +
    '</svg>'
  return 'data:image/svg+xml,' + encodeURIComponent(svg)
}

function hoursFromNow(hours) {
  const date = new Date()
  date.setHours(date.getHours() + hours)
  return toDateTimeText(date)
}

function minutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString()
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

// A date-time in the past on a chosen weekday, for the older listings of the Listing analytics.
// weekday is 0 for Monday up to 6 for Sunday, hour is the hour of the day (local time).
// weeksAgo 0 is the most recent such weekday before today (1 to 7 days ago), 1 is a week before that, and so on.
// The weekdays are worked out from today, so the patterns (for example "Mondays") stay the same at every reset.
function pastWeekdayAt(weeksAgo, weekday, hour) {
  const date = new Date()
  date.setHours(hour, 0, 0, 0)
  // Monday is 0 here; JavaScript counts Sunday as 0
  const todayIndex = (date.getDay() + 6) % 7
  let daysBack = todayIndex - weekday
  if (daysBack <= 0) {
    daysBack = daysBack + 7
  }
  date.setDate(date.getDate() - daysBack - weeksAgo * 7)
  return date
}

// The start of the van window the demo van Claims use, as a Date.
// A window counts while it still has at least 30 minutes to run, so the demo has time to use it. This is the current window,
// or else the next one today. Late in the evening no window is left today, so tomorrow's first window is used.
// It is worked out from the moment of the reset, which is why the demo van Claims change with the reset time.
function getSeedVanWindow() {
  const now = new Date()
  for (let hour = VAN_FIRST_HOUR; hour < VAN_LAST_HOUR; hour += VAN_WINDOW_HOURS) {
    const start = new Date(now)
    start.setHours(hour, 0, 0, 0)
    const end = new Date(start.getTime() + VAN_WINDOW_HOURS * 60 * 60 * 1000)
    if (end.getTime() - now.getTime() >= 30 * 60 * 1000) {
      return start
    }
  }
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(VAN_FIRST_HOUR, 0, 0, 0)
  return tomorrow
}

// A date-time some minutes after a Date, as text (a negative number of minutes goes back)
function minutesAfter(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000).toISOString()
}

// The Handover record of a seeded Handed over Claim, with copies of the details as a real one has.
// The names are found from the demo accounts, using the login ids in uids.
function makeHandoverRecord(claim, listing, uids) {
  const foodPartner = demoAccounts.find((demo) => uids[demo.key] === listing.foodPartnerId)
  const receiver = demoAccounts.find((demo) => uids[demo.key] === claim.receiverId)
  return {
    id: claim.id,
    listingId: listing.id,
    itemName: listing.itemName,
    photo: listing.photo,
    photoSource: listing.photoSource,
    barcode: listing.barcode,
    ingredients: listing.ingredients,
    dateCheck: listing.dateCheck,
    quantity: listing.quantity,
    estimatedWeightKg: listing.estimatedWeightKg,
    foodCategory: listing.foodCategory,
    expiryDate: listing.expiryDate,
    foodPartnerId: listing.foodPartnerId,
    foodPartnerName: foodPartner.name,
    receiverId: claim.receiverId,
    receiverName: receiver.name,
    receiverRole: receiver.role,
    claimCreatedAt: claim.createdAt,
    approvedAt: claim.decidedAt,
    handedOverAt: claim.handedOverAt,
    inspection: claim.inspection,
    inspectionResult: 'Passed',
    latePickup: claim.latePickup,
  }
}

// uids says which login id each demo account key has, for example { fp1: 'abc123', r1: 'def456' }.
// The listings, claims, settings and Family codes refer to Accounts by login id, so the keys are swapped for uids here.
export function makeSeedData(uids) {
  // The id of a Handover record is its Claim's id. The Handed over Claims get a new id at every reset (the time),
  // which also marks their records as demo ones, so the next reset deletes them (see isDemoHandoverId).
  const stamp = Date.now()
  const handedOverClaimId = 'C10-' + stamp
  // Five more Handed over Claims for the Reliability score, with Handover records too, so they get new ids as well
  const handedOver2Id = 'C11-' + stamp
  const handedOver3Id = 'C12-' + stamp
  const handedOver4Id = 'C13-' + stamp
  const handedOver5Id = 'C14-' + stamp
  const handedOver6Id = 'C15-' + stamp
  // Four older Handed over Claims of Tanjung Fresh Mart, from about two months ago up to this month, for the Impact dashboard and certificate.
  // The first two are from last month, so the Handovers this month and before can both be shown.
  const handedOver7Id = 'C18-' + stamp
  const handedOver8Id = 'C19-' + stamp
  const handedOver9Id = 'C20-' + stamp
  const handedOver10Id = 'C21-' + stamp
  const noShowClaimId = 'C16'
  const lateCancelClaimId = 'C17'

  // Older listings for the Listing analytics: about 12 weeks of surplus for Tanjung Fresh Mart (three outlets)
  // and six for Sunrise Bakery (main outlet only), so each analytics page tells a story.
  // Each row is one listing: who posted it, from which outlet, what it was, and how long ago (weeksAgo, weekday, hour).
  // to says who it was handed over to: 'r1' or 'f1' (the Receiver or the Family), or '' when nobody collected it
  // (Not collected: the listing simply Expired). Only r1 and the Family get these, so r2's Reliability score does not change
  // (r1 and the Family only gain Handed over Claims, so they stay at 100%).
  // The story for Tanjung Fresh Mart, over the last 3 months:
  //   Gurney outlet: bread piles up on Mondays, and most of it is not collected (the busiest day and top item).
  //   Main outlet: canned goods, steady through Wednesday to Friday and nearly always handed over.
  //   Bayan Baru outlet: bottled water at the weekend, about half handed over.
  // One canned listing is 13 weeks old, so "All time" shows a little more than "Last 3 months".
  // The item names are spelled the same each time, except one "canned sardines", to show that the grouping ignores capitals.
  const gurney = { outletId: 'O-gurney', outletName: 'Gurney outlet' }
  const mainOutlet = { outletId: 'main', outletName: 'Main outlet' }
  const bayanBaru = { outletId: 'O-bayanbaru', outletName: 'Bayan Baru outlet' }
  const loaves = { item: 'Wholemeal bread loaves', category: 'Bread and pastries', photo: '/photos/wholemeal-loaves.jpg', allergens: 'Gluten' }
  const rolls = { item: 'Packed sandwich rolls', category: 'Bread and pastries', photo: '/photos/sandwich-rolls.jpg', allergens: 'Gluten, egg' }
  const buns = { item: 'Assorted buns', category: 'Bread and pastries', photo: '/photos/assorted-buns.jpg', allergens: 'Gluten, egg, milk' }
  const sardines = { item: 'Canned sardines', category: 'Canned and dry goods', photo: '/photos/canned-sardines-1.jpg', allergens: 'Fish' }
  const noodles = { item: 'Instant noodles', category: 'Canned and dry goods', photo: '/photos/instant-noodles.jpg', allergens: 'Gluten, soy' }
  const water = { item: 'Bottled mineral water', category: 'Drinks', photo: '/photos/bottled-water-1.jpg', allergens: 'None stated' }
  const biscuits = { item: 'Imported biscuits', category: 'Snacks', photo: '/photos/imported-biscuits.jpg', allergens: 'Gluten, milk, nuts' }
  const croissants = { item: 'Butter croissants', category: 'Bread and pastries', photo: '/photos/butter-croissants.jpg', allergens: 'Gluten, milk' }
  const cinnamon = { item: 'Cinnamon rolls', category: 'Bread and pastries', photo: '/photos/cinnamon-rolls.jpg', allergens: 'Gluten, egg, milk' }
  const pastRows = [
    // Tanjung Fresh Mart, Gurney outlet: Mondays at 18:00 (9 listings, 52.5 kg: 25.0 kg handed over, 27.5 kg not collected)
    { fp: 'fp2', ...gurney, ...loaves, quantity: '14 loaves', kg: 7.0, weeksAgo: 0, weekday: 0, hour: 18, to: '' },
    { fp: 'fp2', ...gurney, ...loaves, quantity: '12 loaves', kg: 6.0, weeksAgo: 1, weekday: 0, hour: 18, to: 'r1' },
    { fp: 'fp2', ...gurney, ...loaves, quantity: '14 loaves', kg: 7.0, weeksAgo: 2, weekday: 0, hour: 18, to: '' },
    { fp: 'fp2', ...gurney, ...buns, quantity: '40 pieces', kg: 5.0, weeksAgo: 3, weekday: 0, hour: 18, to: '' },
    { fp: 'fp2', ...gurney, ...loaves, quantity: '12 loaves', kg: 6.0, weeksAgo: 4, weekday: 0, hour: 18, to: 'f1' },
    { fp: 'fp2', ...gurney, ...rolls, quantity: '20 packs', kg: 5.0, weeksAgo: 5, weekday: 0, hour: 18, to: '' },
    { fp: 'fp2', ...gurney, ...loaves, quantity: '14 loaves', kg: 7.0, weeksAgo: 7, weekday: 0, hour: 18, to: 'r1' },
    { fp: 'fp2', ...gurney, ...buns, quantity: '30 pieces', kg: 3.5, weeksAgo: 9, weekday: 0, hour: 18, to: '' },
    { fp: 'fp2', ...gurney, ...loaves, quantity: '12 loaves', kg: 6.0, weeksAgo: 11, weekday: 0, hour: 18, to: 'f1' },
    // Tanjung Fresh Mart, main outlet: canned goods on Wednesday to Friday at 10:00
    // (9 listings, 46.8 kg: 43.8 kg handed over, 3.0 kg not collected; the last one is 13 weeks old and is left out of "Last 3 months")
    { fp: 'fp2', ...mainOutlet, ...sardines, quantity: '24 cans', kg: 9.6, weeksAgo: 0, weekday: 2, hour: 10, to: 'r1' },
    { fp: 'fp2', ...mainOutlet, ...noodles, quantity: '5 cartons', kg: 6.0, weeksAgo: 1, weekday: 3, hour: 10, to: 'f1' },
    { fp: 'fp2', ...mainOutlet, ...sardines, quantity: '12 cans', kg: 4.8, weeksAgo: 2, weekday: 4, hour: 10, to: 'r1' },
    { fp: 'fp2', ...mainOutlet, ...noodles, quantity: '4 cartons', kg: 3.0, weeksAgo: 3, weekday: 2, hour: 10, to: 'f1' },
    { fp: 'fp2', ...mainOutlet, ...sardines, item: 'canned sardines', quantity: '12 cans', kg: 4.8, weeksAgo: 4, weekday: 3, hour: 10, to: 'r1' },
    { fp: 'fp2', ...mainOutlet, ...noodles, quantity: '4 cartons', kg: 3.0, weeksAgo: 6, weekday: 4, hour: 10, to: '' },
    { fp: 'fp2', ...mainOutlet, ...sardines, quantity: '12 cans', kg: 4.8, weeksAgo: 8, weekday: 2, hour: 10, to: 'f1' },
    { fp: 'fp2', ...mainOutlet, ...noodles, quantity: '5 cartons', kg: 6.0, weeksAgo: 10, weekday: 3, hour: 10, to: 'r1' },
    { fp: 'fp2', ...mainOutlet, ...sardines, quantity: '12 cans', kg: 4.8, weeksAgo: 13, weekday: 2, hour: 10, to: 'r1' },
    // Tanjung Fresh Mart, Bayan Baru outlet: water on Saturdays and Sundays at 17:00, and one biscuits listing
    // (7 listings, 39.0 kg: 24.0 kg handed over, 15.0 kg not collected)
    { fp: 'fp2', ...bayanBaru, ...water, quantity: '12 bottles', kg: 6.0, weeksAgo: 0, weekday: 5, hour: 17, to: '' },
    { fp: 'fp2', ...bayanBaru, ...water, quantity: '12 bottles', kg: 6.0, weeksAgo: 1, weekday: 6, hour: 17, to: 'r1' },
    { fp: 'fp2', ...bayanBaru, ...water, quantity: '12 bottles', kg: 6.0, weeksAgo: 2, weekday: 5, hour: 17, to: 'f1' },
    { fp: 'fp2', ...bayanBaru, ...biscuits, quantity: '15 packs', kg: 3.0, weeksAgo: 3, weekday: 2, hour: 17, to: '' },
    { fp: 'fp2', ...bayanBaru, ...water, quantity: '12 bottles', kg: 6.0, weeksAgo: 4, weekday: 6, hour: 17, to: '' },
    { fp: 'fp2', ...bayanBaru, ...water, quantity: '12 bottles', kg: 6.0, weeksAgo: 6, weekday: 5, hour: 17, to: 'r1' },
    { fp: 'fp2', ...bayanBaru, ...water, quantity: '12 bottles', kg: 6.0, weeksAgo: 8, weekday: 6, hour: 17, to: 'f1' },
    // Sunrise Bakery, main outlet: pastries left over on Saturdays and Fridays at 17:00
    // (6 listings, 15.0 kg: 3.4 kg handed over, 11.6 kg not collected)
    { fp: 'fp1', ...mainOutlet, ...croissants, quantity: '12 pieces', kg: 1.2, weeksAgo: 1, weekday: 5, hour: 17, to: '' },
    { fp: 'fp1', ...mainOutlet, ...loaves, quantity: '10 loaves', kg: 4.0, weeksAgo: 2, weekday: 5, hour: 17, to: '' },
    { fp: 'fp1', ...mainOutlet, ...buns, quantity: '20 pieces', kg: 2.0, weeksAgo: 3, weekday: 4, hour: 17, to: 'f1' },
    { fp: 'fp1', ...mainOutlet, ...cinnamon, quantity: '12 pieces', kg: 2.4, weeksAgo: 4, weekday: 5, hour: 17, to: '' },
    { fp: 'fp1', ...mainOutlet, ...croissants, quantity: '14 pieces', kg: 1.4, weeksAgo: 5, weekday: 5, hour: 17, to: 'r1' },
    { fp: 'fp1', ...mainOutlet, ...loaves, quantity: '8 loaves', kg: 4.0, weeksAgo: 6, weekday: 4, hour: 17, to: '' },
  ]
  // The listings and Claims made from those rows. The ids of the Handed over Claims include the stamp,
  // because a Handover record can never be changed or deleted (see above). Listings are L27 and up.
  const pastListings = []
  const pastClaims = []
  pastRows.forEach((row, index) => {
    const created = pastWeekdayAt(row.weeksAgo, row.weekday, row.hour)
    const pickupBy = new Date(created.getTime() + 5 * 60 * 60 * 1000)
    const expiry = new Date(created)
    expiry.setDate(expiry.getDate() + 1)
    let claimId = ''
    if (row.to !== '') {
      claimId = 'CP' + (index + 1) + '-' + stamp
      // the Receiver or Family asked an hour after the listing, was approved half an hour later, and collected three hours after the listing
      pastClaims.push({
        id: claimId,
        listingId: 'L' + (27 + index),
        receiverId: uids[row.to],
        status: 'Handed over',
        createdAt: new Date(created.getTime() + 1 * 60 * 60 * 1000).toISOString(),
        decidedAt: new Date(created.getTime() + 90 * 60 * 1000).toISOString(),
        handoverCode: 'P' + (index + 11) + 'XQK',
        inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
        handedOverAt: new Date(created.getTime() + 3 * 60 * 60 * 1000).toISOString(),
        latePickup: false,
      })
    }
    pastListings.push({
      id: 'L' + (27 + index),
      photo: row.photo,
      foodPartnerId: uids[row.fp],
      outletId: row.outletId,
      outletName: row.outletName,
      itemName: row.item,
      foodCategory: row.category,
      quantity: row.quantity,
      estimatedWeightKg: row.kg,
      // both dates are in the past, so a listing nobody collected has Expired
      expiryDate: toDateText(expiry),
      halal: 'Yes',
      allergens: row.allergens,
      pickupBy: toDateTimeText(pickupBy),
      createdAt: created.toISOString(),
      claimId: claimId,
    })
  })

  // The demo van Claims. They sit in the current or next van window, worked out from the reset time (see getSeedVanWindow),
  // so there is always van data: today during van hours, otherwise tomorrow morning. Each listing's pickup-by time is the end of the window, which is after the window starts.
  // The listings are on the main outlet of their Food Partner (Tanjung Fresh Mart's main outlet has every van window on), so the window is always allowed.
  // The window is full on purpose (9 places: 4 Claims that are open and 5 more on Van 2 and Van 3), so a Receiver is on its waitlist (see vanWaitlist below):
  //   Van 1 (Ahmad): Pulau Harapan Food Bank's Claim is With the van already, and one Claim is still to collect.
  //   Van 2 and Van 3: delivered Claims (Handed over, with Handover records). If the window has not started yet, they are still to collect.
  //   One Claim Needs a van, and one waits for its Food Partner.
  const vanListings = []
  const vanClaims = []
  const vanDelivered = []
  const vanWaitlist = []
  const vanWindow = getSeedVanWindow()
  const windowStart = vanWindow.toISOString()
  // the van can only have picked food up once its window has started
  const vanStarted = vanWindow.getTime() <= Date.now()
  const pickupBy = toDateTimeText(new Date(vanWindow.getTime() + VAN_WINDOW_HOURS * 60 * 60 * 1000))
  const makeVanListing = (id, foodPartnerId, itemName, category, photo, quantity, kg, allergens) => ({
    id: id,
    photo: photo,
    foodPartnerId: foodPartnerId,
    itemName: itemName,
    foodCategory: category,
    quantity: quantity,
    estimatedWeightKg: kg,
    expiryDate: daysFromNow(1),
    halal: 'Yes',
    allergens: allergens,
    pickupBy: pickupBy,
    createdAt: hoursAgo(3),
    claimId: '',
  })
  vanListings.push(
    // LV1 and LV2 are Tanjung Fresh Mart's; the kg are small so the Listing analytics story stays the same
    makeVanListing('LV1', uids.fp2, 'Mineral water packs', 'Drinks', '/photos/water-packs.jpg', '4 packs', 2.0, 'None stated'),
    makeVanListing('LV2', uids.fp2, 'Rolled oats bags', 'Canned and dry goods', '/photos/rolled-oats.jpg', '3 bags', 1.5, 'Gluten'),
    makeVanListing('LV3', uids.fp3, 'Cream cracker cartons', 'Snacks', '/photos/cream-cracker-cartons.jpg', '8 cartons', 6.0, 'Gluten, milk'),
    makeVanListing('LV4', uids.fp1, 'Fresh loaf bread', 'Bread and pastries', '/photos/fresh-loaf.jpg', '20 loaves', 8.0, 'Gluten'),
    // LV6 is still Available: Seri Damai Shelter waits for a place to claim it (see vanWaitlist)
    makeVanListing('LV6', uids.fp3, 'Canned chickpeas', 'Canned and dry goods', '/photos/canned-chickpeas.jpg', '24 cans', 9.6, 'None stated'),
    // LH1 to LH5 are already delivered
    makeVanListing('LH1', uids.fp1, 'Plain buns', 'Bread and pastries', '/photos/plain-buns.jpg', '24 pieces', 2.4, 'Gluten, egg, milk'),
    makeVanListing('LH2', uids.fp3, 'Bottled mineral water', 'Drinks', '/photos/bottled-water-2.jpg', '12 bottles', 6.0, 'None stated'),
    makeVanListing('LH3', uids.fp1, 'Butter croissants', 'Bread and pastries', '/photos/butter-croissants.jpg', '16 pieces', 1.6, 'Gluten, milk'),
    makeVanListing('LH4', uids.fp3, 'Instant noodles', 'Canned and dry goods', '/photos/instant-noodles.jpg', '3 cartons', 2.4, 'Gluten, soy'),
    makeVanListing('LH5', uids.fp3, 'Rice bags', 'Canned and dry goods', '/photos/rice-bags.jpg', '4 bags', 10.0, 'None stated')
  )
  const vanFields = { pickupMethod: 'van', vanWindowStart: windowStart }
  // an Approved van Claim that has a van but is not picked up yet
  const makeAssigned = (id, listingId, receiverId, vanNumber, code, assignedMinutes) => ({
    id: id,
    listingId: listingId,
    receiverId: receiverId,
    status: 'Approved',
    createdAt: minutesAgo(assignedMinutes + 20),
    decidedAt: minutesAgo(assignedMinutes + 10),
    ...vanFields,
    vanNumber: vanNumber,
    vanPickupCode: code,
    vanAssignedAt: minutesAgo(assignedMinutes),
    vanPickedUpAt: '',
  })
  vanClaims.push(
    // Tanjung Fresh Mart to Pulau Harapan Food Bank: Van 1 has it already (or, before the window starts, is assigned to it)
    { ...makeAssigned('CV1', 'LV1', uids.r1, 1, 'VQK7M2', 70), vanPickedUpAt: vanStarted ? minutesAgo(10) : '' },
    // Tanjung Fresh Mart to Sungai Pinang Soup Kitchen: Approved, waiting for the Admin to give it a van
    {
      id: 'CV2',
      listingId: 'LV2',
      receiverId: uids.r4,
      status: 'Approved',
      createdAt: minutesAgo(60),
      decidedAt: minutesAgo(40),
      ...vanFields,
      vanNumber: null,
      vanPickupCode: '',
      vanPickedUpAt: '',
    },
    // a Kapitan Corner Kitchen listing: Pending approval, waiting for the Food Partner
    {
      id: 'CV3',
      listingId: 'LV3',
      receiverId: uids.r4,
      status: 'Pending approval',
      createdAt: minutesAgo(5),
      decidedAt: '',
      ...vanFields,
      vanNumber: null,
      vanPickupCode: '',
      vanPickedUpAt: '',
    },
    // Sunrise Bakery to Sungai Pinang Soup Kitchen: Van 1 still has to collect it (Ahmad's second pickup)
    makeAssigned('CV4', 'LV4', uids.r4, 1, 'VM3R8T', 50)
  )
  // five delivered van Claims (Van 2 three times, Van 3 twice) to Sungai Pinang Soup Kitchen.
  // Their Handover records need new ids, so the stamp is in the Claim ids.
  const delivered = [
    ['LH1', 2, 'S4KD9P', 'PS4KD9'],
    ['LH2', 3, 'T7BW3C', 'PT7BW3'],
    ['LH3', 3, 'U2ZF6G', 'PU2ZF6'],
    ['LH4', 2, 'V8QN4J', 'PV8QN4'],
    ['LH5', 2, 'W3MP7D', 'PW3MP7'],
  ]
  delivered.forEach(([listingId, vanNumber, code, pickupCode], index) => {
    const claimId = 'CVH' + (index + 1) + '-' + stamp
    if (!vanStarted) {
      // the window has not started, so nothing can be delivered yet: the van still has to collect these
      vanClaims.push(makeAssigned(claimId, listingId, uids.r4, vanNumber, pickupCode, 30 + index * 5))
      return
    }
    vanDelivered.push({
      id: claimId,
      listingId: listingId,
      receiverId: uids.r4,
      status: 'Handed over',
      createdAt: minutesAgo(150 + index * 5),
      decidedAt: minutesAgo(140 + index * 5),
      ...vanFields,
      vanNumber: vanNumber,
      vanPickupCode: pickupCode,
      vanAssignedAt: minutesAgo(130 + index * 5),
      vanPickedUpAt: minutesAgo(100 + index * 5),
      handoverCode: code,
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: minutesAgo(60 + index * 5),
      latePickup: false,
    })
  })
  vanClaims.push(...vanDelivered)
  // each claimed listing points to its Claim
  vanClaims.forEach((claim) => {
    vanListings.find((listing) => listing.id === claim.listingId).claimId = claim.id
  })
  // Seri Damai Shelter is on the waitlist of the full window, for the Available LV6.
  // It holds 2 active Claims (C1 and the No-show Claim C9, under its cap of 3), so the entry is valid. The id has the same shape as a real entry's.
  vanWaitlist.push({
    id: uids.r2 + '_LV6_' + vanWindow.getTime(),
    listingId: 'LV6',
    receiverId: uids.r2,
    windowStart: windowStart,
    createdAt: minutesAgo(15),
  })


  // Van history: finished van runs on the three days before the reset, and earlier today, so Van status, Van requests,
  // the Van Drivers' runs and the Receivers' My Claims have finished runs to show. The days are worked out from the reset,
  // so they come back at every reset. Today's rows are only kept for windows that have already ended (see below).
  // Each row is one van Claim: how many days ago, the hour its window starts, the van, the Food Partner, the food, the Receiver,
  // and whether it was delivered or the Receiver was not there (the driver marked it at the drop-off, which Cancels the Claim).
  // Only Sunrise Bakery and Kapitan Corner Kitchen post these, so Tanjung Fresh Mart's Listing analytics stay the same.
  // Pulau Harapan Food Bank only gets delivered ones, so its Reliability stays at 100%.
  const historyRows = [
    { daysAgo: 1, hour: 10, van: 1, fp: 'fp1', ...loaves, quantity: '10 loaves', kg: 5.0, to: 'r1', delivered: true },
    { daysAgo: 1, hour: 10, van: 1, fp: 'fp3', ...noodles, quantity: '3 cartons', kg: 2.4, to: 'r4', delivered: true },
    { daysAgo: 1, hour: 10, van: 2, fp: 'fp3', ...water, quantity: '12 bottles', kg: 6.0, to: 'r4', delivered: true },
    { daysAgo: 1, hour: 14, van: 3, fp: 'fp1', ...croissants, quantity: '12 pieces', kg: 1.2, to: 'r1', delivered: true },
    { daysAgo: 1, hour: 14, van: 3, fp: 'fp3', ...biscuits, quantity: '10 packs', kg: 2.0, to: 'r4', delivered: false },
    { daysAgo: 2, hour: 12, van: 1, fp: 'fp3', ...sardines, quantity: '24 cans', kg: 9.6, to: 'r1', delivered: true },
    { daysAgo: 2, hour: 12, van: 2, fp: 'fp1', ...buns, quantity: '24 pieces', kg: 2.4, to: 'r4', delivered: true },
    { daysAgo: 2, hour: 16, van: 3, fp: 'fp3', ...noodles, quantity: '4 cartons', kg: 3.2, to: 'r4', delivered: true },
    { daysAgo: 3, hour: 10, van: 2, fp: 'fp1', ...rolls, quantity: '10 packs', kg: 2.5, to: 'r1', delivered: true },
    { daysAgo: 3, hour: 10, van: 1, fp: 'fp3', ...water, quantity: '12 bottles', kg: 6.0, to: 'r4', delivered: true },
    // earlier today
    { daysAgo: 0, hour: 8, van: 1, fp: 'fp3', ...sardines, quantity: '12 cans', kg: 4.8, to: 'r4', delivered: true },
    { daysAgo: 0, hour: 8, van: 2, fp: 'fp1', ...buns, quantity: '20 pieces', kg: 2.0, to: 'r1', delivered: true },
    { daysAgo: 0, hour: 10, van: 3, fp: 'fp3', ...water, quantity: '12 bottles', kg: 6.0, to: 'r4', delivered: true },
    { daysAgo: 0, hour: 12, van: 1, fp: 'fp1', ...loaves, quantity: '8 loaves', kg: 4.0, to: 'r1', delivered: true },
    { daysAgo: 0, hour: 12, van: 2, fp: 'fp3', ...noodles, quantity: '2 cartons', kg: 1.6, to: 'r4', delivered: true },
    { daysAgo: 0, hour: 16, van: 3, fp: 'fp1', ...rolls, quantity: '8 packs', kg: 2.0, to: 'r4', delivered: true },
    { daysAgo: 0, hour: 18, van: 2, fp: 'fp3', ...biscuits, quantity: '10 packs', kg: 2.0, to: 'r1', delivered: true },
  ].filter((row) => {
    // a run today is only shown as finished once its window has ended
    const end = new Date()
    end.setDate(end.getDate() - row.daysAgo)
    end.setHours(row.hour + VAN_WINDOW_HOURS, 0, 0, 0)
    return end.getTime() <= Date.now()
  })
  // The listings are LVP1 and up. The Claim ids include the stamp, because a delivered one gets a Handover record.
  const historyListings = []
  const historyClaims = []
  historyRows.forEach((row, index) => {
    const start = new Date()
    start.setDate(start.getDate() - row.daysAgo)
    start.setHours(row.hour, 0, 0, 0)
    // the stop's place in its van's run, so the times of one run follow each other
    const order = historyRows
      .slice(0, index)
      .filter((other) => other.daysAgo === row.daysAgo && other.hour === row.hour && other.van === row.van).length
    const listingId = 'LVP' + (index + 1)
    const claimId = 'CVP' + (index + 1) + '-' + stamp
    const expiry = new Date(start)
    expiry.setDate(expiry.getDate() + 1)
    historyListings.push({
      id: listingId,
      photo: row.photo,
      foodPartnerId: uids[row.fp],
      itemName: row.item,
      foodCategory: row.category,
      quantity: row.quantity,
      estimatedWeightKg: row.kg,
      expiryDate: toDateText(expiry),
      halal: 'Yes',
      allergens: row.allergens,
      pickupBy: toDateTimeText(new Date(start.getTime() + VAN_WINDOW_HOURS * 60 * 60 * 1000)),
      createdAt: minutesAfter(start, -180),
      claimId: claimId,
    })
    const number = String(index + 1).padStart(2, '0')
    const claim = {
      id: claimId,
      listingId: listingId,
      receiverId: uids[row.to],
      status: 'Handed over',
      createdAt: minutesAfter(start, -150),
      decidedAt: minutesAfter(start, -120),
      pickupMethod: 'van',
      vanWindowStart: start.toISOString(),
      vanNumber: row.van,
      vanPickupCode: 'PH' + number + 'VK',
      vanAssignedAt: minutesAfter(start, -90),
      vanPickedUpAt: minutesAfter(start, 15 + order * 20),
    }
    if (row.delivered) {
      claim.handoverCode = 'DH' + number + 'VK'
      claim.inspection = { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' }
      claim.handedOverAt = minutesAfter(start, 60 + order * 20)
      claim.latePickup = false
    } else {
      // the driver marked the Receiver as not there, as markReceiverNotThere in store.js does
      claim.status = 'Cancelled'
      claim.decidedAt = minutesAfter(start, 60 + order * 20)
      claim.cancelledById = uids['driver' + row.van]
      claim.cancelReason = NOT_THERE_REASON
      claim.cancelNote = ''
    }
    historyClaims.push(claim)
  })

  const listings = [
    {
      id: 'L1',
      photo: '/photos/wholemeal-loaves.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Wholemeal bread loaves',
      foodCategory: 'Bread and pastries',
      quantity: '12 loaves',
      estimatedWeightKg: 5.0,
      expiryDate: daysFromNow(1),
      halal: 'Yes',
      allergens: 'Gluten',
      pickupBy: hoursFromNow(5),
      createdAt: hoursAgo(2),
      claimId: '',
    },
    {
      id: 'L2',
      photo: '/photos/assorted-buns.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Assorted buns',
      foodCategory: 'Bread and pastries',
      quantity: '30 pieces',
      estimatedWeightKg: 2.5,
      expiryDate: daysFromNow(1),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(4),
      createdAt: hoursAgo(3),
      claimId: '',
    },
    {
      id: 'L3',
      photo: '/photos/butter-croissants.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Butter croissants',
      foodCategory: 'Bread and pastries',
      quantity: '8 pieces',
      estimatedWeightKg: 0.8,
      expiryDate: daysFromNow(-1),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(-20),
      createdAt: hoursAgo(30),
      claimId: '',
    },
    {
      id: 'L4',
      photo: '/photos/canned-sardines-1.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Canned sardines',
      foodCategory: 'Canned and dry goods',
      quantity: '24 cans',
      estimatedWeightKg: 9.6,
      expiryDate: daysFromNow(14),
      halal: 'Yes',
      allergens: 'Fish',
      pickupBy: hoursFromNow(24),
      createdAt: hoursAgo(3),
      claimId: 'C2',
    },
    {
      id: 'L5',
      photo: '/photos/instant-noodles-dented.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Instant noodles (dented boxes)',
      // a real product (Maggi BIG curry flavour), checked in Open Food Facts on 29 Oct 2026
      barcode: '9556001207630',
      ingredients:
        'Wheat Flour, Palm Oil, Salt, Stabilizers, Guar Gum, Potassium Carbonate, Sodium Carbonate, Mineral, Sodium Chloride, Sugar, Garlic, Coriander, Spices, Flavourings, Onion, Cumin, Citric Acid, Aniseed, Colouring, Caramel, Flavour Enhancer, Monosodium Glutamate, Silicon Dioxide',
      foodCategory: 'Canned and dry goods',
      quantity: '5 cartons',
      estimatedWeightKg: 6.0,
      expiryDate: daysFromNow(30),
      halal: 'Yes',
      allergens: 'Gluten, soy',
      pickupBy: hoursFromNow(48),
      createdAt: hoursAgo(5),
      claimId: 'C3',
    },
    {
      id: 'L6',
      photo: '/photos/imported-biscuits.jpg',
      foodPartnerId: uids.fp2,
      // posted from an extra outlet, so the demo shows a Receiver collecting from the Bayan Baru outlet's address
      outletId: 'O-bayanbaru',
      outletName: 'Bayan Baru outlet',
      itemName: 'Imported biscuits',
      // a real product (Munchy's Oat Krunch), checked in Open Food Facts on 29 Oct 2026
      barcode: '9556439885158',
      ingredients: 'Oat flakes, wheat flour, vegetable fat (palm oil), sugar, glucose syrup, strawberry, milk powder, hazelnut',
      dateCheck: 'Matched',
      foodCategory: 'Snacks',
      quantity: '15 packs',
      estimatedWeightKg: 3.0,
      expiryDate: daysFromNow(7),
      halal: 'Not sure',
      allergens: 'Gluten, milk, nuts',
      pickupBy: hoursFromNow(30),
      createdAt: hoursAgo(6),
      claimId: 'C4',
    },
    {
      id: 'L7',
      photo: '/photos/bottled-water-2.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Bottled mineral water',
      foodCategory: 'Drinks',
      quantity: '24 bottles',
      estimatedWeightKg: 12.0,
      expiryDate: daysFromNow(60),
      halal: 'Yes',
      allergens: 'None stated',
      pickupBy: hoursFromNow(20),
      createdAt: hoursAgo(4),
      claimId: '',
    },
    {
      id: 'L8',
      photo: '/photos/cream-cracker-packs.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Unopened cream cracker packs',
      foodCategory: 'Snacks',
      quantity: '10 packs',
      estimatedWeightKg: 2.0,
      expiryDate: daysFromNow(21),
      halal: 'Yes',
      allergens: 'Gluten',
      pickupBy: hoursFromNow(26),
      createdAt: hoursAgo(7),
      claimId: '',
    },
    {
      // f1's Claim on it was Rejected an hour ago: f1 cannot claim it again
      id: 'L9',
      photo: '/photos/sweet-bun-trays.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Sweet bun trays',
      foodCategory: 'Bread and pastries',
      quantity: '2 trays',
      estimatedWeightKg: 2.0,
      expiryDate: daysFromNow(1),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(6),
      createdAt: hoursAgo(4),
      claimId: 'C6',
    },
    {
      // the Food Partner cancelled r1's Approved Claim an hour ago: r1 cannot claim it again
      id: 'L10',
      photo: '/photos/water-cartons.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Mineral water cartons',
      foodCategory: 'Drinks',
      quantity: '6 cartons',
      estimatedWeightKg: 9.0,
      expiryDate: daysFromNow(60),
      halal: 'Yes',
      allergens: 'None stated',
      pickupBy: hoursFromNow(10),
      createdAt: hoursAgo(5),
      claimId: 'C7',
    },
    {
      // pickup-by time has passed, so it has Expired
      id: 'L11',
      photo: '/photos/mini-croissants.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Mini croissants',
      foodCategory: 'Bread and pastries',
      quantity: '20 pieces',
      estimatedWeightKg: 1.0,
      expiryDate: daysFromNow(0),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(-1),
      createdAt: hoursAgo(6),
      claimId: '',
    },
    {
      // Available: one more listing to browse and claim
      id: 'L12',
      photo: '/photos/cinnamon-rolls.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Cinnamon rolls',
      foodCategory: 'Bread and pastries',
      quantity: '16 pieces',
      estimatedWeightKg: 2.4,
      expiryDate: daysFromNow(1),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(3),
      createdAt: hoursAgo(2),
      claimId: '',
    },
    {
      // handed over to r1 yesterday
      id: 'L13',
      photo: '/photos/sandwich-rolls.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Packed sandwich rolls',
      foodCategory: 'Bread and pastries',
      quantity: '10 packs',
      estimatedWeightKg: 2.0,
      expiryDate: daysFromNow(0),
      halal: 'Yes',
      allergens: 'Gluten, egg',
      pickupBy: hoursFromNow(-20),
      createdAt: hoursAgo(32),
      claimId: handedOverClaimId,
    },
    // Past listings for the Reliability score. Their Claims ended more than 24 hours ago,
    // so they add no outcome cards to the Home page.
    {
      id: 'L14',
      photo: '/photos/day-old-buns.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Day-old buns',
      foodCategory: 'Bread and pastries',
      quantity: '20 pieces',
      estimatedWeightKg: 3.0,
      expiryDate: daysFromNow(-1),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(-26),
      createdAt: hoursAgo(54),
      claimId: handedOver2Id,
    },
    {
      id: 'L15',
      photo: '/photos/canned-sardines-1.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Canned sardines (short-dated)',
      foodCategory: 'Canned and dry goods',
      quantity: '12 cans',
      estimatedWeightKg: 2.4,
      expiryDate: daysFromNow(-2),
      halal: 'Yes',
      allergens: 'Fish',
      pickupBy: hoursFromNow(-73),
      createdAt: hoursAgo(76),
      claimId: handedOver3Id,
    },
    {
      id: 'L16',
      photo: '/photos/imported-biscuits-overstock.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Imported biscuits (overstock)',
      foodCategory: 'Snacks',
      quantity: '10 packs',
      estimatedWeightKg: 1.5,
      expiryDate: daysFromNow(-3),
      halal: 'Yes',
      allergens: 'Gluten, milk, nuts',
      pickupBy: hoursFromNow(-72),
      createdAt: hoursAgo(100),
      claimId: handedOver4Id,
    },
    {
      id: 'L17',
      photo: '/photos/wholemeal-loaves.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Wholemeal bread loaves',
      foodCategory: 'Bread and pastries',
      quantity: '8 loaves',
      estimatedWeightKg: 4.0,
      expiryDate: daysFromNow(-1),
      halal: 'Yes',
      allergens: 'Gluten',
      pickupBy: hoursFromNow(-36),
      createdAt: hoursAgo(64),
      claimId: handedOver5Id,
    },
    {
      id: 'L18',
      photo: '/photos/instant-noodles.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Instant noodles',
      foodCategory: 'Canned and dry goods',
      quantity: '4 cartons',
      estimatedWeightKg: 3.0,
      expiryDate: daysFromNow(-2),
      halal: 'Yes',
      allergens: 'Gluten, soy',
      pickupBy: hoursFromNow(-60),
      createdAt: hoursAgo(88),
      claimId: handedOver6Id,
    },
    {
      id: 'L19',
      photo: '/photos/butter-croissants.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Butter croissants',
      foodCategory: 'Bread and pastries',
      quantity: '12 pieces',
      estimatedWeightKg: 1.2,
      expiryDate: daysFromNow(-3),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(-84),
      createdAt: hoursAgo(112),
      claimId: noShowClaimId,
    },
    {
      id: 'L20',
      photo: '/photos/bottled-water-2.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Bottled mineral water',
      foodCategory: 'Drinks',
      quantity: '12 bottles',
      estimatedWeightKg: 6.0,
      expiryDate: daysFromNow(-4),
      halal: 'Yes',
      allergens: 'None stated',
      pickupBy: hoursFromNow(-108),
      createdAt: hoursAgo(136),
      claimId: lateCancelClaimId,
    },
    // Older Handovers of Tanjung Fresh Mart for the Impact dashboard. The Handover was 40, 33, 20 and 13 days ago.
    // Both Receivers, and the demo Family twice, so the Impact certificate can show "Family 1" on two rows.
    // Each was posted on a Tuesday (see pastWeekdayAt) before its Claim, so they never change which weekday is busiest in the Listing analytics.
    {
      id: 'L21',
      photo: '/photos/sandwich-loaves.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Sandwich bread loaves',
      foodCategory: 'Bread and pastries',
      quantity: '12 loaves',
      estimatedWeightKg: 4.8,
      expiryDate: daysFromNow(-39),
      halal: 'Yes',
      allergens: 'Gluten',
      pickupBy: hoursFromNow(-40 * 24 - 3),
      createdAt: pastWeekdayAt(6, 1, 9).toISOString(),
      claimId: handedOver7Id,
    },
    {
      id: 'L22',
      photo: '/photos/assorted-buns.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Assorted buns',
      foodCategory: 'Bread and pastries',
      quantity: '15 pieces',
      estimatedWeightKg: 3.0,
      expiryDate: daysFromNow(-32),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(-33 * 24 - 3),
      createdAt: pastWeekdayAt(5, 1, 9).toISOString(),
      claimId: handedOver8Id,
    },
    {
      id: 'L23',
      photo: '/photos/butter-croissants.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Butter croissants',
      foodCategory: 'Bread and pastries',
      quantity: '14 pieces',
      estimatedWeightKg: 2.4,
      expiryDate: daysFromNow(-19),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(-20 * 24 - 3),
      createdAt: pastWeekdayAt(3, 1, 9).toISOString(),
      claimId: handedOver9Id,
    },
    {
      id: 'L24',
      photo: '/photos/cinnamon-rolls.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Cinnamon rolls',
      foodCategory: 'Bread and pastries',
      quantity: '10 pieces',
      estimatedWeightKg: 2.2,
      expiryDate: daysFromNow(-12),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(-13 * 24 - 3),
      createdAt: pastWeekdayAt(2, 1, 9).toISOString(),
      claimId: handedOver10Id,
    },
    {
      // posted by the Waiting Food Partner: shows the "New Food Partner, not yet verified" label
      id: 'L25',
      photo: '/photos/pandan-buns.jpg',
      foodPartnerId: uids.fp4,
      itemName: 'Pandan buns',
      foodCategory: 'Bread and pastries',
      quantity: '14 pieces',
      estimatedWeightKg: 1.4,
      expiryDate: daysFromNow(1),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(6),
      createdAt: hoursAgo(1),
      claimId: '',
    },
    {
      // Tanjung Fresh Mart confirmed a typed expiry date that did not match the label: it is in the Admin's Flagged listings
      id: 'L26',
      photo: '/photos/cheese-crackers.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Cheese crackers',
      foodCategory: 'Snacks',
      quantity: '8 packs',
      estimatedWeightKg: 1.6,
      expiryDate: daysFromNow(10),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(28),
      createdAt: hoursAgo(2),
      dateCheck: 'Mismatch confirmed',
      // the label photo seemed to say a day earlier than the typed date
      labelDate: daysFromNow(9),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(9)),
      claimId: '',
    },
    // More flagged listings (typed date does not match the label) of Sunrise Bakery and Kapitan Corner Kitchen, so the Admin's Flagged Expiry Date page has every tab:
    // LF1 and LF4 are open with no Claim, LF2 has a Pending Claim, LF3 an Approved Claim (the NOW column), LF5 was taken down and LF6 was dismissed.
    {
      id: 'LF1',
      photo: '/photos/day-old-muffins.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Day-old muffins',
      foodCategory: 'Bread and pastries',
      quantity: '12 pieces',
      estimatedWeightKg: 1.2,
      expiryDate: daysFromNow(4),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(6),
      createdAt: hoursAgo(3),
      dateCheck: 'Mismatch confirmed',
      labelDate: daysFromNow(2),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(2)),
      claimId: '',
    },
    {
      id: 'LF2',
      photo: '/photos/cinnamon-rolls.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Cinnamon rolls',
      foodCategory: 'Bread and pastries',
      quantity: '10 pieces',
      estimatedWeightKg: 1.0,
      expiryDate: daysFromNow(3),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(7),
      createdAt: hoursAgo(4),
      dateCheck: 'Mismatch confirmed',
      labelDate: daysFromNow(1),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(1)),
      claimId: 'CF2',
    },
    {
      id: 'LF3',
      photo: '/photos/imported-biscuits.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Imported biscuits',
      foodCategory: 'Snacks',
      quantity: '10 packs',
      estimatedWeightKg: 2.0,
      expiryDate: daysFromNow(30),
      halal: 'Yes',
      allergens: 'Gluten, milk, nuts',
      pickupBy: hoursFromNow(8),
      createdAt: hoursAgo(5),
      dateCheck: 'Mismatch confirmed',
      labelDate: daysFromNow(20),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(20)),
      claimId: 'CF3',
    },
    {
      id: 'LF4',
      photo: '/photos/canned-sardines-2.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Canned sardines',
      foodCategory: 'Canned and dry goods',
      quantity: '12 cans',
      estimatedWeightKg: 4.8,
      expiryDate: daysFromNow(60),
      halal: 'Yes',
      allergens: 'Fish',
      pickupBy: hoursFromNow(9),
      createdAt: hoursAgo(6),
      dateCheck: 'Mismatch confirmed',
      labelDate: daysFromNow(6),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(6)),
      claimId: '',
    },
    {
      id: 'LF5',
      photo: '/photos/pandan-buns.jpg',
      foodPartnerId: uids.fp1,
      itemName: 'Pandan buns',
      foodCategory: 'Bread and pastries',
      quantity: '20 pieces',
      estimatedWeightKg: 2.0,
      expiryDate: daysFromNow(5),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(5),
      createdAt: hoursAgo(26),
      dateCheck: 'Mismatch confirmed',
      labelDate: daysFromNow(1),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(1)),
      takenDown: true,
      claimId: '',
    },
    {
      id: 'LF6',
      photo: '/photos/bottled-water-1.jpg',
      foodPartnerId: uids.fp3,
      itemName: 'Bottled mineral water',
      foodCategory: 'Drinks',
      quantity: '12 bottles',
      estimatedWeightKg: 6.0,
      expiryDate: daysFromNow(90),
      halal: 'Yes',
      allergens: 'None stated',
      pickupBy: hoursFromNow(10),
      createdAt: hoursAgo(30),
      dateCheck: 'Mismatch confirmed',
      // the Admin checked: the label was misread, the typed date is right
      labelDate: daysFromNow(60),
      labelPhoto: makeSampleLabelPhoto(daysFromNow(60)),
      flagDismissed: true,
      flagDismissedAt: hoursAgo(5),
      flagDismissedBy: uids.admin,
      claimId: '',
    },
    // New listings of Tanjung Fresh Mart (all main outlet) for its Claims:
    // LT1 has a Pending Claim from Seri Damai Shelter, LT2 and LT3 have no Claim (they are Available),
    // LT4 has Expired (nobody collected it), LT5 is Approved for r2 but past its pickup-by time. The kg are small so the Listing analytics story stays the same.
    {
      id: 'LT1',
      photo: '/photos/orange-juice-cartons.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Orange juice cartons',
      foodCategory: 'Drinks',
      quantity: '6 cartons',
      estimatedWeightKg: 2.0,
      expiryDate: daysFromNow(20),
      halal: 'Yes',
      allergens: 'None stated',
      pickupBy: hoursFromNow(6),
      createdAt: hoursAgo(1),
      claimId: 'C1',
    },
    {
      id: 'LT2',
      photo: '/photos/sliced-white-bread.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Sliced white bread',
      foodCategory: 'Bread and pastries',
      quantity: '10 packs',
      estimatedWeightKg: 1.5,
      expiryDate: daysFromNow(1),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(5),
      createdAt: hoursAgo(1),
      claimId: '',
    },
    {
      id: 'LT3',
      photo: '/photos/canned-baked-beans.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Canned baked beans',
      foodCategory: 'Canned and dry goods',
      quantity: '12 cans',
      estimatedWeightKg: 1.5,
      expiryDate: daysFromNow(30),
      halal: 'Yes',
      allergens: 'None stated',
      pickupBy: hoursFromNow(8),
      createdAt: hoursAgo(2),
      claimId: '',
    },
    {
      // the pickup-by time passed 2 hours ago and r2's Claim (C9) is still Approved, so the Food Partner can press No-show
      id: 'LT5',
      photo: '/photos/mini-croissants.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Mini croissants',
      foodCategory: 'Bread and pastries',
      quantity: '10 pieces',
      estimatedWeightKg: 1.0,
      expiryDate: daysFromNow(0),
      halal: 'Yes',
      allergens: 'Gluten, milk',
      pickupBy: hoursFromNow(-2),
      createdAt: hoursAgo(6),
      claimId: 'C9',
    },
    {
      id: 'LT4',
      photo: '/photos/day-old-muffins.jpg',
      foodPartnerId: uids.fp2,
      itemName: 'Day-old muffins',
      foodCategory: 'Bread and pastries',
      quantity: '10 pieces',
      estimatedWeightKg: 1.0,
      expiryDate: daysFromNow(-1),
      halal: 'Yes',
      allergens: 'Gluten, egg, milk',
      pickupBy: hoursFromNow(-18),
      createdAt: hoursAgo(30),
      claimId: '',
    },
    // the older listings for the Listing analytics (see pastRows above)
    ...pastListings,
    // the listings of the demo van Claims
    ...vanListings,
    ...historyListings,
  ].map((listing) => ({
    // the details that only some listings have; the seeded photos are the Food Partner's own
    barcode: '',
    ingredients: '',
    photoSource: 'Food Partner',
    dateCheck: 'Not checked',
    // the date the Date check read from the label photo, '' when there was none
    labelDate: '',
    ...listing,
  }))

  // Claims in every status, mostly on Tanjung Fresh Mart's listings (the Food Partner to demo), held by
  // Pulau Harapan Food Bank (r1, 2 active Claims: C2 and the van Claim CV1, so one slot is free to claim in the demo),
  // the Lim family (f1, no active Claim: only ended ones) and the filler Receivers (Seri Damai Shelter r2 and Sungai Pinang Soup Kitchen r4).
  // C1 is pending with time left, C4 is pending but made over 30 minutes ago, so it Timed out.
  // C3 was Rejected, so r1 cannot claim L5 again (everyone else still can).
  const claims = [
    // r2 on Tanjung Fresh Mart's orange juice: pending, 20 minutes left (the Claim for the Food Partner to approve)
    { id: 'C1', listingId: 'LT1', receiverId: uids.r2, status: 'Pending approval', createdAt: minutesAgo(10), decidedAt: '' },
    // r1 on Tanjung Fresh Mart's sardines: Approved
    { id: 'C2', listingId: 'L4', receiverId: uids.r1, status: 'Approved', createdAt: minutesAgo(120), decidedAt: minutesAgo(100) },
    // r1 on Tanjung Fresh Mart's noodles: Rejected
    { id: 'C3', listingId: 'L5', receiverId: uids.r1, status: 'Rejected', createdAt: minutesAgo(180), decidedAt: minutesAgo(170) },
    // r1 on Tanjung Fresh Mart's biscuits: Timed out (nobody answered in 30 minutes)
    { id: 'C4', listingId: 'L6', receiverId: uids.r1, status: 'Pending approval', createdAt: minutesAgo(45), decidedAt: '' },
    // f1 on Sunrise Bakery's bun trays: Rejected an hour ago
    { id: 'C6', listingId: 'L9', receiverId: uids.f1, status: 'Rejected', createdAt: minutesAgo(70), decidedAt: minutesAgo(60) },
    // r1 on Kapitan Corner Kitchen's water cartons: Approved, then cancelled by the Food Partner an hour ago
    {
      id: 'C7',
      listingId: 'L10',
      receiverId: uids.r1,
      status: 'Cancelled',
      createdAt: minutesAgo(200),
      decidedAt: minutesAgo(60),
      cancelledById: uids.fp3,
      cancelReason: 'Food is no longer available',
      cancelNote: '',
    },
    // r2 on Tanjung Fresh Mart's mini croissants: Approved, no inspection, and the pickup-by time has passed (the No-show demo)
    { id: 'C9', listingId: 'LT5', receiverId: uids.r2, status: 'Approved', createdAt: minutesAgo(300), decidedAt: minutesAgo(290) },
    // r1 on Tanjung Fresh Mart's sandwich rolls: Handed over yesterday (it does not count towards r1's Claim cap)
    {
      id: handedOverClaimId,
      listingId: 'L13',
      receiverId: uids.r1,
      status: 'Handed over',
      createdAt: minutesAgo(31 * 60),
      decidedAt: minutesAgo(30 * 60),
      handoverCode: 'K7M2QX',
      inspection: {
        packagingIntact: true,
        withinExpiry: true,
        looksNormal: false,
        note: 'Two packs smelled a little sour, so we left them behind.',
      },
      handedOverAt: hoursAgo(24),
      latePickup: false,
    },
    {
      id: handedOver2Id,
      listingId: 'L14',
      receiverId: uids.r1,
      status: 'Handed over',
      createdAt: hoursAgo(53),
      decidedAt: hoursAgo(52),
      handoverCode: 'P4WD8N',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(50),
      latePickup: false,
    },
    {
      id: handedOver3Id,
      listingId: 'L15',
      receiverId: uids.r1,
      status: 'Handed over',
      createdAt: hoursAgo(75),
      decidedAt: hoursAgo(74),
      handoverCode: 'H3TX9R',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(71),
      latePickup: true,
    },
    {
      id: handedOver4Id,
      listingId: 'L16',
      receiverId: uids.r1,
      status: 'Handed over',
      createdAt: hoursAgo(99),
      decidedAt: hoursAgo(98),
      handoverCode: 'Z6QB2M',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(96),
      latePickup: false,
    },
    {
      id: handedOver5Id,
      listingId: 'L17',
      receiverId: uids.r2,
      status: 'Handed over',
      createdAt: hoursAgo(63),
      decidedAt: hoursAgo(62),
      handoverCode: 'W8NC5K',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(60),
      latePickup: false,
    },
    {
      id: handedOver6Id,
      listingId: 'L18',
      receiverId: uids.r1,
      status: 'Handed over',
      createdAt: hoursAgo(87),
      decidedAt: hoursAgo(86),
      handoverCode: 'R2HV7T',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(84),
      latePickup: false,
    },
    // Tanjung Fresh Mart's older Handovers: r1 (40 days ago), the demo Family (33 days ago), the demo Family again (20 days ago), r4 (13 days ago)
    {
      id: handedOver7Id,
      listingId: 'L21',
      receiverId: uids.r1,
      status: 'Handed over',
      createdAt: hoursAgo(41 * 24),
      decidedAt: hoursAgo(41 * 24 - 1),
      handoverCode: 'N5GJ3D',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(40 * 24),
      latePickup: false,
    },
    {
      id: handedOver8Id,
      listingId: 'L22',
      receiverId: uids.f1,
      status: 'Handed over',
      createdAt: hoursAgo(34 * 24),
      decidedAt: hoursAgo(34 * 24 - 1),
      handoverCode: 'T9XE4A',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(33 * 24),
      latePickup: false,
    },
    {
      id: handedOver9Id,
      listingId: 'L23',
      receiverId: uids.f1,
      status: 'Handed over',
      createdAt: hoursAgo(21 * 24),
      decidedAt: hoursAgo(21 * 24 - 1),
      handoverCode: 'Y2KM6V',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(20 * 24),
      latePickup: false,
    },
    {
      id: handedOver10Id,
      listingId: 'L24',
      receiverId: uids.r4,
      status: 'Handed over',
      createdAt: hoursAgo(14 * 24),
      decidedAt: hoursAgo(14 * 24 - 1),
      handoverCode: 'D7RQ8F',
      inspection: { packagingIntact: true, withinExpiry: true, looksNormal: true, note: '' },
      handedOverAt: hoursAgo(13 * 24),
      latePickup: false,
    },
    // r2 on Sunrise Bakery's croissants: Approved, then cancelled by the Food Partner as a No-show (r2 is on the Admin's Low reliability list)
    {
      id: 'C16',
      listingId: 'L19',
      receiverId: uids.r2,
      status: 'Cancelled',
      createdAt: hoursAgo(112),
      decidedAt: hoursAgo(108),
      cancelledById: uids.fp1,
      cancelReason: 'Receiver did not show up',
      cancelNote: '',
    },
    // r2 on Kapitan Corner Kitchen's water: Approved, then cancelled by the Food Partner as a Late cancellation
    {
      id: 'C17',
      listingId: 'L20',
      receiverId: uids.r2,
      status: 'Cancelled',
      createdAt: hoursAgo(136),
      decidedAt: hoursAgo(132),
      cancelledById: uids.fp3,
      cancelReason: 'Receiver asked to cancel',
      cancelNote: '',
    },
    // Sungai Pinang Soup Kitchen on two flagged listings: a Pending Claim on Sunrise Bakery's cinnamon rolls (LF2),
    // and an Approved Claim on Kapitan Corner Kitchen's biscuits (LF3), for the NOW column of the Flagged Expiry Date page
    { id: 'CF2', listingId: 'LF2', receiverId: uids.r4, status: 'Pending approval', createdAt: minutesAgo(5), decidedAt: '' },
    { id: 'CF3', listingId: 'LF3', receiverId: uids.r4, status: 'Approved', createdAt: minutesAgo(60), decidedAt: minutesAgo(45) },
    // the Handed over Claims of the older listings for the Listing analytics (see pastRows above)
    ...pastClaims,
    // the demo van Claims (see vanListings and vanClaims below; none late in the evening)
    ...vanClaims,
    ...historyClaims,
  ]

  // The Handover record of the Handed over Claim. It keeps copies of the details, as a real one does.
  const handovers = [
    {
      id: handedOverClaimId,
      listingId: 'L13',
      itemName: 'Packed sandwich rolls',
      photo: '/photos/sandwich-rolls.jpg',
      photoSource: 'Food Partner',
      barcode: '',
      ingredients: '',
      dateCheck: 'Not checked',
      quantity: '10 packs',
      estimatedWeightKg: 2.0,
      foodCategory: 'Bread and pastries',
      expiryDate: daysFromNow(0),
      foodPartnerId: uids.fp2,
      foodPartnerName: 'Tanjung Fresh Mart',
      receiverId: uids.r1,
      receiverName: 'Pulau Harapan Food Bank',
      receiverRole: 'Receiver',
      claimCreatedAt: minutesAgo(31 * 60),
      approvedAt: minutesAgo(30 * 60),
      handedOverAt: hoursAgo(24),
      inspection: {
        packagingIntact: true,
        withinExpiry: true,
        looksNormal: false,
        note: 'Two packs smelled a little sour, so we left them behind.',
      },
      inspectionResult: 'Passed with concerns',
      latePickup: false,
    },
  ]

  // The other Handed over Claims have a record too. The first three are r1's (Late pickup on the second), then one of r2's and one of r1's, then Tanjung Fresh Mart's four older ones.
  const pastHandoverIds = [
    handedOver2Id,
    handedOver3Id,
    handedOver4Id,
    handedOver5Id,
    handedOver6Id,
    handedOver7Id,
    handedOver8Id,
    handedOver9Id,
    handedOver10Id,
  ]
  // the Handed over Claims of the Listing analytics listings have a record too
  pastClaims.forEach((claim) => {
    pastHandoverIds.push(claim.id)
  })
  // and so do the delivered van Claims, today's and the van history's
  vanDelivered.forEach((claim) => {
    pastHandoverIds.push(claim.id)
  })
  historyClaims.forEach((claim) => {
    if (claim.status === 'Handed over') {
      pastHandoverIds.push(claim.id)
    }
  })
  pastHandoverIds.forEach((claimId) => {
    const claim = claims.find((entry) => entry.id === claimId)
    const listing = listings.find((entry) => entry.id === claim.listingId)
    handovers.push(makeHandoverRecord(claim, listing, uids))
  })

  // No Food Partner has trusted a Receiver yet, so the "Always approve" tick box can be demonstrated.
  // (A missing settings record means an empty list.)
  const settings = []

  // Three Family codes: DEMO-FAM1 was created by r1 and used by the demo Family,
  // the day the demo Family registered (60 days before the reset); the other two are still free.
  const familyCodes = [
    { id: 'DEMO-FAM1', receiverId: uids.r1, createdAt: hoursAgo(61 * 24), usedById: uids.f1, usedAt: hoursAgo(60 * 24) },
    { id: 'DEMO-FAM2', receiverId: uids.r1, createdAt: hoursAgo(24), usedById: '', usedAt: '' },
    { id: 'DEMO-FAM3', receiverId: uids.r2, createdAt: hoursAgo(12), usedById: '', usedAt: '' },
  ]

  // Two Problem reports, both from r1 about Tanjung Fresh Mart: an Open one (the sandwich rolls it was handed over yesterday had spoiled)
  // and a Reviewed one (closed by the Admin, with a review note) on an older Handover.
  // Each id is the Claim's id and the reporter's role, as a real one has. They are saved by r1 (see resetData).
  const reports = [
    {
      id: handedOverClaimId + '-Receiver',
      claimId: handedOverClaimId,
      listingId: 'L13',
      itemName: 'Packed sandwich rolls',
      reporterId: uids.r1,
      reporterRole: 'Receiver',
      reporterName: 'Pulau Harapan Food Bank',
      reportedId: uids.fp2,
      reportedName: 'Tanjung Fresh Mart',
      category: 'Spoiled',
      note: 'Two packs were sour and slimy when we opened them back at the centre.',
      photo: '',
      status: 'Open',
      createdAt: hoursAgo(20),
      reviewNote: '',
      reviewedAt: '',
    },
    {
      id: handedOver4Id + '-Receiver',
      claimId: handedOver4Id,
      listingId: 'L16',
      itemName: 'Imported biscuits (overstock)',
      reporterId: uids.r1,
      reporterRole: 'Receiver',
      reporterName: 'Pulau Harapan Food Bank',
      reportedId: uids.fp2,
      reportedName: 'Tanjung Fresh Mart',
      category: 'Short quantity',
      note: 'The box had 8 packs, not the 10 packs on the listing.',
      photo: '',
      status: 'Reviewed',
      createdAt: hoursAgo(90),
      reviewNote: 'Checked with Tanjung Fresh Mart: two packs were taken out for damage. They will update the quantity next time.',
      reviewedAt: hoursAgo(70),
    },
  ]

  // Four more Problem reports about Sunrise Bakery and Kapitan Corner Kitchen, so the Admin's Problem reports page has several Open ones
  // (3 Open and 1 Reviewed here, with the two above: 4 Open and 2 Reviewed, in Spoiled, Wrong item and Short quantity).
  // Each is about a Handover that has a record: an older Handover of the Listing analytics listings, or a finished van Claim.
  const makeSeedReport = (listingId, reporterKey, category, note, hoursOld, review) => {
    const claim = claims.find((entry) => entry.listingId === listingId)
    const listing = listings.find((entry) => entry.id === listingId)
    const reporter = demoAccounts.find((demo) => demo.key === reporterKey)
    const reported = demoAccounts.find((demo) => uids[demo.key] === listing.foodPartnerId)
    return {
      id: claim.id + '-' + reporter.role,
      claimId: claim.id,
      listingId: listingId,
      itemName: listing.itemName,
      reporterId: uids[reporterKey],
      reporterRole: reporter.role,
      reporterName: reporter.name,
      reportedId: listing.foodPartnerId,
      reportedName: reported.name,
      category: category,
      note: note,
      photo: '',
      status: review ? 'Reviewed' : 'Open',
      createdAt: hoursAgo(hoursOld),
      reviewNote: review ? review.note : '',
      reviewedAt: review ? hoursAgo(review.hoursOld) : '',
    }
  }
  reports.push(
    // L54 is Sunrise Bakery's assorted buns, handed over to the Lim family; L56 its butter croissants, handed over to Pulau Harapan Food Bank
    makeSeedReport('L54', 'f1', 'Wrong item', 'The tray had cinnamon rolls mixed in, and fewer buns than we expected.', 96, null),
    makeSeedReport('L56', 'r1', 'Spoiled', 'The croissants were soft and smelled off when we opened the box.', 52, null),
    // LVP6 is Kapitan Corner Kitchen's sardines (van); LVP8 its noodles (van)
    makeSeedReport('LVP6', 'r1', 'Short quantity', 'The listing said 24 cans but the box had 20.', 30, null),
    makeSeedReport('LVP8', 'r4', 'Wrong item', 'It was egg noodles, not the instant noodles on the listing.', 60, {
      note: 'Kapitan Corner Kitchen swapped the stock by mistake. They will check the labels before the next van pickup.',
      hoursOld: 40,
    })
  )

  // The Saved items of Food Partners (products they list often, filled into Create Listing).
  // Sunrise Bakery has four, Kapitan Corner Kitchen two. Tanjung Fresh Mart has none, so its numbers stay the same.
  // lastUsedDaysAgo is how many days ago the Food Partner last listed it from the Saved item.
  const makeSavedItem = (id, key, details, timesUsed, lastUsedDaysAgo) => ({
    id: id,
    foodPartnerId: uids[key],
    itemName: details.itemName,
    photo: details.photo,
    foodCategory: details.foodCategory,
    quantity: details.quantity,
    estimatedWeight: details.estimatedWeight,
    halal: 'Yes',
    ingredients: details.ingredients || '',
    allergens: details.allergens,
    outletId: 'main',
    barcode: details.barcode || '',
    timesUsed: timesUsed,
    lastUsedAt: hoursAgo(lastUsedDaysAgo * 24),
    createdAt: hoursAgo(60 * 24),
  })
  const savedItems = [
    makeSavedItem('SI1', 'fp1', { itemName: 'Pandan buns', photo: '/photos/pandan-buns.jpg', foodCategory: 'Bread and pastries', quantity: '20 pieces', estimatedWeight: 2, allergens: 'Gluten, egg, milk', ingredients: 'Wheat flour, sugar, egg, coconut milk, pandan', barcode: 'SB-PANDAN-20' }, 9, 1),
    makeSavedItem('SI2', 'fp1', { itemName: 'Sliced white bread', photo: '/photos/sliced-white-bread.jpg', foodCategory: 'Bread and pastries', quantity: '8 loaves', estimatedWeight: 4, allergens: 'Gluten, milk', barcode: '9556001234567' }, 6, 3),
    makeSavedItem('SI3', 'fp1', { itemName: 'Day-old muffins', photo: '/photos/day-old-muffins.jpg', foodCategory: 'Bread and pastries', quantity: '12 pieces', estimatedWeight: 1.2, allergens: 'Gluten, egg, milk' }, 4, 5),
    makeSavedItem('SI4', 'fp1', { itemName: 'Cinnamon rolls', photo: '/photos/cinnamon-rolls.jpg', foodCategory: 'Bread and pastries', quantity: '10 pieces', estimatedWeight: 1, allergens: 'Gluten, egg, milk' }, 2, 9),
    makeSavedItem('SI5', 'fp3', { itemName: 'Imported biscuits', photo: '/photos/imported-biscuits.jpg', foodCategory: 'Snacks', quantity: '10 packs', estimatedWeight: 2, allergens: 'Gluten, milk, nuts' }, 3, 2),
    makeSavedItem('SI7', 'fp2', { itemName: 'Canned baked beans', photo: '/photos/canned-baked-beans.jpg', foodCategory: 'Canned and dry goods', quantity: '12 cans', estimatedWeight: 1.5, allergens: 'None stated' }, 3, 4),
    makeSavedItem('SI6', 'fp3', { itemName: 'Canned sardines', photo: '/photos/canned-sardines-2.jpg', foodCategory: 'Canned and dry goods', quantity: '12 cans', estimatedWeight: 4.8, allergens: 'Fish' }, 2, 6),
  ]

  // A few notifications for the bell, some unread, so it shows a count after a reset.
  // The ids are fixed, because the notifications are cleared at every reset. readAt is '' while unread.
  const makeNotice = (id, accountKey, type, title, body, link, minutes, read) => ({
    id: id,
    accountId: uids[accountKey],
    type: type,
    title: title,
    body: body,
    link: link,
    createdAt: minutesAgo(minutes),
    readAt: read ? minutesAgo(minutes - 1) : '',
  })
  const notifications = [
    // Pulau Harapan Food Bank (r1): a match, an approval, a cancellation and a van update, some unread
    makeNotice('N1', 'r1', 'matches', 'New match: Wholemeal bread loaves', 'Sunrise Bakery posted food you need, near you.', '/listing/L1', 2, false),
    makeNotice('N2', 'r1', 'claims', 'Claim approved: Canned sardines', 'Tanjung Fresh Mart approved your Claim. Open it to collect the food.', '/handover/C2', 25, false),
    makeNotice('N3', 'r1', 'claims', 'Claim cancelled: Mineral water cartons', 'Kapitan Corner Kitchen cancelled it: "Food is no longer available".', '/my-claims', 60, true),
    // Lim family (f1): a rejection (read)
    makeNotice('N5', 'f1', 'claims', 'Claim rejected: Sweet bun trays', 'Sunrise Bakery rejected your Claim.', '/my-claims', 60, true),
    // Tanjung Fresh Mart (fp2): a new Claim (unread) and an older one (read)
    makeNotice('N6', 'fp2', 'claims', 'New Claim: Orange juice cartons', 'Seri Damai Shelter wants it. Approve or reject it on the listing.', '/listing/LT1', 10, false),
    makeNotice('N7', 'fp2', 'claims', 'New Claim: Canned sardines', 'Pulau Harapan Food Bank wants it. Approve or reject it on the listing.', '/listing/L4', 120, true),
    // the Admin: two unread
    makeNotice('N8', 'admin', 'admin', 'New Receiver to verify', 'Bayan Baru Community Kitchen registered and is waiting for Verification.', '/admin/verification', 90, false),
    makeNotice('N9', 'admin', 'admin', 'Problem report: Packed sandwich rolls', 'Pulau Harapan Food Bank reported it: Spoiled.', '/admin/reports', 20 * 60, false),
    makeNotice('N10', 'admin', 'admin', 'Food type request', 'Pulau Harapan Food Bank asked for "Baby food and formula".', '/admin/requests', 120, false),
  ]
  // The van notifications only exist while the demo van Claims do (none late in the evening)
  if (vanClaims.length > 0) {
    const vanWindowText = getVanWindowLabel(vanClaims[0].vanWindowStart)
    notifications.push(
      // r1: the van has its water (read)
      makeNotice('N11', 'r1', 'vans', 'The van has your food', 'Van 1 (Ahmad) picked up Mineral water packs. It is on its way to you.', '/handover/CV1', 10, true),
      // fp2: Van 1 is coming for the water (unread)
      makeNotice('N12', 'fp2', 'vans', 'Van 1 is coming', 'Ahmad will collect Mineral water packs between ' + vanWindowText + '. Have the pickup QR ready to scan.', '/scan', 70, false),
      // Ahmad: two stops for his van (unread)
      makeNotice('N13', 'driver1', 'vans', 'New stop for Van 1', 'Collect Mineral water packs from Tanjung Fresh Mart between ' + vanWindowText + '.', '/', 70, false),
      makeNotice('N14', 'driver1', 'vans', 'New stop for Van 1', 'Collect Fresh loaf bread from Sunrise Bakery between ' + vanWindowText + '.', '/', 50, false)
    )
  }

  // Food requests from Receivers: one waiting for the Admin and one already done
  const foodRequests = [
    { id: 'FR1', accountId: uids.r1, text: 'Baby food and formula', createdAt: minutesAgo(120), done: false },
    { id: 'FR2', accountId: uids.r2, text: 'Frozen chicken', createdAt: hoursAgo(30), done: true, doneAt: hoursAgo(26) },
  ]

  // The three MealHub vans. The id is the van number as text. A driver is the Van Driver Account whose vanNumber is the same.
  const vans = [
    { id: '1', number: 1, plate: 'PKT 4821', vehicle: 'Toyota Hiace · chiller box', status: 'Active' },
    { id: '2', number: 2, plate: 'PPQ 1907', vehicle: 'Nissan NV200', status: 'Active' },
    { id: '3', number: 3, plate: 'PRD 3365', vehicle: 'Toyota Hiace · chiller box', status: 'Active' },
  ]

  // MealHub's own product list (the id is the barcode), and the barcode checks the Admin sees (the id is the barcode too):
  // two still To check (one not found at all, one with only a name) and one Added, which has its product
  const products = [
    {
      id: '9556001234567',
      barcode: '9556001234567',
      itemName: 'Gardenia Butterscotch loaf',
      foodCategory: 'Bread and pastries',
      ingredients: 'Wheat flour, sugar, butterscotch flavouring, vegetable oil, yeast, salt',
      allergens: 'gluten, milk, soy',
      addedAt: hoursAgo(3 * 24),
      addedBy: uids.admin,
    },
  ]
  const barcodeChecks = [
    {
      id: '9556001234567',
      barcode: '9556001234567',
      itemName: 'Gardenia Butterscotch loaf',
      foodCategory: 'Bread and pastries',
      ingredients: 'Wheat flour, sugar, butterscotch flavouring, vegetable oil, yeast, salt',
      allergens: 'gluten, milk, soy',
      offStatus: 'Not found',
      foodPartnerId: uids.fp1,
      listingIds: ['demo-listing-1'],
      photo: '/photos/gardenia-butterscotch-loaf.jpg',
      createdAt: hoursAgo(4 * 24),
      lastPostedAt: hoursAgo(4 * 24),
      status: 'Added',
      decidedAt: hoursAgo(3 * 24),
      decidedBy: uids.admin,
    },
    {
      id: '9556123400011',
      barcode: '9556123400011',
      itemName: 'Sambal tumis ikan bilis jar',
      foodCategory: 'Canned and dry goods',
      ingredients: 'Chilli, onion, anchovies, tamarind, sugar, salt, palm oil',
      allergens: 'fish',
      offStatus: 'Not found',
      foodPartnerId: uids.fp3,
      listingIds: ['demo-listing-2', 'demo-listing-3'],
      photo: '/photos/sambal-ikan-bilis-jar.jpg',
      createdAt: hoursAgo(2 * 24),
      lastPostedAt: hoursAgo(1 * 24),
      status: 'To check',
      decidedAt: '',
      decidedBy: '',
    },
    {
      id: '9555432100028',
      barcode: '9555432100028',
      itemName: 'Cream crackers 400 g',
      foodCategory: 'Snacks',
      ingredients: '',
      allergens: 'gluten',
      offStatus: 'No ingredients',
      foodPartnerId: uids.fp2,
      listingIds: ['demo-listing-4'],
      photo: '/photos/cream-crackers-400g.jpg',
      createdAt: hoursAgo(5),
      lastPostedAt: hoursAgo(5),
      status: 'To check',
      decidedAt: '',
      decidedBy: '',
    },
  ]

  return {
    products: products,
    barcodeChecks: barcodeChecks,
    vans: vans,
    listings: listings,
    claims: claims,
    settings: settings,
    familyCodes: familyCodes,
    handovers: handovers,
    reports: reports,
    notifications: notifications,
    // one Receiver is on the waitlist of the full van window (none late in the evening, when there is no window)
    vanWaitlist: vanWaitlist,
    foodRequests: foodRequests,
    savedItems: savedItems,
  }
}
