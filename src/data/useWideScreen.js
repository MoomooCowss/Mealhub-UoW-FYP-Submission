import { useEffect, useState } from 'react'

// From this window width (in px) up, the Admin gets the desktop layout. Below it, the phone layout.
export const WIDE_SCREEN_MIN_WIDTH = 1024

// The media query text for the width above
const WIDE_QUERY = '(min-width: ' + WIDE_SCREEN_MIN_WIDTH + 'px)'

// Returns true while the window is wide enough for the desktop layout, and false otherwise.
// It updates by itself when the window is resized.
function useWideScreen() {
  // matchMedia asks the browser if the query is true right now
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_QUERY).matches)

  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY)
    // the browser calls this every time the window crosses the width
    function handleChange(event) {
      setWide(event.matches)
    }
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])

  return wide
}

export default useWideScreen
