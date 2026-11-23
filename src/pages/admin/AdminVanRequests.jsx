import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getAccount, promoteAllVanWaitlists } from '../../data/store'
import { toDateText } from '../../data/dates'
import {
  getVanPlaces,
  VAN_REQUEST_TABS,
  filterVanRequests,
  formatClockAmPm,
  getValidDay,
  getVanBoardClaims,
  getVanRequestCounts,
  getVanRequestGroups,
  getVanStage,
} from '../../data/rules'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import ListingPhoto from '../../components/ListingPhoto'
import VanDayPicker from '../../components/VanDayPicker'
import VanRequestPanel, { getFromText } from '../../components/VanRequestPanel'
import VanStagePill from '../../components/VanStagePill'

// The status tabs with their counts. "Needs a van" has an amber count while there are Claims waiting for a van.
function RequestTabs({ tab, counts, onPick, wide }) {
  return (
    <div className={wide ? 'van-tabs' : 'van-tabs van-tabs-phone'}>
      {VAN_REQUEST_TABS.map((item) => {
        let countClass = 'van-tab-count'
        if (item.value === 'needs' && counts.needs > 0) {
          countClass = 'van-tab-count van-tab-count-alert'
        }
        return (
          <button key={item.value} className={item.value === tab ? 'van-tab van-tab-on' : 'van-tab'} aria-pressed={item.value === tab} onClick={() => onPick(item.value)}>
            {item.label}
            <span className={countClass}>{counts[item.value]}</span>
          </button>
        )
      })}
    </div>
  )
}

// One row of the list: the photo, the item, who it goes from and to, the tags and the pickup-by time.
// On a wide screen it is a button that selects the row (onSelect). On the phone it is a link (to).
function RequestRow({ entry, selected, onSelect, to }) {
  const claim = entry.claim
  const listing = entry.listing
  const stage = getVanStage(claim, listing)

  let className = 'request-row'
  if (selected) {
    className = className + ' request-row-selected'
  }
  if (stage === 'Cancelled') {
    className = className + ' request-row-cancelled'
  }

  const content = (
    <>
      <ListingPhoto listing={listing} className="photo-thumb" />
      <span className="request-row-text">
        <span className="request-row-name">{listing.itemName}</span>
        <span className="request-row-sub">
          {getFromText(listing)} → {getAccount(claim.receiverId).name}
        </span>
        <span className="request-row-tags">
          {stage !== 'Needs a van' && <VanStagePill stage={stage} />}
          {claim.vanNumber && <span className="request-row-van">Van {claim.vanNumber}</span>}
        </span>
      </span>
      <span className="request-row-by">
        Pickup by
        <br />
        {formatClockAmPm(listing.pickupBy)}
      </span>
    </>
  )

  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    )
  }
  return (
    <button className={className} aria-current={selected} onClick={onSelect}>
      {content}
    </button>
  )
}

// The list: a header for each window ("2–4 pm · now" and "6 of 9 Claims booked"), then its rows
function RequestList({ groups, places, search, selectedId, onSelect }) {
  return (
    <>
      {groups.map((group) => (
        <div key={group.start} className="request-group">
          <div className="request-group-head">
            <span>{group.label + (group.current ? ' · now' : '')}</span>
            <span className="muted">
              {group.taken} of {places} Claims booked
            </span>
          </div>
          {group.entries.map((entry) => (
            <RequestRow
              key={entry.claim.id}
              entry={entry}
              selected={entry.claim.id === selectedId}
              onSelect={() => onSelect(entry.claim.id)}
              to={onSelect ? undefined : '/admin/van-requests/' + entry.claim.id + search}
            />
          ))}
        </div>
      ))}
    </>
  )
}

// Admin page: the Claims that ask for the van on one day, in tabs by status and grouped by window.
// On a wide screen the list is on the left and the picked request on the right, where the Admin gives it a van.
// On the phone each row opens its own screen (AdminVanRequest). The day and the tab are kept in the page address
// (?day=2026-11-18&tab=has), so a reload or the back button keeps them.
function AdminVanRequests({ data, account }) {
  const wide = useWideScreen()
  const [params, setParams] = useSearchParams()
  // the id of the Claim picked in the list ('' until one is picked)
  const [selectedId, setSelectedId] = useState('')
  // the line shown after a van is saved. It stays when the saved Claim moves to another tab.
  const [notice, setNotice] = useState('')
  const isAdmin = account.role === 'Admin'

  // When the Admin opens this page, fill free van places from the waitlists. A Claim that Timed out frees its place
  // without anything being saved, so nothing else would notice.
  useEffect(() => {
    if (isAdmin) {
      promoteAllVanWaitlists()
    }
  }, [isAdmin])

  if (!isAdmin) {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const now = new Date()
  const today = toDateText(now)
  const day = getValidDay(params.get('day'), now)
  let tab = params.get('tab')
  if (!VAN_REQUEST_TABS.some((item) => item.value === tab)) {
    tab = 'needs'
  }

  // Changes one part of the page address. A value of '' takes that part out.
  function changeParam(name, value) {
    const next = new URLSearchParams(params)
    if (value === '') {
      next.delete(name)
    } else {
      next.set(name, value)
    }
    setParams(next, { replace: true })
    setNotice('')
  }

  function handleDay(newDay) {
    if (newDay === today) {
      changeParam('day', '')
    } else {
      changeParam('day', newDay)
    }
  }

  const board = getVanBoardClaims(data.claims, data.listings, new Date(day + 'T00:00'))
  const counts = getVanRequestCounts(board)
  const shown = filterVanRequests(board, tab)
  const groups = getVanRequestGroups(shown, data.claims, data.listings, now)

  // the Claim picked in the list, or the first one when none is picked (or it left this tab)
  let selected = shown.find((entry) => entry.claim.id === selectedId)
  if (!selected) {
    selected = shown[0]
  }

  const emptyText = 'No requests in this tab for this day.'

  if (wide) {
    return (
      <div className="page admin-desktop-page">
        <h1>Van requests</h1>
        <div className="van-tabs-row">
          <RequestTabs tab={tab} counts={counts} onPick={(value) => changeParam('tab', value)} wide />
          <VanDayPicker day={day} onChange={handleDay} wide />
        </div>
        {notice !== '' && <p className="note">{notice}</p>}

        {shown.length === 0 && <p className="empty">{emptyText}</p>}
        {shown.length > 0 && (
          <div className="van-requests-split">
            <div className="van-requests-list">
              <RequestList
                groups={groups}
                places={getVanPlaces(data.vans)}
                search=""
                selectedId={selected.claim.id}
                onSelect={(id) => {
                  setSelectedId(id)
                  setNotice('')
                }}
              />
            </div>
            <div className="van-requests-panel">
              <VanRequestPanel
                key={selected.claim.id}
                claim={selected.claim}
                listing={selected.listing}
                data={data}
                now={now}
                wide
                onSaved={setNotice}
              />
            </div>
          </div>
        )}
      </div>
    )
  }

  // on the phone: the list only. Each row opens the request on its own screen and keeps the day and tab.
  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>Van requests</h1>
      <VanDayPicker day={day} onChange={handleDay} wide={false} />
      <RequestTabs tab={tab} counts={counts} onPick={(value) => changeParam('tab', value)} wide={false} />
      {notice !== '' && <p className="note">{notice}</p>}

      {shown.length === 0 && <p className="empty">{emptyText}</p>}
      <div className="van-requests-list van-requests-list-phone">
        <RequestList groups={groups} places={getVanPlaces(data.vans)} search={params.toString() === '' ? '' : '?' + params.toString()} selectedId="" onSelect={null} />
      </div>
    </div>
  )
}

export default AdminVanRequests
