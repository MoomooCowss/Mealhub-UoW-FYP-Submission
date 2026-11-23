import { getInspectionResult } from '../data/rules'

// The Receiver's inspection of the food, as the Food Partner (Scan page) and the van driver (drop-off page) see it
// before confirming: the Inspection result, the three ticks and the note.
function InspectionFacts({ inspection }) {
  return (
    <>
      <h2>Inspection result: {getInspectionResult(inspection)}</h2>
      <div className="fact-list">
        <div className="fact-row">
          <span>Packaging intact</span>
          <strong>{inspection.packagingIntact ? 'Yes' : 'No'}</strong>
        </div>
        <div className="fact-row">
          <span>Within expiry date</span>
          <strong>{inspection.withinExpiry ? 'Yes' : 'No'}</strong>
        </div>
        <div className="fact-row">
          <span>Looks and smells normal</span>
          <strong>{inspection.looksNormal ? 'Yes' : 'No'}</strong>
        </div>
      </div>
      {inspection.note !== '' && <p className="note">{inspection.note}</p>}
    </>
  )
}

export default InspectionFacts
