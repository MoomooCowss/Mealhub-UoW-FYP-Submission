// All login, reading and saving of data goes through this file.
// Listings, claims, settings, Accounts, Handover records and Problem reports are kept in Firebase (Firestore), and login uses Firebase Authentication.
// The pages never talk to Firebase directly.

import { getApp, getApps, initializeApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  inMemoryPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { auth, db, firebaseConfig } from './firebase'
import { DEMO_PASSWORD, demoAccounts, makeSeedData } from './seedData'
import {
  CLAIMS_PER_VAN,
  MATCH_COUNT,
  NOT_THERE_REASON,
  TAKEN_DOWN_REASON,
  canClaim,
  canClaimantCancel,
  canCreateFamilyCode,
  canDecideClaim,
  getDeleteBlockReason,
  canFoodPartnerCancel,
  canPostListing,
  checkProductForm,
  getBarcodeCheckAction,
  canRemoveOutlet,
  canReport,
  canTakeDown,
  checkCancelReason,
  checkOutlet,
  checkPin,
  checkVanHours,
  MAIN_OUTLET_ID,
  hasPin,
  checkRejectReason,
  checkShopCode,
  getTakenDownClaimantNotice,
  getTakenDownFoodPartnerNotice,
  checkReport,
  checkReviewNote,
  checkVanRequest,
  findVanDropoffClaim,
  findVanPickupClaim,
  getVanLoad,
  countVanClaimsToDeliver,
  checkDriverForm,
  checkVanForm,
  cleanPlate,
  isVanClaim,
  isDemoHandoverId,
  getClaimBlockReason,
  getClaimCap,
  canHandOver,
  canMarkLatePickup,
  canMarkNotThere,
  checkFoodRequest,
  checkWaitlistJoin,
  pickWaitlistPromotion,
  checkInspection,
  findHandoverClaim,
  getApprovedAt,
  getBarcodeLookupUrl,
  getClaimStatus,
  getInspectionResult,
  getOutlets,
  getShortPlaceName,
  getVerificationMessage,
  isNotificationOn,
  isTrustedReceiver,
  makeHandoverCode,
  makeReportId,
  takeDownCancelsClaim,
  getApprovedNotice,
  getCancelledNotice,
  getDriverStopNotice,
  getFoodRequestNotice,
  getNotThereAdminNotice,
  getNotThereNotice,
  getVanPlaceOpenedNotice,
  getNewAccountNotice,
  getNewClaimNotice,
  getNewMatchNotice,
  getNewReportNotice,
  getReasonText,
  getRejectedNotice,
  getReliabilityCounts,
  getReliabilityPercent,
  getTimeLeftText,
  getTopClaimants,
  getVanComingNotice,
  getVanDriver,
  getVanNeededNotice,
  getVanPickedUpNotice,
  getVanWindowLabel,
} from './rules'

// ---- Accounts ----

// The latest list of Accounts, kept up to date by watchData, so getAccount can answer at once
let latestAccounts = []

// The latest listings and Claims, kept up to date by watchData, so a new listing can be matched to claimants
let latestListings = []
let latestClaims = []
// The latest vans, kept up to date by watchData, so the van checks inside a Claim save can use them
let latestVans = []
// The latest product list of MealHub, kept up to date by watchData, so a listing with a known barcode sends no barcode check
let latestProducts = []

// What getAccount gives for an id that is not in the list, so a page never crashes on a missing Account
const unknownAccount = {
  id: '',
  email: '',
  name: 'Unknown account',
  role: '',
  area: '',
  phone: '',
  foodPartnerType: '',
  unit: '',
  street: '',
  postcode: '',
  state: '',
  country: '',
}

// Finds an Account by its id. Never gives undefined: an unknown id gives "Unknown account".
export function getAccount(id) {
  const found = latestAccounts.find((account) => account.id === id)
  if (found) {
    return found
  }
  return unknownAccount
}

// Searches the map for a place or address with OpenStreetMap's free Nominatim search.
// Only Malaysia, and only inside the box around Penang Island (the pilot area).
// Returns up to 5 results as [{ name, lat, lng }] (numbers), or [] when nothing is found or the request fails.
// OpenStreetMap's usage policy allows about one request a second and no search-as-you-type,
// so this is only called from the Search button, never while the person types.
export async function searchPlaces(query) {
  try {
    const url =
      'https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=my&viewbox=100.17,5.50,100.36,5.25&bounded=1&q=' +
      encodeURIComponent(query)
    const response = await fetch(url)
    if (!response.ok) {
      return []
    }
    const results = await response.json()
    if (!Array.isArray(results)) {
      return []
    }
    const places = results.map((result) => ({
      name: getShortPlaceName(result.display_name),
      lat: Number(result.lat),
      lng: Number(result.lon),
    }))
    // a long road comes back as several parts with the same name, so only the first one with each name is kept
    return places.filter(
      (place, index) =>
        !Number.isNaN(place.lat) &&
        !Number.isNaN(place.lng) &&
        places.findIndex((other) => other.name === place.name) === index
    )
  } catch (error) {
    return []
  }
}

// A Family code the way it is saved and compared: trimmed and in upper case
function cleanFamilyCode(code) {
  return code.trim().toUpperCase()
}

// The details saved for a new Account. A Food Partner also has an address, a Receiver does not.
// A Family has no address and no registration number, but keeps the Family code it Registered with.
// (A Family's vouchedById is added by saveFamilyAccount, because it comes from the code.)
// The id is not saved in the document: it is the document's own id.
// email is the one the login was made with, so the two always match exactly.
function makeAccountDocument(form, email) {
  const details = {
    email: email,
    name: form.name.trim(),
    role: form.role,
    area: form.area.trim(),
    phone: form.phone.trim(),
    // when the person registered, shown on the Admin's Verification table
    createdAt: new Date().toISOString(),
  }
  if (form.role !== 'Family') {
    details.registrationNumber = form.registrationNumber.trim()
    // what the number is registered with, so the Admin knows which register to look in
    details.registrationType = form.registrationType
    // a Receiver or a Food Partner waits for an Admin to Verify it (a Family counts as verified through its Family code)
    details.verification = 'Waiting'
    // the map pin of a Food Partner or a Receiver (a Family never has one)
    details.lat = form.lat
    details.lng = form.lng
  }
  if (form.role === 'Family') {
    details.familyCode = cleanFamilyCode(form.familyCode)
  }
  if (form.role === 'Food Partner') {
    details.foodPartnerType = form.foodPartnerType
    details.unit = form.unit.trim()
    details.street = form.street.trim()
    details.postcode = form.postcode.trim()
    details.state = form.state.trim()
    details.country = form.country.trim()
  }
  return details
}

// Saves a new Family's Account and marks its Family code as used, together in one transaction,
// so a code can only be used once. Returns '' when it worked, or a sentence saying why not.
// The Family is vouched for by the Receiver that created the code.
async function saveFamilyAccount(user, form) {
  const code = cleanFamilyCode(form.familyCode)
  return runSafely(async (transaction) => {
    const familyCode = await readDoc(transaction, 'familyCodes', code)
    if (!familyCode || familyCode.usedById !== '') {
      return 'This Family code is not valid or has already been used.'
    }
    const details = makeAccountDocument(form, user.email)
    details.vouchedById = familyCode.receiverId
    transaction.set(doc(db, 'accounts', user.uid), details)
    transaction.update(doc(db, 'familyCodes', code), { usedById: user.uid, usedAt: new Date().toISOString() })
    return ''
  })
}

// Registers a new Account: creates the login, saves the Account's details, and sends the email
// asking the person to confirm their email. Returns '' when it worked, or a sentence saying why not.
export async function register(form) {
  if (form.role !== 'Family') {
    const pinMessage = checkPin(form)
    if (pinMessage !== '') {
      return pinMessage
    }
  }
  let credential
  try {
    credential = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password)
  } catch (error) {
    if (error.code === 'auth/email-already-in-use') {
      return 'An account with this email already exists.'
    }
    return 'Could not create the account. Check your connection and try again.'
  }

  // The Account's document id is the login id. A Family is saved together with its Family code.
  let reason = ''
  if (form.role === 'Family') {
    reason = await saveFamilyAccount(credential.user, form)
  } else {
    try {
      await setDoc(doc(db, 'accounts', credential.user.uid), makeAccountDocument(form, credential.user.email))
    } catch (error) {
      reason = 'Could not save the account. Check your connection and try again.'
    }
  }
  if (reason !== '') {
    // Take the login away again, otherwise the email would be used up by an Account with no details
    try {
      await deleteUser(credential.user)
    } catch (deleteError) {
      // nothing more can be done
    }
    return reason
  }

  // the Admins are told that a Receiver or Food Partner is waiting for Verification
  if (form.role !== 'Family') {
    notifyAdmins(getNewAccountNotice(form.role, form.name.trim()))
  }

  // If the email cannot be sent, carry on: the Account is already made
  try {
    await sendEmailVerification(credential.user)
  } catch (error) {
    // carry on silently
  }
  return ''
}

// Saves the changes made on the Profile edit form. Only the details a person may change are
// saved: never the role or the email. Returns '' when it worked, or a sentence saying why not.
export async function updateAccount(accountId, form) {
  const changes = {
    name: form.name.trim(),
    area: form.area.trim(),
    phone: form.phone.trim(),
  }
  // a Family has no registration number
  if (form.role !== 'Family') {
    changes.registrationNumber = form.registrationNumber.trim()
    changes.registrationType = form.registrationType
    // the pin is kept as it is when the form has none (an older Account that has not added one yet)
    if (hasPin(form)) {
      changes.lat = form.lat
      changes.lng = form.lng
    }
  }
  if (form.role === 'Food Partner') {
    changes.foodPartnerType = form.foodPartnerType
    changes.unit = form.unit.trim()
    changes.street = form.street.trim()
    changes.postcode = form.postcode.trim()
    changes.state = form.state.trim()
    changes.country = form.country.trim()
  }
  try {
    await updateDoc(doc(db, 'accounts', accountId), changes)
    return ''
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
}

// ---- Outlets ----

// The details saved for an outlet: the form's boxes trimmed. The state and country are always the same as the main address.
function makeOutletDetails(form) {
  return {
    lat: form.lat,
    lng: form.lng,
    name: form.name.trim(),
    unit: form.unit.trim(),
    street: form.street.trim(),
    area: form.area.trim(),
    postcode: form.postcode.trim(),
    state: 'Penang',
    country: 'Malaysia',
  }
}

// Adds an extra outlet to a Food Partner's Account. Returns '' when it worked, or a sentence saying why not.
// The Account is read again inside the transaction, so two quick changes never overwrite each other.
export async function addOutlet(foodPartnerId, form) {
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', foodPartnerId)
    if (!account || account.role !== 'Food Partner') {
      return 'Only Food Partners can have outlets.'
    }
    const outlets = account.outlets || []
    const message = checkOutlet(form, outlets) || checkPin(form)
    if (message !== '') {
      return message
    }
    const outlet = { id: 'O' + Date.now(), ...makeOutletDetails(form) }
    transaction.update(doc(db, 'accounts', foodPartnerId), { outlets: [...outlets, outlet] })
    return ''
  })
}

// Changes the details of one extra outlet. Returns '' when it worked, or a sentence saying why not.
export async function updateOutlet(foodPartnerId, outletId, form) {
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', foodPartnerId)
    if (!account) {
      return 'Could not find your Account.'
    }
    const outlets = account.outlets || []
    if (!outlets.some((outlet) => outlet.id === outletId)) {
      return 'This outlet no longer exists.'
    }
    const message = checkOutlet(form, outlets.filter((outlet) => outlet.id !== outletId)) || checkPin(form)
    if (message !== '') {
      return message
    }
    const changed = outlets.map((outlet) => {
      if (outlet.id === outletId) {
        // keep the other saved fields, such as the van hours
        return { ...outlet, ...makeOutletDetails(form) }
      }
      return outlet
    })
    transaction.update(doc(db, 'accounts', foodPartnerId), { outlets: changed })
    return ''
  })
}

// Saves the van hours of one outlet: form is { on, windows }, windows being the start hours of the picked van windows.
// The main outlet (MAIN_OUTLET_ID) keeps them on the
// Account itself, an extra outlet keeps them on its own entry in the Account's outlets.
// Returns '' when it worked, or a sentence saying why not.
export async function setVanHours(foodPartnerId, outletId, form) {
  const message = checkVanHours(form)
  if (message !== '') {
    return message
  }
  const vanHours = { on: form.on, windows: form.windows }
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', foodPartnerId)
    if (!account || account.role !== 'Food Partner') {
      return 'Could not find your Account.'
    }
    if (outletId === MAIN_OUTLET_ID) {
      transaction.update(doc(db, 'accounts', foodPartnerId), { vanHours: vanHours })
      return ''
    }
    const outlets = account.outlets || []
    if (!outlets.some((outlet) => outlet.id === outletId)) {
      return 'This outlet no longer exists.'
    }
    const changed = outlets.map((outlet) => {
      if (outlet.id === outletId) {
        return { ...outlet, vanHours: vanHours }
      }
      return outlet
    })
    transaction.update(doc(db, 'accounts', foodPartnerId), { outlets: changed })
    return ''
  })
}

// Removes one extra outlet. It is refused while one of its listings is still open.
// listings and claims are the lists the page already has (a transaction cannot search a collection).
// Returns '' when it worked, or a sentence saying why not.
export async function removeOutlet(foodPartnerId, outletId, listings, claims) {
  const myListings = listings.filter((listing) => listing.foodPartnerId === foodPartnerId)
  if (!canRemoveOutlet(outletId, myListings, claims)) {
    return 'This outlet still has an open listing, so it cannot be removed yet.'
  }
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', foodPartnerId)
    if (!account) {
      return 'Could not find your Account.'
    }
    const outlets = (account.outlets || []).filter((outlet) => outlet.id !== outletId)
    transaction.update(doc(db, 'accounts', foodPartnerId), { outlets: outlets })
    return ''
  })
}

// Emails a link for choosing a new password. Returns '' when it worked, or a sentence saying why not.
// When no Account has that email, it also returns '', so nobody can use this to find out who has one.
export async function sendPasswordReset(email) {
  try {
    await sendPasswordResetEmail(auth, email)
    return ''
  } catch (error) {
    if (error.code === 'auth/user-not-found') {
      return ''
    }
    if (error.code === 'auth/invalid-email') {
      return 'Please type a valid email address.'
    }
    return 'Could not send the email. Check your connection and try again.'
  }
}

// ---- Login ----

export function login(email, password) {
  return signInWithEmailAndPassword(auth, email, password)
}

export function logout() {
  return signOut(auth)
}

// Firebase stops a watch with an error when the user logs out, so the error is ignored
function ignoreError() {}

// Calls onChange with the logged-in Account (its id is the login id), or null when nobody is logged in.
// If someone is logged in but their Account has no details saved yet (for example during Register,
// or a demo account before its first reset), it gives { id: ..., missing: true } instead.
// It is called once at the start and again every time someone logs in or out, and also every time
// the Account's own details change, so a Profile edit shows at once.
// Returns a function that stops the watching.
export function watchLogin(onChange) {
  // stops watching the previous user's Account document (null when there is none)
  let stopAccount = null

  const stopLogin = onAuthStateChanged(auth, (user) => {
    if (stopAccount) {
      stopAccount()
      stopAccount = null
    }
    if (!user) {
      onChange(null)
      return
    }
    stopAccount = onSnapshot(
      doc(db, 'accounts', user.uid),
      (snapshot) => {
        if (snapshot.exists()) {
          onChange({ ...snapshot.data(), id: snapshot.id })
        } else {
          onChange({ id: user.uid, missing: true })
        }
      },
      ignoreError
    )
  })

  return () => {
    stopLogin()
    if (stopAccount) {
      stopAccount()
    }
  }
}

// ---- Listings, claims and settings ----

// Turns the documents from Firestore into a plain list, with each document's id added
function toList(snapshot) {
  return snapshot.docs.map((document) => ({ ...document.data(), id: document.id }))
}

// Calls onChange with { listings, claims, settings, accounts, familyCodes, handovers, reports, vanWaitlist, foodRequests, vans, products, barcodeChecks } once all twelve are loaded, and again
// every time anyone changes them, so every open screen stays up to date.
// settings has one record per Food Partner (the record's id is the Food Partner's id).
// Returns a function that stops the watching.
export function watchData(onChange) {
  let listings = null
  let claims = null
  let settings = null
  let accounts = null
  let familyCodes = null
  let handovers = null
  let reports = null
  let vanWaitlist = null
  let foodRequests = null
  let vans = null
  let products = null
  let barcodeChecks = null

  function update() {
    if (listings && claims && settings && accounts && familyCodes && handovers && reports && vanWaitlist && foodRequests && vans && products && barcodeChecks) {
      onChange({
        listings: listings,
        claims: claims,
        settings: settings,
        accounts: accounts,
        familyCodes: familyCodes,
        handovers: handovers,
        reports: reports,
        vanWaitlist: vanWaitlist,
        foodRequests: foodRequests,
        vans: vans,
        products: products,
        barcodeChecks: barcodeChecks,
      })
    }
  }

  const stopAccounts = onSnapshot(
    collection(db, 'accounts'),
    (snapshot) => {
      accounts = toList(snapshot)
      // getAccount answers from this copy
      latestAccounts = accounts
      update()
    },
    ignoreError
  )
  const stopListings = onSnapshot(
    collection(db, 'listings'),
    (snapshot) => {
      listings = toList(snapshot)
      latestListings = listings
      update()
    },
    ignoreError
  )
  const stopClaims = onSnapshot(
    collection(db, 'claims'),
    (snapshot) => {
      claims = toList(snapshot)
      latestClaims = claims
      update()
    },
    ignoreError
  )
  const stopSettings = onSnapshot(
    collection(db, 'settings'),
    (snapshot) => {
      settings = toList(snapshot)
      update()
    },
    ignoreError
  )

  const stopFamilyCodes = onSnapshot(
    collection(db, 'familyCodes'),
    (snapshot) => {
      familyCodes = toList(snapshot)
      update()
    },
    ignoreError
  )

  // the id of a Handover record is the id of its Claim.
  // If the records cannot be read (for example the security rules for them are not deployed yet),
  // carry on with none, so the rest of the app still loads instead of waiting for ever.
  const stopHandovers = onSnapshot(
    collection(db, 'handovers'),
    (snapshot) => {
      handovers = toList(snapshot)
      update()
    },
    () => {
      handovers = []
      update()
    }
  )

  // the id of a Problem report is the id of its Claim and the role of the one who reported.
  // Like the Handover records, it carries on with none if the records cannot be read.
  const stopReports = onSnapshot(
    collection(db, 'reports'),
    (snapshot) => {
      reports = toList(snapshot)
      update()
    },
    () => {
      reports = []
      update()
    }
  )

  // the van waitlist entries and the food requests: like the Handover records, they carry on with none if they cannot be read
  const stopVanWaitlist = onSnapshot(
    collection(db, 'vanWaitlist'),
    (snapshot) => {
      vanWaitlist = toList(snapshot)
      update()
    },
    () => {
      vanWaitlist = []
      update()
    }
  )
  const stopFoodRequests = onSnapshot(
    collection(db, 'foodRequests'),
    (snapshot) => {
      foodRequests = toList(snapshot)
      update()
    },
    () => {
      foodRequests = []
      update()
    }
  )

  // the vans, sorted by number. Like the lists above, it carries on with none if they cannot be read.
  const stopVans = onSnapshot(
    collection(db, 'vans'),
    (snapshot) => {
      vans = toList(snapshot).sort((a, b) => a.number - b.number)
      latestVans = vans
      update()
    },
    () => {
      vans = []
      latestVans = vans
      update()
    }
  )

  // MealHub's own product list (the id is the barcode) and the barcode checks (the id is the barcode too).
  // Like the lists above, they carry on with none if they cannot be read.
  const stopProducts = onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      products = toList(snapshot)
      latestProducts = products
      update()
    },
    () => {
      products = []
      latestProducts = products
      update()
    }
  )
  const stopBarcodeChecks = onSnapshot(
    collection(db, 'barcodeChecks'),
    (snapshot) => {
      barcodeChecks = toList(snapshot)
      update()
    },
    () => {
      barcodeChecks = []
      update()
    }
  )

  return () => {
    stopProducts()
    stopBarcodeChecks()
    stopVans()
    stopVanWaitlist()
    stopFoodRequests()
    stopAccounts()
    stopListings()
    stopClaims()
    stopSettings()
    stopFamilyCodes()
    stopHandovers()
    stopReports()
  }
}

// Looks up one barcode in Open Food Facts (not Firebase, but it is data from outside, so it lives here).
// Returns { status: 'found', product }, { status: 'not found' } or { status: 'offline' }.
export async function lookupBarcode(code) {
  try {
    const response = await fetch(getBarcodeLookupUrl(code))
    // a barcode that is not in the database comes back as a 404, or as status 0
    if (response.status === 404) {
      return { status: 'not found' }
    }
    const answer = await response.json()
    if (answer.status !== 1) {
      return { status: 'not found' }
    }
    return { status: 'found', product: answer.product }
  } catch (error) {
    return { status: 'offline' }
  }
}

// Saves a new listing. A Food Partner that is Suspended or Rejected cannot post (a Waiting one can).
// Returns '' when it worked, or a sentence saying why not.
export async function addListing(foodPartnerId, form) {
  const foodPartner = getAccount(foodPartnerId)
  if (!canPostListing(foodPartner)) {
    return getVerificationMessage(foodPartner) || 'Only Food Partners can post listings.'
  }
  // the outlet the food is posted from; an unknown or missing outletId means the main outlet
  const outlets = getOutlets(foodPartner)
  const outlet = outlets.find((entry) => entry.id === form.outletId) || outlets[0]
  const listingData = {
    foodPartnerId: foodPartnerId,
    // the outlet's id, and its name as it was now, so the analytics still read right if the outlet is later renamed or removed
    outletId: outlet.id,
    outletName: outlet.name,
    itemName: form.itemName,
    foodCategory: form.foodCategory,
    quantity: form.quantity,
    estimatedWeightKg: form.estimatedWeightKg,
    expiryDate: form.expiryDate,
    halal: form.halal,
    allergens: form.allergens,
    pickupBy: form.pickupBy,
    // a data URL (the Food Partner's own photo) or a web address (the product image), or '' for none
    photo: form.photo,
    // 'Food Partner', 'Open Food Facts' or ''
    photoSource: form.photoSource,
    barcode: form.barcode,
    ingredients: form.ingredients,
    // 'Matched', 'Mismatch confirmed', 'Unreadable' or 'Not checked'
    dateCheck: form.dateCheck,
    // the date the label photo seemed to say ("2026-11-20"), or '' when there was none; the Admin compares it with the typed date
    labelDate: form.labelDate || '',
    // a small photo of the label, only for a flagged listing (the date did not match and the Food Partner confirmed); '' otherwise
    labelPhoto: form.labelPhoto || '',
    // the id of the listing's current Claim; '' while it has never been claimed
    claimId: '',
    createdAt: new Date().toISOString(),
  }
  const listingRef = await addDoc(collection(db, 'listings'), listingData)
  // the top 3 claimants for this food are told about it
  notifyTopMatches({ ...listingData, id: listingRef.id })
  // a barcode MealHub does not know yet is sent to the Admin to check; this never stops the listing, which is already saved
  await sendBarcodeCheck(foodPartnerId, listingRef.id, form)
  return ''
}

// After a listing is posted: when its barcode was not found (or had no ingredients or allergens) in Open Food Facts, creates
// the barcode check for the Admin, or adds the listing to the check that is still To check (see getBarcodeCheckAction).
// form.offStatus is how complete the Open Food Facts answer was for form.barcode; form.allergensTyped is what the Food Partner typed.
// The check's id is the barcode, so the same barcode joins one check. Any problem is ignored.
async function sendBarcodeCheck(foodPartnerId, listingId, form) {
  const barcode = (form.barcode || '').trim()
  // a quick look first, so most listings (no barcode) cost no read at all
  if (getBarcodeCheckAction(null, latestProducts, barcode, form.offStatus || '') === 'none') {
    return
  }
  try {
    await runTransaction(db, async (transaction) => {
      const existing = await readDoc(transaction, 'barcodeChecks', barcode)
      const action = getBarcodeCheckAction(existing, latestProducts, barcode, form.offStatus)
      const now = new Date().toISOString()
      if (action === 'create') {
        transaction.set(doc(db, 'barcodeChecks', barcode), {
          barcode: barcode,
          itemName: form.itemName,
          foodCategory: form.foodCategory,
          ingredients: form.ingredients,
          allergens: form.allergensTyped || '',
          offStatus: form.offStatus,
          foodPartnerId: foodPartnerId,
          listingIds: [listingId],
          // the listing photo of the first listing
          photo: form.photo || '',
          createdAt: now,
          lastPostedAt: now,
          status: 'To check',
          decidedAt: '',
          decidedBy: '',
        })
      } else if (action === 'append') {
        transaction.update(doc(db, 'barcodeChecks', barcode), { listingIds: [...existing.listingIds, listingId], lastPostedAt: now })
      }
    })
  } catch (error) {
    // the listing is saved already, so a failed barcode check is not shown
  }
}

// The Admin decides a barcode check. form is { itemName, foodCategory, ingredients, allergens } as edited.
// 'Added' saves MealHub's product (the id is the barcode) and marks the check Added; 'Not added' only marks the check.
// Returns '' when it worked, or a sentence saying why not.
export async function decideBarcodeCheck(barcode, decision, form, adminId) {
  if (decision === 'Added') {
    const message = checkProductForm(form)
    if (message !== '') {
      return message
    }
  }
  return await runSafely(async (transaction) => {
    const check = await readDoc(transaction, 'barcodeChecks', barcode)
    if (!check) {
      return 'This barcode check no longer exists.'
    }
    if (check.status !== 'To check') {
      return 'This barcode check was already decided.'
    }
    const now = new Date().toISOString()
    const changes = { status: decision, decidedAt: now, decidedBy: adminId }
    if (decision === 'Added') {
      const details = {
        itemName: form.itemName.trim(),
        foodCategory: form.foodCategory,
        ingredients: form.ingredients.trim(),
        allergens: form.allergens.trim(),
      }
      transaction.set(doc(db, 'products', barcode), { barcode: barcode, ...details, addedAt: now, addedBy: adminId })
      // the check keeps what the Admin saved
      Object.assign(changes, details)
    }
    transaction.update(doc(db, 'barcodeChecks', barcode), changes)
    return ''
  })
}

// The Admin takes a product back out of MealHub's list: the product is deleted and its barcode check is To check again.
// Returns '' when it worked, or a sentence saying why not.
export async function removeProductFromMealHub(barcode) {
  return await runSafely(async (transaction) => {
    const check = await readDoc(transaction, 'barcodeChecks', barcode)
    if (!check) {
      return 'This barcode check no longer exists.'
    }
    transaction.delete(doc(db, 'products', barcode))
    transaction.update(doc(db, 'barcodeChecks', barcode), { status: 'To check', decidedAt: '', decidedBy: '' })
    return ''
  })
}

// The Admin fixes the details of a product that is already Added. The product in MealHub's list and the check both get the new details.
// Returns '' when it worked, or a sentence saying why not.
export async function updateMealHubProduct(barcode, form, adminId) {
  const message = checkProductForm(form)
  if (message !== '') {
    return message
  }
  return await runSafely(async (transaction) => {
    const check = await readDoc(transaction, 'barcodeChecks', barcode)
    if (!check) {
      return 'This barcode check no longer exists.'
    }
    if (check.status !== 'Added') {
      return "This barcode is no longer in MealHub's product list."
    }
    const now = new Date().toISOString()
    const details = {
      itemName: form.itemName.trim(),
      foodCategory: form.foodCategory,
      ingredients: form.ingredients.trim(),
      allergens: form.allergens.trim(),
    }
    transaction.set(doc(db, 'products', barcode), { barcode: barcode, ...details, addedAt: now, addedBy: adminId })
    transaction.update(doc(db, 'barcodeChecks', barcode), details)
    return ''
  })
}

// The Admin changes their mind about a Not added check: it is To check again.
// Returns '' when it worked, or a sentence saying why not.
export async function reopenBarcodeCheck(barcode) {
  return await runSafely(async (transaction) => {
    const check = await readDoc(transaction, 'barcodeChecks', barcode)
    if (!check) {
      return 'This barcode check no longer exists.'
    }
    if (check.status !== 'Not added') {
      return 'This barcode check was already changed.'
    }
    transaction.update(doc(db, 'barcodeChecks', barcode), { status: 'To check', decidedAt: '', decidedBy: '' })
    return ''
  })
}

// Reads one document inside a transaction. Returns it with its id added, or null if it does not exist.
async function readDoc(transaction, collectionName, id) {
  const snapshot = await transaction.get(doc(db, collectionName, id))
  if (!snapshot.exists()) {
    return null
  }
  return { ...snapshot.data(), id: snapshot.id }
}

// Runs a transaction and returns its answer. If the save itself fails (for example
// the internet drops), it returns a sentence for the page to show instead of crashing.
async function runSafely(work) {
  try {
    return await runTransaction(db, work)
  } catch (error) {
    // the free Firebase plan allows a set number of saves a day, and starts again at midnight Pacific time (4 pm in Malaysia)
    if (error.code === 'resource-exhausted') {
      return 'The database has used up its free saves for today. Try again after 4 pm.'
    }
    return 'Could not save. Check your connection and try again.'
  }
}

// Makes a Claim for a Receiver or a Family. role is the claimant's role, which decides the Claim cap.
// pickup is { method: 'van', windowStart } when a Receiver asks for the BridgePlate van (windowStart is the ISO text of
// the window), and left out for a self-pickup. A van Claim is never Approved straight away, even for a Trusted Receiver,
// because the Food Partner pays the van fee.
// Returns '' when it worked, or a sentence saying why it did not.
// A transaction is used so that two claimants cannot claim the same listing:
// if someone else changes the listing while this runs, Firebase runs it again.
// A transaction cannot search a collection, so the Receiver's other Claims (for the Claim cap
// and the "rejected before" check) come from the claims and listings lists the page already has.
// The listing and its current Claim are read again inside the transaction, so those are never out of date.
export async function addClaim(listingId, receiverId, role, claims, listings, pickup) {
  const claimRef = doc(collection(db, 'claims'))
  // what the Food Partner is told about the new Claim (set when the Claim is saved)
  let told = null

  const reason = await runSafely(async (transaction) => {
    // the claimant's Account is read again, so a Suspension or Verification made a moment ago counts
    const claimant = await readDoc(transaction, 'accounts', receiverId)
    if (!claimant || !canClaim(claimant)) {
      if (claimant && getVerificationMessage(claimant) !== '') {
        return getVerificationMessage(claimant)
      }
      return 'Only Receivers and Families can claim.'
    }
    const listing = await readDoc(transaction, 'listings', listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    let currentClaim = null
    if (listing.claimId) {
      currentClaim = await readDoc(transaction, 'claims', listing.claimId)
    }
    const settings = await readDoc(transaction, 'settings', listing.foodPartnerId)

    // put the freshly read listing and Claim into the page's lists
    const freshListings = listings.filter((entry) => entry.id !== listing.id).concat(listing)
    let freshClaims = claims
    if (currentClaim) {
      freshClaims = claims.filter((entry) => entry.id !== currentClaim.id).concat(currentClaim)
    }

    const reason = getClaimBlockReason(listing, receiverId, freshClaims, freshListings, getClaimCap(role))
    if (reason !== '') {
      return reason
    }

    // a van Claim: the van must still be possible, the window still offered and a place still free for this Receiver.
    // The places are counted from the page's list of Claims, like the Claim cap.
    const wantsVan = Boolean(pickup) && pickup.method === 'van'
    if (wantsVan) {
      const foodPartner = await readDoc(transaction, 'accounts', listing.foodPartnerId)
      const vanMessage = checkVanRequest(claimant, listing, foodPartner, pickup.windowStart, freshClaims, freshListings, new Date(), latestVans)
      if (vanMessage !== '') {
        return vanMessage
      }
    }

    // a trusted Receiver's Claim is Approved straight away (not a van Claim)
    const now = new Date().toISOString()
    const trusted = isTrustedReceiver(settings, receiverId) && !wantsVan
    const claimData = {
      listingId: listingId,
      // the claimant's Account id: the field is called receiverId even when the claimant is a Family
      receiverId: receiverId,
      status: trusted ? 'Approved' : 'Pending approval',
      createdAt: now,
      decidedAt: trusted ? now : '',
      pickupMethod: 'self',
    }
    if (wantsVan) {
      claimData.pickupMethod = 'van'
      claimData.vanWindowStart = pickup.windowStart
      // the Admin gives the van later, and the pickup code is made then
      claimData.vanNumber = null
      claimData.vanPickupCode = ''
      claimData.vanPickedUpAt = ''
    }
    transaction.set(claimRef, claimData)
    transaction.update(doc(db, 'listings', listingId), { claimId: claimRef.id })
    let vanText = ''
    if (wantsVan) {
      vanText = getVanWindowLabel(pickup.windowStart)
    }
    const reliability = getReliabilityPercent(getReliabilityCounts(receiverId, freshClaims))
    told = { toId: listing.foodPartnerId, notice: getNewClaimNotice(listing, claimant.name, vanText, reliability) }
    return ''
  })
  if (reason === '' && told !== null) {
    sendNotice(told.toId, told.notice)
  }
  return reason
}

// The Food Partner approves a Claim. When alsoTrust is true, the Receiver is also added
// to the Food Partner's trusted list. Returns '' when it worked, or a sentence saying why not.
export async function approveClaim(claimId, alsoTrust) {
  let approved = null
  const reason = await runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    const settings = await readDoc(transaction, 'settings', listing.foodPartnerId)

    // listing.claimId !== claimId: the listing has moved on to a newer Claim, so this one is old
    if (listing.claimId !== claimId || !canDecideClaim(claim, listing)) {
      return 'This Claim can no longer be approved. It may have Timed out or been cancelled.'
    }

    transaction.update(doc(db, 'claims', claimId), { status: 'Approved', decidedAt: new Date().toISOString() })
    if (alsoTrust && !isTrustedReceiver(settings, claim.receiverId)) {
      let trustedIds = []
      if (settings && settings.trustedReceiverIds) {
        trustedIds = settings.trustedReceiverIds
      }
      transaction.set(doc(db, 'settings', listing.foodPartnerId), {
        trustedReceiverIds: trustedIds.concat(claim.receiverId),
      })
    }
    approved = { claim: claim, listing: listing }
    return ''
  })
  if (reason === '' && approved !== null) {
    const { claim, listing } = approved
    const foodPartnerName = getAccount(listing.foodPartnerId).name
    sendNotice(claim.receiverId, getApprovedNotice(listing, foodPartnerName, claim.id, isVanClaim(claim)))
    // an Approved van Claim needs the Admin to give it a van
    if (isVanClaim(claim)) {
      notifyAdmins(getVanNeededNotice(listing, claim, getAccount(claim.receiverId).name))
    }
  }
  return reason
}

// The Food Partner rejects a Claim. Returns '' when it worked, or a sentence saying why not.
export async function rejectClaim(claimId) {
  let rejected = null
  const reason = await runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }

    if (listing.claimId !== claimId || !canDecideClaim(claim, listing)) {
      return 'This Claim can no longer be rejected. It may have Timed out or been cancelled.'
    }

    transaction.update(doc(db, 'claims', claimId), { status: 'Rejected', decidedAt: new Date().toISOString() })
    rejected = { claim: claim, listing: listing }
    return ''
  })
  if (reason === '' && rejected !== null) {
    const foodPartnerName = getAccount(rejected.listing.foodPartnerId).name
    sendNotice(rejected.claim.receiverId, getRejectedNotice(rejected.listing, foodPartnerName))
    // a rejected van Claim frees a place in its window
    if (isVanClaim(rejected.claim)) {
      promoteVanWaitlist(rejected.claim.vanWindowStart)
    }
  }
  return reason
}

// The claimant (Receiver or Family) or the listing's Food Partner cancels a Claim.
// accountId is the Account that cancels. reason and note come from the cancel box:
// a Claim that is Pending approval needs no reason. Saves who cancelled and why.
// Returns '' when it worked, or a sentence saying why not.
export async function cancelClaim(claimId, accountId, reason, note) {
  // set when the Food Partner cancels, so the claimant can be told (a claimant who cancels its own Claim is not told)
  let told = null
  // the window of a van Claim that was cancelled, whose place is free again ('' for a self-pickup)
  let freedWindow = ''
  const result = await runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }

    const isClaimant = claim.receiverId === accountId
    const isFoodPartner = listing.foodPartnerId === accountId
    if (!isClaimant && !isFoodPartner) {
      return 'Only the Receiver or the Food Partner of this Claim can cancel it.'
    }

    let allowed = canFoodPartnerCancel(claim, listing)
    let role = 'Food Partner'
    if (isClaimant) {
      allowed = canClaimantCancel(claim, listing)
      role = 'Receiver'
    }
    if (!allowed) {
      return 'This Claim can no longer be cancelled. Please contact the other side.'
    }

    // a Claim that is Pending approval is cancelled with one tap and has no reason
    let savedReason = ''
    let savedNote = ''
    if (!isClaimant || getClaimStatus(claim, listing) === 'Approved') {
      const reasonMessage = checkCancelReason(role, reason, note, listing, claim)
      if (reasonMessage !== '') {
        return reasonMessage
      }
      savedReason = reason
      if (reason === 'Other') {
        savedNote = note.trim()
      }
    }

    transaction.update(doc(db, 'claims', claimId), {
      status: 'Cancelled',
      decidedAt: new Date().toISOString(),
      cancelledById: accountId,
      cancelReason: savedReason,
      cancelNote: savedNote,
    })
    if (!isClaimant) {
      const reasonText = getReasonText({ cancelReason: savedReason, cancelNote: savedNote })
      told = { toId: claim.receiverId, listing: listing, reasonText: reasonText }
    }
    if (isVanClaim(claim)) {
      freedWindow = claim.vanWindowStart
    }
    return ''
  })
  if (result === '' && told !== null) {
    const foodPartnerName = getAccount(accountId).name
    sendNotice(told.toId, getCancelledNotice(told.listing, foodPartnerName, told.reasonText))
  }
  if (result === '' && freedWindow !== '') {
    promoteVanWaitlist(freedWindow)
  }
  return result
}

// ---- Handover ----

// A random whole number from the browser's random numbers, so Handover codes are hard to guess.
// (The 31 characters do not divide evenly into these numbers, but the difference is far too small to matter.)
function getRandomNumber() {
  return crypto.getRandomValues(new Uint32Array(1))[0]
}

// The Receiver or Family saves the inspection of the food on its Approved Claim.
// The Handover code is made the first time and stays the same when the inspection is saved again.
// inspection is { packagingIntact, withinExpiry, looksNormal, note }.
// Returns '' when it worked, or a sentence saying why not.
export async function saveInspection(claimId, accountId, inspection) {
  return runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    if (claim.receiverId !== accountId) {
      return 'Only the Receiver of this Claim can save its inspection.'
    }
    if (!canHandOver(claim, listing)) {
      return 'This Claim can no longer be handed over. It may have been cancelled or the food may be past its expiry date.'
    }
    const message = checkInspection(inspection)
    if (message !== '') {
      return message
    }

    let handoverCode = claim.handoverCode
    if (!handoverCode) {
      handoverCode = makeHandoverCode(getRandomNumber)
    }
    transaction.update(doc(db, 'claims', claimId), {
      handoverCode: handoverCode,
      inspection: {
        packagingIntact: inspection.packagingIntact,
        withinExpiry: inspection.withinExpiry,
        looksNormal: inspection.looksNormal,
        note: inspection.note.trim(),
      },
    })
    return ''
  })
}

// The Food Partner confirms a Handover after a scan or a typed code. In one transaction it checks
// again that the Claim is still Approved, belongs to this Food Partner and matches the code, then
// marks the Claim Handed over and saves the Handover record. The record's id is the Claim's id,
// so it can only be saved once. The record keeps copies of the details, so later changes
// to the listing or the Accounts do not alter it.
// latePickup is the Food Partner's "Picked up late" tick. It is saved as false when the pickup-by time has not passed.
// Returns '' when it worked, or a sentence saying why not.
export async function confirmHandover(claimId, foodPartnerId, code, latePickup) {
  return runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    const found = findHandoverClaim(code, foodPartnerId, [claim], [listing])
    if (found.claim === null) {
      return found.message
    }

    const isLatePickup = latePickup === true && canMarkLatePickup(listing)
    saveHandover(transaction, claim, listing, isLatePickup, {})
    return ''
  })
}

// Marks a Claim Handed over and saves its Handover record. Shared by confirmHandover (the Food Partner's scan)
// and confirmVanDropoff (the van driver's scan). extra holds the fields only a van Handover has.
function saveHandover(transaction, claim, listing, isLatePickup, extra) {
  const handedOverAt = new Date().toISOString()
  const receiver = getAccount(claim.receiverId)
  const foodPartnerId = listing.foodPartnerId
  transaction.update(doc(db, 'claims', claim.id), { status: 'Handed over', handedOverAt: handedOverAt, latePickup: isLatePickup })
  transaction.set(doc(db, 'handovers', claim.id), {
    listingId: listing.id,
    itemName: listing.itemName,
    photo: listing.photo,
    // older listings do not have these fields, and the database does not accept a missing value
    photoSource: listing.photoSource || '',
    barcode: listing.barcode || '',
    ingredients: listing.ingredients || '',
    dateCheck: listing.dateCheck || 'Not checked',
    quantity: listing.quantity,
    estimatedWeightKg: listing.estimatedWeightKg || 0,
    foodCategory: listing.foodCategory,
    expiryDate: listing.expiryDate,
    foodPartnerId: foodPartnerId,
    foodPartnerName: getAccount(foodPartnerId).name,
    receiverId: claim.receiverId,
    receiverName: receiver.name,
    receiverRole: receiver.role,
    claimCreatedAt: claim.createdAt,
    approvedAt: getApprovedAt(claim),
    handedOverAt: handedOverAt,
    inspection: claim.inspection,
    inspectionResult: getInspectionResult(claim.inspection),
    latePickup: isLatePickup,
    ...extra,
  })
}

// ---- Vans ----

// The Admin gives an Approved van Claim to a van (a van number from the vans list), or moves it to another van until the food is picked up.
// The van must be Active (a van In repair gets no new Claims) and have room in that window: fewer than CLAIMS_PER_VAN Claims. The pickup code is made the first time a van is given.
// A transaction cannot search a collection, so the Claims of the same window are looked up first and then read again
// inside the transaction, so a Claim given to the van a moment ago still counts.
// Returns '' when it worked, or a sentence saying why not.
export async function assignVan(claimId, vanNumber) {
  if (!Number.isInteger(vanNumber) || vanNumber < 1) {
    return 'Please pick a van.'
  }
  let sameWindowIds = []
  try {
    const first = await getDoc(doc(db, 'claims', claimId))
    if (!first.exists()) {
      return 'This Claim no longer exists.'
    }
    const sameWindow = await getDocs(query(collection(db, 'claims'), where('vanWindowStart', '==', first.data().vanWindowStart)))
    sameWindowIds = sameWindow.docs.map((document) => document.id)
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }

  let assigned = null
  const result = await runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const sameWindowClaims = []
    for (const id of sameWindowIds) {
      const other = await readDoc(transaction, 'claims', id)
      if (other) {
        sameWindowClaims.push(other)
      }
    }
    // the van is read again here, so a van put In repair a moment ago is refused
    const van = await readDoc(transaction, 'vans', String(vanNumber))
    if (!van || van.status !== 'Active') {
      return 'Van ' + vanNumber + ' is not available. Please pick an Active van.'
    }
    if (!isVanClaim(claim) || claim.status !== 'Approved') {
      return 'Only an Approved van Claim can be given to a van.'
    }
    if (claim.vanPickedUpAt) {
      return 'The food is already with the van, so the van cannot be changed.'
    }
    if (getVanLoad(vanNumber, claim.vanWindowStart, sameWindowClaims, claimId) >= CLAIMS_PER_VAN) {
      return 'Van ' + vanNumber + ' is full in this window.'
    }
    // read here, before the first write, because a transaction must read everything first
    const listing = await readDoc(transaction, 'listings', claim.listingId)

    let vanPickupCode = claim.vanPickupCode
    if (!vanPickupCode) {
      vanPickupCode = makeHandoverCode(getRandomNumber)
    }
    transaction.update(doc(db, 'claims', claimId), {
      vanNumber: vanNumber,
      vanPickupCode: vanPickupCode,
      // the order the Claims were given to a van is the order of the stops on its run sheet
      vanAssignedAt: new Date().toISOString(),
    })
    assigned = { claim: { ...claim, vanNumber: vanNumber }, listing: listing }
    return ''
  })
  if (result === '' && assigned !== null && assigned.listing) {
    const { claim, listing } = assigned
    const driver = getVanDriver(vanNumber, latestAccounts)
    let driverName = ''
    if (driver) {
      driverName = driver.name
    }
    sendNotice(listing.foodPartnerId, getVanComingNotice(listing, claim, driverName))
    if (driver) {
      sendNotice(driver.id, getDriverStopNotice(listing, claim, getAccount(listing.foodPartnerId).name))
    }
  }
  return result
}

// Saves a van from the Admin's Vans page: a new one (isNew is true) or the changes to an existing one.
// form is { number, plate, vehicle, status, driverId } and driverId is '' for no driver. The van's doc id is its number as text.
// The driver is the Van Driver Account whose vanNumber is this van's number. In one transaction this van's driver is set,
// the van's old driver (if another person) loses the van, and a chosen driver who had another van leaves it
// (that van is then without a driver, because a van's driver is found from the driver's vanNumber).
// Returns '' when it worked, or a sentence saying why not.
export async function saveVan(form, isNew) {
  const message = checkVanForm(form, latestVans, isNew)
  if (message !== '') {
    return message
  }
  const number = form.number
  // the Van Drivers who have this van now: read again inside the transaction
  const oldDriverIds = latestAccounts.filter((account) => account.role === 'Van Driver' && account.vanNumber === number).map((account) => account.id)

  return await runSafely(async (transaction) => {
    const existing = await readDoc(transaction, 'vans', String(number))
    if (isNew && existing) {
      return 'Van ' + number + ' already exists. Close the panel and try again.'
    }
    if (!isNew && !existing) {
      return 'Van ' + number + ' no longer exists.'
    }
    let chosen = null
    if (form.driverId !== '') {
      chosen = await readDoc(transaction, 'accounts', form.driverId)
      if (!chosen || chosen.role !== 'Van Driver') {
        return 'Please pick a Van Driver.'
      }
    }
    const oldDrivers = []
    for (const id of oldDriverIds) {
      const old = await readDoc(transaction, 'accounts', id)
      if (old && old.vanNumber === number) {
        oldDrivers.push(old)
      }
    }

    // every read is done, so the writes can start
    transaction.set(doc(db, 'vans', String(number)), {
      number: number,
      plate: cleanPlate(form.plate),
      vehicle: form.vehicle.trim(),
      status: form.status,
    })
    oldDrivers.forEach((old) => {
      if (!chosen || old.id !== chosen.id) {
        transaction.update(doc(db, 'accounts', old.id), { vanNumber: null })
      }
    })
    if (chosen) {
      transaction.update(doc(db, 'accounts', chosen.id), { vanNumber: number })
    }
    return ''
  })
}

// Deletes a van from the Admin's Vans page and clears its driver's vanNumber, in one transaction.
// A van that still has Claims to deliver cannot be deleted (see countVanClaimsToDeliver); the Claims come from the latest lists.
// Returns '' when it worked, or a sentence saying why not.
export async function deleteVan(vanNumber) {
  if (countVanClaimsToDeliver(vanNumber, latestClaims, latestListings, new Date()) > 0) {
    return 'This van still has Claims to deliver.'
  }
  const driverIds = latestAccounts.filter((account) => account.role === 'Van Driver' && account.vanNumber === vanNumber).map((account) => account.id)

  return await runSafely(async (transaction) => {
    const drivers = []
    for (const id of driverIds) {
      const driver = await readDoc(transaction, 'accounts', id)
      if (driver && driver.vanNumber === vanNumber) {
        drivers.push(driver)
      }
    }
    transaction.delete(doc(db, 'vans', String(vanNumber)))
    drivers.forEach((driver) => {
      transaction.update(doc(db, 'accounts', driver.id), { vanNumber: null })
    })
    return ''
  })
}

// ---- The Admin's drivers (Vans page) ----

// The login part of Add driver works on a second connection to the same Firebase project. Making a login signs in as that
// person, so doing it on the main connection would log the Admin out. This one remembers nothing (in memory only).
// It is made the first time and used again after that.
function getDriverMakerAuth() {
  const existing = getApps().find((app) => app.name === 'driver-maker')
  if (existing) {
    return getAuth(getApp('driver-maker'))
  }
  const makerApp = initializeApp(firebaseConfig, 'driver-maker')
  return initializeAuth(makerApp, { persistence: inMemoryPersistence })
}

// A plain sentence for a problem when making a driver's login
function getDriverLoginMessage(error) {
  if (error.code === 'auth/email-already-in-use') {
    return 'An account with this email already exists.'
  }
  if (error.code === 'auth/invalid-email') {
    return 'Please type a valid email address.'
  }
  if (error.code === 'auth/weak-password') {
    return 'The password is too weak. Use 6 or more characters.'
  }
  return 'Could not create the login. Check your connection and try again.'
}

// Reads again, inside a transaction, the other Van Drivers who have this van (not exceptId), so the van can be taken from them.
// The ids come from the latest list of Accounts, and each one is read again in case it changed.
async function readOtherDriversOnVan(transaction, vanNumber, exceptId) {
  const ids = latestAccounts.filter((account) => account.role === 'Van Driver' && account.vanNumber === vanNumber && account.id !== exceptId).map((account) => account.id)
  const others = []
  for (const id of ids) {
    const other = await readDoc(transaction, 'accounts', id)
    if (other && other.vanNumber === vanNumber) {
      others.push(other)
    }
  }
  return others
}

// Makes a new Van Driver from the Admin's Vans page: the login (email and first password), then the Account's details.
// form is { name, email, phone, password, vanNumber } and vanNumber is a number, or '' for no van yet.
// The Admin stays logged in (the login is made on a second connection, see getDriverMakerAuth).
// One driver per van: a driver who had the chosen van loses it, in the same transaction that saves the new Account.
// Returns '' when it worked, or a sentence saying why not.
export async function addDriver(form) {
  const message = checkDriverForm(form, true)
  if (message !== '') {
    return message
  }
  const vanNumber = form.vanNumber === '' ? null : Number(form.vanNumber)
  if (vanNumber !== null && !latestVans.some((van) => van.number === vanNumber)) {
    return 'Van ' + vanNumber + ' no longer exists.'
  }

  const makerAuth = getDriverMakerAuth()
  let credential
  try {
    credential = await createUserWithEmailAndPassword(makerAuth, form.email.trim(), form.password)
  } catch (error) {
    return getDriverLoginMessage(error)
  }

  // The Account's document id is the login id, like every other Account. It is written as the Admin (the main connection).
  const reason = await runSafely(async (transaction) => {
    let others = []
    if (vanNumber !== null) {
      const van = await readDoc(transaction, 'vans', String(vanNumber))
      if (!van) {
        return 'Van ' + vanNumber + ' no longer exists.'
      }
      others = await readOtherDriversOnVan(transaction, vanNumber, credential.user.uid)
    }
    // every read is done, so the writes can start
    transaction.set(doc(db, 'accounts', credential.user.uid), {
      email: credential.user.email,
      name: form.name.trim(),
      role: 'Van Driver',
      vanNumber: vanNumber,
      verification: 'Verified',
      phone: form.phone.trim(),
      area: 'George Town',
      suspended: false,
      rejectReason: '',
      verificationDecidedAt: '',
      notificationSettings: { claims: true, matches: true, vans: true, admin: true },
      createdAt: new Date().toISOString(),
    })
    others.forEach((other) => {
      transaction.update(doc(db, 'accounts', other.id), { vanNumber: null })
    })
    return ''
  })

  if (reason !== '') {
    // Take the login away again, otherwise the email would be used up by an Account with no details
    try {
      await deleteUser(credential.user)
    } catch (deleteError) {
      // nothing more can be done
    }
  }
  // the second connection never stays logged in
  try {
    await signOut(makerAuth)
  } catch (signOutError) {
    // nothing more can be done
  }
  return reason
}

// Saves the changes to a Van Driver from the Admin's Vans page: the name, phone and van (the email and password stay).
// form is { name, phone, vanNumber } and vanNumber is a number, or '' for no van yet.
// One driver per van: a driver who had the chosen van loses it, in the same transaction.
// Returns '' when it worked, or a sentence saying why not.
export async function updateDriver(driverId, form) {
  const message = checkDriverForm({ name: form.name, email: '', phone: form.phone, password: '' }, false)
  if (message !== '') {
    return message
  }
  const vanNumber = form.vanNumber === '' ? null : Number(form.vanNumber)

  return await runSafely(async (transaction) => {
    const driver = await readDoc(transaction, 'accounts', driverId)
    if (!driver || driver.role !== 'Van Driver') {
      return 'This driver no longer exists.'
    }
    let others = []
    if (vanNumber !== null) {
      const van = await readDoc(transaction, 'vans', String(vanNumber))
      if (!van) {
        return 'Van ' + vanNumber + ' no longer exists.'
      }
      others = await readOtherDriversOnVan(transaction, vanNumber, driverId)
    }
    // every read is done, so the writes can start
    transaction.update(doc(db, 'accounts', driverId), { name: form.name.trim(), phone: form.phone.trim(), vanNumber: vanNumber })
    others.forEach((other) => {
      transaction.update(doc(db, 'accounts', other.id), { vanNumber: null })
    })
    return ''
  })
}

// The Van Driver says the Receiver was not there at the drop-off. The Claim is Cancelled with the Cancel reason
// "Receiver not there" (by the driver), which counts as a No-show on the Receiver's Reliability score.
// It checks again that the Claim is an Approved van Claim of this driver's van and that the van has the food.
// The Receiver and the Admins are told. Returns '' when it worked, or a sentence saying why not.
export async function markReceiverNotThere(claimId, driverId) {
  let marked = null
  const result = await runSafely(async (transaction) => {
    const driver = await readDoc(transaction, 'accounts', driverId)
    if (!driver || driver.role !== 'Van Driver') {
      return 'Only a Van Driver can do this.'
    }
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    if (!canMarkNotThere(claim, listing, driver.vanNumber)) {
      return 'This stop can no longer be marked. It may already be delivered or cancelled.'
    }
    transaction.update(doc(db, 'claims', claimId), {
      status: 'Cancelled',
      decidedAt: new Date().toISOString(),
      cancelledById: driverId,
      cancelReason: NOT_THERE_REASON,
      cancelNote: '',
    })
    marked = { claim: claim, listing: listing, driverName: driver.name }
    return ''
  })
  if (result === '' && marked !== null) {
    const { claim, listing, driverName } = marked
    sendNotice(claim.receiverId, getNotThereNotice(listing, driverName))
    notifyAdmins(getNotThereAdminNotice(listing, claim, getAccount(claim.receiverId).name, driverName))
    promoteVanWaitlist(claim.vanWindowStart)
  }
  return result
}

// ---- The van waitlist ----

// A Receiver joins the waitlist of a full van window for one listing. The id of the entry is made from the Receiver,
// the listing and the window, so the same Receiver cannot join twice. claims, listings and waitlist are the lists the page has.
// Returns '' when it worked, or a sentence saying why not.
export async function joinVanWaitlist(listingId, receiverId, windowStart, claims, listings, waitlist) {
  try {
    const receiverSnapshot = await getDoc(doc(db, 'accounts', receiverId))
    const listingSnapshot = await getDoc(doc(db, 'listings', listingId))
    if (!receiverSnapshot.exists() || !listingSnapshot.exists()) {
      return 'This listing no longer exists.'
    }
    const receiver = { ...receiverSnapshot.data(), id: receiverSnapshot.id }
    const listing = { ...listingSnapshot.data(), id: listingSnapshot.id }
    if (!canClaim(receiver)) {
      return getVerificationMessage(receiver) || 'Only Receivers can join a waitlist.'
    }
    const foodPartnerSnapshot = await getDoc(doc(db, 'accounts', listing.foodPartnerId))
    let foodPartner = null
    if (foodPartnerSnapshot.exists()) {
      foodPartner = { ...foodPartnerSnapshot.data(), id: foodPartnerSnapshot.id }
    }
    const freshListings = listings.filter((entry) => entry.id !== listing.id).concat(listing)
    const message = checkWaitlistJoin(receiver, listing, foodPartner, windowStart, claims, freshListings, waitlist, new Date(), latestVans)
    if (message !== '') {
      return message
    }
    const id = receiverId + '_' + listingId + '_' + new Date(windowStart).getTime()
    await setDoc(doc(db, 'vanWaitlist', id), {
      listingId: listingId,
      receiverId: receiverId,
      windowStart: windowStart,
      createdAt: new Date().toISOString(),
    })
    return ''
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
}

// A Receiver leaves a waitlist (entryId is the id of its entry). Returns '' when it worked, or a sentence saying why not.
export async function leaveVanWaitlist(entryId) {
  try {
    await deleteDoc(doc(db, 'vanWaitlist', entryId))
    return ''
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
}

// Reads the lists that waitlist promotion needs, fresh from the database (the pages' lists can be a moment old).
async function readWaitlistData() {
  const [claimsSnapshot, listingsSnapshot, waitlistSnapshot] = await Promise.all([
    getDocs(collection(db, 'claims')),
    getDocs(collection(db, 'listings')),
    getDocs(collection(db, 'vanWaitlist')),
  ])
  return { claims: toList(claimsSnapshot), listings: toList(listingsSnapshot), waitlist: toList(waitlistSnapshot) }
}

// Fills the free places of one van window from its waitlist (windowStart is the ISO text of the window).
// While the window has a free place, the first valid waitlist entry is turned into a normal van Claim (Pending approval,
// so the Food Partner approves it as usual) and its Receiver is told. Entries that are no longer valid are deleted
// (the listing is gone or claimed, the Receiver cannot claim any more, or the window has ended).
// It runs after a van Claim is cancelled or rejected, and when the Admin opens Van requests. It never fails the caller.
export async function promoteVanWaitlist(windowStart) {
  try {
    const accountsSnapshot = await getDocs(collection(db, 'accounts'))
    const accounts = toList(accountsSnapshot)
    const vans = toList(await getDocs(collection(db, 'vans')))
    // each round turns one entry into a Claim, so a window can never fill more than its places
    for (let round = 0; round < 20; round++) {
      const fresh = await readWaitlistData()
      const pick = pickWaitlistPromotion(windowStart, fresh.waitlist, fresh.claims, fresh.listings, accounts, new Date(), vans)
      for (const id of pick.drop) {
        await deleteDoc(doc(db, 'vanWaitlist', id))
      }
      if (pick.promote === null) {
        return
      }
      const entry = pick.promote
      const receiver = accounts.find((account) => account.id === entry.receiverId)
      const reason = await addClaim(entry.listingId, entry.receiverId, receiver.role, fresh.claims, fresh.listings, {
        method: 'van',
        windowStart: windowStart,
      })
      // the connection dropped: leave the entry for next time
      if (reason.startsWith('Could not save')) {
        return
      }
      await deleteDoc(doc(db, 'vanWaitlist', entry.id))
      if (reason === '') {
        const listing = fresh.listings.find((item) => item.id === entry.listingId)
        sendNotice(entry.receiverId, getVanPlaceOpenedNotice(listing, { vanWindowStart: windowStart }))
      }
    }
  } catch (error) {
    // ignored on purpose: the waitlist is tried again the next time a place frees up
  }
}

// Fills the places of every window that has waitlist entries. The Admin's Van requests page runs it when it opens,
// to catch Claims that Timed out (a Timed out Claim is never saved, so nothing else notices that its place is free).
export async function promoteAllVanWaitlists() {
  try {
    const snapshot = await getDocs(collection(db, 'vanWaitlist'))
    const windows = []
    toList(snapshot).forEach((entry) => {
      if (!windows.includes(entry.windowStart)) {
        windows.push(entry.windowStart)
      }
    })
    for (const windowStart of windows) {
      await promoteVanWaitlist(windowStart)
    }
  } catch (error) {
    // ignored on purpose
  }
}

// The Food Partner confirms that it gave the food to the van, after scanning the driver's pickup QR (or typing its code).
// It checks again that the Claim is Approved, belongs to this Food Partner and matches the code, then saves vanPickedUpAt.
// Returns '' when it worked, or a sentence saying why not.
export async function confirmVanPickup(claimId, foodPartnerId, code) {
  let pickedUp = null
  const reason = await runSafely(async (transaction) => {
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    const found = findVanPickupClaim(code, foodPartnerId, [claim], [listing])
    if (found.claim === null) {
      return found.message
    }
    transaction.update(doc(db, 'claims', claimId), { vanPickedUpAt: new Date().toISOString() })
    pickedUp = { claim: claim, listing: listing }
    return ''
  })
  if (reason === '' && pickedUp !== null) {
    const driver = getVanDriver(pickedUp.claim.vanNumber, latestAccounts)
    let driverName = ''
    if (driver) {
      driverName = driver.name
    }
    sendNotice(pickedUp.claim.receiverId, getVanPickedUpNotice(pickedUp.listing, pickedUp.claim, driverName))
  }
  return reason
}

// The van driver confirms a drop-off after scanning the Receiver's Handover QR (or typing its code).
// It checks again that the Claim is Approved, picked up, on this driver's van and matches the code, then
// marks the Claim Handed over and saves the Handover record (the same one the Food Partner's Handover saves,
// plus the van number, the driver's name, the window and the time the van picked up).
// Returns '' when it worked, or a sentence saying why not.
export async function confirmVanDropoff(claimId, driverId, code) {
  return runSafely(async (transaction) => {
    const driver = await readDoc(transaction, 'accounts', driverId)
    if (!driver || driver.role !== 'Van Driver') {
      return 'Only a Van Driver can confirm a drop-off.'
    }
    const claim = await readDoc(transaction, 'claims', claimId)
    if (!claim) {
      return 'This Claim no longer exists.'
    }
    const listing = await readDoc(transaction, 'listings', claim.listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    const found = findVanDropoffClaim(code, driver.vanNumber, [claim], [listing])
    if (found.claim === null) {
      return found.message
    }
    saveHandover(transaction, claim, listing, false, {
      vanNumber: claim.vanNumber,
      driverName: driver.name,
      vanWindowStart: claim.vanWindowStart,
      vanPickedUpAt: claim.vanPickedUpAt,
    })
    return ''
  })
}

// Takes a Receiver off a Food Partner's trusted list.
// Returns '' when it worked, or a sentence saying why not.
export async function removeTrustedReceiver(foodPartnerId, receiverId) {
  return runSafely(async (transaction) => {
    const settings = await readDoc(transaction, 'settings', foodPartnerId)
    if (!settings || !settings.trustedReceiverIds) {
      return ''
    }
    const trustedIds = settings.trustedReceiverIds.filter((id) => id !== receiverId)
    transaction.set(doc(db, 'settings', foodPartnerId), { trustedReceiverIds: trustedIds })
    return ''
  })
}

// ---- Family codes ----

// The letters and digits a Family code is made of: no 0, O, 1 or I, which are easily mixed up
const familyCodeCharacters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

// Makes a random Family code such as K7QM-2XHP. The browser's random numbers are used
// so that codes are hard to guess. There are 32 characters, which divides evenly into the numbers
// the browser gives, so every character is equally likely.
function makeFamilyCode() {
  const numbers = crypto.getRandomValues(new Uint32Array(8))
  let code = ''
  numbers.forEach((number, index) => {
    if (index === 4) {
      code = code + '-'
    }
    code = code + familyCodeCharacters[number % familyCodeCharacters.length]
  })
  return code
}

// A Receiver creates a new Family code for a household it has checked. Only a Verified Receiver that is not Suspended can.
// If the random code already exists, it tries a new one. Returns '' when it worked, or a sentence saying why not.
export async function createFamilyCode(receiverId) {
  return runSafely(async (transaction) => {
    const receiver = await readDoc(transaction, 'accounts', receiverId)
    if (!receiver || !canCreateFamilyCode(receiver)) {
      if (receiver && getVerificationMessage(receiver) !== '') {
        return getVerificationMessage(receiver)
      }
      return 'Only a Receiver can create Family codes.'
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeFamilyCode()
      const existing = await readDoc(transaction, 'familyCodes', code)
      if (!existing) {
        transaction.set(doc(db, 'familyCodes', code), {
          receiverId: receiverId,
          createdAt: new Date().toISOString(),
          usedById: '',
          usedAt: '',
        })
        return ''
      }
    }
    return 'Could not make a new Family code. Please try again.'
  })
}

// A Receiver cancels one of its own Family codes that nobody has used yet.
// Returns '' when it worked, or a sentence saying why not.
export async function cancelFamilyCode(code, receiverId) {
  return runSafely(async (transaction) => {
    const familyCode = await readDoc(transaction, 'familyCodes', code)
    if (!familyCode) {
      return 'This Family code no longer exists.'
    }
    if (familyCode.receiverId !== receiverId) {
      return 'You can only cancel your own Family codes.'
    }
    if (familyCode.usedById !== '') {
      return 'This Family code has already been used, so it cannot be cancelled.'
    }
    transaction.delete(doc(db, 'familyCodes', code))
    return ''
  })
}

// ---- Admin: Verification, Suspension and taking down ----
// The security rules let only the Admin change these fields (see firestore.rules).

// The Admin Verifies a Waiting Account. note is the Admin's optional note for the record.
// Returns '' when it worked, or a sentence saying why not.
export async function verifyAccount(accountId, note = '') {
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', accountId)
    if (!account) {
      return 'This Account no longer exists.'
    }
    if (account.verification !== 'Waiting') {
      return 'This Account is no longer waiting for verification.'
    }
    transaction.update(doc(db, 'accounts', accountId), {
      verification: 'Verified',
      rejectReason: '',
      verificationNote: note.trim(),
      verificationDecidedAt: new Date().toISOString(),
    })
    return ''
  })
}

// The Admin Rejects a Waiting Account with a reason the Account sees. A Reject is final.
// Returns '' when it worked, or a sentence saying why not.
export async function rejectAccount(accountId, reason) {
  const message = checkRejectReason(reason)
  if (message !== '') {
    return message
  }
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', accountId)
    if (!account) {
      return 'This Account no longer exists.'
    }
    if (account.verification !== 'Waiting') {
      return 'This Account is no longer waiting for verification.'
    }
    transaction.update(doc(db, 'accounts', accountId), {
      verification: 'Rejected',
      rejectReason: reason.trim(),
      verificationDecidedAt: new Date().toISOString(),
    })
    return ''
  })
}

// The Admin Suspends or Unsuspends an Account (suspended is true or false). Never an Admin.
// Returns '' when it worked, or a sentence saying why not.
export async function setSuspended(accountId, suspended) {
  return runSafely(async (transaction) => {
    const account = await readDoc(transaction, 'accounts', accountId)
    if (!account) {
      return 'This Account no longer exists.'
    }
    if (account.role === 'Admin') {
      return 'An Admin cannot be suspended.'
    }
    transaction.update(doc(db, 'accounts', accountId), { suspended: suspended })
    return ''
  })
}

// The Admin Takes down a listing, or Restores it (takenDown is true or false).
// Taking down a listing with an active Claim also cancels that Claim, with the Cancel reason "Taken down by MealHub"
// (no Reliability hit). A Handed over listing cannot be Taken down.
// adminId is the Admin's Account id, saved as the one who cancelled. Returns '' when it worked, or a sentence saying why not.
// reason (optional) is the Admin's reason, which the Food Partner reads in its notification.
// The Food Partner is told, and so is the Receiver or Family whose Claim was cancelled.
export async function setTakenDown(listingId, adminId, takenDown, reason = '') {
  // the window of a van Claim that the take down cancelled ('' when none)
  let freedWindow = ''
  // the listing that was taken down, and the one whose Claim was cancelled ('' when none), for the notifications
  let takenListing = null
  let cancelledReceiverId = ''
  const result = await runSafely(async (transaction) => {
    const listing = await readDoc(transaction, 'listings', listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    if (!takenDown) {
      transaction.update(doc(db, 'listings', listingId), { takenDown: false })
      return ''
    }
    let claim = null
    if (listing.claimId) {
      claim = await readDoc(transaction, 'claims', listing.claimId)
    }
    if (!canTakeDown(listing, claim)) {
      return 'This listing cannot be taken down. It may already be taken down, or it was handed over.'
    }
    if (takeDownCancelsClaim(listing, claim)) {
      transaction.update(doc(db, 'claims', claim.id), {
        status: 'Cancelled',
        decidedAt: new Date().toISOString(),
        cancelledById: adminId,
        cancelReason: TAKEN_DOWN_REASON,
        cancelNote: '',
      })
      cancelledReceiverId = claim.receiverId
      if (isVanClaim(claim)) {
        freedWindow = claim.vanWindowStart
      }
    }
    transaction.update(doc(db, 'listings', listingId), { takenDown: true })
    takenListing = listing
    return ''
  })
  if (result === '' && freedWindow !== '') {
    promoteVanWaitlist(freedWindow)
  }
  if (result === '' && takenListing !== null) {
    sendNotice(takenListing.foodPartnerId, getTakenDownFoodPartnerNotice(takenListing, reason.trim()))
    if (cancelledReceiverId !== '') {
      sendNotice(cancelledReceiverId, getTakenDownClaimantNotice(takenListing))
    }
  }
  return result
}

// The Food Partner deletes its own listing. The listing is only marked deleted (deleted: true and when), never removed,
// so old Claims on it still show in History, the Reliability score and the Handover records.
// The rule is checked again here on fresh data: a Claim may have arrived while the confirm box was open.
// Returns '' when it worked, or a sentence saying why not.
export async function deleteListing(listingId, foodPartnerId) {
  return runSafely(async (transaction) => {
    const listing = await readDoc(transaction, 'listings', listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    if (listing.foodPartnerId !== foodPartnerId) {
      return 'You can only delete your own listings.'
    }
    let claim = null
    if (listing.claimId) {
      claim = await readDoc(transaction, 'claims', listing.claimId)
    }
    const reason = getDeleteBlockReason(listing, claim)
    if (reason !== '') {
      return reason
    }
    transaction.update(doc(db, 'listings', listingId), { deleted: true, deletedAt: new Date().toISOString() })
    return ''
  })
}

// The Admin checked a flagged listing and the expiry date is fine (for example a misread label), so it stays up.
// It moves to the Dismissed tab. The Food Partner is not told. Returns '' when it worked, or a sentence saying why not.
export async function setFlagDismissed(listingId, adminId) {
  return runSafely(async (transaction) => {
    const listing = await readDoc(transaction, 'listings', listingId)
    if (!listing) {
      return 'This listing no longer exists.'
    }
    transaction.update(doc(db, 'listings', listingId), {
      flagDismissed: true,
      flagDismissedAt: new Date().toISOString(),
      flagDismissedBy: adminId,
    })
    return ''
  })
}

// ---- Saved items ----

// The details saved for a Saved item, from the form of the Saved items page or Create Listing.
// The weight is rounded to 0.1 kg, and an empty weight is saved as 0.
function makeSavedItemDetails(form) {
  return {
    itemName: form.itemName.trim(),
    photo: form.photo || '',
    foodCategory: form.foodCategory,
    quantity: form.quantity.trim(),
    estimatedWeight: Math.round(Number(form.estimatedWeight || 0) * 10) / 10,
    halal: form.halal,
    ingredients: (form.ingredients || '').trim(),
    allergens: (form.allergens || '').trim(),
    outletId: form.outletId || 'main',
    // a product barcode or the shop's own code, '' when none
    barcode: (form.barcode || '').trim(),
  }
}

// Checks the details of a Saved item. Returns '' when fine, or a sentence saying what is wrong.
function checkSavedItemForm(form) {
  if (form.itemName.trim() === '' || form.quantity.trim() === '') {
    return 'Please fill in the item name and quantity.'
  }
  return checkShopCode(form.barcode || '')
}

// Calls onChange with the Saved items of one Food Partner (a plain list), and again every time they change.
// Only this Food Partner's Saved items are loaded. Returns a function that stops the watching.
export function watchSavedItems(foodPartnerId, onChange) {
  return onSnapshot(
    query(collection(db, 'savedItems'), where('foodPartnerId', '==', foodPartnerId)),
    (snapshot) => onChange(toList(snapshot)),
    () => onChange([])
  )
}

// Saves a new Saved item for a Food Partner. form.timesUsed (optional) is how many times it was used already:
// Create Listing saves a new one with 1. Returns '' when it worked, or a sentence saying why not.
export async function addSavedItem(foodPartnerId, form) {
  const message = checkSavedItemForm(form)
  if (message !== '') {
    return message
  }
  const timesUsed = form.timesUsed || 0
  const now = new Date().toISOString()
  try {
    await addDoc(collection(db, 'savedItems'), {
      ...makeSavedItemDetails(form),
      foodPartnerId: foodPartnerId,
      timesUsed: timesUsed,
      lastUsedAt: timesUsed > 0 ? now : '',
      createdAt: now,
    })
    return ''
  } catch (error) {
    return 'Could not save the Saved item. Please try again.'
  }
}

// Changes the details of a Saved item. Returns '' when it worked, or a sentence saying why not.
export async function updateSavedItem(id, form) {
  const message = checkSavedItemForm(form)
  if (message !== '') {
    return message
  }
  try {
    await updateDoc(doc(db, 'savedItems', id), makeSavedItemDetails(form))
    return ''
  } catch (error) {
    return 'Could not save the Saved item. Please try again.'
  }
}

// Deletes a Saved item. Listings made from it stay. Returns '' when it worked, or a sentence saying why not.
export async function deleteSavedItem(id) {
  try {
    await deleteDoc(doc(db, 'savedItems', id))
    return ''
  } catch (error) {
    return 'Could not delete the Saved item. Please try again.'
  }
}

// Counts one more use of a Saved item: timesUsed goes up by 1 and lastUsedAt is now. Never fails.
export async function markSavedItemUsed(id) {
  try {
    await updateDoc(doc(db, 'savedItems', id), { timesUsed: increment(1), lastUsedAt: new Date().toISOString() })
  } catch (error) {
    // ignored on purpose: a listing is never blocked by this count
  }
}

// ---- Problem reports ----

// The Receiver, Family or Food Partner of a Handover files a Problem report on its Handover record.
// form is { category, note, photo } (the photo is a data URL or '', and only a Receiver or Family has one).
// The report's id is the Claim's id and the reporter's role, so each side can report once.
// Returns '' when it worked, or a sentence saying why not.
export async function fileReport(handover, account, form, reports) {
  const message = checkReport(account.role, form.category, form.note)
  if (message !== '') {
    return message
  }
  if (!canReport(handover, account, new Date(), reports)) {
    return 'You cannot report this Handover. It may be more than 48 hours ago, or you may have reported it already.'
  }
  const reportId = makeReportId(handover.id, account.role)
  const result = await runSafely(async (transaction) => {
    const existing = await readDoc(transaction, 'reports', reportId)
    if (existing) {
      return 'You have already reported this Handover.'
    }
    let reportedId = handover.foodPartnerId
    let reportedName = handover.foodPartnerName
    if (account.role === 'Food Partner') {
      reportedId = handover.receiverId
      reportedName = handover.receiverName
    }
    let photo = ''
    if (account.role !== 'Food Partner' && form.photo) {
      photo = form.photo
    }
    transaction.set(doc(db, 'reports', reportId), {
      claimId: handover.id,
      listingId: handover.listingId,
      itemName: handover.itemName,
      reporterId: account.id,
      reporterRole: account.role,
      reporterName: account.name,
      reportedId: reportedId,
      reportedName: reportedName,
      category: form.category,
      note: form.note.trim(),
      photo: photo,
      status: 'Open',
      createdAt: new Date().toISOString(),
      reviewNote: '',
      reviewedAt: '',
    })
    return ''
  })
  if (result === '') {
    notifyAdmins(getNewReportNotice(handover, account.name, form.category))
  }
  return result
}

// The Admin marks a Problem report Reviewed, with a note (5 to 200 characters) that both sides can read.
// Returns '' when it worked, or a sentence saying why not.
export async function markReportReviewed(reportId, note) {
  const message = checkReviewNote(note)
  if (message !== '') {
    return message
  }
  return runSafely(async (transaction) => {
    const report = await readDoc(transaction, 'reports', reportId)
    if (!report) {
      return 'This report no longer exists.'
    }
    if (report.status === 'Reviewed') {
      return 'This report has already been reviewed.'
    }
    transaction.update(doc(db, 'reports', reportId), {
      status: 'Reviewed',
      reviewNote: note.trim(),
      reviewedAt: new Date().toISOString(),
    })
    return ''
  })
}

// ---- Notifications ----

// Saves one notification for an Account (a loaded Account with its id), unless it has switched that type off.
// A failed save is ignored, so a notification can never break the action that caused it.
async function saveNotice(account, type, title, body, link) {
  if (!isNotificationOn(account, type)) {
    return
  }
  try {
    await addDoc(collection(db, 'notifications'), {
      accountId: account.id,
      type: type,
      title: title,
      body: body,
      link: link,
      createdAt: new Date().toISOString(),
      // '' while unread
      readAt: '',
    })
  } catch (error) {
    // ignored on purpose
  }
}

// Tells one Account something. It looks up the Account to read its notification settings.
// type is 'claims', 'matches', 'vans' or 'admin'; link is the page the notification opens.
// The pages never wait for it, and it never fails.
export async function notify(accountId, type, title, body, link) {
  try {
    let account = latestAccounts.find((entry) => entry.id === accountId)
    if (!account) {
      const snapshot = await getDoc(doc(db, 'accounts', accountId))
      if (!snapshot.exists()) {
        return
      }
      account = { ...snapshot.data(), id: snapshot.id }
    }
    await saveNotice(account, type, title, body, link)
  } catch (error) {
    // ignored on purpose
  }
}

// notify for a notice made by the wording functions in rules.js ({ type, title, body, link })
function sendNotice(accountId, notice) {
  return notify(accountId, notice.type, notice.title, notice.body, notice.link)
}

// Tells every Admin. The Admins are searched for in the database, because this can run before the data has loaded
// (for example just after someone Registers).
async function notifyAdmins(notice) {
  try {
    const admins = await getDocs(query(collection(db, 'accounts'), where('role', '==', 'Admin')))
    for (const document of admins.docs) {
      await saveNotice({ ...document.data(), id: document.id }, notice.type, notice.title, notice.body, notice.link)
    }
  } catch (error) {
    // ignored on purpose
  }
}

// Tells the top 3 claimants for a new listing that it is a match for them
function notifyTopMatches(listing) {
  try {
    const top = getTopClaimants(listing, latestAccounts, latestClaims, latestListings, MATCH_COUNT)
    const foodPartnerName = getAccount(listing.foodPartnerId).name
    top.forEach((entry) => {
      sendNotice(entry.account.id, getNewMatchNotice(listing, foodPartnerName, entry.match, getTimeLeftText(listing)))
    })
  } catch (error) {
    // ignored on purpose
  }
}

// Calls onChange with the notifications of one Account (a plain list), and again every time they change.
// Only this Account's notifications are loaded. Returns a function that stops the watching.
export function watchNotifications(accountId, onChange) {
  return onSnapshot(
    query(collection(db, 'notifications'), where('accountId', '==', accountId)),
    (snapshot) => onChange(toList(snapshot)),
    () => onChange([])
  )
}

// Marks one notification read. A failed save is ignored: the notification just stays unread.
export async function markNotificationRead(id) {
  try {
    await updateDoc(doc(db, 'notifications', id), { readAt: new Date().toISOString() })
  } catch (error) {
    // ignored on purpose
  }
}

// Marks several notifications read, all at once
export async function markAllNotificationsRead(ids) {
  try {
    const readAt = new Date().toISOString()
    for (let start = 0; start < ids.length; start += 400) {
      const batch = writeBatch(db)
      ids.slice(start, start + 400).forEach((id) => {
        batch.update(doc(db, 'notifications', id), { readAt: readAt })
      })
      await batch.commit()
    }
  } catch (error) {
    // ignored on purpose
  }
}

// Switches one type of notification on or off for an Account. Returns '' when it worked, or a sentence saying why not.
export async function setNotificationSetting(accountId, type, on) {
  try {
    // the dotted name changes only this one switch inside notificationSettings
    await updateDoc(doc(db, 'accounts', accountId), { ['notificationSettings.' + type]: on })
    return ''
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
}

// Saves the food categories a Receiver or Family needs (a list, empty for every category).
// Returns '' when it worked, or a sentence saying why not.
export async function updateNeededCategories(accountId, categories) {
  try {
    await updateDoc(doc(db, 'accounts', accountId), { neededCategories: categories })
    return ''
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
}

// ---- Food requests ----

// A Receiver or Family asks MealHub for a food type that is not on the list. The Admins are told.
// Returns '' when it worked, or a sentence saying why not.
export async function sendFoodRequest(accountId, text) {
  const message = checkFoodRequest(text)
  if (message !== '') {
    return message
  }
  try {
    await addDoc(collection(db, 'foodRequests'), {
      accountId: accountId,
      text: text.trim(),
      createdAt: new Date().toISOString(),
      done: false,
    })
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
  notifyAdmins(getFoodRequestNotice(getAccount(accountId).name, text.trim()))
  return ''
}

// The Admin marks a food request done. Returns '' when it worked, or a sentence saying why not.
export async function markFoodRequestDone(requestId) {
  try {
    await updateDoc(doc(db, 'foodRequests', requestId), { done: true, doneAt: new Date().toISOString() })
    return ''
  } catch (error) {
    return 'Could not save. Check your connection and try again.'
  }
}

// ---- Demo data ----

// Signs in as a demo account and gives its login id. If its login does not exist yet, it is created
// (creating a login also signs in as it).
async function signInOrCreateDemo(email) {
  try {
    const credential = await signInWithEmailAndPassword(auth, email, DEMO_PASSWORD)
    return credential.user.uid
  } catch (error) {
    const credential = await createUserWithEmailAndPassword(auth, email, DEMO_PASSWORD)
    return credential.user.uid
  }
}

// Saves a list of changes in batches. A Firestore batch holds at most 500 changes, so it is cut into pieces of 400.
// Each change is { ref, data } to save a document, or { ref } to delete it.
async function commitInBatches(changes) {
  for (let start = 0; start < changes.length; start += 400) {
    const batch = writeBatch(db)
    changes.slice(start, start + 400).forEach((change) => {
      if (change.data === undefined) {
        batch.delete(change.ref)
      } else if (change.merge) {
        batch.set(change.ref, change.data, { merge: true })
      } else {
        batch.set(change.ref, change.data)
      }
    })
    await batch.commit()
  }
}

// Puts the database back to the dummy data, for everyone using the app.
// It also creates the demo logins the first time it is run.
// The Accounts of other people (testers) are never deleted or changed.
//
// One login is enough: the Admin. The security rules are one simple prototype rule (anyone who is
// logged in can read and write anything, see firestore.rules), so once logged in as the Admin every
// document can be written from here, in batches. Nothing needs a login per demo account, per
// Handover record or per Problem report any more. A demo account's own login is only used the very
// first time, to create it. Resetting is safe because the rules are this open; with tighter rules
// (a later step before any public launch) this would have to go back to one login per writer.
export async function resetData() {
  // 1. Log in as the Admin (creating its login the first time). Everything below is written as the Admin.
  const adminDemo = demoAccounts.find((demo) => demo.role === 'Admin')
  const adminUid = await signInOrCreateDemo(adminDemo.email)

  // 2. Work out each demo account's login id. The Account's id in the database IS its login id,
  // so logins keep working only if the same ids are used. Read the saved Accounts first and match by email.
  const uidsByEmail = {}
  const oldAccounts = await getDocs(collection(db, 'accounts'))
  oldAccounts.forEach((document) => {
    uidsByEmail[document.data().email] = document.id
  })
  uidsByEmail[adminDemo.email] = adminUid

  // 3. A demo account with no saved Account may still have a login (or not at all, on the first run).
  // Signing in or creating it logs in as it, so log back in as the Admin afterwards.
  // After the first run nobody is missing, so this makes no extra logins.
  let signedInAsOther = false
  for (const demo of demoAccounts) {
    if (!uidsByEmail[demo.email]) {
      uidsByEmail[demo.email] = await signInOrCreateDemo(demo.email)
      signedInAsOther = true
    }
  }
  if (signedInAsOther) {
    await signInWithEmailAndPassword(auth, adminDemo.email, DEMO_PASSWORD)
  }

  // Every login id is known now, so the documents that refer to Accounts can be built
  const uids = {}
  demoAccounts.forEach((demo) => {
    uids[demo.key] = uidsByEmail[demo.email]
  })

  const changes = []

  // 4. Delete the old dummy data.
  const collectionsToClear = ['listings', 'claims', 'settings', 'familyCodes', 'reports', 'notifications', 'vanWaitlist', 'foodRequests', 'savedItems', 'vans', 'products', 'barcodeChecks']
  for (const name of collectionsToClear) {
    const old = await getDocs(collection(db, name))
    old.forEach((document) => changes.push({ ref: document.ref }))
  }
  // Handover records: only the demo ones are deleted (see isDemoHandoverId), and testers' real records are kept.
  // Without this the demo ones piled up at every reset, and every login read all of them.
  const oldHandovers = await getDocs(collection(db, 'handovers'))
  oldHandovers.forEach((document) => {
    if (isDemoHandoverId(document.id)) {
      changes.push({ ref: document.ref })
    }
  })

  // 5. The demo Accounts, with their Verification and Suspension put back to the dummy data.
  // merge: true keeps any other field and never touches the Accounts of testers.
  // The key is only a short name, so it is left out (vouchedByKey is swapped for the Receiver's login id).
  for (const demo of demoAccounts) {
    const { key, vouchedByKey, registeredDaysAgo, ...details } = demo
    if (vouchedByKey) {
      details.vouchedById = uids[vouchedByKey]
    }
    // every notification type is switched back on
    details.notificationSettings = { claims: true, matches: true, vans: true, admin: true }
    if (demo.role !== 'Admin') {
      details.suspended = false
      details.rejectReason = ''
      details.verificationDecidedAt = ''
      // when the demo Account registered: registeredDaysAgo days before the reset (60 days when not set),
      // so the Admin's Verification table shows different dates
      const daysAgo = registeredDaysAgo || 60
      details.createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString()
    }
    changes.push({ ref: doc(db, 'accounts', uids[key]), data: details, merge: true })
  }

  // 6. The dummy listings, claims, settings, Family codes, Handover records, Problem reports, notifications, waitlist, food requests and vans
  const seed = makeSeedData(uids)
  const toSave = [
    ['listings', seed.listings],
    ['claims', seed.claims],
    ['settings', seed.settings],
    ['familyCodes', seed.familyCodes],
    ['handovers', seed.handovers],
    ['reports', seed.reports],
    ['notifications', seed.notifications],
    ['vanWaitlist', seed.vanWaitlist],
    ['foodRequests', seed.foodRequests],
    ['savedItems', seed.savedItems],
    ['vans', seed.vans],
    ['products', seed.products],
    ['barcodeChecks', seed.barcodeChecks],
  ]
  toSave.forEach(([name, entries]) => {
    entries.forEach((entry) => {
      const { id, ...details } = entry
      changes.push({ ref: doc(db, name, id), data: details })
    })
  })
  await commitInBatches(changes)

  // The Admin ends logged out, so the login page comes back
  await signOut(auth)
}
