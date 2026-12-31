import { useState, useEffect } from 'react'
import { 
  Ticket, Zap, Star, Send, Plus, Trash2, 
  Calendar, Clock, CheckCircle, XCircle,
  Tag, Percent, Hash, AlertCircle, Sparkles,
  ArrowRight, ShieldCheck, UserPlus, Users
} from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../../api/axiosInstance'
import useThemeStore from '../../store/themeStore'

export default function MarketingTools() {
  const { isLightMode } = useThemeStore()
  const [activeTab, setActiveTab] = useState('coupons')
  const [coupons, setCoupons] = useState([])
  const [flashSales, setFlashSales] = useState([])
  const [availableProducts, setAvailableProducts] = useState([])
  const [loading, setLoading] = useState(true)

  // theme-aware color mapping
  const C = isLightMode ? {
    blue:   '#4A90E2',
    dark:   '#1A1A1A',
    bg:     '#F8FAFC',
    card:   '#FFFFFF',
    border: '#E2E8F0',
    green:  '#10B981',
    red:    '#EF4444',
    orange: '#d87559',
    gray:   '#64748B',
    lblue:  'rgba(74,144,226,0.08)',
    shadow: '0 4px 20px rgba(0,0,0,0.05)',
    glass:  'rgba(255, 255, 255, 0.8)'
  } : {
    blue:   '#4A90E2',
    dark:   '#EEEFF8', 
    bg:     '#0A0A0F', 
    card:   '#1A1A2E', 
    border: 'rgba(255,255,255,0.08)',
    green:  '#10B981',
    red:    '#EF4444',
    orange: '#d87559',
    gray:   '#9494B8',
    lblue:  'rgba(74,144,226,0.15)',
    shadow: '0 10px 30px rgba(0,0,0,0.4)',
    glass:  'rgba(26,26,46,0.7)'
  }

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [cpns, flash, products] = await Promise.all([
        api.get('/api/promotions/coupons/'),
        api.get('/api/promotions/flash-sales/'),
        api.get('/api/products/')
      ])
      
      setCoupons(cpns.data?.results || cpns.data || [])
      setFlashSales(flash.data?.results || flash.data || [])
      setAvailableProducts(products.data?.results || products.data || [])
    } catch (e) {
      toast.error('Failed to load marketing data')
    } finally {
      setLoading(false)
    }
  }

  const tabStyle = (id) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 24px',
    borderRadius: '12px',
    fontSize: '0.9rem',
    fontWeight: 700,
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    cursor: 'pointer',
    background: activeTab === id ? C.orange : 'transparent',
    color: activeTab === id ? '#fff' : C.gray,
    border: activeTab === id ? `1px solid ${C.orange}` : `1px solid transparent`,
    boxShadow: activeTab === id ? `0 8px 20px rgba(216, 117, 89, 0.25)` : 'none'
  })

  return (
    <div style={{ paddingBottom: '40px' }}>
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <div style={{ background: 'linear-gradient(135deg, #d87559, #fbbf24)', padding: '10px', borderRadius: '14px', color: '#fff' }}>
            <Sparkles size={24} />
          </div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: C.dark, margin: 0, fontFamily: 'var(--font-display)' }}>
             Marketing Tools
          </h2>
        </div>
        <p style={{ color: C.gray, fontSize: '0.95rem', margin: 0 }}>Grow your community and boost sales with smart promotional tools.</p>
      </div>

      <div style={{ 
        display: 'flex', 
        gap: '8px', 
        marginBottom: '32px', 
        overflowX: 'auto', 
        paddingBottom: '8px',
        scrollbarWidth: 'none'
      }}>
        {[
          { id: 'coupons', label: 'Coupons', icon: <Ticket size={18} /> },
          { id: 'flash', label: 'Flash Sales', icon: <Zap size={18} /> },
          { id: 'featured', label: 'Featured', icon: <Star size={18} /> },
          { id: 'notif', label: 'Broadcasting', icon: <Send size={18} /> },
        ].map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)} style={tabStyle(t.id)}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ padding: '80px 0', display: 'flex', justifyContent: 'center' }}><div className="spinner" /></div>
      ) : (
        <div style={{ animation: 'fadeIn 0.4s ease' }}>
          {activeTab === 'coupons' && <CouponSystem coupons={coupons} refresh={fetchData} C={C} />}
          {activeTab === 'flash' && <FlashSaleSystem flashSales={flashSales} products={availableProducts} refresh={fetchData} C={C} />}
          {activeTab === 'featured' && <FeaturedProductSystem products={availableProducts} refresh={fetchData} C={C} />}
          {activeTab === 'notif' && <MarketingNotifications refresh={fetchData} C={C} />}
        </div>
      )}

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .wow-input:focus { border-color: var(--orange-500) !important; box-shadow: 0 0 0 3px rgba(216, 117, 89, 0.15) !important; }
        .wow-table tr { transition: background 0.15s ease; }
        .wow-table tr:hover { background: rgba(216, 117, 89, 0.03) !important; }
      `}</style>
    </div>
  )
}

function CouponSystem({ coupons, refresh, C }) {
  const [showCreate, setShowCreate] = useState(false)
  const [formData, setFormData] = useState({
    code: '',
    discount_type: 'percentage',
    discount_value: '',
    expiry_date: '',
    usage_limit: 50,
    is_active: true
  })

  const handleCreate = async (e) => {
    e.preventDefault()
    const payload = { ...formData }
    if (!payload.expiry_date) payload.expiry_date = null
    
    try {
      await api.post('/api/promotions/coupons/', payload)
      toast.success('Coupon created successfully!')
      setShowCreate(false)
      refresh()
    } catch (e) {
      const errorData = e.response?.data
      let errorMsg = 'Failed to create coupon'
      if (errorData) {
        if (typeof errorData === 'string') errorMsg = errorData
        else if (errorData.error) errorMsg = errorData.error
        else errorMsg = Object.entries(errorData).map(([f, m]) => `${f}: ${m}`).join(' | ')
      }
      toast.error(errorMsg)
    }
  }

  const toggleStatus = async (id, currentStatus) => {
    try {
      await api.patch(`/api/promotions/coupons/${id}/`, { is_active: !currentStatus })
      toast.success('Status updated')
      refresh()
    } catch (e) { toast.error('Failed to update status') }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h3 style={{ margin: 0, color: C.dark, fontWeight: 800 }}>Manage Active Coupons</h3>
        <button 
          onClick={() => setShowCreate(!showCreate)} 
          className="btn btn-primary"
          style={{ padding: '10px 20px', borderRadius: '12px' }}
        >
          {showCreate ? <XCircle size={18} /> : <Plus size={18} />}
          {showCreate ? 'Discard' : 'New Coupon'}
        </button>
      </div>

      {showCreate && (
        <div style={{ 
          background: C.card, 
          borderRadius: '24px', 
          padding: '32px', 
          boxShadow: C.shadow,
          border: `1px solid ${C.border}`,
          marginBottom: '32px',
          animation: 'slideUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
        }}>
          <div style={{ color: C.orange, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
            <Tag size={20} />
            <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Create New Promo Code</h3>
          </div>
          
          <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px' }}>
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Hash size={14} /> Coupon Code</label>
              <input 
                type="text" 
                placeholder="e.g. SUMMER25"
                required
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.code}
                onChange={e => setFormData({...formData, code: e.target.value.toUpperCase()})}
              />
            </div>
            
            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Percent size={14} /> Discount Type</label>
              <select 
                className="form-select wow-input" 
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.discount_type}
                onChange={e => setFormData({...formData, discount_type: e.target.value})}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (৳)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Discount Value</label>
              <input 
                type="number" 
                required
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.discount_value}
                onChange={e => setFormData({...formData, discount_value: e.target.value})}
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Calendar size={14} /> Expiry Date</label>
              <input 
                type="datetime-local" 
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.expiry_date}
                onChange={e => setFormData({...formData, expiry_date: e.target.value})}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Usage Limit</label>
              <input 
                type="number" 
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.usage_limit}
                onChange={e => setFormData({...formData, usage_limit: e.target.value})}
              />
            </div>

            <div style={{ gridColumn: '1 / -1', marginTop: '12px' }}>
              <button 
                type="submit" 
                className="btn btn-primary w-full" 
                style={{ 
                  justifyContent: 'center', 
                  padding: '16px', 
                  borderRadius: '16px',
                  fontSize: '1rem'
                }}
              >
                Confirm & Launch Coupon
              </button>
            </div>
          </form>
        </div>
      )}

      <div style={{ 
        background: C.card, 
        borderRadius: '24px', 
        boxShadow: C.shadow, 
        border: `1px solid ${C.border}`,
        overflow: 'hidden' 
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="wow-table" style={{ borderCollapse: 'collapse', width: '100%', minWidth: '800px' }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                <th style={{ padding: '20px', textAlign: 'left', fontSize: '0.8rem', color: C.gray, textTransform: 'uppercase', background: C.lblue }}>Coupon</th>
                <th style={{ padding: '20px', textAlign: 'left', fontSize: '0.8rem', color: C.gray, textTransform: 'uppercase', background: C.lblue }}>Value</th>
                <th style={{ padding: '20px', textAlign: 'left', fontSize: '0.8rem', color: C.gray, textTransform: 'uppercase', background: C.lblue }}>Expires</th>
                <th style={{ padding: '20px', textAlign: 'left', fontSize: '0.8rem', color: C.gray, textTransform: 'uppercase', background: C.lblue }}>Redemptions</th>
                <th style={{ padding: '20px', textAlign: 'left', fontSize: '0.8rem', color: C.gray, textTransform: 'uppercase', background: C.lblue }}>Status</th>
                <th style={{ padding: '20px', textAlign: 'right', fontSize: '0.8rem', color: C.gray, textTransform: 'uppercase', background: C.lblue }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {coupons.length === 0 ? (
                <tr><td colSpan="6" style={{ padding: '60px', textAlign: 'center', color: C.gray }}>No coupons found. Create your first one to boost sales!</td></tr>
              ) : coupons.map(c => (
                <tr key={c.id} style={{ borderBottom: `1px solid ${C.border}` }}>
                  <td style={{ padding: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ background: C.lblue, padding: '8px', borderRadius: '10px', color: C.orange }}>
                        <Tag size={18} />
                      </div>
                      <span style={{ fontWeight: 800, color: C.dark }}>{c.code}</span>
                    </div>
                  </td>
                  <td style={{ padding: '20px' }}>
                    <span style={{ fontWeight: 700, color: C.blue }}>
                       {c.discount_type === 'percentage' ? `${c.discount_value}% OFF` : `৳${c.discount_value} OFF`}
                    </span>
                  </td>
                  <td style={{ padding: '20px', color: C.gray, fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Clock size={14} />
                      {c.expiry_date ? new Date(c.expiry_date).toLocaleDateString() : 'Never'}
                    </div>
                  </td>
                  <td style={{ padding: '20px' }}>
                    <div style={{ width: '140px' }}>
                       <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px', fontSize: '0.75rem', marginBottom: '6px' }}>
                          <span style={{ color: C.dark, fontWeight: 800, fontSize: '0.9rem' }}>{c.usage_count}</span>
                          <span style={{ color: C.gray, fontWeight: 500 }}>/ {c.usage_limit} redemptions</span>
                       </div>
                       <div style={{ height: '6px', background: C.bg, borderRadius: '3px', overflow: 'hidden', border: `1px solid ${C.border}` }}>
                          <div style={{ 
                            height: '100%', 
                            width: `${Math.min((c.usage_count / c.usage_limit) * 100, 100)}%`,
                            background: `linear-gradient(90deg, ${C.orange}, #fbbf24)`,
                            borderRadius: '3px'
                          }} />
                       </div>
                    </div>
                  </td>
                  <td style={{ padding: '20px' }}>
                    <span className={`badge ${c.is_active ? 'badge-green' : 'badge-red'}`} style={{ textTransform: 'none' }}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td style={{ padding: '20px', textAlign: 'right' }}>
                    <button 
                      onClick={() => toggleStatus(c.id, c.is_active)} 
                      style={{ 
                        background: 'transparent', 
                        border: 'none', 
                        color: c.is_active ? C.red : C.green,
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: 'pointer'
                      }}
                    >
                      {c.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function FlashSaleSystem({ flashSales, refresh, C }) {
  const [showCreate, setShowCreate] = useState(false)
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    start_time: '',
    end_time: '',
    discount_percent: 20,
    is_active: true
  })

  const handleCreate = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await api.post('/api/promotions/flash-sales/', formData)
      toast.success('Flash Sale scheduled!')
      setShowCreate(false)
      refresh()
    } catch (e) {
      toast.error('Failed to create flash sale')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h3 style={{ margin: 0, color: C.dark, fontWeight: 800 }}>Flash Sale Events</h3>
        <button onClick={() => setShowCreate(!showCreate)} className="btn btn-primary" style={{ borderRadius: '12px' }}>
          {showCreate ? <XCircle size={18} /> : <Zap size={18} />} {showCreate ? 'Close' : 'Launch Flash Sale'}
        </button>
      </div>

      {showCreate && (
         <div style={{ 
          background: C.card, 
          borderRadius: '24px', 
          padding: '32px', 
          boxShadow: C.shadow,
          border: `1px solid ${C.border}`,
          marginBottom: '32px',
          animation: 'slideUp 0.3s ease'
        }}>
          <h3 style={{ marginBottom: '24px', color: C.orange, fontWeight: 800 }}>Schedule Flash Sale</h3>
          <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Event Title</label>
              <input 
                type="text" 
                placeholder="e.g. Black Friday Special"
                required
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.title}
                onChange={e => setFormData({...formData, title: e.target.value})}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Start Time</label>
              <input 
                type="datetime-local" 
                required
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.start_time}
                onChange={e => setFormData({...formData, start_time: e.target.value})}
              />
            </div>
            <div className="form-group">
              <label className="form-label">End Time</label>
              <input 
                type="datetime-local" 
                required
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.end_time}
                onChange={e => setFormData({...formData, end_time: e.target.value})}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Global Discount (%)</label>
              <input 
                type="number" 
                required
                className="form-input wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.discount_percent}
                onChange={e => setFormData({...formData, discount_percent: e.target.value})}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Initial Status</label>
              <select 
                className="form-select wow-input"
                style={{ background: C.bg, border: `1px solid ${C.border}` }}
                value={formData.is_active}
                onChange={e => setFormData({...formData, is_active: e.target.value === 'true'})}
              >
                <option value="true">Active & Visible</option>
                <option value="false">Save as Draft</option>
              </select>
            </div>
            <div style={{ gridColumn: 'span 2', marginTop: '10px' }}>
              <button type="submit" className="btn btn-primary w-full" disabled={loading} style={{ justifyContent: 'center', padding: '16px', borderRadius: '16px' }}>
                {loading ? 'Processing...' : 'Schedule Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid-2">
        {flashSales.length === 0 ? (
          <div style={{ gridColumn: 'span 2', textAlign: 'center', padding: '60px', color: C.gray, background: C.card, borderRadius: '24px', border: `1px dashed ${C.border}` }}>
             <Zap size={40} style={{ marginBottom: '16px', opacity: 0.3 }} />
             <p>No flash sales scheduled. Create one to drive urgent traffic!</p>
          </div>
        ) : flashSales.map(sale => (
          <div key={sale.id} style={{
            background: `linear-gradient(145deg, ${C.card} 0%, ${C.bg} 100%)`,
            borderRadius: '24px',
            padding: '24px',
            boxShadow: C.shadow,
            border: `1px solid ${C.border}`,
            position: 'relative',
            overflow: 'hidden',
          }}>
            <div style={{ 
              position: 'absolute', 
              top: '12px', 
              right: '-32px', 
              background: C.orange, 
              color: '#fff', 
              padding: '6px 40px', 
              transform: 'rotate(45deg)',
              fontSize: '0.75rem',
              fontWeight: 900,
              boxShadow: '0 4px 10px rgba(0,0,0,0.1)'
            }}>
              {sale.discount_percent}% OFF
            </div>
            
            <h3 style={{ color: C.dark, margin: '0 0 16px', fontWeight: 800 }}>{sale.title}</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.85rem', color: C.gray }}>
                <div style={{ background: C.lblue, padding: '6px', borderRadius: '8px', color: C.blue }}><Calendar size={14} /></div>
                <span>Starts: <b>{new Date(sale.start_time).toLocaleString()}</b></span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.85rem', color: C.gray }}>
                <div style={{ background: C.lblue, padding: '6px', borderRadius: '8px', color: C.red }}><Clock size={14} /></div>
                <span>Ends: <b>{new Date(sale.end_time).toLocaleString()}</b></span>
              </div>
            </div>
            
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className={`badge ${sale.is_active ? 'badge-green' : 'badge-yellow'}`} style={{ textTransform: 'capitalize' }}>
                {sale.is_active ? <CheckCircle size={10} style={{marginRight: 4}}/> : <AlertCircle size={10} style={{marginRight: 4}}/>}
                {sale.is_active ? 'Currently Running' : 'Scheduled / Draft'}
              </span>
              <button className="btn btn-ghost btn-sm" style={{ border: 'none', color: C.red }}>
                <Trash2 size={14} /> Finish Early
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function FeaturedProductSystem({ products, refresh, C }) {
  const toggleFeatured = async (id) => {
    try {
      await api.post(`/api/promotions/featured-products/${id}/toggle_featured//`)
      toast.success('Star status updated')
      refresh()
    } catch (e) { toast.error('Failed to update status') }
  }

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h3 style={{ margin: 0, color: C.dark, fontWeight: 800 }}>Storefront Featured Listing</h3>
        <p style={{ margin: '4px 0 0', color: C.gray, fontSize: '0.88rem' }}>Starred products appear in the "Editor's Choice" section of your shop.</p>
      </div>
      
      <div className="grid-3">
        {products.map(p => (
          <div key={p.id} style={{ 
            background: C.card, 
            borderRadius: '20px', 
            overflow: 'hidden', 
            border: p.is_featured ? `2px solid ${C.orange}` : `1px solid ${C.border}`,
            boxShadow: p.is_featured ? `0 10px 25px rgba(216, 117, 89, 0.15)` : C.shadow,
            position: 'relative'
          }}>
            <button 
              onClick={() => toggleFeatured(p.id)}
              style={{ 
                position: 'absolute', top: '12px', right: '12px', zIndex: 2,
                background: p.is_featured ? C.orange : 'rgba(0,0,0,0.4)',
                backdropFilter: 'blur(4px)',
                border: 'none', borderRadius: '50%', width: '36px', height: '36px',
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}
            >
              <Star size={20} fill={p.is_featured ? '#fff' : 'none'} />
            </button>
            <img src={p.image} alt={p.name} style={{ width: '100%', height: '160px', objectFit: 'cover' }} />
            <div style={{ padding: '16px' }}>
              <h4 style={{ margin: '0 0 4px', fontSize: '1rem', fontWeight: 800, color: C.dark }}>{p.name}</h4>
              <p style={{ margin: 0, color: p.is_featured ? C.orange : C.gray, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>
                {p.is_featured ? '⭐ Featured Item' : 'Standard Listing'}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function MarketingNotifications({ refresh, C }) {
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    target_segment: 'all'
  })

  const sendNotif = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await api.post('/api/promotions/marketing-notifications/', formData)
      await api.post(`/api/promotions/marketing-notifications/${res.data.id}/send_notification/`)
      toast.success('Broadcast sent successfully!')
      setFormData({ title: '', message: '', target_segment: 'all' })
      if (refresh) refresh()
    } catch (e) { toast.error('Broadcast failed') }
    finally { setLoading(false) }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 500px) 1fr', gap: '40px', alignItems: 'start' }}>
      <div style={{ 
        background: C.card, 
        borderRadius: '24px', 
        padding: '32px', 
        boxShadow: C.shadow, 
        border: `1px solid ${C.border}` 
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px', color: C.blue }}>
          <Tag size={20} />
          <h3 style={{ margin: 0, fontWeight: 800 }}>Notification Core</h3>
        </div>
        
        <form onSubmit={sendNotif}>
          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label className="form-label">Broadcast Title</label>
            <input 
              type="text" 
              required 
              placeholder="e.g. Flash Sale is LIVE!"
              className="form-input wow-input"
              style={{ background: C.bg, border: `1px solid ${C.border}` }}
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
            />
          </div>
          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Users size={14} /> Target Audience</label>
            <select 
              className="form-select wow-input"
              style={{ background: C.bg, border: `1px solid ${C.border}` }}
              value={formData.target_segment}
              onChange={e => setFormData({...formData, target_segment: e.target.value})}
            >
              <option value="all">All Registered Users</option>
              <option value="previous_customers">Past Customers Only</option>
              <option value="new_users">Recently Joined (30 days)</option>
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: '24px' }}>
            <label className="form-label">Message Content</label>
            <textarea 
              required 
              rows="4" 
              placeholder="Write something engaging..."
              className="form-textarea wow-input"
              style={{ background: C.bg, border: `1px solid ${C.border}`, minHeight: '120px' }}
              value={formData.message}
              onChange={e => setFormData({...formData, message: e.target.value})}
            ></textarea>
          </div>
          <button 
            type="submit" 
            className="btn btn-primary w-full" 
            disabled={loading}
            style={{ 
              justifyContent: 'center', 
              padding: '16px', 
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #4A90E2, #3B82F6)' 
            }}
          >
            {loading ? <span className="spinner spinner-sm" /> : <><Send size={18} /> Send Instant Broadcast</>}
          </button>
        </form>
      </div>

      <div style={{ padding: '20px' }}>
        <h4 style={{ fontWeight: 800, color: C.dark, marginBottom: '20px' }}>Campaign Strategies</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {[
            { icon: <CheckCircle color={C.green} size={18} />, title: "Personalization", text: "Address current trends in pet care." },
            { icon: <ShieldCheck color={C.blue} size={18} />, title: "Integrity", text: "Only send truly valuable updates." },
            { icon: <UserPlus color={C.orange} size={18} />, title: "Growth", text: "Target new users with welcome offers." },
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div style={{ marginTop: '3px' }}>{item.icon}</div>
              <div>
                <p style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem', color: C.dark }}>{item.title}</p>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: C.gray }}>{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
