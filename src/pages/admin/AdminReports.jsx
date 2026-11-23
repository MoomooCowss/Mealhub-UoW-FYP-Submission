import { useState } from 'react'
import { Link } from 'react-router-dom'
import { markReportReviewed } from '../../data/store'
import {
  checkReviewNote,
  getReportCategories,
  getReportOpenText,
  getReportPillClass,
  getReportReviewedText,
  matchesSearch,
  sortReports,
} from '../../data/rules'
import { formatDateTime } from '../../data/dates'
import useWideScreen from '../../data/useWideScreen'
import Icon from '../../components/Icon'
import AdminTablePage, { AdminCount, AdminSearchBox, AdminTabs, getOpenCountPill } from './AdminTablePage'
import { ReportDetails, ReportItem } from './items'

// Who the food came from and who it went to, as { from, to }. A Receiver or Family reports the Food Partner,
// and a Food Partner reports the Receiver or Family.
function getFromTo(report) {
  if (report.reporterRole === 'Food Partner') {
    return { from: report.reporterName, to: report.reportedName }
  }
  return { from: report.reportedName, to: report.reporterName }
}

// Does a report fit what was typed in the search box? The item, the Food Partner or the Receiver.
function matchesReport(report, search) {
  return matchesSearch(search, [report.itemName, report.reporterName, report.reportedName])
}

// The panel for several ticked Open reports: one answer to mark all of them Reviewed.
// Each report is marked with the same store function as a single one, one after another.
function ReviewBatchPanel({ reports, onDone }) {
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleReviewed() {
    const message = checkReviewNote(answer)
    if (message !== '') {
      setError(message)
      return
    }
    setSaving(true)
    setError('')
    const problems = []
    for (const report of reports) {
      const result = await markReportReviewed(report.id, answer)
      if (result !== '') {
        problems.push(report.itemName + ': ' + result)
      }
    }
    setSaving(false)
    if (problems.length > 0) {
      setError('Some could not be marked. ' + problems.join(' '))
      return
    }
    onDone()
  }

  return (
    <>
      <p className="muted">{reports.map((report) => report.itemName).join(', ')}</p>
      <div className="report-block-label">ONE ANSWER FOR ALL OF THEM</div>
      <label>
        Answer both sides can read (5 to 200 characters)
        <textarea value={answer} maxLength={200} rows={4} onChange={(e) => setAnswer(e.target.value)} />
      </label>
      {error !== '' && <p className="error">{error}</p>}
      <div className="admin-actions">
        <button className="small-button small-button-solid" onClick={handleReviewed} disabled={saving}>
          Mark {reports.length} reviewed
        </button>
        <button className="small-button" onClick={onDone} disabled={saving}>
          Cancel
        </button>
      </div>
    </>
  )
}

// Admin detail page: the Problem reports, on the Open tab or the Reviewed tab.
function AdminReports({ data, account }) {
  const wide = useWideScreen()
  const [tab, setTab] = useState('Open')
  const [category, setCategory] = useState('all')
  // the search box of the phone view (the desktop table keeps its own)
  const [phoneSearch, setPhoneSearch] = useState('')

  if (account.role !== 'Admin') {
    return <p className="page empty">This page is for the Admin.</p>
  }

  const reports = sortReports(data.reports)
  const openCount = reports.filter((report) => report.status === 'Open').length
  const reviewedCount = reports.length - openCount
  const tabs = [
    { key: 'Open', label: 'Open (' + openCount + ')' },
    { key: 'Reviewed', label: 'Reviewed (' + reviewedCount + ')' },
  ]

  // the reports on this tab that fit the Problem filter
  const onTab = reports.filter((report) => report.status === tab && (category === 'all' || report.category === category))

  // The columns of the desktop table. The last line of the Reported column depends on the tab.
  const columns = [
    { label: 'PROBLEM', render: (report) => <span className={getReportPillClass(report.category)}>{report.category}</span> },
    {
      label: 'FOOD · FROM → TO',
      render: (report) => (
        <>
          <strong>{report.itemName}</strong>
          <span className="admin-cell-sub">
            {getFromTo(report).from} → {getFromTo(report).to}
          </span>
        </>
      ),
    },
    {
      label: 'REPORTED',
      render: (report) => (
        <>
          {formatDateTime(report.createdAt)}
          <span className="admin-cell-sub">{report.status === 'Open' ? getReportOpenText(report) : getReportReviewedText(report)}</span>
        </>
      ),
    },
  ]

  const filters = [
    {
      label: 'Problem',
      value: category,
      options: [{ value: 'all', label: 'All' }].concat(getReportCategories('Receiver').map((name) => ({ value: name, label: name }))),
      onChange: setCategory,
    },
  ]

  // on a wide screen: the table with the detail panel
  if (wide) {
    return (
      <AdminTablePage
        title="Problem reports"
        intro="Reports about a Handover from Receivers, Families and Food Partners. Open ones come first."
        listTitle={
          <>
            Problem reports <AdminCount {...getOpenCountPill(openCount)} total={reports.length} />
          </>
        }
        emptyText={reports.filter((report) => report.status === tab).length === 0 ? 'No ' + tab + ' Problem reports.' : 'Nothing matches your search.'}
        panelLabel="report"
        items={onTab}
        getId={(report) => report.id}
        columns={columns}
        tabs={tabs}
        tabKey={tab}
        onTabChange={setTab}
        searchPlaceholder="Search item, Food Partner or Receiver"
        matchesSearch={matchesReport}
        filters={filters}
        selectable={tab === 'Open'}
        getBatchPanel={(selected, clearSelection) => ({
          pill: selected.length + ' selected',
          heading: 'Mark ' + selected.length + ' reviewed',
          body: <ReviewBatchPanel reports={selected} onDone={clearSelection} />,
        })}
        getPanel={(report) => ({
          pill: report.status,
          pillUrgent: report.status === 'Open',
          heading: report.category + ': ' + report.itemName,
          body: <ReportDetails report={report} data={data} adminId={account.id} />,
        })}
      />
    )
  }

  const phoneShown = reports.filter((report) => report.status === tab && matchesReport(report, phoneSearch))

  return (
    <div className="page">
      <Link to="/admin" className="admin-back">
        <Icon name="back" size={18} />
        Admin
      </Link>
      <h1>
        Problem reports <span className="count-pill">{openCount} open</span>
      </h1>
      <AdminTabs tabs={tabs} tabKey={tab} onTabChange={setTab} />
      <div className="admin-tools">
        <AdminSearchBox value={phoneSearch} onChange={setPhoneSearch} placeholder="Search item, Food Partner or Receiver" />
      </div>
      {reports.length === 0 && <p className="empty">No Problem reports.</p>}
      {reports.length > 0 && phoneShown.length === 0 && <p className="empty">Nothing matches your search.</p>}
      {phoneShown.map((report) => (
        <ReportItem key={report.id} report={report} data={data} adminId={account.id} />
      ))}
    </div>
  )
}

export default AdminReports
