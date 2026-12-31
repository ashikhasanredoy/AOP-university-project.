import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ShoppingCart, Heart, Search, Filter, ChevronDown, Info, User, Star, Eye, ChevronLeft, ChevronRight, X, Sparkles, Tag, MapPin } from 'lucide-react'
import { fetchProducts, fetchProductById } from '../../api/productApi'
import useCartStore from '../../store/cartStore'
import useWishlistStore from '../../store/wishlistStore'
import toast from 'react-hot-toast'
import AOS from 'aos'
import 'aos/dist/aos.css'
import ProductModal from '../../components/ui/ProductModal'
import LocationShareModal from '../../components/ui/LocationShareModal'
import useNotificationStore from '../../store/notificationStore'
import useAuthStore from '../../store/authStore'

// ── Seller star rating display ──
function StarRating({ value, count }) {
  const avg = parseFloat(value) || 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 1 }}>
        {[1, 2, 3, 4, 5].map(i => (
          <Star
            key={i}
            size={11}
            style={{
              color: i <= Math.round(avg) ? '#f59e0b' : '#cbd5e1',
              fill:  i <= Math.round(avg) ? '#f59e0b' : 'none',
              flexShrink: 0
            }}
          />
        ))}
      </div>
      <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
        {avg > 0 ? avg.toFixed(1) : 'New'}{count > 0 ? ` (${count})` : ''}
      </span>
    </div>
  )
}

// ── Product Card Shimmer Skeleton ──
function ProductCardSkeleton() {
  return (
    <div className="shop-product-skeleton">
      <div className="skeleton-box" style={{ width: '100%', height: 180, borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0' }} />
      <div style={{ padding: 14, flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="skeleton-box" style={{ width: '85%', height: 18, marginBottom: 8, borderRadius: 6 }} />
        <div className="skeleton-box" style={{ width: '60%', height: 14, marginBottom: 12, borderRadius: 4 }} />
        <div className="skeleton-box" style={{ width: '40%', height: 14, marginBottom: 16, borderRadius: 4 }} />
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="skeleton-box" style={{ width: '45%', height: 22, borderRadius: 6 }} />
          <div className="skeleton-box" style={{ width: '38%', height: 32, borderRadius: 999 }} />
        </div>
      </div>
    </div>
  )
}

export default function ShopPage() {
  const { id: paramProductId } = useParams()
  const [searchParams] = useSearchParams()
  const queryProductId = searchParams.get('product')
  const targetProductId = paramProductId || queryProductId

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const pageSize = 24

  const [category, setCategory] = useState('')
  const [priceRange, setPriceRange] = useState([0, 10000])
  const maxLimit = 10000
  const [search, setSearch] = useState('')
  const [ordering, setOrdering] = useState('random')

  const [selectedProduct, setSelectedProduct] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [isPriceFilterOpen, setIsPriceFilterOpen] = useState(false)
  const [shopMapTarget, setShopMapTarget] = useState(null)

  const { addItem } = useCartStore()
  const { toggleWishlist, isInWishlist } = useWishlistStore()
  const { addSystemListener, removeSystemListener, initWebSocket } = useNotificationStore()
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()

  const [debouncedSearch, setDebouncedSearch] = useState(search)

  useEffect(() => {
    try {
      AOS.init({ duration: 400, once: true, offset: 40, easing: 'ease-out' })
    } catch (e) {
      console.error(e)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  // Direct product opening by ID from URL
  useEffect(() => {
    if (!targetProductId) return

    const openTarget = async () => {
      if (products.length > 0) {
        const match = products.find(p => String(p.id) === String(targetProductId))
        if (match) {
          setSelectedProduct(match)
          setModalOpen(true)
          return
        }
      }
      try {
        const { data } = await fetchProductById(targetProductId)
        if (data) {
          setSelectedProduct(data)
          setModalOpen(true)
        }
      } catch (e) {
        console.error('Could not load specific product', e)
      }
    }

    openTarget()
  }, [targetProductId, products])

  // Real-time stock updates via WebSocket
  useEffect(() => {
    initWebSocket()
    const handleSystemEvent = (type, data) => {
      if (type === 'STOCK_UPDATE') {
        const { product_id, new_stock } = data
        setProducts(cur => cur.map(p => p.id === product_id ? { ...p, stock: new_stock } : p))
        setSelectedProduct(cur => cur && cur.id === product_id ? { ...cur, stock: new_stock } : cur)
      }
    }
    addSystemListener(handleSystemEvent)
    return () => removeSystemListener(handleSystemEvent)
  }, [])

  const loadProducts = useCallback(async () => {
    setLoading(true)
    try {
      const params = {
        page: page,
        page_size: pageSize
      }
      if (ordering === 'random') {
        params.random = 'true'
      } else {
        params.ordering = ordering
      }
      if (category) params.category = category
      if (debouncedSearch && debouncedSearch.trim()) params.search = debouncedSearch.trim()

      if (priceRange[1] < maxLimit || priceRange[0] > 0) {
        params.min_price = priceRange[0]
        params.max_price = priceRange[1]
      }

      const { data } = await fetchProducts(params)
      
      if (data && data.results) {
        let results = data.results
        if (ordering === 'random') {
          let lastShownProds = []
          try {
            lastShownProds = JSON.parse(sessionStorage.getItem('pawhub_recent_product_ids') || '[]')
          } catch (e) {
            lastShownProds = []
          }
          const lastSet = new Set(lastShownProds)
          const fresh = results.filter(p => !lastSet.has(p.id))
          const repeated = results.filter(p => lastSet.has(p.id))
          results = fresh.length >= 10 ? [...fresh, ...repeated] : results

          try {
            sessionStorage.setItem('pawhub_recent_product_ids', JSON.stringify(results.slice(0, 24).map(p => p.id)))
          } catch (e) {}
        }
        setProducts(results)
        setTotal(data.count || 0)
      } else if (Array.isArray(data)) {
        setProducts(data)
        setTotal(data.length)
      } else {
        setProducts([])
        setTotal(0)
      }
    } catch (err) {
      console.error('Failed to load products', err)
      setProducts([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [category, debouncedSearch, page, ordering, priceRange[0], priceRange[1], maxLimit])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  const handleAddToCart = (e, product) => {
    e.stopPropagation()
    if (!isAuthenticated) {
      toast.error('Please login to add items to your cart!')
      navigate('/login')
      return
    }
    addItem(product)
    toast.success(`${product.name} added to cart! 🛒`)
  }

  const handleToggleWishlist = (e, product) => {
    e.stopPropagation()
    if (!isAuthenticated) {
      toast.error('Please login to add items to your wishlist! 🧡')
      navigate('/login')
      return
    }
    const wasIn = isInWishlist(product.id)
    toggleWishlist(product)
    toast.success(wasIn ? 'Removed from wishlist' : 'Added to wishlist! 🧡')
  }

  const openProductInfo = (e, product) => {
    e.stopPropagation()
    setSelectedProduct(product)
    setModalOpen(true)
  }

  const handlePageChange = (newPage) => {
    setPage(newPage)
    window.scrollTo({ top: 180, behavior: 'smooth' })
  }

  const clearAllFilters = () => {
    setCategory('')
    setSearch('')
    setDebouncedSearch('')
    setPriceRange([0, maxLimit])
    setOrdering('-created_at')
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1
  const endIdx = Math.min(page * pageSize, total)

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

  const hasFilters = Boolean(category || search || (ordering !== 'random' && ordering !== '-created_at') || priceRange[0] > 0 || priceRange[1] < maxLimit)

  return (
    <div className="page-wrapper container" style={{ color: 'var(--gray-100)', paddingTop: 10 }}>
      <ProductModal isOpen={modalOpen} onClose={() => setModalOpen(false)} product={selectedProduct} />
      <LocationShareModal
        isOpen={!!shopMapTarget}
        onClose={() => setShopMapTarget(null)}
        title={shopMapTarget?.seller_details?.first_name ? `${shopMapTarget.seller_details.first_name}'s Pet Shop` : `@${shopMapTarget?.seller_details?.username || 'Shop'} Store`}
        subtitle="Shop Location & Directions"
        locationName={shopMapTarget?.seller_details?.location || 'PawHub Verified Partner Store, Dhaka, Bangladesh'}
        latitude={shopMapTarget?.seller_details?.latitude}
        longitude={shopMapTarget?.seller_details?.longitude}
      />

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: 28 }} data-aos="fade-down">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ background: 'rgba(99, 102, 241,0.2)', color: 'var(--orange-400)', padding: '4px 12px', borderRadius: 999, fontSize: '.84rem', fontWeight: 700 }}>
            🛒 PawHub Pet Supply Marketplace
          </span>
        </div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', fontWeight: 900, marginBottom: 8 }}>
          Shop All Pet Supplies
        </h1>
        <p style={{ color: 'var(--gray-400)', fontSize: '1rem', maxWidth: 620, margin: '0 auto' }}>
          Explore {total > 0 ? `${total.toLocaleString()}+` : 'all'} verified pet food and accessory items from trusted sellers across Bangladesh.
        </p>
      </div>

      {/* ── Top Filter & Search Deck ── */}
      <div className="shop-filter-deck" data-aos="fade-up">
        {/* Row 1: Category Pills + Reset Filters */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {[
              { id: '', label: 'All Items' },
              { id: 'food', label: 'Pet Food' },
              { id: 'accessories', label: 'Accessories & Gear' }
            ].map(cat => {
              const active = category === cat.id
              return (
                <button
                  key={cat.id}
                  onClick={() => { setCategory(cat.id); setPage(1); }}
                  className={`shop-category-pill ${active ? 'active' : ''}`}
                >
                  <span>{cat.label}</span>
                  {active && total > 0 && (
                    <span className="shop-pill-badge">{total}</span>
                  )}
                </button>
              )
            })}
          </div>

          {hasFilters && (
            <button
              onClick={clearAllFilters}
              className="shop-reset-btn"
              title="Reset all applied filters"
            >
              <X size={14} /> Reset Filters
            </button>
          )}
        </div>

        {/* Row 2: Search Input + Sort Dropdown + Price Range Toggle */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Search bar */}
          <div style={{ position: 'relative', flex: '1 1 300px', minWidth: 240 }}>
            <Search size={17} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', zIndex: 1 }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search by product name, brand, or seller shop…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  setDebouncedSearch(search)
                  setPage(1)
                }
              }}
              style={{
                width: '100%',
                paddingLeft: 42,
                paddingRight: search ? 36 : 14,
                height: 44,
                borderRadius: '12px',
                fontSize: '0.92rem'
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setDebouncedSearch('')
                  setPage(1)
                }}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'rgba(255,255,255,0.1)',
                  border: 'none',
                  borderRadius: '50%',
                  width: 22,
                  height: 22,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--gray-400)',
                  cursor: 'pointer'
                }}
                title="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Sort By Dropdown */}
          <div style={{ flex: '0 1 200px', minWidth: 160 }}>
            <select
              className="form-select"
              value={ordering}
              onChange={e => { setOrdering(e.target.value); setPage(1); }}
              style={{
                width: '100%',
                height: 44,
                borderRadius: '12px',
                fontSize: '0.9rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <option value="-created_at">Newest Arrivals</option>
              <option value="created_at">Oldest Items</option>
              <option value="price">Price: Low → High</option>
              <option value="-price">Price: High → Low</option>
              <option value="-stock">Highest Stock</option>
            </select>
          </div>

          {/* Price Range Toggle Button */}
          <button
            type="button"
            onClick={() => setIsPriceFilterOpen(!isPriceFilterOpen)}
            className={`shop-filter-toggle-btn ${(priceRange[0] > 0 || priceRange[1] < maxLimit) ? 'active' : ''}`}
            title="Filter products by price range"
          >
            <Filter size={15} style={{ color: (priceRange[0] > 0 || priceRange[1] < maxLimit) ? 'var(--orange-500)' : 'var(--gray-400)' }} />
            <span>Price: ৳{priceRange[0]}–৳{priceRange[1]}</span>
            <ChevronDown size={14} style={{ transform: isPriceFilterOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }} />
          </button>
        </div>

        {/* Expandable Price Range Slider */}
        {isPriceFilterOpen && (
          <div
            style={{
              background: 'var(--gray-750)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              padding: '16px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--gray-200)' }}>
                Maximum Price Range: Up to ৳{priceRange[1].toLocaleString()}
              </span>
              {(priceRange[0] > 0 || priceRange[1] < maxLimit) && (
                <button
                  type="button"
                  onClick={() => { setPriceRange([0, maxLimit]); setPage(1); }}
                  style={{ background: 'none', border: 'none', color: 'var(--orange-400)', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Reset Price
                </button>
              )}
            </div>

            <input
              type="range"
              min="0"
              max={maxLimit}
              step="50"
              value={priceRange[1]}
              onChange={e => { setPriceRange([priceRange[0], parseInt(e.target.value)]); setPage(1); }}
              style={{ width: '100%', accentColor: 'var(--orange-500)', cursor: 'pointer' }}
            />

            <div style={{ display: 'flex', gap: 14, alignItems: 'center', maxWidth: 420 }}>
              <div style={{ flex: 1, background: 'var(--gray-800)', padding: '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--gray-400)', fontSize: '.85rem', marginRight: 4 }}>Min ৳</span>
                <input
                  type="number"
                  value={priceRange[0]}
                  onChange={e => { setPriceRange([parseInt(e.target.value) || 0, priceRange[1]]); setPage(1); }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--gray-100)', width: '100%', fontSize: '0.86rem', fontWeight: 700, outline: 'none' }}
                />
              </div>
              <span style={{ color: 'var(--gray-500)', fontWeight: 700 }}>–</span>
              <div style={{ flex: 1, background: 'var(--gray-800)', padding: '6px 12px', borderRadius: '8px', display: 'flex', alignItems: 'center', border: '1px solid var(--border-color)' }}>
                <span style={{ color: 'var(--gray-400)', fontSize: '.85rem', marginRight: 4 }}>Max ৳</span>
                <input
                  type="number"
                  value={priceRange[1]}
                  onChange={e => { setPriceRange([priceRange[0], parseInt(e.target.value) || 0]); setPage(1); }}
                  style={{ background: 'transparent', border: 'none', color: 'var(--gray-100)', width: '100%', fontSize: '0.86rem', fontWeight: 700, outline: 'none' }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Products Section (Full Width, No Sidebar Margin) ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Results Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ color: 'var(--gray-400)', fontSize: '.88rem', fontWeight: 500 }}>
            Showing <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{startIdx}–{endIdx}</span> of <span style={{ color: 'var(--primary)', fontWeight: 700 }}>{total.toLocaleString()}</span> products
          </div>

          <div style={{ color: 'var(--gray-400)', fontSize: '.84rem' }}>
            Page <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{page}</span> of <span style={{ color: 'var(--gray-100)', fontWeight: 700 }}>{totalPages}</span>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 24 }}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
              <ProductCardSkeleton key={n} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="empty-state" style={{ padding: '60px 20px', textAlign: 'center' }}>
            <div className="empty-icon">🦴</div>
            <h3 style={{ marginTop: 14 }}>No products found</h3>
            <p>Try adjusting your search query or price filters.</p>
            <button className="btn btn-primary btn-sm" onClick={clearAllFilters} style={{ marginTop: 14 }}>
              Show All Products
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 24 }}>
              {products.map((p, i) => {
                return (
                  <div
                    key={p.id}
                    data-aos="fade-up"
                    data-aos-delay={(i % 12) * 40}
                    style={{ height: '100%' }}
                  >
                    <div
                      className="shop-product-card"
                      onClick={e => openProductInfo(e, p)}
                      style={{ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', cursor: 'pointer' }}
                    >
                      {/* Product image container */}
                      <div 
                        className="shop-image-container"
                        style={{
                          position: 'relative',
                          height: 180,
                          borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
                          overflow: 'hidden',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <div className="product-actions-overlay">
                          <button 
                            className="action-btn-premium"
                            onClick={e => openProductInfo(e, p)}
                            title="Product Details"
                          >
                            <Eye size={17} />
                          </button>
                          <button 
                            className={`action-btn-premium ${isInWishlist(p.id) ? 'active' : ''}`}
                            onClick={e => handleToggleWishlist(e, p)}
                            title={isInWishlist(p.id) ? 'Remove from wishlist' : 'Add to wishlist'}
                          >
                            <Heart size={17} fill={isInWishlist(p.id) ? 'var(--orange-500)' : 'transparent'} />
                          </button>
                        </div>

                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            className="shop-product-img"
                            style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', padding: 8 }}
                          />
                        ) : (
                          <span style={{ fontSize: '3rem' }}>📦</span>
                        )}

                        {p.discount_percent > 0 && (
                          <span style={{ position: 'absolute', top: 10, left: 10, background: '#6366f1', color: '#fff', fontSize: '0.74rem', fontWeight: 800, padding: '3px 7px', borderRadius: '6px' }}>
                            -{p.discount_percent}%
                          </span>
                        )}
                      </div>

                      {/* Product info */}
                      <div style={{ padding: 14, flex: 1, display: 'flex', flexDirection: 'column' }}>
                        <h3 style={{ color: 'var(--gray-100)', fontSize: '0.94rem', fontWeight: 700, marginBottom: 4, lineHeight: 1.35, minHeight: 38, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {p.name}
                        </h3>

                        {/* Brand & Seller */}
                        <div style={{ marginBottom: 8, fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                          <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {p.brand && <span style={{ fontWeight: 600, color: 'var(--gray-400)', marginRight: 6 }}>{p.brand}</span>}
                            {p.seller_details?.username && (
                              <span>· By <span style={{ color: '#4f46e5', fontWeight: 600 }}>{p.seller_details.username}</span></span>
                            )}
                          </div>
                          {(p.seller_details?.location || p.seller_details?.username) && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                setShopMapTarget(p)
                              }}
                              title={`View ${p.seller_details?.username || 'shop'}'s location on Google Maps`}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: 'rgba(99, 102, 241,0.12)',
                                border: '1px solid rgba(99, 102, 241,0.25)',
                                color: 'var(--orange-400)',
                                fontSize: '0.7rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                flexShrink: 0
                              }}
                            >
                              📍 Map
                            </button>
                          )}
                        </div>

                        {/* Stock indicator */}
                        <div style={{ fontSize: '0.74rem', fontWeight: 600, color: p.stock > 0 ? '#10b981' : '#ef4444', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 5 }}>
                          <div style={{ width: 6, height: 6, borderRadius: '50%', background: p.stock > 0 ? '#10b981' : '#ef4444' }} />
                          {p.stock > 0 ? `${p.stock} units in stock` : 'Out of stock'}
                        </div>

                        {/* Price */}
                        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                          <span style={{ color: 'var(--gray-100)', fontSize: '1.18rem', fontWeight: 900 }}>
                            ৳{Number(p.final_price ?? (p.discount_percent > 0 ? Number(p.price) * (1 - Number(p.discount_percent) / 100) : p.price) ?? 0).toFixed(0)}
                          </span>
                          {p.discount_percent > 0 && (
                            <span style={{ color: '#94a3b8', fontSize: '0.85rem', textDecoration: 'line-through' }}>
                              ৳{Number(p.price).toFixed(0)}
                            </span>
                          )}
                        </div>

                        {/* Add to cart button */}
                        <button
                          onClick={e => handleAddToCart(e, p)}
                          className="shop-add-cart-btn"
                        >
                          <ShoppingCart size={16} /> Add to Cart
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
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
                  return <span key={`dots-${index}`} className="ph-pagination-ellipsis">•••</span>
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
  )
}
