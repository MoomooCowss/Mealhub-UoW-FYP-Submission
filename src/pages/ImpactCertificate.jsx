import { useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  CO2E_PER_KG,
  ROWS_PER_PAGE,
  formatCo2e,
  formatKg,
  getCertificateNumber,
  getCertificateRows,
  getCountedHandovers,
  getImpactTotals,
  getPartnerBadge,
  getSharedWithText,
  splitIntoPages,
} from '../data/rules'
import { formatDate, toDateText } from '../data/dates'
import BackButton from '../components/BackButton'
import BadgeMedal from '../components/BadgeMedal'

// The size of an A4 page on screen, in px: page 1 is landscape, the Handover summary pages are portrait
const LANDSCAPE = { width: 1123, height: 794 }
const PORTRAIT = { width: 794, height: 1123 }

// "28 Oct 2026" from an ISO date-time
function formatIsoDate(isoDate) {
  return formatDate(toDateText(new Date(isoDate)))
}

// "1 Handover" or "10 Handovers"
function getHandoversText(count) {
  if (count === 1) {
    return '1 Handover'
  }
  return count + ' Handovers'
}

// The block at the top of a Handover summary page: Food Partner, Period and Certificate
function SummaryHeader({ info }) {
  return (
    <>
      <div className="cert-summary-title">
        <img className="cert-logo-small" src="/logo.png" alt="BridgePlate Technologies" />
        <div>
          <div className="cert-kicker cert-kicker-small">Food Rescue Impact</div>
          <h1 className="cert-heading-small">Handover summary</h1>
        </div>
      </div>
      <div className="cert-info">
        <div>
          <span>Food Partner</span>
          <strong>{info.name}</strong>
        </div>
        <div>
          <span>Period</span>
          <strong>{info.period}</strong>
        </div>
        <div>
          <span>Certificate</span>
          <strong>{info.number}</strong>
        </div>
      </div>
    </>
  )
}

// Page 1 of the Impact certificate, A4 landscape at full size
function CoverPage({ info }) {
  let sharedWith = ''
  if (info.sharedWith !== '') {
    sharedWith = 'Shared with ' + info.sharedWith
  }
  return (
    <div className="cert-page cert-landscape">
      <div className="cert-frame cert-frame-cover">
        <img className="cert-logo" src="/logo.png" alt="BridgePlate Technologies" />
        <div className="cert-kicker">Certificate of</div>
        <h1 className="cert-heading">Food Rescue Impact</h1>
        <div className="cert-certifies">This certifies that</div>
        <div className="cert-name">{info.name}</div>
        <div className="cert-type">{info.typeText}</div>
        <p className="cert-sentence">
          diverted <strong>{info.kg} kg</strong> of surplus food to people in need through{' '}
          <strong>
            {info.handovers} verified {info.handovers === 1 ? 'Handover' : 'Handovers'}
          </strong>{' '}
          between {info.firstDate} and {info.issueDate}, avoiding an estimated <strong>{info.co2e} kg CO₂e</strong>.
        </p>

        <div className="cert-numbers">
          <div className="cert-number">
            <div className="cert-number-value">{info.kg} kg</div>
            <div className="cert-number-label">Food diverted</div>
          </div>
          <div className="cert-divider"></div>
          <div className="cert-number">
            <div className="cert-number-value">{info.handovers}</div>
            <div className="cert-number-label">Verified Handovers</div>
          </div>
          <div className="cert-divider"></div>
          <div className="cert-number">
            <div className="cert-number-value">{info.co2e} kg</div>
            <div className="cert-number-label">Estimated CO₂e avoided</div>
          </div>
          <div className="cert-divider"></div>
          <div className="cert-number cert-number-medal">
            <BadgeMedal level={info.badge} size={78} />
            <div className="cert-number-label">Partner badge</div>
          </div>
        </div>

        {sharedWith !== '' && <div className="cert-shared">{sharedWith}</div>}

        <div className="cert-footer">
          <div className="cert-footer-left">
            <strong>Issued by BridgePlate through MealHub</strong>
            <span>
              {info.issueDate} · Certificate {info.number}
            </span>
          </div>
          <div className="cert-footer-note">
            Based on QR-verified Handovers only. CO₂e estimated with the US EPA WARM food-donation factor (avoided landfill only). Supports UN SDG 12.3: halve food waste.
          </div>
        </div>
      </div>
    </div>
  )
}

// One Handover summary page, A4 portrait at full size. rows are this page's rows;
// the total row and notes are only on the last page. Page 1 is the cover, so these start at page 2.
function SummaryPage({ info, rows, pageNumber, pageCount }) {
  const isLast = pageNumber === pageCount
  return (
    <div className="cert-page cert-portrait">
      <div className="cert-frame cert-frame-summary">
        <SummaryHeader info={info} />
        <table className="cert-table">
          <thead>
            <tr>
              <th className="cert-col-date">Date</th>
              <th className="cert-col-item">Item</th>
              <th className="cert-col-category">Food category</th>
              <th className="cert-col-kg">Weight (kg)</th>
              <th>Receiver</th>
              <th className="cert-col-inspection">Inspection</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td className="cert-col-date">{row.date}</td>
                <td>{row.item}</td>
                <td>{row.category}</td>
                <td className="cert-col-kg">{row.kg}</td>
                <td>{row.receiver}</td>
                <td className="cert-col-inspection">{row.inspection}</td>
              </tr>
            ))}
            {isLast && (
              <tr className="cert-total">
                <td colSpan="3">Total · {getHandoversText(info.handovers)}</td>
                <td className="cert-col-kg">{info.kg}</td>
                <td colSpan="2">{info.sharedWith}</td>
              </tr>
            )}
          </tbody>
        </table>

        {isLast && (
          <div className="cert-notes">
            <div>
              <strong>Estimated CO₂e avoided:</strong> {info.kg} kg × {CO2E_PER_KG} kg CO₂e per kg of food (US EPA WARM food-donation factor, avoided landfill only) = {info.co2e} kg CO₂e.
            </div>
            <div>
              Each row is a Handover confirmed by scanning the Receiver's QR code, with a saved Handover record. Weights are the Food Partner's
              estimates.
            </div>
            <div>Families are private households, so they are shown by letter, not by name.</div>
          </div>
        )}

        <div className="cert-footer cert-footer-summary">
          <span>Issued by BridgePlate through MealHub · {info.issueDate}</span>
          <span>
            Page {pageNumber + 1} of {pageCount + 1}
          </span>
        </div>
      </div>
    </div>
  )
}

// Food Partner page: the Impact certificate. The pages are shown scaled down to fit the phone.
// The PDF is made from a second copy of the pages that is kept off-screen at full size,
// so it never depends on the scaled preview.
function ImpactCertificate({ data, account }) {
  const areaRef = useRef(null)
  const captureRef = useRef(null)
  // the width of the area the preview must fit in
  const [areaWidth, setAreaWidth] = useState(436)
  // true while the PDF is being made, so the button cannot be pressed twice
  const [making, setMaking] = useState(false)
  const [error, setError] = useState('')

  // Measure the preview area, and again when the window changes size
  useEffect(() => {
    function measure() {
      if (areaRef.current) {
        setAreaWidth(areaRef.current.clientWidth)
      }
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  if (account.role !== 'Food Partner') {
    return <Navigate to="/" replace />
  }
  const records = getCountedHandovers(account.id, data.handovers, data.claims)
  if (records.length === 0) {
    return <Navigate to="/impact" replace />
  }

  const today = new Date()
  const totals = getImpactTotals(records)
  const pages = splitIntoPages(getCertificateRows(records), ROWS_PER_PAGE)
  // the oldest Handover decides where the period starts
  let oldestHandoverAt = records[0].handedOverAt
  records.forEach((record) => {
    if (record.handedOverAt < oldestHandoverAt) {
      oldestHandoverAt = record.handedOverAt
    }
  })
  const firstDate = formatIsoDate(oldestHandoverAt)
  const issueDate = formatIsoDate(today.toISOString())

  const info = {
    name: account.name,
    typeText: account.foodPartnerType + ' · ' + account.area + ', ' + account.state,
    kg: formatKg(totals.kg),
    handovers: totals.handovers,
    co2e: formatCo2e(totals.co2e),
    badge: getPartnerBadge(totals.kg),
    sharedWith: getSharedWithText(records),
    firstDate: firstDate,
    issueDate: issueDate,
    period: firstDate + ' to ' + issueDate,
    number: getCertificateNumber(account.id, today),
  }

  // Takes a picture of each full-size page and puts them in a PDF: page 1 landscape, the rest portrait
  async function handleDownload() {
    setMaking(true)
    setError('')
    try {
      // the two PDF libraries are big, so they are only loaded when the button is pressed
      const html2canvas = (await import('html2canvas')).default
      const { jsPDF } = await import('jspdf')
      // wait for the fonts, or the pictures would use plain ones
      await document.fonts.ready
      const pageElements = captureRef.current.querySelectorAll('.cert-page')
      let pdf = null
      for (let i = 0; i < pageElements.length; i++) {
        const isLandscape = i === 0
        const canvas = await html2canvas(pageElements[i], { scale: 2, backgroundColor: '#fffcee', useCORS: true })
        let orientation = 'portrait'
        if (isLandscape) {
          orientation = 'landscape'
        }
        if (pdf === null) {
          pdf = new jsPDF({ orientation: orientation, unit: 'mm', format: 'a4' })
        } else {
          pdf.addPage('a4', orientation)
        }
        // A4 is 297 by 210 mm landscape and 210 by 297 mm portrait; the picture fills the page
        let pageWidth = 210
        let pageHeight = 297
        if (isLandscape) {
          pageWidth = 297
          pageHeight = 210
        }
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pageWidth, pageHeight)
      }
      pdf.save('MealHub-impact-certificate-' + toDateText(today).replaceAll('-', '') + '.pdf')
    } catch (problem) {
      setError('Could not make the PDF: ' + problem.message)
    }
    setMaking(false)
  }

  // How small the pages are shown: the landscape page fits the area, and the portrait pages use the same scale
  const scale = Math.min(1, areaWidth / LANDSCAPE.width)
  const pageSizes = [LANDSCAPE, ...pages.map(() => PORTRAIT)]

  return (
    <div className="page">
      <div className="page-top">
        <BackButton />
        <h1>Impact certificate</h1>
      </div>

      <button className="main-button main-button-plain" onClick={handleDownload} disabled={making}>
        {making ? 'Making PDF…' : 'Download PDF'}
      </button>
      {error !== '' && <p className="error">{error}</p>}

      <div className="cert-area" ref={areaRef}>
        {/* the preview: each page is drawn at full size, then shrunk, and its box is as big as the shrunk page */}
        {pageSizes.map((size, index) => (
          <div key={index} className="cert-preview" style={{ width: size.width * scale, height: size.height * scale }}>
            <div className="cert-scaled" style={{ transform: 'scale(' + scale + ')' }}>
              {index === 0 ? (
                <CoverPage info={info} />
              ) : (
                <SummaryPage info={info} rows={pages[index - 1]} pageNumber={index} pageCount={pages.length} />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* the full-size copy that the PDF is made from. It is off-screen, not hidden, so it still draws. */}
      <div className="cert-capture" ref={captureRef} aria-hidden="true">
        <CoverPage info={info} />
        {pages.map((rows, index) => (
          <SummaryPage key={index} info={info} rows={rows} pageNumber={index + 1} pageCount={pages.length} />
        ))}
      </div>
    </div>
  )
}

export default ImpactCertificate
