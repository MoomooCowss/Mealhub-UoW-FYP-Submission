import { useState } from 'react'
import { Link } from 'react-router-dom'
import { markAllNotificationsRead, markNotificationRead } from '../data/store'
import {
  NOTIFICATION_TABS,
  collapseMatchNotices,
  filterNotifications,
  formatNotificationTime,
  getNotificationAction,
  getNotificationIcon,
  getNotificationItems,
  getNotificationTypeLabel,
  groupNotifications,
} from '../data/rules'
import useWideScreen from '../data/useWideScreen'
import BackButton from '../components/BackButton'
import Icon from '../components/Icon'

// Marks what a notification stands for as read: the one notification, or all the ones a "N new best matches" row holds.
// A "10 min left" reminder is not saved, so there is nothing to mark.
function markItemRead(item) {
  if (item.readAt !== '' || item.derived) {
    return
  }
  if (item.group) {
    markAllNotificationsRead(item.ids)
  } else {
    markNotificationRead(item.id)
  }
}

// One row of the list: a round icon, the title (bold while unread), the text, the time and an amber dot while unread.
// Tapping it marks the notification read and opens its link.
function NotificationRow({ item, now }) {
  const unread = item.readAt === ''
  const look = getNotificationIcon(item)

  return (
    <Link to={item.link} className="notice-row" onClick={() => markItemRead(item)}>
      <span className={'notice-icon notice-icon-' + look.tone}>
        <Icon name={look.icon} size={20} />
      </span>
      <span className="notice-text">
        <span className={unread ? 'notice-title notice-title-unread' : 'notice-title'}>{item.title}</span>
        <span className="notice-body">{item.body}</span>
        <span className="notice-time">{formatNotificationTime(item.createdAt, now)}</span>
      </span>
      {unread && <span className="notice-dot" aria-label="Unread"></span>}
    </Link>
  )
}

// One row of the Admin's desktop list: the round icon, the type, title and text, the time, and on the right the link
// to the page and "Mark read" (while unread), with an amber dot at the end while unread.
function AdminNotificationRow({ item, now }) {
  const unread = item.readAt === ''
  const look = getNotificationIcon(item)

  return (
    <div className={unread ? 'admin-notice-row' : 'admin-notice-row admin-notice-row-read'}>
      <span className={'notice-icon notice-icon-big notice-icon-' + look.tone}>
        <Icon name={look.icon} size={24} />
      </span>
      <div className="admin-notice-text">
        <div className="admin-notice-type">{getNotificationTypeLabel(item.type)}</div>
        <div className={unread ? 'notice-title notice-title-unread' : 'notice-title'}>{item.title}</div>
        <div className="notice-body">{item.body}</div>
      </div>
      <span className="notice-time">{formatNotificationTime(item.createdAt, now)}</span>
      <span className="admin-notice-actions">
        <Link to={item.link} className="text-link" onClick={() => markItemRead(item)}>
          {getNotificationAction(item)} ›
        </Link>
        {unread && !item.derived && (
          <button className="link-button admin-notice-read" onClick={() => markItemRead(item)}>
            Mark read
          </button>
        )}
      </span>
      {unread ? <span className="notice-dot admin-notice-dot" aria-label="Unread"></span> : <span></span>}
    </div>
  )
}

// The Notifications page of the Admin on a wide screen: the title and "Mark all read", tabs (All, Vans, Admin queue)
// with their counts, and one wide list grouped Today and Earlier.
function AdminNotifications({ items, unreadIds, now }) {
  const [tab, setTab] = useState('all')
  const groups = groupNotifications(filterNotifications(items, tab), now)

  return (
    <div className="page admin-desktop-page">
      <div className="admin-title-row">
        <h1>Notifications</h1>
        {unreadIds.length > 0 && (
          <button className="link-button" onClick={() => markAllNotificationsRead(unreadIds)}>
            Mark all read
          </button>
        )}
      </div>

      <div className="van-tabs">
        {NOTIFICATION_TABS.map((item) => (
          <button
            key={item.value}
            className={item.value === tab ? 'van-tab van-tab-on' : 'van-tab'}
            aria-pressed={item.value === tab}
            onClick={() => setTab(item.value)}
          >
            {item.label}
            <span className="van-tab-count">{filterNotifications(items, item.value).length}</span>
          </button>
        ))}
      </div>

      {groups.today.length === 0 && groups.earlier.length === 0 && (
        <p className="empty">No notifications here yet. New ones show here and under the bell.</p>
      )}
      <div className="admin-notice-card">
        {groups.today.length > 0 && <div className="admin-notice-group">Today</div>}
        {groups.today.map((item) => (
          <AdminNotificationRow key={item.id} item={item} now={now} />
        ))}
        {groups.earlier.length > 0 && <div className="admin-notice-group">Earlier</div>}
        {groups.earlier.map((item) => (
          <AdminNotificationRow key={item.id} item={item} now={now} />
        ))}
      </div>
      <p className="muted-text">Notifications are kept for 30 days.</p>
    </div>
  )
}

// The Notifications page, for every role: the notifications of the last 30 days in two groups, Today and Earlier.
// A Food Partner's "10 min left" reminders come first. When more than 3 "New match" notifications are unread they
// show as one row, "N new best matches", which opens the Best matches page. notifications are the saved ones of this Account.
// The Admin on a wide screen gets its own wide layout.
function Notifications({ data, account, notifications }) {
  const wide = useWideScreen()
  const now = new Date()
  const items = getNotificationItems(account, notifications, data.claims, data.listings, now)
  // the saved notifications that are still unread (a reminder cannot be marked read)
  const unreadIds = notifications.filter((notice) => notice.readAt === '').map((notice) => notice.id)

  if (account.role === 'Admin' && wide) {
    return <AdminNotifications items={items} unreadIds={unreadIds} now={now} />
  }

  const groups = groupNotifications(collapseMatchNotices(items), now)

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Notifications</h1>
        {unreadIds.length > 0 && (
          <button className="link-button notice-mark-all" onClick={() => markAllNotificationsRead(unreadIds)}>
            Mark all read
          </button>
        )}
      </div>

      {items.length === 0 && <p className="empty">No notifications yet. New ones show here and under the bell.</p>}

      {groups.today.length > 0 && (
        <>
          <div className="notice-group">Today</div>
          <div className="notice-list">
            {groups.today.map((item) => (
              <NotificationRow key={item.id} item={item} now={now} />
            ))}
          </div>
        </>
      )}
      {groups.earlier.length > 0 && (
        <>
          <div className="notice-group">Earlier</div>
          <div className="notice-list">
            {groups.earlier.map((item) => (
              <NotificationRow key={item.id} item={item} now={now} />
            ))}
          </div>
        </>
      )}

      {items.length > 0 && <p className="muted-text notice-footer">Tap a notification to open it. Notifications are kept for 30 days.</p>}
    </div>
  )
}

export default Notifications
