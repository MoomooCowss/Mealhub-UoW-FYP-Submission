import Icon from './Icon'
import { getStepperDayLabel, moveDay } from '../data/rules'

// The row under the title of My Listings and My Claims: a button to go back a day, the day's label with a small count
// under it, and a button to go forward a day. There are no future days, so forward is off on today.
// dayKey is the chosen day ("2026-11-19"), todayKey is today, onChange(newDayKey) is called when a button is pressed,
// and countText is the line under the label, such as "4 listings posted".
function DayStepper({ dayKey, todayKey, onChange, countText }) {
  const isToday = dayKey >= todayKey
  return (
    <div className="day-stepper">
      <button type="button" className="day-step-button" aria-label="Previous day" onClick={() => onChange(moveDay(dayKey, -1))}>
        <Icon name="previous" size={20} />
      </button>
      <div className="day-stepper-text">
        <div className="day-stepper-label">{getStepperDayLabel(dayKey)}</div>
        <div className="day-stepper-count">{countText}</div>
      </div>
      <button
        type="button"
        className="day-step-button"
        aria-label="Next day"
        disabled={isToday}
        onClick={() => onChange(moveDay(dayKey, 1))}
      >
        <Icon name="next" size={20} />
      </button>
    </div>
  )
}

export default DayStepper
