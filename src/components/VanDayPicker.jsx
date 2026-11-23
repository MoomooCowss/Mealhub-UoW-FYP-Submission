import { getDayLabel, moveDay } from '../data/rules'
import { toDateText } from '../data/dates'

// The day picker of the Admin's van pages: "‹ Today, Wed 18 Nov ›".
// The arrows move one day. When the day is not today, a "Back to today" button shows too.
// day is a day text such as "2026-11-18". onChange gets the new day text. wide is false on the phone (full width).
function VanDayPicker({ day, onChange, wide }) {
  const now = new Date()
  const today = toDateText(now)

  return (
    <div className={wide ? 'day-picker' : 'day-picker day-picker-phone'}>
      <button className="day-picker-arrow" aria-label="Day before" onClick={() => onChange(moveDay(day, -1))}>
        ‹
      </button>
      <span className="day-picker-label">{getDayLabel(day, now)}</span>
      <button className="day-picker-arrow" aria-label="Day after" onClick={() => onChange(moveDay(day, 1))}>
        ›
      </button>
      {day !== today && (
        <button className="small-button day-picker-today" onClick={() => onChange(today)}>
          Back to today
        </button>
      )}
    </div>
  )
}

export default VanDayPicker
