// Browser pop-ups for new notifications. They only appear while MealHub is open in a tab.
// Every use of the browser's Notification is guarded, because some browsers do not have it.

// What the browser says about pop-ups: 'unsupported', 'default' (not asked yet), 'granted' or 'denied'
export function getPopupState() {
  if (!('Notification' in window)) {
    return 'unsupported'
  }
  return Notification.permission
}

// The state as a short sentence for the settings page
export function getPopupText(state) {
  if (state === 'granted') {
    return 'Allowed'
  }
  if (state === 'denied') {
    return 'Blocked in your browser settings'
  }
  if (state === 'unsupported') {
    return 'This browser does not support pop-ups'
  }
  return 'Not allowed yet'
}

// Asks the browser to allow pop-ups. The browser shows its own question to the person.
export async function askForPopups() {
  if (!('Notification' in window)) {
    return
  }
  try {
    await Notification.requestPermission()
  } catch (error) {
    // some browsers refuse; the state text then stays as it was
  }
}

// Shows a pop-up for a notification. Clicking it brings this tab to the front and calls onOpen with the notification's link.
// Nothing happens when pop-ups are not allowed.
export function showPopup(notice, onOpen) {
  if (getPopupState() !== 'granted') {
    return
  }
  try {
    const popup = new Notification(notice.title, { body: notice.body })
    popup.onclick = () => {
      window.focus()
      popup.close()
      onOpen(notice.link)
    }
  } catch (error) {
    // some phones only allow pop-ups from an installed app; then there is simply no pop-up
  }
}
