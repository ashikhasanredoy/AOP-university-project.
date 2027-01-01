import { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X, Heart, Tag, ChevronLeft, ChevronRight, Sparkles, Filter, MapPin, ShieldCheck } from 'lucide-react'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { getPets, getPetCategoryCounts, getPetLocations } from '../../api/petApi'
import { PET_EMOJI, STATUS_BADGE, LISTING_BADGE, PET_TYPES } from '../../utils/constants'
import { ageLabel, formatPrice, capitalize } from '../../utils/helpers'
import AdoptionDogInBox from '../../components/ui/AdoptionDogInBox'
import LocationModal, { DEFAULT_LOCATIONS } from '../../components/pets/LocationModal'

function PetCardSkeleton() {
  return (
    <div className="pet-card-skeleton">
      <div className="skeleton-box" style={{ width: '100%', height: 200, borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0' }} />
      <div style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div className="skeleton-box" style={{ width: '55%', height: 20, borderRadius: 6 }} />
          <div className="skeleton-box" style={{ width: '28%', height: 20, borderRadius: 999 }} />
        </div>
        <div className="skeleton-box" style={{ width: '75%', height: 14, marginBottom: 16, borderRadius: 4 }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="skeleton-box" style={{ width: '32%', height: 18, borderRadius: 999 }} />
          <div className="skeleton-box" style={{ width: '35%', height: 18, borderRadius: 6 }} />
        </div>
      </div>
    </div>
  )
}

function PetCard({ pet, onLocationClick }) {
  const [imgError, setImgError] = useState(false)
  const emoji = PET_EMOJI[pet.pet_type] || '🐾'

  return (
    <Link to={`/pets/${pet.id}`} style={{ textDecoration: 'none', display: 'block', height: '100%' }}>
      <div className="pet-card-wrapper">
        <div className="pet-img-container">
          {pet.photo && !imgError ? (
            <img
              src={pet.photo}
              alt={pet.name}
              className="pet-img"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="pet-img-placeholder">{emoji}</div>
          )}

          {/* Quick status pill on image */}
          <div style={{ position: 'absolute', top: 10, left: 10 }}>
            <span className={`badge ${STATUS_BADGE[pet.status] || 'badge-default'}`} style={{ backdropFilter: 'blur(8px)', boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
              {capitalize(pet.status)}
            </span>
          </div>

          <div style={{ position: 'absolute', top: 10, right: 10 }}>
            <span className={`badge ${LISTING_BADGE[pet.listing_type] || 'badge-primary'}`} style={{ backdropFilter: 'blur(8px)', boxShadow: '0 2px 8px rgba(0,0,0,0.3)' }}>
              {capitalize(pet.listing_type)}
            </span>
          </div>
        </div>

        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <h3 style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--gray-100)', margin: 0 }}>{pet.name}</h3>
            {pet.gender && (
              <span style={{ fontSize: '.78rem', color: pet.gender === 'male' ? '#60a5fa' : '#f472b6', fontWeight: 600 }}>
                {pet.gender === 'male' ? '♂ Male' : '♀ Female'}
              </span>
            )}
          </div>

          <p style={{ color: 'var(--gray-400)', fontSize: '.84rem', marginBottom: 12 }}>
            {capitalize(pet.pet_type)} {pet.breed ? `· ${pet.breed}` : ''} · {ageLabel(pet.age)}
          </p>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <div>
              {pet.listing_type === 'sale' && pet.price ? (
                <span style={{ fontWeight: 700, color: 'var(--orange-400)', fontSize: '1.05rem' }}>
                  {formatPrice(pet.price, pet.currency || 'BDT')}
                </span>
              ) : (
                <span style={{ color: 'var(--success)', fontSize: '.9rem', fontWeight: 700 }}>
                  Free Adoption
                </span>
              )}
            </div>

            {pet.is_vaccinated && (
              <span style={{ fontSize: '.72rem', background: 'rgba(16,185,129,0.15)', color: '#10b981', padding: '2px 7px', borderRadius: 6, fontWeight: 600 }}>
                ✓ Vaccinated
              </span>
            )}
          </div>

          {pet.location && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (onLocationClick) {
                  const parts = pet.location.split(',')
                  const city = parts[parts.length - 1].trim() || pet.location
                  onLocationClick(city)
                }
              }}
              style={{
                background: 'rgba(255, 107, 26,0.08)',
                border: '1px solid rgba(255, 107, 26,0.22)',
                borderRadius: 'var(--radius-full)',
                padding: '4px 10px',
                color: 'var(--orange-400)',
                fontSize: '.78rem',
                fontWeight: 600,
                marginTop: 8,
                marginBottom: 0,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                maxWidth: '100%',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                textAlign: 'left',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={e => {
                e.currentTarget.style.background = 'rgba(255, 107, 26,0.18)'
                e.currentTarget.style.borderColor = 'var(--orange-400)'
              }}
              onMouseOut={e => {
                e.currentTarget.style.background = 'rgba(255, 107, 26,0.08)'
                e.currentTarget.style.borderColor = 'rgba(255, 107, 26,0.22)'
              }}
              title={`Show all pets in ${pet.location}`}
            >
              <MapPin size={12} /> {pet.location}
            </button>
          )}
        </div>
      </div>
    </Link>
  )
}

export default function PetListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [pets, setPets] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 24

  const [locationData, setLocationData] = useState({ total_pets: 1399, all_locations: [], popular_cities: [] })
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false)

  // Status defaults to '' (all statuses) so all pets show without requiring manual filter reset!
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    location: searchParams.get('location') || '',
    pet_type: searchParams.get('pet_type') || '',
    listing_type: searchParams.get('listing_type') || '',
    status: searchParams.get('status') || '',
    ordering: searchParams.get('ordering') || '-created_at',
  })

  const [debouncedSearch, setDebouncedSearch] = useState(filters.search)
  const [debouncedLocation, setDebouncedLocation] = useState(filters.location)

  useEffect(() => {
    AOS.init({ duration: 800, once: true })
    getPetCategoryCounts().then(res => setCategoryCounts(res.data || {})).catch(() => {})
    getPetLocations().then(res => setLocationData(res.data || { total_pets: 1399, all_locations: [], popular_cities: [] })).catch(() => {})
  }, [])

  // Sync state if URL query params change (e.g. from hero chips or back/forward navigation)
  useEffect(() => {
    const locParam = searchParams.get('location') || ''
    const searchParam = searchParams.get('search') || ''
    const typeParam = searchParams.get('pet_type') || ''
    const listingParam = searchParams.get('listing_type') || ''
    const statusParam = searchParams.get('status') || ''

    setFilters(f => {
      if (
        f.location !== locParam ||
        f.search !== searchParam ||
        f.pet_type !== typeParam ||
        f.listing_type !== listingParam ||
        f.status !== statusParam
      ) {
        return {
          ...f,
          location: locParam,
          search: searchParam,
          pet_type: typeParam,
          listing_type: listingParam,
          status: statusParam,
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

  const fetchPets = useCallback(async () => {
    setLoading(true)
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
      const { data } = await getPets(params)
      
      if (data && data.results) {
        let results = data.results
        if (filters.ordering === 'random') {
          // Read previously shown pets from sessionStorage to prioritize fresh ones
          let lastShownPets = []
          try {
            lastShownPets = JSON.parse(sessionStorage.getItem('pawhub_recent_pet_ids') || '[]')
          } catch (e) {
            lastShownPets = []
          }
          const lastSet = new Set(lastShownPets)
          const fresh = results.filter(p => !lastSet.has(p.id))
          const repeated = results.filter(p => lastSet.has(p.id))
          results = fresh.length >= 10 ? [...fresh, ...repeated] : results

          // Save shown pet ids for subsequent refresh exclusion
          try {
            sessionStorage.setItem('pawhub_recent_pet_ids', JSON.stringify(results.slice(0, 24).map(p => p.id)))
          } catch (e) {}
        }
        setPets(results)
        setTotal(data.count || 0)
      } else if (Array.isArray(data)) {
        setPets(data)
        setTotal(data.length)
      } else {
        setPets([])
        setTotal(0)
      }
    } catch (err) {
      console.error("Failed to fetch pets", err)
      setPets([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [filters.pet_type, filters.listing_type, filters.status, filters.ordering, debouncedSearch, debouncedLocation, page])

  useEffect(() => {
    fetchPets()
  }, [fetchPets])

  const update = (key, val) => {
    setFilters(f => {
      const next = { ...f, [key]: val }
      const newParams = new URLSearchParams()
      Object.entries(next).forEach(([k, v]) => {
        if (v && k !== 'ordering') newParams.set(k, v)
      })
      setSearchParams(newParams, { replace: true })
      return next
    })
    setPage(1)
  }

  const clearFilters = () => {
    setFilters({
      search: '',
      location: '',
      pet_type: '',
      listing_type: '',
      status: '',
      ordering: '-created_at'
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
    filters.search || filters.location || filters.pet_type || 
    filters.listing_type || filters.status || (filters.ordering !== 'random' && filters.ordering !== '-created_at')
  )


  return (
    <div>
      {/* Redesigned Premium Hero Header */}
      <section className="premium-hero-header pets-theme" data-aos="fade-down" style={{ paddingTop: '36px', paddingBottom: '36px' }}>
        <div className="container" style={{ maxWidth: 960 }}>
          <h1 className="premium-hero-title" style={{ marginTop: 0 }}>
            Explore All <span className="hero-highlight-gradient-orange">Registered Pets</span>
          </h1>

          <p className="premium-hero-desc">
            Discover and connect with {total > 0 ? `${total.toLocaleString()}+` : 'all'} lovely companions across Bangladesh available for adoption, sale, and foster care.
          </p>

          <div className="premium-hero-chips">
            <div className="premium-hero-chip">
              <span>Dogs & Puppies</span>
            </div>
            <div className="premium-hero-chip">
              <span>Cats & Kittens</span>
            </div>
            <div className="premium-hero-chip">
              <span>Verified Health & Vaccination</span>
            </div>
            <div className="premium-hero-chip">
              <span>Adopt, Buy & Foster</span>
            </div>
            <div className="premium-hero-chip">
              <span>Nationwide Directory</span>
            </div>
          </div>
        </div>
      </section>

      <div className="container page-wrapper" style={{ paddingTop: 0 }}>
        {/* Redesigned Two-Tier Editorial Search & Filter Bar */}
        <div
          style={{
            background: 'var(--gray-900)',
            border: '1px solid var(--border-color, var(--gray-800))',
            borderRadius: '18px',
            padding: '16px 18px',
            marginBottom: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
          data-aos="fade-up"
        >
          {/* Row 1: Wide Search + Location Input + City Explorer Button */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Search input */}
            <div className="search-wrap" style={{ flex: '2 1 280px', minWidth: 220, position: 'relative' }}>
              <Search size={16} className="search-icon" />
              <input
                className="form-input"
                placeholder="Search by pet name, breed…"
                value={filters.search}
                onChange={e => update('search', e.target.value)}
                style={{ paddingLeft: 42, paddingRight: filters.search ? 34 : 14, width: '100%' }}
              />
              {filters.search && (
                <button
                  type="button"
                  onClick={() => update('search', '')}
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
                    alignItems: 'center',
                  }}
                  title="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Dedicated Location Input */}
            <div className="search-wrap" style={{ flex: '1.3 1 220px', minWidth: 200, position: 'relative' }}>
              <MapPin size={16} className="search-icon" style={{ color: filters.location ? 'var(--orange-500)' : 'var(--gray-500)' }} />
              <input
                className="form-input"
                placeholder="Enter location (e.g. Dhaka)…"
                value={filters.location}
                onChange={e => update('location', e.target.value)}
                style={{
                  paddingLeft: 42,
                  paddingRight: filters.location ? 34 : 14,
                  width: '100%',
                  borderColor: filters.location ? 'var(--orange-500)' : undefined,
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
                    alignItems: 'center',
                  }}
                  title="Clear location"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Location Popup Modal Trigger Button */}
            <button
              type="button"
              className={`location-modal-trigger-btn ${filters.location ? 'has-filter' : ''}`}
              onClick={() => setIsLocationModalOpen(true)}
              title="Open Location Explorer Popup"
              style={{ flexShrink: 0 }}
            >
              <MapPin size={15} color="var(--orange-500)" />
              <span>{filters.location || 'Select Location'}</span>
              <span className="location-modal-trigger-badge">
                {filters.location ? 'Filtered' : '15 Cities'}
              </span>
              <SlidersHorizontal size={13} style={{ opacity: 0.75 }} />
            </button>
          </div>

          {/* Subtle Divider */}
          <div style={{ height: 1, background: 'var(--border-color, rgba(128,128,128,0.12))' }} />

          {/* Row 2: Balanced 4-Column Dropdowns + Reset */}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <div
              style={{
                flex: 1,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: 10,
              }}
            >
              {/* Type selector */}
              <select
                className="form-select"
                value={filters.pet_type}
                onChange={e => update('pet_type', e.target.value)}
              >
                <option value="">All Types</option>
                {PET_TYPES.map(t => <option key={t} value={t}>{capitalize(t)}</option>)}
              </select>

              {/* Listing Type */}
              <select
                className="form-select"
                value={filters.listing_type}
                onChange={e => update('listing_type', e.target.value)}
              >
                <option value="">All Listings</option>
                <option value="adoption">For Adoption</option>
                <option value="sale">For Sale</option>
              </select>

              {/* Status selector */}
              <select
                className="form-select"
                value={filters.status}
                onChange={e => update('status', e.target.value)}
              >
                <option value="">All Statuses</option>
                <option value="available">Available</option>
                <option value="adopted">Adopted</option>
                <option value="sold">Sold</option>
                <option value="pending">Pending</option>
                <option value="boarding">Boarding</option>
              </select>

              {/* Ordering */}
              <select
                className="form-select"
                value={filters.ordering}
                onChange={e => update('ordering', e.target.value)}
              >
                <option value="-created_at">Newest First</option>
                <option value="created_at">Oldest First</option>
                <option value="price">Price: Low → High</option>
                <option value="-price">Price: High → Low</option>
                <option value="age">Age: Youngest</option>
                <option value="-age">Age: Oldest</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={clearFilters}
                style={{
                  color: '#ef4444',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  flexShrink: 0,
                  padding: '8px 12px',
                  borderRadius: 10,
                }}
              >
                <X size={15} /> Reset
              </button>
            )}
          </div>
        </div>

        {/* Results Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
          <div style={{ color: 'var(--gray-400)', fontSize: '.88rem', fontWeight: 500 }}>
            Showing <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{startIdx}–{endIdx}</span> of <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{total.toLocaleString()}</span> pets
            {filters.location && (
              <span style={{ marginLeft: 8, background: 'rgba(255, 107, 26,0.12)', color: 'var(--orange-500)', padding: '3px 10px', borderRadius: 999, fontSize: '.8rem', fontWeight: 700, border: '1px solid rgba(255, 107, 26,0.25)' }}>
                in "{filters.location}"
              </span>
            )}
          </div>

          <div style={{ color: 'var(--gray-400)', fontSize: '.84rem' }}>
            Page <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{page}</span> of <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{totalPages}</span>
          </div>
        </div>

        {/* Pet grid */}
        {loading ? (
          <div className="grid-4" aria-busy="true" aria-label="Loading pets">
            {Array.from({ length: 12 }).map((_, i) => (
              <PetCardSkeleton key={`skeleton-${i}`} />
            ))}
          </div>
        ) : pets.length === 0 ? (
          <div className="empty-state" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '60px 20px' }}>
            <AdoptionDogInBox size={110} showBadge={false} />
            <h3 style={{ marginTop: 16, fontSize: '1.25rem', color: 'var(--gray-100)' }}>
              {filters.location ? `No pets found in "${filters.location}"` : 'No pets match your criteria'}
            </h3>
            <p style={{ color: 'var(--gray-400)', maxWidth: 420, textAlign: 'center' }}>
              {filters.location 
                ? 'Try exploring other popular locations like Dhaka, Chittagong, Sylhet, or clear the location filter to see all pets.'
                : 'Try clearing your filters or changing search keywords to see more pets.'}
            </p>
            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              {filters.location && (
                <button className="btn btn-secondary btn-sm" onClick={() => update('location', '')}>
                  Clear Location
                </button>
              )}
              <button className="btn btn-primary btn-sm" onClick={clearFilters}>
                Show All Pets
              </button>
            </div>
          </div>
        ) : (
          <div className="grid-4">
            {pets.map((p, idx) => (
              <PetCard 
                key={p.id} 
                pet={p} 
                onLocationClick={(loc) => update('location', loc)} 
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

            {getPageNumbers().map((pNum, index) => {
              if (pNum === '...') {
                return (
                  <span key={`dots-${index}`} className="ph-pagination-ellipsis">
                    •••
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

      {/* Location Selector Popup Modal */}
      <LocationModal
        isOpen={isLocationModalOpen}
        onClose={() => setIsLocationModalOpen(false)}
        selectedLocation={filters.location}
        onSelectLocation={(loc) => update('location', loc)}
        dynamicLocations={locationData.all_locations || locationData.popular_cities}
        totalPets={locationData.total_pets || 1399}
      />
    </div>
  )
}
