import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, MapPin, Star, CheckCircle, Building2, ChevronLeft, ChevronRight, X, Award, SlidersHorizontal, ShieldCheck, HeartHandshake, Activity } from 'lucide-react'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { getShelters, getShelterLocations } from '../../api/shelterApi'
import LocationModal from '../../components/pets/LocationModal'
import LocationShareModal from '../../components/ui/LocationShareModal'
import '../../styles/locationModal.css'

function ShelterCardSkeleton() {
  return (
    <div className="shelter-card-skeleton" style={{ padding: 22, display: 'flex', flexDirection: 'column', minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
      <div style={{ display: 'flex', gap: 14, marginBottom: 16, minWidth: 0 }}>
        <div className="skeleton-box" style={{ width: 68, height: 68, borderRadius: 'var(--radius-md)', flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="skeleton-box" style={{ width: '65%', height: 20, marginBottom: 8, borderRadius: 6 }} />
          <div className="skeleton-box" style={{ width: '45%', height: 14, borderRadius: 4 }} />
        </div>
      </div>
      <div style={{ marginBottom: 20 }}>
        <div className="skeleton-box" style={{ width: '100%', height: 14, marginBottom: 8, borderRadius: 4 }} />
        <div className="skeleton-box" style={{ width: '75%', height: 14, borderRadius: 4 }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto', paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="skeleton-box" style={{ width: '32%', height: 18, borderRadius: 999 }} />
        <div className="skeleton-box" style={{ width: '28%', height: 22, borderRadius: 999 }} />
      </div>
    </div>
  )
}

function ShelterCard({ shelter, onLocationClick, onOpenMap }) {
  const [imgError, setImgError] = useState(false)
  const logoSrc = shelter.logo || shelter.owner_avatar

  return (
    <Link to={`/shelters/${shelter.id}`} style={{ textDecoration: 'none', display: 'block', height: '100%', minWidth: 0 }}>
      <div className="shelter-card-wrapper" style={{ padding: 22, height: '100%', display: 'flex', flexDirection: 'column', minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', gap: 14, marginBottom: 14, minWidth: 0 }}>
          {logoSrc && !imgError ? (
            <div className="shelter-logo-box">
              <img
                src={logoSrc}
                alt={shelter.name}
                className="shelter-logo-img"
                onError={() => setImgError(true)}
              />
            </div>
          ) : (
            <div
              className="shelter-logo-box"
              style={{
                background: 'linear-gradient(135deg, #10b981, #059669)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.7rem'
              }}
            >
              🏠
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, minWidth: 0, width: '100%' }}>
              <h3 
                style={{ 
                  fontWeight: 700, 
                  fontSize: '1.02rem', 
                  color: 'var(--gray-100)', 
                  overflow: 'hidden', 
                  textOverflow: 'ellipsis', 
                  whiteSpace: 'nowrap', 
                  margin: 0,
                  flex: 1,
                  minWidth: 0
                }}
                title={shelter.name}
              >
                {shelter.name}
              </h3>
              {shelter.is_verified && (
                <span title="Verified Shelter" style={{ display: 'inline-flex', flexShrink: 0 }}>
                  <CheckCircle size={16} style={{ color: '#10b981' }} />
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 0 }}>
              <p 
                style={{ 
                  color: 'var(--gray-400)', 
                  fontSize: '.82rem', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 4, 
                  margin: 0, 
                  minWidth: 0,
                  cursor: onLocationClick ? 'pointer' : 'default',
                  transition: 'color 0.15s ease'
                }}
                onClick={(e) => {
                  if (onLocationClick) {
                    e.preventDefault()
                    e.stopPropagation()
                    const loc = shelter.location || shelter.address
                    if (loc) {
                      const parts = loc.split(',')
                      const city = parts[parts.length - 1].trim() || loc
                      onLocationClick(city)
                    }
                  }
                }}
                onMouseEnter={(e) => {
                  if (onLocationClick) e.currentTarget.style.color = 'var(--orange-400)'
                }}
                onMouseLeave={(e) => {
                  if (onLocationClick) e.currentTarget.style.color = 'var(--gray-400)'
                }}
                title={onLocationClick ? `Filter shelters in ${shelter.location || shelter.address || 'location'}` : undefined}
              >
                <MapPin size={12} style={{ color: 'var(--primary)', flexShrink: 0 }} /> 
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>
                  {shelter.location || shelter.address || 'Bangladesh'}
                </span>
              </p>
              {onOpenMap && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    onOpenMap(shelter)
                  }}
                  title="View on Google Maps & Share"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    background: 'rgba(216, 117, 89,0.12)',
                    border: '1px solid rgba(216, 117, 89,0.3)',
                    color: 'var(--orange-400)',
                    borderRadius: 6,
                    padding: '2px 7px',
                    fontSize: '.72rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                    transition: 'all 0.15s ease'
                  }}
                >
                  🗺️ Map
                </button>
              )}
            </div>
          </div>
        </div>

        {shelter.description && (
          <p
            style={{
              color: 'var(--gray-400)',
              fontSize: '.84rem',
              lineHeight: 1.55,
              marginBottom: 16,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden'
            }}
          >
            {shelter.description}
          </p>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.06)', gap: 8, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, flexShrink: 1 }}>
            <Star size={15} style={{ color: '#f59e0b', fill: '#f59e0b', flexShrink: 0 }} />
            <span style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--gray-100)', flexShrink: 0 }}>
              {parseFloat(shelter.rating_avg || 0).toFixed(1)}
            </span>
            <span style={{ color: 'var(--gray-500)', fontSize: '.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
              ({shelter.total_reviews} reviews)
            </span>
          </div>

          <span
            style={{
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#059669',
              fontSize: '.76rem',
              fontWeight: 600,
              padding: '3px 10px',
              borderRadius: 'var(--radius-full)',
              flexShrink: 0,
              whiteSpace: 'nowrap'
            }}
          >
            Capacity: {shelter.capacity}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default function ShelterListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [shelters, setShelters] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState(null)

  const [page, setPage] = useState(1)
  const pageSize = 24

  const [locationData, setLocationData] = useState({ total_shelters: 230, all_locations: [], popular_cities: [] })
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false)
  const [selectedShelterForMap, setSelectedShelterForMap] = useState(null)

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    location: searchParams.get('location') || '',
    is_verified: searchParams.get('is_verified') || '',
    ordering: searchParams.get('ordering') || 'random'
  })

  const [debouncedSearch, setDebouncedSearch] = useState(filters.search)
  const [debouncedLocation, setDebouncedLocation] = useState(filters.location)

  useEffect(() => {
    try {
      AOS.init({ duration: 800, once: true })
    } catch (e) {
      console.error('AOS init error', e)
    }
    getShelterLocations()
      .then(res => setLocationData(res.data || { total_shelters: 230, all_locations: [], popular_cities: [] }))
      .catch(() => {})
  }, [])

  // Sync state if URL query params change (e.g. from external links or browser navigation)
  useEffect(() => {
    const locParam = searchParams.get('location') || ''
    const searchParam = searchParams.get('search') || ''
    const verifiedParam = searchParams.get('is_verified') || ''
    const orderingParam = searchParams.get('ordering') || 'random'

    setFilters(f => {
      if (
        f.location !== locParam ||
        f.search !== searchParam ||
        f.is_verified !== verifiedParam ||
        f.ordering !== orderingParam
      ) {
        return {
          ...f,
          location: locParam,
          search: searchParam,
          is_verified: verifiedParam,
          ordering: orderingParam
        }
      }
      return f
    })
  }, [searchParams])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search)
      setDebouncedLocation(filters.location)
      setPage(1)
    }, 350)
    return () => clearTimeout(timer)
  }, [filters.search, filters.location])

  const fetchShelters = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const activeFilters = {
        ...filters,
        search: debouncedSearch,
        location: debouncedLocation,
        page: page,
        page_size: pageSize
      }
      if (filters.ordering === 'random') {
        activeFilters.random = 'true'
        delete activeFilters.ordering
      }
      const params = Object.fromEntries(Object.entries(activeFilters).filter(([, v]) => v !== '' && v !== null && v !== undefined))
      const { data } = await getShelters(params)

      if (data && data.results) {
        let results = data.results
        if (filters.ordering === 'random') {
          let lastShownShelters = []
          try {
            lastShownShelters = JSON.parse(sessionStorage.getItem('pawhub_recent_shelter_ids') || '[]')
          } catch (e) {
            lastShownShelters = []
          }
          const lastSet = new Set(lastShownShelters)
          const fresh = results.filter(s => !lastSet.has(s.id))
          const repeated = results.filter(s => lastSet.has(s.id))
          results = fresh.length >= 10 ? [...fresh, ...repeated] : results

          try {
            sessionStorage.setItem('pawhub_recent_shelter_ids', JSON.stringify(results.slice(0, 24).map(s => s.id)))
          } catch (e) {}
        }
        setShelters(results)
        setTotal(data.count || 0)
      } else if (Array.isArray(data)) {
        setShelters(data)
        setTotal(data.length)
      } else {
        setShelters([])
        setTotal(0)
      }
    } catch (err) {
      console.error('Error fetching shelters:', err)
      setError(err.message || 'Failed to load shelters')
      setShelters([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [filters.is_verified, filters.ordering, debouncedSearch, debouncedLocation, page])

  useEffect(() => {
    fetchShelters()
  }, [fetchShelters])

  const update = (key, val) => {
    setFilters(f => ({ ...f, [key]: val }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters({
      search: '',
      location: '',
      is_verified: '',
      ordering: 'random'
    })
    setSearchParams({}, { replace: true })
    setPage(1)
  }

  const handlePageChange = (newPage) => {
    setPage(newPage)
    window.scrollTo({ top: 180, behavior: 'smooth' })
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1
  const endIdx = Math.min(page * pageSize, total)

  // Generate pagination buttons with ellipsis
  const getPageNumbers = () => {
    const pages = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      pages.push(1)
      if (page > 3) pages.push('...')
      const start = Math.max(2, page - 1)
      const end = Math.min(totalPages - 1, page + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (page < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  }

  const hasActiveFilters = Boolean(
    filters.search || filters.location || filters.is_verified || (filters.ordering !== 'random' && filters.ordering !== '-rating_avg')
  )

  return (
    <div>
      {/* Redesigned Premium Hero Header */}
      <section className="premium-hero-header shelter-theme" data-aos="fade-down" style={{ paddingTop: '36px', paddingBottom: '36px' }}>
        <div className="container" style={{ maxWidth: 960 }}>
          <h1 className="premium-hero-title" style={{ marginTop: 0 }}>
            Find a Partner <span className="hero-highlight-gradient-orange">Shelter & Sanctuary</span>
          </h1>

          <p className="premium-hero-desc">
            Discover {total > 0 ? `${total} verified shelters` : 'shelters'} across Bangladesh offering emergency rescue, medical rehabilitation, quality boarding, and loving pet adoptions.
          </p>

          <div className="premium-hero-chips">
            <div className="premium-hero-chip">
              <ShieldCheck size={14} color="var(--orange-400)" />
              <span>100% Verified Sanctuaries</span>
            </div>
            <div className="premium-hero-chip">
              <Activity size={14} color="#ef4444" />
              <span>24/7 Emergency Medical Care</span>
            </div>
            <div className="premium-hero-chip">
              <HeartHandshake size={14} color="var(--orange-400)" />
              <span>Free Pet Adoptions & Fostering</span>
            </div>
            <div className="premium-hero-chip">
              <MapPin size={14} color="var(--orange-400)" />
              <span>15+ Cities Across Bangladesh</span>
            </div>
          </div>
        </div>
      </section>

      <div className="page-wrapper" style={{ paddingTop: 0 }}>
        <div className="container" style={{ width: '100%', maxWidth: 1280, margin: '0 auto', padding: '0 20px', boxSizing: 'border-box' }}>

          {/* Filter Panel */}
          <div style={{ background: 'var(--gray-900)', border: '1px solid var(--gray-800)', borderRadius: 'var(--radius-lg)', padding: 14, marginBottom: 20 }} data-aos="fade-up">
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {/* Search Box */}
              <div className="search-wrap" style={{ flex: '1 1 200px', minWidth: 180 }}>
                <Search size={16} className="search-icon" />
                <input
                  className="form-input"
                  placeholder="Search shelter name, location, or description…"
                  value={filters.search}
                  onChange={e => update('search', e.target.value)}
                  style={{ paddingLeft: 42, width: '100%' }}
                />
              </div>

              {/* Location Popup Modal Trigger Button */}
              <button
                type="button"
                className={`location-modal-trigger-btn ${filters.location ? 'has-filter' : ''}`}
                onClick={() => setIsLocationModalOpen(true)}
                title="Open Location Explorer Popup"
              >
                <MapPin size={16} color="var(--orange-400)" />
                <span>{filters.location ? `📍 ${filters.location}` : '🌍 Select Location'}</span>
                <span className="location-modal-trigger-badge">
                  {filters.location ? 'Filtered' : '15 Cities'}
                </span>
                <SlidersHorizontal size={13} style={{ opacity: 0.75 }} />
              </button>

              {/* Dedicated Location Input */}
              <div className="search-wrap" style={{ flex: '1 1 180px', minWidth: 170, position: 'relative' }}>
                <MapPin size={16} className="search-icon" style={{ color: filters.location ? 'var(--orange-400)' : 'var(--gray-500)' }} />
                <input
                  className="form-input"
                  placeholder="Enter location (e.g. Dhaka)…"
                  value={filters.location}
                  onChange={e => update('location', e.target.value)}
                  style={{
                    paddingLeft: 42,
                    paddingRight: filters.location ? 32 : 12,
                    width: '100%',
                    borderColor: filters.location ? 'var(--orange-400)' : undefined
                  }}
                />
                {filters.location && (
                  <button
                    type="button"
                    onClick={() => update('location', '')}
                    style={{
                      position: 'absolute',
                      right: 10,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--gray-400)',
                      cursor: 'pointer',
                      padding: 2,
                      display: 'flex',
                      alignItems: 'center'
                    }}
                    title="Clear location"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Verification status */}
              <select
                className="form-select"
                style={{ flex: '1 1 140px', minWidth: 130 }}
                value={filters.is_verified}
                onChange={e => update('is_verified', e.target.value)}
              >
                <option value="">All Verification</option>
                <option value="true">✓ Verified Shelters</option>
                <option value="false">⏳ Pending Verification</option>
              </select>

              {/* Ordering */}
              <select
                className="form-select"
                style={{ flex: '1 1 150px', minWidth: 140 }}
                value={filters.ordering}
                onChange={e => update('ordering', e.target.value)}
              >
                <option value="random">🎲 Random / Fresh</option>
                <option value="-rating_avg">Highest Rated</option>
                <option value="-capacity">Largest Capacity</option>
                <option value="name">Name (A → Z)</option>
                <option value="-created_at">Newest First</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={clearFilters}
                  style={{ color: '#ef4444', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <X size={15} /> Reset
                </button>
              )}
            </div>
          </div>

          {/* Results Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ color: 'var(--gray-400)', fontSize: '.88rem', fontWeight: 500 }}>
              Showing <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{startIdx}–{endIdx}</span> of <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{total.toLocaleString()}</span> shelters
              {filters.location && (
                <span style={{ marginLeft: 8, background: 'rgba(216, 117, 89,0.12)', color: 'var(--orange-400)', padding: '3px 10px', borderRadius: 999, fontSize: '.8rem', fontWeight: 700, border: '1px solid rgba(216, 117, 89,0.25)' }}>
                  📍 in "{filters.location}"
                </span>
              )}
            </div>

            <div style={{ color: 'var(--gray-400)', fontSize: '.84rem' }}>
              Page <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{page}</span> of <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{totalPages}</span>
            </div>
          </div>

          {/* Shelter Grid */}
          {loading ? (
            <div className="shelter-grid">
              {[1, 2, 3, 4, 5, 6].map(n => (
                <ShelterCardSkeleton key={n} />
              ))}
            </div>
          ) : error ? (
            <div className="alert alert-error" style={{ textAlign: 'center', padding: '40px' }}>
              <p style={{ marginBottom: '12px' }}>Failed to load shelters</p>
              <button onClick={fetchShelters} className="btn btn-primary btn-sm">Try Again</button>
            </div>
          ) : shelters.length === 0 ? (
            <div className="empty-state" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '60px 20px' }}>
              <div className="empty-icon"><Building2 size={56} style={{ opacity: .3 }} /></div>
              <h3 style={{ marginTop: 14 }}>
                {filters.location ? `No shelters found in "${filters.location}"` : 'No shelters found'}
              </h3>
              <p>
                {filters.location 
                  ? 'Try exploring other popular locations like Dhaka, Chittagong, Sylhet, or clear the location filter to see all shelters.'
                  : 'Try adjusting your filters or search terms.'}
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                {filters.location && (
                  <button className="btn btn-secondary btn-sm" onClick={() => update('location', '')}>
                    Clear Location
                  </button>
                )}
                <button className="btn btn-primary btn-sm" onClick={clearFilters}>
                  Show All Shelters
                </button>
              </div>
            </div>
          ) : (
            <div className="shelter-grid">
              {shelters.map((s) => (
                <ShelterCard 
                  key={s.id} 
                  shelter={s} 
                  onLocationClick={(loc) => update('location', loc)} 
                  onOpenMap={(shelter) => setSelectedShelterForMap(shelter)}
                />
              ))}
            </div>
          )}

          {/* Dynamic Centered Pagination Bar */}
          {!loading && totalPages > 1 && (
            <div className="ph-pagination-wrap">
              <button
                type="button"
                className="ph-pagination-btn"
                disabled={page === 1}
                onClick={() => handlePageChange(page - 1)}
              >
                <ChevronLeft size={16} style={{ marginRight: 4 }} /> Prev
              </button>

              {getPageNumbers().map((pNum, idx) => {
                if (pNum === '...') {
                  return (
                    <span key={`ellipsis-${idx}`} className="ph-pagination-ellipsis">
                      …
                    </span>
                  )
                }
                const isActive = page === pNum
                return (
                  <button
                    key={`page-${pNum}`}
                    type="button"
                    className={`ph-pagination-num ${isActive ? 'active' : ''}`}
                    onClick={() => handlePageChange(pNum)}
                  >
                    {pNum}
                  </button>
                )
              })}

              <button
                type="button"
                className="ph-pagination-btn"
                disabled={page === totalPages}
                onClick={() => handlePageChange(page + 1)}
              >
                Next <ChevronRight size={16} style={{ marginLeft: 4 }} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Location Selector Popup Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        selectedLocation={filters.location}
        onSelectLocation={(loc) => update('location', loc)}
        dynamicLocations={locationData.all_locations || locationData.popular_cities}
        totalCount={locationData.total_shelters || total || 230}
        title="Explore Shelters by Location"
        subtitle="Select a division or neighborhood across Bangladesh to instantly find partner animal shelters nearby."
        entityName="Shelters"
      />

      {/* Google Map Location & Share Modal */}
      <LocationShareModal
        isOpen={!!selectedShelterForMap}
        onClose={() => setSelectedShelterForMap(null)}
        title={selectedShelterForMap?.name}
        subtitle="Shelter Location & Directions"
        locationName={selectedShelterForMap?.address || selectedShelterForMap?.location}
        latitude={selectedShelterForMap?.latitude}
        longitude={selectedShelterForMap?.longitude}
      />
    </div>
  )
}
