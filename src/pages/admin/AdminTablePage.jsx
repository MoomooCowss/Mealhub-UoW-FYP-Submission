import { useEffect, useState } from 'react'

// The desktop layout shared by the five Admin detail pages: a title and a line of explanation, then two cards side by side.
// The left card is a table of the items. The right card is the detail panel of the selected item.
// Props:
//   title, intro   the page title and the line under it
//   listTitle      the heading of the table card: a word, or a node such as <>Requests <AdminCount ... /></>
//   emptyText      the sentence shown instead of the table when there are no items
//   panelLabel     what one item is called, for screen readers, such as "account"
//   items, getId   the items, and a function that gives the id of one item
//   columns        the table columns: { label, render(item), mono }. The first column holds the select button.
//   getPanel       a function that gives { pill, pillUrgent, heading, body } for the selected item
// Optional props (a page that leaves them out looks and works as before):
//   tabs, tabKey, onTabChange   underline tabs above the tools row: tabs is a list of { key, label }, tabKey the selected key
//   searchPlaceholder, matchesSearch   a search box that filters the rows as you type; matchesSearch(item, search) says if a row fits
//   filters        round select pills: a list of { label, value, options: [{ value, label }], onChange(value) }
//   selectable, getBatchPanel   tick boxes in front of the rows; getBatchPanel(selectedItems, clearSelection) gives
//                  { pill, heading, body } for the panel that replaces the row panel while at least one row is ticked
function AdminTablePage({
  title,
  intro,
  listTitle,
  emptyText,
  panelLabel,
  items,
  getId,
  columns,
  getPanel,
  tabs,
  tabKey,
  onTabChange,
  searchPlaceholder,
  matchesSearch,
  filters,
  selectable,
  getBatchPanel,
}) {
  // the id of the item the Admin clicked, or '' when none was clicked yet
  const [selectedId, setSelectedId] = useState('')
  // what is typed in the search box
  const [search, setSearch] = useState('')
  // the ids of the rows with a tick
  const [tickedIds, setTickedIds] = useState([])

  // the rows shown: all of them, or the ones that fit the search
  let shown = items
  if (matchesSearch && search.trim() !== '') {
    shown = items.filter((item) => matchesSearch(item, search))
  }
  const shownIds = shown.map((item) => getId(item))

  // Ticks drop the rows that are no longer shown (after a search, a filter, another tab or an action)
  useEffect(() => {
    if (tickedIds.some((id) => !shownIds.includes(id))) {
      setTickedIds(tickedIds.filter((id) => shownIds.includes(id)))
    }
  })

  const selectedItems = shown.filter((item) => tickedIds.includes(getId(item)))
  const batchOn = selectable && getBatchPanel && selectedItems.length > 0

  // If nothing is selected, or the selected item has left the list (for example it was Verified), show the first item
  let selected = shown.find((item) => getId(item) === selectedId)
  if (!selected) {
    selected = shown[0]
  }

  function clearSelection() {
    setTickedIds([])
  }

  // Ticks or unticks one row
  function handleTick(id) {
    if (tickedIds.includes(id)) {
      setTickedIds(tickedIds.filter((entry) => entry !== id))
    } else {
      setTickedIds([...tickedIds, id])
    }
  }

  // The box in the header: ticks every row shown, or clears them when they are all ticked already
  function handleTickAll() {
    if (selectedItems.length === shown.length) {
      setTickedIds([])
    } else {
      setTickedIds(shownIds)
    }
  }

  // Clicking a row opens its own panel, which clears the ticks
  function handleRowClick(id) {
    setSelectedId(id)
    setTickedIds([])
  }

  let tableEmptyText = emptyText
  if (items.length > 0 && shown.length === 0) {
    tableEmptyText = 'Nothing matches your search.'
  }

  return (
    <div className="page admin-desktop-page">
      <h1>{title}</h1>
      <p className="muted">{intro}</p>

      <div className="admin-split">
        <div className="admin-card admin-list-card">
          <h2>{listTitle}</h2>

          {tabs && <AdminTabs tabs={tabs} tabKey={tabKey} onTabChange={onTabChange} />}

          {(matchesSearch || filters) && (
            <div className="admin-tools">
              {matchesSearch && <AdminSearchBox value={search} onChange={setSearch} placeholder={searchPlaceholder} />}
              {filters &&
                filters.map((filter) => {
                  const current = filter.options.find((option) => option.value === filter.value)
                  return (
                    <label key={filter.label} className="admin-filter">
                      <span>
                        {filter.label}: {current ? current.label : ''} ▾
                      </span>
                      <select value={filter.value} aria-label={filter.label} onChange={(e) => filter.onChange(e.target.value)}>
                        {filter.options.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )
                })}
            </div>
          )}

          {batchOn && (
            <div className="admin-batch-bar">
              <span>{selectedItems.length} selected</span>
              <button className="admin-batch-clear" onClick={clearSelection}>
                Clear
              </button>
            </div>
          )}

          {shown.length === 0 && <p className="empty">{tableEmptyText}</p>}
          {shown.length > 0 && (
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    {selectable && (
                      <th className="admin-check-cell">
                        <input
                          type="checkbox"
                          aria-label="Tick all rows shown"
                          checked={selectedItems.length === shown.length}
                          ref={(box) => {
                            if (box) {
                              box.indeterminate = selectedItems.length > 0 && selectedItems.length < shown.length
                            }
                          }}
                          onChange={handleTickAll}
                        />
                      </th>
                    )}
                    {columns.map((column) => (
                      <th key={column.label}>{column.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((item) => {
                    const id = getId(item)
                    const isTicked = tickedIds.includes(id)
                    // while rows are ticked the right panel is the batch panel, so no single row is marked as selected
                    const isSelected = !batchOn && selected && id === getId(selected)
                    let rowClass = 'admin-row-click'
                    if (isTicked) {
                      rowClass = 'admin-row-ticked'
                    } else if (isSelected) {
                      rowClass = 'admin-row-selected'
                    }
                    return (
                      <tr key={id} className={rowClass} onClick={() => handleRowClick(id)}>
                        {selectable && (
                          <td className="admin-check-cell" onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" aria-label={'Tick ' + id} checked={isTicked} onChange={() => handleTick(id)} />
                          </td>
                        )}
                        {columns.map((column, index) => (
                          <td key={column.label} className={column.mono ? 'admin-mono' : ''}>
                            {/* the whole row is clickable; the button is there so the keyboard can select a row too */}
                            {index === 0 ? (
                              <button
                                className="admin-name-button"
                                aria-current={isSelected}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleRowClick(id)
                                }}
                              >
                                {column.render(item)}
                              </button>
                            ) : (
                              column.render(item)
                            )}
                          </td>
                        ))}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {batchOn && <AdminPanel key="batch" panelLabel="batch" panel={getBatchPanel(selectedItems, clearSelection)} />}
        {!batchOn && selected && <AdminPanel key={getId(selected)} panelLabel={panelLabel} panel={getPanel(selected)} />}
      </div>
    </div>
  )
}

// The count after a list heading: a coloured pill with the number that matters, then a grey "of 3".
// text is the pill's words, such as "1 open". tone is 'amber' (something to look at) or 'green' (all fine).
// total is how many there are in all.
export function AdminCount({ text, tone, total }) {
  return (
    <span className="admin-count">
      <span className={'status-pill status-pill-' + tone}>{text}</span>
      <span className="admin-count-total">of {total}</span>
    </span>
  )
}

// The pill words and colour for a count of open items: "1 open" in amber, or "None open" in green when there are none
export function getOpenCountPill(open) {
  if (open === 0) {
    return { text: 'None open', tone: 'green' }
  }
  return { text: open + ' open', tone: 'amber' }
}

// The underline tabs above a table or a list of cards. tabs is a list of { key, label }, tabKey the selected key.
export function AdminTabs({ tabs, tabKey, onTabChange }) {
  return (
    <div className="admin-tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          aria-selected={tab.key === tabKey}
          className={tab.key === tabKey ? 'admin-tab admin-tab-on' : 'admin-tab'}
          onClick={() => onTabChange(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

// The rounded search box with the "⌕" icon, on the desktop table and above the phone cards
export function AdminSearchBox({ value, onChange, placeholder }) {
  return (
    <label className="admin-search">
      <span className="admin-search-icon" aria-hidden="true">
        ⌕
      </span>
      <input type="search" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

// The detail panel: a status pill, the item's name, then its details and actions.
// The key above makes a new panel (with empty boxes) every time another item is selected.
function AdminPanel({ panelLabel, panel }) {
  return (
    <section className="admin-card admin-panel" aria-label={'Selected ' + panelLabel}>
      <span className={panel.pillUrgent ? 'badge badge-urgent' : 'badge'}>{panel.pill}</span>
      <h2 className="admin-panel-heading">{panel.heading}</h2>
      {panel.body}
    </section>
  )
}

export default AdminTablePage
