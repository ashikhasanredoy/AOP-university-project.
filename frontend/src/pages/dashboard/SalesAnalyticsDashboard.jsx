import { useState, useEffect, useRef, useCallback } from 'react'
import {
  TrendingUp, TrendingDown, DollarSign, ShoppingCart,
  CalendarDays, Zap, AlertTriangle, RefreshCw
} from 'lucide-react'
import {
  getSellerAnalyticsSummary,
  getSellerRevenueTrend,
  getSellerBestProducts,
  getSellerLowProducts,
} from '../../api/productApi'
import useNotificationStore from '../../store/notificationStore'
import useThemeStore from '../../store/themeStore'

/* ─── Bezier smooth line path  */
function smoothPath(pts, w, h, maxY) {
  if (pts.length < 2) return ''
  const stepX  = w / (pts.length - 1)
  const scaleY = (v) => h - (v / maxY) * h * 0.85 - h * 0.05
  const points = pts.map((v, i) => [i * stepX, scaleY(v)])
  let d = `M ${points[0][0]} ${points[0][1]}`
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1], curr = points[i]
    const cpx = (prev[0] + curr[0]) / 2
    d += ` C ${cpx},${prev[1]} ${cpx},${curr[1]} ${curr[0]},${curr[1]}`
  }
  return d
}

/* ─── SVG Line Chart  */
function LineChart({ data, labels, C }) {
  const svgRef   = useRef(null)
  const [hovered, setHovered]   = useState(null)
  const [animated, setAnimated] = useState(false)
  const W = 800, H = 260

  const maxY = Math.max(...data, 1) * 1.05
  useEffect(() => { setAnimated(false); const t = setTimeout(() => setAnimated(true), 50); return () => clearTimeout(t) }, [data])

  const stepX       = data.length > 1 ? W / (data.length - 1) : W
  const scaleY      = (v) => H - (v / maxY) * H * 0.85 - H * 0.05
  const pointCoords = data.map((v, i) => ({ x: i * stepX, y: scaleY(v), v }))
  const linePath    = smoothPath(data, W, H, maxY)
  const areaPath    = linePath + ` L ${W},${H} L 0,${H} Z`
  const gridLines   = [0, 0.25, 0.5, 0.75, 1].map(f => ({
    y: H - f * H * 0.85 - H * 0.05,
    label: Math.round(maxY * f),
  }))

  return (
    <div style={{ position: 'relative', width: '100%', overflowX: 'auto' }}>
      <svg ref={svgRef} viewBox={`-48 -10 ${W + 64} ${H + 40}`}
        style={{ width: '100%', minWidth: 320, display: 'block' }}>
        <defs>
          <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={C.blue} stopOpacity="0.30" />
            <stop offset="100%" stopColor={C.blue} stopOpacity="0.00" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          {animated && (
            <clipPath id="lineReveal">
              <rect width={W} height={H + 50} y="-10">
                <animate attributeName="width" from="0" to={W} dur="0.7s" fill="freeze" />
              </rect>
            </clipPath>
          )}
        </defs>

        {gridLines.map(({ y, label }, i) => (
          <g key={i}>
            <line x1={0} y1={y} x2={W} y2={y} stroke={C.border} strokeWidth="1" />
            <text x={-8} y={y + 4} textAnchor="end" fill={C.gray} fontSize="10">
              {label >= 1000 ? `${(label / 1000).toFixed(1)}k` : label}
            </text>
          </g>
        ))}
        {pointCoords.map(({ x }, i) => (
          <text key={i} x={x} y={H + 20} textAnchor="middle" fill={C.gray} fontSize="10">{labels[i]}</text>
        ))}
        {animated && <path d={areaPath} fill="url(#areaGrad)" style={{ opacity: 0, animation: 'areaFadeIn 0.3s 0.5s ease forwards' }} />}
        {animated && <path d={linePath} fill="none" stroke={C.blue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" clipPath="url(#lineReveal)" filter="url(#glow)" />}
        {animated && pointCoords.map(({ x, y, v }, i) => (
          <g key={i} style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHovered({ x, y, v, label: labels[i] })}
            onMouseLeave={() => setHovered(null)}>
            <circle cx={x} cy={y} r={hovered?.label === labels[i] ? 7 : 5}
              fill="#fff" stroke={C.blue} strokeWidth="2.5"
              style={{ transition: 'r 0.15s ease' }} />
          </g>
        ))}
        {hovered && (() => {
          const tx = Math.min(Math.max(hovered.x - 50, 0), W - 110)
          const ty = Math.max(hovered.y - 52, -5)
          return (
            <g>
              <rect x={tx} y={ty} width={110} height={38} rx={6} fill="rgba(26,26,26,0.93)" />
              <text x={tx + 8} y={ty + 13} fill="#fff" fontSize="9" fontWeight="600">{hovered.label}</text>
              <text x={tx + 8} y={ty + 27} fill={C.blue} fontSize="11" fontWeight="800">৳ {hovered.v.toLocaleString()}</text>
            </g>
          )
        })()}
      </svg>
      <style>{`@keyframes areaFadeIn { from { opacity: 0 } to { opacity: 1 } }`}</style>
    </div>
  )
}

/* ─── Metric Card  */
function MetricCard({ icon: Icon, label, value, sub, change, up, color, C }) {
  return (
    <div style={{
      background: `linear-gradient(145deg, ${C.card} 0%, ${C.bg} 100%)`,
      borderRadius: 16, border: `1px solid ${C.border}`,
      padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 10,
      boxShadow: '0 4px 20px rgba(74,144,226,0.07)',
      transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      cursor: 'default',
    }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 8px 28px rgba(74,144,226,0.14)' }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)';    e.currentTarget.style.boxShadow = '0 4px 20px rgba(74,144,226,0.07)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ padding: 10, borderRadius: 12, background: `${color}${C.isLightMode ? '18' : '22'}` }}>
          <Icon size={22} color={color} />
        </div>
        <span style={{
          display: 'flex', alignItems: 'center', gap: 3, fontSize: '0.72rem',
          fontWeight: 700, padding: '4px 9px', borderRadius: 20,
          background: up ? 'rgba(39,199,111,0.12)' : 'rgba(234,84,85,0.12)',
          color: up ? C.green : C.red,
        }}>
          {up ? <TrendingUp size={11} /> : <TrendingDown size={11} />} {change}
        </span>
      </div>
      <div>
        <div style={{ fontSize: '1.75rem', fontWeight: 900, color: C.dark, lineHeight: 1.1 }}>{value}</div>
        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: C.gray, marginTop: 3 }}>{label}</div>
        {sub && <div style={{ fontSize: '0.7rem', color: '#A0AEC0', marginTop: 2 }}>{sub}</div>}
      </div>
    </div>
  )
}

/* ─── Main Component  */
export default function SalesAnalyticsDashboard() {
  const { isLightMode } = useThemeStore()

  // Dynamic theme-aware colors
  const C = isLightMode ? {
    isLightMode: true,
    blue:   '#4A90E2',
    dark:   '#1A1A1A',
    bg:     '#F4F6FA',
    card:   '#FFFFFF',
    border: '#E2E8F0',
    green:  '#27C76F',
    red:    '#EA5455',
    orange: '#FF9F43',
    gray:   '#6B7280',
    lblue:  'rgba(74,144,226,0.10)',
    tableRow: '#F9FBFD',
  } : {
    isLightMode: false,
    blue:   '#4A90E2',
    dark:   '#EEEFF8', // Light text for dark bg
    bg:     '#0A0A0F', // Main app dark bg
    card:   '#1A1A2E', // Card bg
    border: 'rgba(255,255,255,0.08)',
    green:  '#10B981',
    red:    '#EF4444',
    orange: '#ff6b1a',
    gray:   '#9494B8',
    lblue:  'rgba(74,144,226,0.15)',
    tableRow: 'rgba(255,255,255,0.03)',
  }
  const [summary,      setSummary]      = useState(null)
  const [trend,        setTrend]        = useState([])
  const [bestProducts, setBestProducts] = useState([])
  const [lowProducts,  setLowProducts]  = useState([])
  const [graphView,    setGraphView]    = useState('daily')
  const [loading,      setLoading]      = useState(true)
  const [refreshing,   setRefreshing]   = useState(false)

  /* ── Fetch all analytics data  */
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else         setRefreshing(true)
    try {
      const [sRes, tRes, bRes, lRes] = await Promise.all([
        getSellerAnalyticsSummary(),
        getSellerRevenueTrend(graphView),
        getSellerBestProducts(),
        getSellerLowProducts(),
      ])
      setSummary(sRes.data || {})
      setTrend(Array.isArray(tRes.data) ? tRes.data : (tRes.data?.trend || tRes.data?.results || []))
      setBestProducts(Array.isArray(bRes.data) ? bRes.data : (bRes.data?.results || []))
      setLowProducts(Array.isArray(lRes.data) ? lRes.data : (lRes.data?.results || []))
    } catch (e) {
      console.error('Analytics load error:', e)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [graphView])

  /* Reload whenever graph view changes */
  useEffect(() => { load() }, [load])

  /* Real-time integration */
  const addSystemListener = useNotificationStore(s => s.addSystemListener)
  const removeSystemListener = useNotificationStore(s => s.removeSystemListener)

  useEffect(() => {
    const handleRealtimeUpdate = (type) => {
      if (['NEW_ORDER', 'ORDER_STATUS_UPDATE', 'SHOP_UPDATE'].includes(type)) {
        console.log(`[SalesAnalytics] Real-time trigger: ${type}. Refreshing...`);
        load(true); // Silent refresh
      }
    };

    addSystemListener(handleRealtimeUpdate);
    return () => removeSystemListener(handleRealtimeUpdate);
  }, [addSystemListener, removeSystemListener, load])

  /* Listen for "order marked delivered" event from SellerOrders (Legacy/Local compatibility) */
  useEffect(() => {
    const handler = () => load(true)
    window.addEventListener('seller-analytics-refresh', handler)
    return () => window.removeEventListener('seller-analytics-refresh', handler)
  }, [load])

  /* ── Chart data  */
  const safeTrend = Array.isArray(trend) ? trend : []
  const chartPts = safeTrend.map(d => Number(d?.revenue ?? 0))
  const chartLbs = safeTrend.map(d => d?.date || '')

  /* ── Derived values  */
  const s              = summary || {}
  const totalRevenue   = Number(s.totalRevenue ?? s.total_revenue ?? 0)
  const todayRevenue   = Number(s.todayRevenue ?? s.today_revenue ?? 0)
  const monthlyRevenue = Number(s.monthlyRevenue ?? s.monthly_revenue ?? 0)
  const totalOrders    = Number(s.totalOrders ?? s.total_orders ?? 0)
  const allOrders      = Number(s.allOrdersCount ?? s.all_orders_count ?? totalOrders)
  const pendingOrders  = Number(s.pendingOrders ?? s.pending_orders ?? 0)
  const cancelledOrders = Number(s.cancelledOrders ?? s.cancelled_orders ?? 0)
  const confirmedOrders = Math.max(0, allOrders - pendingOrders - cancelledOrders)

  const conversionRate = allOrders > 0
    ? ((totalOrders / allOrders) * 100).toFixed(1)
    : '0.0'

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 80 }}>
      <div className="spinner" />
    </div>
  )

  const noData = totalRevenue === 0 && totalOrders === 0

  return (
    <div style={{ background: C.bg, minHeight: '100%', padding: '0 0 48px', fontFamily: 'Inter, Poppins, system-ui, sans-serif' }}>

      {/* Header  */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: C.dark, margin: 0 }}>📊 Sales Analytics</h2>
          <p style={{ color: C.gray, fontSize: '0.85rem', marginTop: 4 }}>
            Real-time overview — only <b>Delivered</b> orders are counted as revenue
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          style={{
            display: 'flex', alignItems: 'center', gap: 7,
            background: C.card, border: `1px solid ${C.border}`, borderRadius: 10,
            padding: '8px 16px', fontWeight: 700, fontSize: '0.82rem', color: C.blue,
            cursor: 'pointer', boxShadow: '0 2px 8px rgba(74,144,226,0.08)',
            opacity: refreshing ? 0.7 : 1,
          }}
        >
          <RefreshCw size={14} style={{ animation: refreshing ? 'spin 0.8s linear infinite' : 'none' }} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* No-data banner  */}
      {noData && (
        <div style={{
          background: '#fff', borderRadius: 16, border: `1px dashed ${C.border}`,
          padding: '40px 32px', textAlign: 'center', marginBottom: 28,
          boxShadow: '0 4px 20px rgba(74,144,226,0.06)',
        }}>
          <div style={{ fontSize: '3rem', marginBottom: 12 }}>🚀</div>
          <h3 style={{ fontWeight: 800, color: C.dark, marginBottom: 8 }}>No sales yet — start selling!</h3>
          <p style={{ color: C.gray, fontSize: '0.9rem' }}>
            Mark orders as <b>Delivered</b> in the Order Inbox to see your analytics update here instantly.
          </p>
        </div>
      )}

      {/* Metric Cards  */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 20, marginBottom: 28 }}>
        <MetricCard icon={DollarSign}   label="Total Revenue"   value={`৳${totalRevenue.toLocaleString()}`}
          sub="All-time (Delivered only)"   change={totalRevenue > 0 ? '+' : '→0%'} up={totalRevenue > 0}  color={C.blue} C={C} />
        <MetricCard icon={Zap}          label="Today's Revenue"  value={`৳${todayRevenue.toLocaleString()}`}
          sub="Since midnight"               change={todayRevenue > 0 ? '+' : '→0%'}  up={todayRevenue > 0}  color={C.green} C={C} />
        <MetricCard icon={CalendarDays} label="Monthly Revenue"  value={`৳${monthlyRevenue.toLocaleString()}`}
          sub={new Date().toLocaleDateString('en', { month: 'long', year: 'numeric' })}
          change={monthlyRevenue > 0 ? '+' : '→0%'} up={monthlyRevenue > 0} color={C.orange} C={C} />
        <MetricCard icon={ShoppingCart} label="Total Orders"     value={totalOrders.toLocaleString()}
          sub={`${totalOrders} completed`}   change={totalOrders > 0 ? '+' : '→0'}    up={totalOrders > 0}   color="#8B5CF6" C={C} />
      </div>

      {/* Revenue Trend Line Chart  */}
      <div style={{
        background: C.card, borderRadius: 16, border: `1px solid ${C.border}`,
        padding: '24px 28px 20px', marginBottom: 28,
        boxShadow: '0 4px 20px rgba(74,144,226,0.06)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: C.dark }}>Revenue Trend</h3>
            <p style={{ margin: 0, fontSize: '0.78rem', color: C.gray, marginTop: 2 }}>Sales performance over time</p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {['daily', 'weekly', 'monthly'].map(v => (
              <button key={v} onClick={() => setGraphView(v)} style={{
                padding: '7px 16px', borderRadius: 8, fontWeight: 700, fontSize: '0.78rem',
                border: `1.5px solid ${graphView === v ? C.blue : C.border}`,
                background: graphView === v ? C.lblue : 'transparent',
                color: graphView === v ? C.blue : C.gray,
                cursor: 'pointer', transition: 'all 0.2s ease', textTransform: 'capitalize',
              }}>
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {chartPts.length > 0
          ? <LineChart data={chartPts} labels={chartLbs} C={C} />
          : <div style={{ textAlign: 'center', padding: '40px 0', color: C.gray }}>No revenue data for this period yet</div>
        }
      </div>

      {/* Week-over-Week + Conversion Rate  */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20, marginBottom: 28 }}>
        {/* Conversion Rate */}
        <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: '22px 24px', boxShadow: '0 4px 16px rgba(74,144,226,0.06)' }}>
          <h3 style={{ margin: '0 0 16px', fontWeight: 800, fontSize: '1rem', color: C.dark }}>🎯 Conversion Rate</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{ position: 'relative', width: 100, height: 100, flexShrink: 0 }}>
              <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                <circle cx="50" cy="50" r="40" fill="none" stroke={C.bg} strokeWidth="12" />
                <circle cx="50" cy="50" r="40" fill="none" stroke={C.blue} strokeWidth="12"
                  strokeDasharray={`${Number(conversionRate) * 2.51} 251`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dasharray 1s ease' }} />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontWeight: 900, fontSize: '1.2rem', color: C.dark }}>{conversionRate}%</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
              {[
                { label: 'Orders Confirmed', val: confirmedOrders, color: C.green },
                { label: 'Pending',           val: pendingOrders,   color: C.orange },
                { label: 'Cancelled',          val: cancelledOrders, color: C.red },
              ].map(({ label, val, color }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
                    <span style={{ fontSize: '0.78rem', color: C.gray }}>{label}</span>
                  </div>
                  <span style={{ fontWeight: 700, fontSize: '0.82rem', color }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Orders Summary */}
        <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: '22px 24px', boxShadow: '0 4px 16px rgba(74,144,226,0.06)' }}>
          <h3 style={{ margin: '0 0 16px', fontWeight: 800, fontSize: '1rem', color: C.dark }}>📦 Order Breakdown</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              { label: 'Delivered (Revenue)', val: totalOrders,     color: C.green  },
              { label: 'All Time Orders',      val: allOrders,       color: C.blue   },
              { label: 'Pending',              val: pendingOrders,   color: C.orange },
              { label: 'Cancelled',             val: cancelledOrders, color: C.red    },
            ].map(({ label, val, color }) => {
              const pct = allOrders > 0 ? (val / allOrders) * 100 : 0
              return (
                <div key={label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: C.gray }}>{label}</span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 800, color }}>{val}</span>
                  </div>
                  <div style={{ height: 7, background: C.bg, borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: color, borderRadius: 4, transition: 'width 0.6s ease' }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Best-Selling Products Table  */}
      <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, marginBottom: 28, boxShadow: '0 4px 20px rgba(74,144,226,0.06)', overflow: 'hidden' }}>
        <div style={{ padding: '20px 28px', borderBottom: `1px solid ${C.border}` }}>
          <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: C.dark }}>🔥 Best-Selling Products</h3>
          <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: C.gray }}>Top performing products by revenue (delivered orders)</p>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: C.tableRow }}>
                {['#', 'Product', 'Units Sold', 'Revenue', 'Status'].map(h => (
                  <th key={h} style={{ padding: '12px 20px', textAlign: 'left', fontSize: '0.75rem', fontWeight: 700, color: C.gray, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${C.border}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bestProducts.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: 40, color: C.gray, fontSize: '0.9rem' }}>
                  No sales yet — your sales will appear here 🚀
                </td></tr>
              ) : bestProducts.map((p, i) => {
                const pName = p.product_name || p.name || 'Product'
                const pUnits = Number(p.units_sold ?? p.sold ?? 0)
                const pRev = Number(p.revenue ?? 0)
                return (
                <tr key={p.product_id || p.id || i}
                  style={{ background: i % 2 === 0 ? C.card : C.tableRow, transition: 'background 0.15s ease' }}
                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(74,144,226,0.05)'}
                  onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? C.card : C.tableRow}
                >
                  <td style={{ padding: '14px 20px', fontWeight: 700, color: '#A0AEC0', fontSize: '0.82rem' }}>{String(i + 1).padStart(2, '0')}</td>
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div style={{ width: 40, height: 40, borderRadius: 10, background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                        {p.image
                          ? <img src={p.image} alt={pName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <span style={{ fontSize: 18 }}>📦</span>}
                      </div>
                      <span style={{ fontWeight: 700, fontSize: '0.88rem', color: C.dark }}>{pName}</span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 20px', fontWeight: 700, color: C.dark }}>{pUnits}</td>
                  <td style={{ padding: '14px 20px', fontWeight: 800, color: C.blue }}>৳{pRev.toLocaleString()}</td>
                  <td style={{ padding: '14px 20px' }}>
                    <span style={{ background: 'rgba(39,199,111,0.12)', color: C.green, padding: '4px 12px', borderRadius: 20, fontSize: '0.74rem', fontWeight: 700 }}>● Active</span>
                  </td>
                </tr>
              )})}
            </tbody>
          </table>
        </div>
      </div>

      {/* Low-Performing Products  */}
      {lowProducts.length > 0 && (
        <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: '24px 28px', boxShadow: '0 4px 20px rgba(74,144,226,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
            <AlertTriangle size={20} color={C.orange} />
            <div>
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', color: C.dark }}>Low-Performing Products</h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: C.gray }}>Products with fewer than 5 delivered units</p>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
            {lowProducts.map((p, i) => {
              const pName = p.product_name || p.name || 'Product'
              const pUnits = Number(p.units_sold ?? p.sold ?? 0)
              return (
              <div key={p.product_id || p.id || i} style={{
                padding: '16px 18px', borderRadius: 12,
                border: '1px solid rgba(255,159,67,0.3)',
                background: 'rgba(255,159,67,0.04)',
                transition: 'transform 0.2s ease',
              }}
                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(255,159,67,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                    {p.image
                      ? <img src={p.image} alt={pName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <span>📦</span>}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: C.dark, lineHeight: 1.3 }}>{pName}</div>
                </div>
                <div style={{ fontSize: '0.72rem', color: C.orange, fontWeight: 700, marginBottom: 6 }}>⚠ Low Sales Performance</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: C.gray }}>
                  <span>Sold: <b style={{ color: C.dark }}>{pUnits}</b></span>
                  <span>{pUnits === 0 ? 'No sales yet' : `${pUnits} delivered`}</span>
                </div>
              </div>
            )})}
          </div>
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
