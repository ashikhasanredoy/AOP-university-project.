import { useState, useRef, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bell, LogOut, User, LayoutDashboard, PawPrint, ChevronDown, Home, Building2, Sun, Moon, Calendar, AlertCircle, Stethoscope, ShoppingBag, MessageCircle, Heart, Search, X } from 'lucide-react'
import useAuthStore from '../../store/authStore'
import useNotificationStore from '../../store/notificationStore'
import useChatStore from '../../store/chatStore'
import useThemeStore from '../../store/themeStore'
import { logout as logoutApi } from '../../api/authApi'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'
import ComplaintModal from '../modals/ComplaintModal'
import GlobalSearchBar from '../ui/GlobalSearchBar'
import { getNavbarNotificationRowStyle } from '../../utils/helpers'

export default function Navbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, isAuthenticated, logout } = useAuthStore()
  const { notifications, unreadCount, fetchNotifications, markOne, markAll } = useNotificationStore()
  const { unreadTotal, fetchConversations: fetchChats } = useChatStore()
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [healthOpen, setHealthOpen] = useState(false)
  const [searchModalOpen, setSearchModalOpen] = useState(false)
  const { isLightMode, toggleTheme } = useThemeStore()
  const [complainOpen, setComplainOpen] = useState(false)
  const notifRef = useRef(null)
  const userRef = useRef(null)
  const healthRef = useRef(null)

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/')
  const isHealthActive = () => ['/vaccination-portal', '/health-blogs', '/animal-hospitals', '/veterinarians', '/health-guide'].some(p => location.pathname.startsWith(p))

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchModalOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (isAuthenticated) {
      fetchNotifications()
      fetchChats()
    }
  }, [isAuthenticated])

  // Auto-close search modal & health dropdown on navigation
  useEffect(() => {
    setSearchModalOpen(false)
    setHealthOpen(false)
    setUserOpen(false)
    setNotifOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    const close = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
      if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false)
      if (healthRef.current && !healthRef.current.contains(e.target)) setHealthOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  // Replay snake text animation continuously every 30 seconds
  const [snakeCycle, setSnakeCycle] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => {
      setSnakeCycle(c => c + 1)
    }, 30000)
    return () => clearInterval(timer)
  }, [])

  // Keyboard shortcut: press '/' to open Spotlight Search, 'Escape' to close
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && searchModalOpen) {
        setSearchModalOpen(false)
        return
      }
      if (
        e.key === '/' &&
        !searchModalOpen &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !document.activeElement?.isContentEditable
      ) {
        e.preventDefault()
        setSearchModalOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [searchModalOpen])

  const handleLogout = async () => {
    try {
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) await logoutApi({ refresh })
    } catch { /* ignore */ }
    logout()
    toast.success('Logged out successfully')
    navigate('/')
  }

  const initials = user?.username?.slice(0, 2).toUpperCase() || 'U'

  return (
    <>
      <nav className="navbar">
        <div className="nav-inner">
          {/* Brand - minimal monochrome wordmark with single accent dot */}
          <Link to="/" className="nav-brand notranslate" translate="no" key={snakeCycle}>
            <span className="brand-title snake-brand-title notranslate" translate="no">
              <span className="snake-char snake-char-p notranslate" translate="no">P</span>
              <span className="snake-char snake-char-a notranslate" translate="no">a</span>
              <span className="snake-char snake-char-w notranslate" translate="no">w</span>
              <span className="brand-hub notranslate" translate="no">
                <span className="snake-char snake-char-h notranslate" translate="no">H</span>
                <span className="snake-char snake-char-u notranslate" translate="no">u</span>
                <span className="snake-char snake-char-b notranslate" translate="no">b</span>
              </span>
              <span className="brand-dot" aria-hidden="true">.</span>
            </span>
          </Link>

          {/* Nav Links - clean minimal text-only links */}
          <div className="nav-links">
            <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`} title="Home">
              <span className="nav-link-label">Home</span>
            </Link>
            <Link to="/pets" className={`nav-link ${isActive('/pets') ? 'active' : ''}`} title="Pets">
              <span className="nav-link-label">Pets</span>
            </Link>
            <Link to="/shelters" className={`nav-link ${isActive('/shelters') ? 'active' : ''}`} title="Shelters">
              <span className="nav-link-label">Shelters</span>
            </Link>

            {/* Health & Care Dropdown */}
            <div className="dropdown nav-dropdown" ref={healthRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className={`nav-link ${isHealthActive() ? 'active' : ''}`}
                onClick={() => setHealthOpen(o => !o)}
                title="Health & Care"
                style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
              >
                <span className="nav-link-label">Health & Care</span>
                <ChevronDown size={13} className="dropdown-chevron" style={{ opacity: 0.7, transform: healthOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease', flexShrink: 0 }} />
              </button>
              {healthOpen && (
                <div className="dropdown-menu nav-health-menu">
                  <Link to="/vaccination-portal" className={`dropdown-item ${isActive('/vaccination-portal') ? 'active' : ''}`} onClick={() => setHealthOpen(false)}>
                    Vaccination Portal
                  </Link>
                  <Link to="/health-blogs" className={`dropdown-item ${isActive('/health-blogs') ? 'active' : ''}`} onClick={() => setHealthOpen(false)}>
                    Health Blogs
                  </Link>
                  <Link to="/animal-hospitals" className={`dropdown-item ${isActive('/animal-hospitals') ? 'active' : ''}`} onClick={() => setHealthOpen(false)}>
                    Animal Hospitals
                  </Link>
                  <Link to="/veterinarians" className={`dropdown-item ${isActive('/veterinarians') ? 'active' : ''}`} onClick={() => setHealthOpen(false)}>
                    Find Veterinarians
                  </Link>
                  <Link to="/health-guide" className={`dropdown-item ${isActive('/health-guide') ? 'active' : ''}`} onClick={() => setHealthOpen(false)}>
                    Pet Disease Guide
                  </Link>
                </div>
              )}
            </div>

            <Link to="/shop" className={`nav-link ${isActive('/shop') ? 'active' : ''}`} title="Shop">
              <span className="nav-link-label">Shop</span>
            </Link>
            <Link to="/calendar" className={`nav-link ${isActive('/calendar') ? 'active' : ''}`} title="Calendar">
              <span className="nav-link-label">Calendar</span>
            </Link>
            <Link to="/about" className={`nav-link ${isActive('/about') ? 'active' : ''}`} title="About">
              <span className="nav-link-label">About</span>
            </Link>
          </div>

          {/* Right actions */}
          <div className="nav-actions">

            {/* Global Search Button */}
            <button
              onClick={() => setSearchModalOpen(true)}
              className="nav-minimal-icon notranslate"
              translate="no"
              title="Search Platform (⌘K / Ctrl+K)"
              aria-label="Search Platform"
            >
              <Search size={18} strokeWidth={2} />
            </button>

            {isAuthenticated ? (
              <>
                {/* Notification Bell */}
                <div className="dropdown" ref={notifRef} style={{ position: 'relative' }}>
                  <button
                    onClick={() => { setNotifOpen(o => !o); setUserOpen(false) }}
                    className="nav-minimal-icon"
                    title="Notifications"
                  >
                    <Bell size={18} strokeWidth={2} className={unreadCount > 0 ? 'ringing' : ''} />
                    {unreadCount > 0 && (
                      <span className="notif-dot" style={{ position: 'absolute', top: 3, right: 3, background: '#ff6b1a', width: 7, height: 7, borderRadius: '50%' }} />
                    )}
                  </button>
                  {notifOpen && (
                    <div className="dropdown-menu" style={{ minWidth: 320, maxHeight: 380, overflowY: 'auto' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px 12px', borderBottom: '1px solid rgba(128,128,128,.1)' }}>
                        <span style={{ fontWeight: 700, fontSize: '.9rem' }}>Notifications</span>
                        {unreadCount > 0 && (
                          <button onClick={markAll} style={{ fontSize: '.75rem', color: 'var(--orange-400)', background: 'none', border: 'none', cursor: 'pointer' }}>Mark all read</button>
                        )}
                      </div>
                      {notifications.length === 0 ? (
                        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--gray-500)', fontSize: '.85rem' }}>No notifications yet</div>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <div
                            key={n.id}
                            onClick={() => markOne(n.id)}
                            style={getNavbarNotificationRowStyle(n)}
                          >
                            <p style={{ fontSize: '.83rem', color: 'var(--gray-200)', marginBottom: 3 }}>
                              {n.notification_type === 'admin_message' && <span className="admin-badge">admin</span>}
                              {n.notification_type === 'co_admin_message' && <span className="admin-badge">co-admin</span>}
                              {n.message}
                            </p>
                            <p style={{ fontSize: '.72rem', color: 'var(--gray-500)' }}>
                              {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                {/* User dropdown */}
                <div className="dropdown" ref={userRef} style={{ position: 'relative' }}>
                  <button
                    onClick={() => { setUserOpen(o => !o); setNotifOpen(false) }}
                    className="nav-user-btn nav-user-avatar-only"
                    title={user?.username || 'Account'}
                    aria-label="User profile menu"
                  >
                    {user?.avatar ? (
                      <img src={user.avatar} alt="avatar" style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                    ) : (
                      <div className="avatar" style={{ width: 30, height: 30, fontSize: '.75rem', flexShrink: 0 }}>{initials}</div>
                    )}
                  </button>
                  {userOpen && (
                    <div className="dropdown-menu">
                      <div style={{ padding: '12px 14px', borderBottom: '1px solid rgba(128,128,128,.1)', display: 'flex', alignItems: 'center', gap: 10 }}>
                        {user?.avatar ? (
                          <img src={user.avatar} alt="avatar" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                          <div className="avatar" style={{ width: 38, height: 38, fontSize: '1rem' }}>{initials}</div>
                        )}
                        <div>
                          <p style={{ fontWeight: 700, fontSize: '.92rem', color: 'var(--gray-100)', margin: 0 }}>{user?.username}</p>
                          {user?.email && <p style={{ fontSize: '.72rem', color: 'var(--gray-400)', margin: '2px 0 0 0' }}>{user?.email}</p>}
                        </div>
                      </div>
                      <Link to="/dashboard" className="dropdown-item" onClick={() => setUserOpen(false)}>
                        <LayoutDashboard size={15} /> Dashboard
                      </Link>
                      <Link to="/profile" className="dropdown-item" onClick={() => setUserOpen(false)}>
                        <User size={15} /> My Profile
                      </Link>
                      <button className="dropdown-item" onClick={() => { setComplainOpen(true); setUserOpen(false) }}>
                        <MessageCircle size={15} color="var(--orange-500)" /> Message to Admin
                      </button>
                      <div className="dropdown-divider" />
                      <button className="dropdown-item danger" onClick={handleLogout}>
                        <LogOut size={15} /> Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <Link
                to="/login"
                className="nav-minimal-icon"
                title="Login"
                aria-label="Login"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="7.5" r="3.5" />
                  <path d="M5.5 17.5C5.5 15.2 7.5 13.5 12 13.5C16.5 13.5 18.5 15.2 18.5 17.5C18.5 19.3 16 20.5 12 20.5C8 20.5 5.5 19.3 5.5 17.5Z" />
                </svg>
              </Link>
            )}

            <span className="nav-actions-divider" aria-hidden="true" />

            {/* Theme Toggle - circular outlined button like reference */}
            <button
              onClick={toggleTheme}
              className="nav-theme-ring notranslate"
              translate="no"
              title="Toggle Theme"
              aria-label="Toggle Theme"
            >
              {isLightMode ? <Sun size={17} strokeWidth={2} /> : <Moon size={17} strokeWidth={2} />}
            </button>
          </div>
        </div>
      </nav>
      <ComplaintModal isOpen={complainOpen} onClose={() => setComplainOpen(false)} />

      {/* 21st.dev-Style Spotlight Command Search Overlay */}
      <div
        aria-hidden={!searchModalOpen}
        style={{
          position: 'fixed',
          inset: 0,
          background: searchModalOpen ? 'rgba(8, 14, 18, 0.62)' : 'rgba(8, 14, 18, 0)',
          backdropFilter: searchModalOpen ? 'blur(10px)' : 'blur(0px)',
          WebkitBackdropFilter: searchModalOpen ? 'blur(10px)' : 'blur(0px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'flex-start',
          padding: '8vh 16px 24px',
          zIndex: 9999,
          opacity: searchModalOpen ? 1 : 0,
          visibility: searchModalOpen ? 'visible' : 'hidden',
          pointerEvents: searchModalOpen ? 'auto' : 'none',
          transition: 'opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.28s ease, background 0.28s ease, backdrop-filter 0.28s ease',
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setSearchModalOpen(false)
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '680px',
            opacity: searchModalOpen ? 1 : 0,
            transform: searchModalOpen ? 'translateY(0) scale(1)' : 'translateY(-36px) scale(0.95)',
            transition: 'transform 0.36s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.24s ease',
            willChange: 'transform, opacity',
          }}
        >
          <GlobalSearchBar
            isOpenModal={searchModalOpen}
            onClose={() => setSearchModalOpen(false)}
            onSelect={() => setSearchModalOpen(false)}
          />
        </div>
      </div>
    </>
  )
}
