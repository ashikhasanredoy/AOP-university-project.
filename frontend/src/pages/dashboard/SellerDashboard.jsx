import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { PlusCircle, ShoppingBag, Bell, XCircle, Package, Truck, MapPin, Phone, Mail, CheckCircle, BarChart3, Zap, Share2, Navigation, Copy, ExternalLink, Compass } from 'lucide-react'
import SellerOrders from './SellerOrders'
import SalesAnalyticsDashboard from './SalesAnalyticsDashboard'
import MarketingTools from './MarketingTools'
import { fetchProducts, deleteProduct } from '../../api/productApi'
import { updateProfile } from '../../api/authApi'
import useAuthStore from '../../store/authStore'
import useNotificationStore from '../../store/notificationStore'
import { Clock } from 'lucide-react'
import { formatPrice, errorMessage, formatDate, getNotificationCardStyle, isSystemNotification } from '../../utils/helpers'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ui/ConfirmModal'
import LocationShareModal from '../../components/ui/LocationShareModal'

const NAV_ITEMS = [
  { key: 'analytics', label: 'Sales Analytics', icon: <BarChart3 size={16} /> },
  { key: 'products', label: 'My Products', icon: <ShoppingBag size={16} /> },
  { key: 'orders', label: 'Order Inbox', icon: <ShoppingBag size={16} /> },
  { key: 'location', label: 'Shop Location & Map', icon: <MapPin size={16} /> },
  { key: 'marketing', label: 'Marketing Tools', icon: <Zap size={16} /> },
  { key: 'history', label: 'Order History', icon: <CheckCircle size={16} /> },
  { key: 'notif', label: 'Notifications', icon: <Bell size={16} /> },
]

export default function SellerDashboard() {
  const { user } = useAuthStore()
  const { notifications } = useNotificationStore()
  const [tab, setTab] = useState('analytics')
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [confirmState, setConfirmState] = useState({ isOpen: false })

  const [shopLocation, setShopLocation] = useState(user?.location || '')
  const [shopLat, setShopLat] = useState(user?.latitude || '')
  const [shopLng, setShopLng] = useState(user?.longitude || '')
  const [detectingGps, setDetectingGps] = useState(false)
  const [savingLocation, setSavingLocation] = useState(false)

  useEffect(() => {
    if (user) {
      setShopLocation(user.location || '')
      setShopLat(user.latitude || '')
      setShopLng(user.longitude || '')
    }
  }, [user])

  const mapQuery = (shopLat && shopLng)
    ? `${shopLat},${shopLng}`
    : (shopLocation || 'Dhaka, Bangladesh')
  const googleMapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}`

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser')
      return
    }
    setDetectingGps(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6)
        const lng = pos.coords.longitude.toFixed(6)
        setShopLat(lat)
        setShopLng(lng)
        if (!shopLocation) {
          setShopLocation(`GPS: ${lat}, ${lng}`)
        }
        setDetectingGps(false)
        toast.success(`GPS detected: ${lat}, ${lng}! 📍`)
      },
      () => {
        setDetectingGps(false)
        toast.error('Could not access GPS location. Please allow browser location access.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  const handleSaveLocation = async (e) => {
    if (e) e.preventDefault()
    setSavingLocation(true)
    try {
      const fd = new FormData()
      fd.append('location', shopLocation)
      if (shopLat) fd.append('latitude', shopLat)
      if (shopLng) fd.append('longitude', shopLng)
      const { data } = await updateProfile(fd)
      useAuthStore.getState().setUser(data)
      toast.success('Shop location updated successfully! 📍')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSavingLocation(false)
    }
  }

  const handleCopyLink = () => {
    navigator.clipboard.writeText(googleMapsSearchUrl)
    toast.success('Google Maps link copied to clipboard! 📋')
  }

  const handleShareMap = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${user?.first_name || user?.username || 'My'} Pet Shop on Google Maps`,
          text: `Find my pet shop on Google Maps: ${shopLocation || 'Our Store'}`,
          url: googleMapsSearchUrl
        })
        toast.success('Shared successfully! 🚀')
      } catch (err) {
        if (err.name !== 'AbortError') {
          handleCopyLink()
        }
      }
    } else {
      handleCopyLink()
    }
  }

  const handleDirectGpsShare = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser')
      return
    }
    const toastId = toast.loading('Acquiring live shop GPS coordinates... 🛰️')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setShopLat(lat)
        setShopLng(lng)
        const directGpsUrl = `https://www.google.com/maps?q=${lat},${lng}`

        // Auto update profile
        try {
          const fd = new FormData()
          fd.append('location', shopLocation || `GPS Location (${lat}, ${lng})`)
          fd.append('latitude', lat)
          fd.append('longitude', lng)
          const { data } = await updateProfile(fd)
          useAuthStore.getState().setUser(data)
        } catch (e) {
          console.warn('Could not auto-save shop coordinates', e)
        }

        toast.dismiss(toastId)

        if (navigator.share) {
          try {
            await navigator.share({
              title: `${user?.first_name || user?.username || 'My'} Pet Shop Live GPS`,
              text: `📍 Find our pet shop directly at our live GPS location on Google Maps:`,
              url: directGpsUrl
            })
            toast.success(`Direct GPS location shared! (${lat}, ${lng}) 🗺️`)
          } catch (err) {
            if (err.name !== 'AbortError') {
              await navigator.clipboard.writeText(directGpsUrl)
              toast.success(`Google Maps GPS link copied: ${directGpsUrl} 📋`)
            }
          }
        } else {
          await navigator.clipboard.writeText(directGpsUrl)
          toast.success(`Google Maps GPS link copied to clipboard! (${lat}, ${lng}) 📋`)
        }
      },
      (err) => {
        toast.dismiss(toastId)
        toast.error(`GPS Error: ${err.message || 'Location permission denied'}`)
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  }

  useEffect(() => {
    if (!user?.id) return
    const load = async () => {
      setLoading(true)
      try {
        const res = await fetchProducts({ seller: user.id, page_size: 200 })
        setProducts(res.data?.results || res.data || [])
        useNotificationStore.getState().fetchNotifications()
      } catch (e) {
        toast.error(errorMessage(e))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [user?.id])

  const requestDeleteProduct = (id) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Product',
      message: 'Are you sure you want to delete this product? This action cannot be undone.',
      confirmText: 'Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState({ isOpen: false })
        try {
          await deleteProduct(id)
          setProducts(p => p.filter(prod => prod.id !== id))
          toast.success('Product deleted.')
        } catch (e) { toast.error(errorMessage(e)) }
      }
    })
  }

  return (
    <div className="container page-wrapper">
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', fontWeight: 800, color: 'var(--gray-100)' }}>
          Seller Dashboard 🛒
        </h1>
        <p style={{ color: 'var(--gray-400)', marginTop: 6 }}>Manage your pet food and accessories catalog.</p>
      </div>

      <div className="dashboard-layout">
        <aside className="sidebar">
          <p style={{ fontSize: '.75rem', fontWeight: 700, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 10, padding: '0 4px' }}>Dashboard</p>
          {NAV_ITEMS.map(({ key, label, icon }) => (
            <button 
              key={key} 
              className={`sidebar-link ${tab === key ? 'active' : ''}`} 
              onClick={() => setTab(key)}
              style={{ display: 'flex', alignItems: 'center', gap: 10 }}
            >
              <span style={{ color: tab === key ? 'inherit' : 'var(--gray-500)' }}>{icon}</span>
              {label}
            </button>
          ))}
          <div className="divider" />
          <Link to="/seller/products/add" className="btn btn-primary btn-sm" style={{ width: '100%', justifyContent: 'center' }}>
            <PlusCircle size={14} /> Add Product
          </Link>
        </aside>

        <main>
          {tab === 'products' && (
            loading ? (
              <div style={{ padding: '60px 0', display: 'flex', justifyContent: 'center' }}><div className="spinner" /></div>
            ) : (
              <div>
                <div className="section-header">
                  <div>
                    <h2 className="section-title">My Products</h2>
                    <p className="section-subtitle">{products.length} products listed</p>
                  </div>
                  <Link to="/seller/products/add" className="btn btn-primary btn-sm"><PlusCircle size={14} /> Add Product</Link>
                </div>
                {products.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">🛒</div>
                    <h3>No products listed</h3>
                    <p>Start selling pet food and accessories!</p>
                    <Link to="/seller/products/add" className="btn btn-primary" style={{ marginTop: 16 }}>Add Product</Link>
                  </div>
                ) : (
                  <div className="grid-3">
                    {products.map(p => (
                      <div key={p.id} className="card" style={{ overflow: 'hidden' }}>
                        {p.image
                          ? <img src={p.image} alt={p.name} style={{ width: '100%', height: 200, objectFit: 'cover' }} />
                          : <div style={{ width: '100%', height: 200, background: 'var(--gray-800)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem' }}>📦</div>
                        }
                        <div style={{ padding: 16 }}>
                          <h3 style={{ fontWeight: 700, marginBottom: 8, color: 'var(--orange-400)' }}>{p.name}</h3>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                              {Number(p.discount_percent) > 0 ? (() => {
                                  const origPrice = Number(p.price || 0)
                                  const finalPrice = p.final_price != null
                                    ? Number(p.final_price)
                                    : Math.round(origPrice * (1 - Number(p.discount_percent) / 100))
                                  return (
                                    <>
                                      <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--gray-100)' }}>{formatPrice(finalPrice)}</span>
                                      <span style={{ textDecoration: 'line-through', color: 'var(--gray-500)', fontSize: '.9rem' }}>{formatPrice(origPrice)}</span>
                                      <span className="badge badge-orange">{p.discount_percent}% OFF</span>
                                    </>
                                  )
                              })() : (
                                  <span style={{ fontWeight: 800, fontSize: '1.2rem', color: 'var(--gray-100)' }}>{formatPrice(p.price)}</span>
                              )}
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <Link to={`/seller/products/${p.id}/edit`} className="btn btn-secondary btn-sm" style={{ flex: 1, padding: 0, justifyContent: 'center' }}>Edit</Link>
                            <button onClick={() => requestDeleteProduct(p.id)} className="btn btn-danger btn-sm" style={{ flex: 1, padding: 0, justifyContent: 'center' }}>Delete</button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {tab === 'notif' && (
            <div>
              <h2 className="section-title" style={{ marginBottom: 24 }}>Notifications</h2>
              {notifications.length === 0 ? (
                <div className="empty-state"><div className="empty-icon">🔔</div><h3>No notifications</h3></div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => useNotificationStore.getState().markOne(n.id)}
                    style={{ ...getNotificationCardStyle(n), cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <p style={{ fontWeight: n.is_read ? 400 : 600, color: 'var(--gray-200)', fontSize: '.9rem', flex: 1, margin: 0 }}>
                        {n.notification_type === 'admin_message' && <span className="admin-badge">admin</span>}
                        {n.notification_type === 'co_admin_message' && <span className="admin-badge">co-admin</span>}
                        {n.message}
                      </p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {!n.is_read && (
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: isSystemNotification(n) ? '#2dd4bf' : 'var(--orange-500)',
                              flexShrink: 0,
                              marginTop: 6,
                            }}
                          />
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); useNotificationStore.getState().deleteOne(n.id); }}
                          className="btn btn-ghost btn-sm"
                          style={{ padding: '4px', color: 'var(--gray-500)' }}
                          title="Delete notification"
                        >
                          <XCircle size={16} />
                        </button>
                      </div>
                    </div>
                    <p style={{ color: 'var(--gray-500)', fontSize: '.75rem', marginTop: 6, marginBottom: 0 }}>
                      <Clock size={11} style={{ display: 'inline', marginRight: 4 }} />{formatDate(n.created_at)}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'location' && (
            <div>
              <div className="section-header" style={{ marginBottom: 20 }}>
                <div>
                  <h2 className="section-title">📍 Shop Location & Google Map</h2>
                  <p className="section-subtitle">
                    Configure your physical storefront or pickup location so customers on PawHub can find, navigate, and share your store on Google Maps.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleDirectGpsShare}
                    className="btn btn-primary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, boxShadow: '0 2px 10px rgba(255, 107, 26,0.35)' }}
                  >
                    <Compass size={15} /> 📡 Direct GPS Share
                  </button>
                  <button
                    type="button"
                    onClick={handleShareMap}
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <Share2 size={15} /> Share Location
                  </button>
                  <a
                    href={googleMapsSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <ExternalLink size={15} /> Open in Maps
                  </a>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 24 }}>
                {/* Left card: Location Settings & Sharing Actions */}
                <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--gray-100)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Compass size={18} color="var(--orange-500)" /> Store Location Settings
                  </h3>

                  <form onSubmit={handleSaveLocation} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div className="form-group">
                      <label className="form-label" style={{ fontWeight: 700, fontSize: '.85rem' }}>
                        Store Address / Area Name
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Shop 42, Level 2, Banani Super Market, Dhaka"
                        value={shopLocation}
                        onChange={(e) => setShopLocation(e.target.value)}
                        required
                      />
                      <span style={{ fontSize: '.75rem', color: 'var(--gray-500)', marginTop: 4, display: 'block' }}>
                        Shown to buyers on your product cards and store modal.
                      </span>
                    </div>

                    <div className="grid-2">
                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 700, fontSize: '.82rem' }}>Latitude</label>
                        <input
                          type="number"
                          step="any"
                          className="form-input"
                          placeholder="e.g. 23.7937"
                          value={shopLat}
                          onChange={(e) => setShopLat(e.target.value)}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label" style={{ fontWeight: 700, fontSize: '.82rem' }}>Longitude</label>
                        <input
                          type="number"
                          step="any"
                          className="form-input"
                          placeholder="e.g. 90.4066"
                          value={shopLng}
                          onChange={(e) => setShopLng(e.target.value)}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={handleDetectGps}
                        disabled={detectingGps}
                        className="btn btn-secondary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'center' }}
                      >
                        {detectingGps ? <span className="spinner spinner-sm" /> : <><Compass size={14} /> Detect GPS Location</>}
                      </button>

                      <button
                        type="submit"
                        disabled={savingLocation}
                        className="btn btn-primary btn-sm"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flex: 1, justifyContent: 'center' }}
                      >
                        {savingLocation ? <span className="spinner spinner-sm" /> : <><CheckCircle size={14} /> Save Location</>}
                      </button>
                    </div>
                  </form>

                  {/* Sharing links banner */}
                  <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 16 }}>
                    <span style={{ fontSize: '.78rem', color: 'var(--gray-400)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em', display: 'block', marginBottom: 10 }}>
                      Quick Sharing Actions
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <button
                        type="button"
                        onClick={handleCopyLink}
                        className="btn btn-ghost btn-sm"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', padding: '10px 14px', borderRadius: 10 }}
                      >
                        <Copy size={15} color="var(--orange-400)" />
                        <span style={{ color: 'var(--gray-200)', fontSize: '.85rem' }}>Copy Google Maps Link</span>
                      </button>

                      <a
                        href={googleMapsDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-ghost btn-sm"
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', padding: '10px 14px', borderRadius: 10, textDecoration: 'none' }}
                      >
                        <Navigation size={15} color="#3b82f6" />
                        <span style={{ color: 'var(--gray-200)', fontSize: '.85rem' }}>Get Driving Directions</span>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Right card: Live Interactive Google Map Preview */}
                <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--gray-100)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <MapPin size={18} color="var(--orange-500)" /> Live Map Preview
                    </h3>
                    <span style={{ fontSize: '.75rem', color: '#10b981', background: 'rgba(16,185,129,0.12)', padding: '3px 8px', borderRadius: 20, fontWeight: 700 }}>
                      Google Maps Verified
                    </span>
                  </div>

                  <div style={{
                    borderRadius: 16,
                    overflow: 'hidden',
                    border: '1px solid rgba(255,255,255,0.1)',
                    background: '#1e293b',
                    height: 340,
                    position: 'relative'
                  }}>
                    <iframe
                      title="Shop Google Maps Location"
                      width="100%"
                      height="100%"
                      style={{ border: 0 }}
                      loading="lazy"
                      allowFullScreen
                      referrerPolicy="no-referrer-when-downgrade"
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                    />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255, 107, 26,0.08)', padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(255, 107, 26,0.18)' }}>
                    <MapPin size={18} color="var(--orange-400)" style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <p style={{ margin: 0, fontSize: '.85rem', fontWeight: 700, color: 'var(--gray-200)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {shopLocation || 'No address set yet'}
                      </p>
                      <p style={{ margin: 0, fontSize: '.75rem', color: 'var(--gray-400)' }}>
                        {shopLat && shopLng ? `Coords: ${shopLat}, ${shopLng}` : 'GPS coordinates not pinned yet'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && <SellerOrders mode="inbox" />}
          {tab === 'history' && <SellerOrders mode="history" />}
          {tab === 'analytics' && <SalesAnalyticsDashboard />}
          {tab === 'marketing' && <MarketingTools />}
        </main>
      </div>
      <ConfirmModal {...confirmState} onCancel={() => setConfirmState({ isOpen: false })} />
    </div>
  )
}
