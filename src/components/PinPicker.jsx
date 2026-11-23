import { useEffect, useState } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { searchPlaces } from '../data/store'
import { DEFAULT_MAP_ZOOM, PENANG_CENTRE, getAddressQuery, hasPin } from '../data/rules'

// The pin is a plain navy dot made with CSS (see .map-pin in style.css), so no marker image files are needed
const pinIcon = L.divIcon({ className: 'map-pin', iconSize: [26, 26], iconAnchor: [13, 13] })

// Moves the map to the place a search found. It is inside the map so it can use the map's own functions.
function MoveMap({ target }) {
  const map = useMap()
  useEffect(() => {
    if (target) {
      map.setView([target.lat, target.lng], 16)
    }
  }, [map, target])
  return null
}

// Moves the pin to the place that was tapped on the map
function TapToMove({ onPick }) {
  useMapEvents({
    click(event) {
      onPick({ lat: event.latlng.lat, lng: event.latlng.lng })
    },
  })
  return null
}

// A small map where a person puts their location. value is the pin ({ lat, lng }) or null when there is none yet.
// addressForm holds the address boxes, searched when the search box is empty. onChange({ lat, lng }) is called when the pin moves.
// The pin can be dragged, or the map tapped, or a place searched for. A search runs only on the Search button or Enter, never while typing.
function PinPicker({ value, addressForm, onChange }) {
  // the text typed in the search box
  const [searchText, setSearchText] = useState('')
  // true while a search is running
  const [searching, setSearching] = useState(false)
  // true when the last search found nothing
  const [notFound, setNotFound] = useState(false)
  // the places to choose from when a search finds more than one
  const [choices, setChoices] = useState([])
  // the place the map should move to (set by a search)
  const [target, setTarget] = useState(null)

  const pinned = hasPin(value)
  const centre = pinned ? value : PENANG_CENTRE

  // Moves the pin and the map to a place
  function goTo(place) {
    onChange({ lat: place.lat, lng: place.lng })
    setTarget({ lat: place.lat, lng: place.lng })
    setChoices([])
  }

  // Searches for the typed text, or for the address boxes when nothing is typed
  async function handleSearch() {
    let query = searchText.trim()
    if (query === '') {
      query = getAddressQuery(addressForm)
    }
    setSearching(true)
    setNotFound(false)
    setChoices([])
    const places = await searchPlaces(query)
    setSearching(false)
    if (places.length === 0) {
      setNotFound(true)
    } else if (places.length === 1) {
      goTo(places[0])
    } else {
      setChoices(places)
    }
  }

  // Enter runs the search, and must not submit the form the picker sits in
  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!searching) {
        handleSearch()
      }
    }
  }

  return (
    <div className="pin-picker">
      <div className="pin-picker-top">
        <span className="pin-picker-label">Your location on the map</span>
      </div>
      <div className="pin-search">
        <input
          type="text"
          className="pin-search-input"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search a place or address, e.g. Gurney Plaza"
        />
        <button type="button" className="small-button" onClick={handleSearch} disabled={searching}>
          {searching ? 'Searching…' : 'Search'}
        </button>
      </div>
      <p className="hint pin-search-hint">Leave it empty to search the address above.</p>
      {choices.length > 0 && (
        <div className="pin-choices">
          {choices.map((place, index) => (
            <button key={index} type="button" className="pin-choice" onClick={() => goTo(place)}>
              {place.name}
            </button>
          ))}
        </div>
      )}
      <MapContainer
        className="pin-map"
        center={[centre.lat, centre.lng]}
        zoom={pinned ? 16 : DEFAULT_MAP_ZOOM}
        scrollWheelZoom={false}
      >
        <TileLayer attribution="© OpenStreetMap contributors" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <MoveMap target={target} />
        <TapToMove onPick={onChange} />
        {pinned && (
          <Marker
            position={[value.lat, value.lng]}
            icon={pinIcon}
            draggable={true}
            eventHandlers={{
              dragend(event) {
                const spot = event.target.getLatLng()
                onChange({ lat: spot.lat, lng: spot.lng })
              },
            }}
          />
        )}
      </MapContainer>
      {notFound && <p className="hint">No place found. Try another search, or drag the pin.</p>}
      {!pinned && !notFound && <p className="hint">Search for your place, or tap the map to place the pin.</p>}
      {pinned && !notFound && <p className="hint">Drag the pin, or tap the map, to fix the spot.</p>}
    </div>
  )
}

export default PinPicker
