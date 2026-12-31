import { useState, useEffect, useMemo, useRef } from 'react'
import { X, Search, Check, MapPin, Globe, ArrowRight, RotateCcw, Compass } from 'lucide-react'
import '../../styles/locationModal.css'

export const DEFAULT_LOCATIONS = [
  { name: 'All Locations', query: '', count: 1399, icon: '🌍', category: 'all', desc: 'View all listed companion pets across Bangladesh' },
  { name: 'Dhaka', query: 'Dhaka', count: 659, icon: '📍', category: 'division', desc: 'Capital Division' },
  { name: 'Chittagong', query: 'Chittagong', count: 127, icon: '📍', category: 'division', desc: 'Port City Division' },
  { name: 'Sylhet', query: 'Sylhet', count: 157, icon: '📍', category: 'division', desc: 'Northeastern Division' },
  { name: 'Rajshahi', query: 'Rajshahi', count: 71, icon: '📍', category: 'division', desc: 'Silk City Division' },
  { name: 'Khulna', query: 'Khulna', count: 74, icon: '📍', category: 'division', desc: 'Southwestern Division' },
  { name: 'Barisal', query: 'Barisal', count: 42, icon: '📍', category: 'division', desc: 'Southern Coastal Division' },
  { name: 'Rangpur', query: 'Rangpur', count: 24, icon: '📍', category: 'division', desc: 'Northern Division' },
  { name: 'Mymensingh', query: 'Mymensingh', count: 12, icon: '📍', category: 'division', desc: 'Central Division' },
  { name: 'Mirpur', query: 'Mirpur', count: 102, icon: '📍', category: 'zone', desc: 'Dhaka Zone (DOHS, Sec 1-14)' },
  { name: 'Gulshan', query: 'Gulshan', count: 99, icon: '📍', category: 'zone', desc: 'Dhaka Diplomatic Zone' },
  { name: 'Uttara', query: 'Uttara', count: 82, icon: '📍', category: 'zone', desc: 'Dhaka North (Sectors 1-18)' },
  { name: 'Dhanmondi', query: 'Dhanmondi', count: 37, icon: '📍', category: 'zone', desc: 'Central Dhaka Suburb' },
  { name: 'Banani', query: 'Banani', count: 44, icon: '📍', category: 'zone', desc: 'Dhaka Commercial & Residential' },
  { name: 'Bashundhara', query: 'Bashundhara', count: 61, icon: '📍', category: 'zone', desc: 'Bashundhara R/A & Surroundings' },
]

export default function LocationModal({
  isOpen,
  onClose,
  selectedLocation = '',
  onSelectLocation,
  dynamicLocations = null,
  totalPets = 1399,
  totalCount = null,
  title = '',
  subtitle = '',
  entityName = 'Pets'
}) {
  const countToDisplay = totalCount !== null ? totalCount : totalPets
  const modalTitle = title || `Explore ${entityName} by Location`
  const modalSubtitle = subtitle || (
    entityName.toLowerCase() === 'shelters'
      ? 'Select a division or neighborhood across Bangladesh to instantly find partner animal shelters nearby.'
      : 'Select a division or neighborhood across Bangladesh to instantly view companion pets available nearby.'
  )

  const [searchTerm, setSearchTerm] = useState('')
  const [activeTab, setActiveTab] = useState('all') // 'all', 'division', 'zone'
  const searchInputRef = useRef(null)

  // Prevent background scrolling & auto focus on open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      const timer = setTimeout(() => {
        if (searchInputRef.current) searchInputRef.current.focus()
      }, 150)
      return () => {
        clearTimeout(timer)
        document.body.style.overflow = ''
      }
    } else {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  // ESC key closes modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Merge dynamic backend counts if present
  const locationsList = useMemo(() => {
    if (!dynamicLocations || dynamicLocations.length === 0) {
      return DEFAULT_LOCATIONS
    }
    return DEFAULT_LOCATIONS.map(item => {
      if (item.category === 'all') {
        return { 
          ...item, 
          count: countToDisplay || item.count,
          desc: `View all listed ${entityName.toLowerCase()} across Bangladesh`
        }
      }
      const match = dynamicLocations.find(d => d.name.toLowerCase() === item.name.toLowerCase())
      return match ? { ...item, count: match.count } : item
    })
  }, [dynamicLocations, countToDisplay, entityName])

  // Filtered by search & category
  const filteredLocations = useMemo(() => {
    let list = locationsList
    if (activeTab !== 'all') {
      list = list.filter(item => item.category === activeTab || item.category === 'all')
    }
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim()
      list = list.filter(item => 
        item.name.toLowerCase().includes(q) || 
        item.desc.toLowerCase().includes(q) ||
        item.query.toLowerCase().includes(q)
      )
    }
    return list
  }, [locationsList, activeTab, searchTerm])

  const allItem = useMemo(() => {
    return locationsList.find(item => item.category === 'all') || DEFAULT_LOCATIONS[0]
  }, [locationsList])

  const divisionItems = useMemo(() => {
    return filteredLocations.filter(item => item.category === 'division')
  }, [filteredLocations])

  const zoneItems = useMemo(() => {
    return filteredLocations.filter(item => item.category === 'zone')
  }, [filteredLocations])

  const showAllCard = useMemo(() => {
    if (activeTab === 'zone') return false
    if (!searchTerm.trim()) return true
    const q = searchTerm.toLowerCase().trim()
    return allItem.name.toLowerCase().includes(q) || 'all locations'.includes(q)
  }, [activeTab, searchTerm, allItem])

  const handleSelect = (query) => {
    onSelectLocation(query)
    // Smooth dismiss feedback
    setTimeout(() => {
      onClose()
    }, 100)
  }

  const isAllSelected = !selectedLocation

  return (
    <div 
      className={`location-modal-overlay ${isOpen ? 'open' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
    >
      <div className="location-modal-window">
        {/* Header */}
        <div className="location-modal-header">
          <div className="location-modal-top-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="location-modal-badge">
                <span className="location-modal-badge-dot" />
                Bangladesh Locations
              </span>
              <span className="location-modal-count-pill">
                15 Locations · {countToDisplay.toLocaleString()} {entityName}
              </span>
            </div>

            <button
              type="button"
              className="location-modal-close-btn"
              onClick={onClose}
              title="Close modal (Esc)"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <h2 id="location-modal-title" className="location-modal-title">
            {modalTitle}
          </h2>
          <p className="location-modal-subtitle">
            {modalSubtitle}
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="location-modal-controls">
          <div className="location-modal-search">
            <Search size={16} className="location-modal-search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              className="location-modal-search-input"
              placeholder="Filter locations (e.g. Dhaka, Mirpur, Sylhet)…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                style={{
                  position: 'absolute',
                  right: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--gray-400)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="location-modal-tabs">
            <button
              type="button"
              className={`location-modal-tab ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              🌍 All Locations (15)
            </button>
            <button
              type="button"
              className={`location-modal-tab ${activeTab === 'division' ? 'active' : ''}`}
              onClick={() => setActiveTab('division')}
            >
              🏛️ Major Divisions (8)
            </button>
            <button
              type="button"
              className={`location-modal-tab ${activeTab === 'zone' ? 'active' : ''}`}
              onClick={() => setActiveTab('zone')}
            >
              🏙️ Dhaka Zones (6)
            </button>
          </div>
        </div>

        {/* Scrollable Body with Grid */}
        <div className="location-modal-body">
          {/* Full Width Hero Card: All Locations */}
          {showAllCard && (
            <button
              type="button"
              className={`location-modal-hero-card ${isAllSelected ? 'active' : ''}`}
              onClick={() => handleSelect('')}
              title={`View all ${allItem.count.toLocaleString()} ${entityName.toLowerCase()} across Bangladesh`}
            >
              <div className="location-modal-hero-left">
                <div className="location-modal-hero-icon">
                  {allItem.icon}
                </div>
                <div>
                  <div className="location-modal-hero-name">
                    All Locations Across Bangladesh
                  </div>
                  <div className="location-modal-hero-desc">
                    Explore all {allItem.count.toLocaleString()} {entityName.toLowerCase()} listed nationwide without location restriction.
                  </div>
                </div>
              </div>

              <div className="location-modal-hero-right">
                <span className="location-modal-hero-count">
                  {allItem.count.toLocaleString()} {entityName}
                </span>
                {isAllSelected && (
                  <span className="location-modal-check-icon">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </div>
            </button>
          )}

          {/* Divisions Section */}
          {divisionItems.length > 0 && (
            <div>
              <div className="location-modal-section-title">
                <span>🏛️ Major Divisions ({divisionItems.length})</span>
                <span style={{ fontSize: '.72rem', color: 'var(--gray-500)' }}>Divisional Headquarters</span>
              </div>
              <div className="location-modal-grid">
                {divisionItems.map(item => {
                  const isSelected = selectedLocation.toLowerCase() === item.name.toLowerCase()
                  return (
                    <button
                      key={item.name}
                      type="button"
                      className={`location-modal-card ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSelect(item.query)}
                      title={`Filter ${entityName.toLowerCase()} in ${item.name} (${item.count.toLocaleString()})`}
                    >
                      <div className="location-modal-card-left">
                        <div className="location-modal-card-icon-wrap">
                          {item.icon}
                        </div>
                        <div className="location-modal-card-info">
                          <div className="location-modal-card-name">{item.name}</div>
                          <span className="location-modal-card-category">{item.desc}</span>
                        </div>
                      </div>

                      <div className="location-modal-card-right">
                        <span className="location-modal-card-count">
                          {item.count.toLocaleString()}
                        </span>
                        {isSelected && (
                          <span className="location-modal-check-icon">
                            <Check size={11} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Dhaka Zones Section */}
          {zoneItems.length > 0 && (
            <div>
              <div className="location-modal-section-title">
                <span>🏙️ Dhaka Neighborhoods & Zones ({zoneItems.length})</span>
                <span style={{ fontSize: '.72rem', color: 'var(--gray-500)' }}>High-Density Areas</span>
              </div>
              <div className="location-modal-grid">
                {zoneItems.map(item => {
                  const isSelected = selectedLocation.toLowerCase() === item.name.toLowerCase()
                  return (
                    <button
                      key={item.name}
                      type="button"
                      className={`location-modal-card ${isSelected ? 'active' : ''}`}
                      onClick={() => handleSelect(item.query)}
                      title={`Filter ${entityName.toLowerCase()} in ${item.name} (${item.count.toLocaleString()})`}
                    >
                      <div className="location-modal-card-left">
                        <div className="location-modal-card-icon-wrap">
                          {item.icon}
                        </div>
                        <div className="location-modal-card-info">
                          <div className="location-modal-card-name">{item.name}</div>
                          <span className="location-modal-card-category">{item.desc}</span>
                        </div>
                      </div>

                      <div className="location-modal-card-right">
                        <span className="location-modal-card-count">
                          {item.count.toLocaleString()}
                        </span>
                        {isSelected && (
                          <span className="location-modal-check-icon">
                            <Check size={11} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Empty Search Result */}
          {filteredLocations.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--gray-400)' }}>
              <Compass size={36} style={{ margin: '0 auto 12px', opacity: 0.5, color: 'var(--orange-400)' }} />
              <h4 style={{ color: 'var(--gray-200)', marginBottom: 6 }}>No locations found matching "{searchTerm}"</h4>
              <p style={{ fontSize: '.85rem', marginBottom: 14 }}>Try searching for Dhaka, Chittagong, Sylhet, Mirpur, or Gulshan.</p>
              <button 
                type="button" 
                className="btn btn-secondary btn-sm"
                onClick={() => setSearchTerm('')}
              >
                Clear Search
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="location-modal-footer">
          <div className="location-modal-footer-status">
            {selectedLocation ? (
              <span>
                Active filter: <strong style={{ color: 'var(--orange-400)' }}>📍 {selectedLocation}</strong>
              </span>
            ) : (
              <span>
                Active: <strong>🌍 All Locations ({countToDisplay.toLocaleString()} {entityName.toLowerCase()})</strong>
              </span>
            )}
          </div>

          <div className="location-modal-footer-actions">
            {selectedLocation && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => handleSelect('')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 12px', fontSize: '.82rem' }}
                title="Reset to all locations"
              >
                <RotateCcw size={13} /> Reset Filter
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onClose}
              style={{ padding: '8px 16px' }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onClose}
              style={{ padding: '8px 18px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <span>Explore {entityName}</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
