import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search, User, HeartPulse, Stethoscope, CreditCard, Home, Loader2,
  Calendar, ShoppingBag, AlertTriangle, Bell, CheckSquare, Heart, X,
  Activity, Clock, ArrowUpRight, PawPrint, Building2, BookOpen
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosInstance';
import toast from 'react-hot-toast';
import useThemeStore from '../../store/themeStore';

const RECENT_KEY = 'pawhub_recent_searches';

const SUGGESTIONS = [
  'Golden Retriever',
  'Cat Food',
  'Dhaka Shelter',
  'Vaccination',
  'Veterinary',
];

const QUICK_LINKS = [
  { label: 'Browse Adoptable Pets', tag: '/pets', path: '/pets', icon: PawPrint },
  { label: 'Explore Verified Shelters', tag: '/shelters', path: '/shelters', icon: Building2 },
  { label: 'Pet Shop & Supplies', tag: '/shop', path: '/shop', icon: ShoppingBag },
  { label: 'Pet Disease & Health Guide', tag: '/health-guide', path: '/health-guide', icon: BookOpen },
];

const CATEGORY_TABS = [
  { id: 'all', label: 'All' },
  { id: 'pets', label: 'Pets' },
  { id: 'shelters', label: 'Shelters' },
  { id: 'products', label: 'Shop' },
  { id: 'users', label: 'Doctors & Users' },
  { id: 'health', label: 'Health & Rx' },
  { id: 'adoptions', label: 'Adoptions' },
  { id: 'bookings', label: 'Bookings' },
];

export default function GlobalSearchBar({ isOpenModal = true, onClose, onSelect }) {
  const navigate = useNavigate();
  const { isLightMode } = useThemeStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, 4);
    } catch {
      return [];
    }
  });

  const inputRef = useRef(null);
  const debounceTimeout = useRef(null);

  // Auto-focus when opened
  useEffect(() => {
    if (isOpenModal) {
      const t = setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => clearTimeout(t);
    }
  }, [isOpenModal]);

  const saveRecent = (term) => {
    const clean = (term || '').trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 4);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {}
  };

  const fetchResults = useCallback(async (searchQuery, searchCategory) => {
    const clean = (searchQuery || '').trim();
    if (clean.length < 1) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/core/search/?q=${encodeURIComponent(clean)}&category=${encodeURIComponent(searchCategory)}`
      );
      setResults(data.results || []);
      setSelectedIndex(-1);
    } catch (error) {
      console.error('Search error:', error);
      if (error.response?.status === 400) {
        toast.error('Invalid search characters.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceTimeout.current) clearTimeout(debounceTimeout.current);

    if (query.trim().length >= 1) {
      debounceTimeout.current = setTimeout(() => {
        fetchResults(query, category);
      }, 180);
    } else {
      setResults([]);
    }

    return () => clearTimeout(debounceTimeout.current);
  }, [query, category, fetchResults]);

  const handleResultClick = (link, saveQuery = true) => {
    if (saveQuery && query.trim().length >= 2) saveRecent(query);
    setQuery('');
    setResults([]);
    if (onSelect) onSelect();
    if (onClose) onClose();
    if (link.startsWith('/admin/')) {
      window.location.href = link;
    } else {
      navigate(link);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      if (onClose) onClose();
      return;
    }
    if (results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < results.length) {
        handleResultClick(results[selectedIndex].link);
      } else if (results.length > 0) {
        handleResultClick(results[0].link);
      }
    }
  };

  const highlightMatch = (text, term) => {
    const cleanTerm = (term || '').trim();
    if (!cleanTerm || !text) return text;
    const regex = new RegExp(`(${cleanTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = String(text).split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <span
          key={i}
          style={{
            color: '#ff6b1a',
            fontWeight: 700,
            background: 'rgba(255, 107, 26, 0.14)',
            borderRadius: 3,
            padding: '0 2px',
          }}
        >
          {part}
        </span>
      ) : (
        part
      )
    );
  };

  const getTypeIcon = (type) => {
    const color = isLightMode ? '#475569' : '#93aab5';
    switch (type) {
      case 'pet': return <Heart size={15} color="#ff6b1a" />;
      case 'adoption': return <HeartPulse size={15} color="#ff6b1a" />;
      case 'booking': return <CheckSquare size={15} color="#10b981" />;
      case 'appointment': return <Calendar size={15} color="#3b82f6" />;
      case 'health': return <Activity size={15} color="#ef4444" />;
      case 'product': return <ShoppingBag size={15} color="#10b981" />;
      case 'payment': return <CreditCard size={15} color={color} />;
      case 'complaint': return <AlertTriangle size={15} color="#f59e0b" />;
      case 'notification': return <Bell size={15} color={color} />;
      case 'shelter': return <Home size={15} color="#ff6b1a" />;
      case 'doctor': return <Stethoscope size={15} color="#10b981" />;
      case 'user': return <User size={15} color={color} />;
      default: return <Search size={15} color={color} />;
    }
  };

  // Theme tokens matching 21st.dev card polish + PawHub palette
  const panelBg = isLightMode ? '#ffffff' : '#132127';
  const panelBorder = isLightMode ? '1px solid rgba(20, 20, 43, 0.1)' : '1px solid rgba(214, 226, 232, 0.12)';
  const inputBg = isLightMode ? '#f7f4ed' : '#0f1a1f';
  const textPrimary = isLightMode ? '#14142b' : '#eef4f7';
  const textMuted = isLightMode ? '#64748b' : '#93aab5';
  const chipBg = isLightMode ? '#f7f4ed' : 'rgba(255, 255, 255, 0.05)';
  const chipBorder = isLightMode ? '1px solid rgba(20, 20, 43, 0.1)' : '1px solid rgba(214, 226, 232, 0.12)';
  const hoverBg = isLightMode ? '#f7f4ed' : 'rgba(255, 255, 255, 0.06)';
  const divider = isLightMode ? 'rgba(20, 20, 43, 0.07)' : 'rgba(214, 226, 232, 0.09)';

  const showingResults = query.trim().length >= 2;

  return (
    <div
      style={{
        width: '100%',
        background: panelBg,
        border: panelBorder,
        borderRadius: '20px',
        boxShadow: isLightMode
          ? '0 24px 64px rgba(20, 20, 43, 0.18), 0 4px 16px rgba(20, 20, 43, 0.06)'
          : '0 28px 72px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.04)',
        overflow: 'hidden',
      }}
    >
      {/* Top Pill Input Row (21st.dev style) */}
      <div
        style={{
          padding: '16px 18px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            background: inputBg,
            border: '1.5px solid #ff6b1a',
            borderRadius: '999px',
            padding: '10px 16px',
            boxShadow: '0 0 0 3px rgba(255, 107, 26, 0.14)',
            transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
          }}
        >
          {loading ? (
            <Loader2 size={17} color="#ff6b1a" className="animate-spin" style={{ flexShrink: 0 }} />
          ) : (
            <Search size={17} color={textMuted} style={{ flexShrink: 0 }} />
          )}

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pets, shelters, shop, doctors..."
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              background: 'transparent',
              color: textPrimary,
              fontSize: '0.94rem',
              fontWeight: 500,
              minWidth: 0,
            }}
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                inputRef.current?.focus();
              }}
              style={{
                background: hoverBg,
                border: 'none',
                borderRadius: '50%',
                width: 22,
                height: 22,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: textMuted,
                cursor: 'pointer',
                flexShrink: 0,
              }}
              title="Clear"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            borderRadius: '50%',
            width: 34,
            height: 34,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: textMuted,
            cursor: 'pointer',
            flexShrink: 0,
            transition: 'background 0.15s ease, color 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = hoverBg;
            e.currentTarget.style.color = textPrimary;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = textMuted;
          }}
          title="Close (Esc)"
        >
          <X size={18} />
        </button>
      </div>

      {/* Category Filter Tabs (21st.dev horizontal pills) */}
      <div
        className="no-scrollbar"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          padding: '0 18px 14px',
          overflowX: 'auto',
          borderBottom: `1px solid ${divider}`,
        }}
      >
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              style={{
                padding: '6px 13px',
                borderRadius: '999px',
                border: 'none',
                background: active
                  ? (isLightMode ? '#14142b' : 'rgba(255, 255, 255, 0.12)')
                  : 'transparent',
                color: active
                  ? '#ffffff'
                  : textMuted,
                fontSize: '0.82rem',
                fontWeight: active ? 700 : 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                transition: 'background 0.18s ease, color 0.18s ease',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Body Area */}
      <div style={{ maxHeight: '420px', overflowY: 'auto', padding: '14px 18px 18px' }}>
        {showingResults ? (
          results.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: textMuted,
                  padding: '2px 8px 6px',
                }}
              >
                {results.length} {results.length === 1 ? 'Result' : 'Results'}
              </div>
              {results.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={`${item.type}-${item.id}-${idx}`}
                    type="button"
                    onClick={() => handleResultClick(item.link)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      border: 'none',
                      background: isSelected ? hoverBg : 'transparent',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'background 0.14s ease',
                    }}
                  >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '9px',
                        background: chipBg,
                        border: chipBorder,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {getTypeIcon(item.type)}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          color: textPrimary,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {highlightMatch(item.title, query)}
                      </div>
                      {item.subtitle && (
                        <div
                          style={{
                            fontSize: '0.76rem',
                            color: textMuted,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {highlightMatch(item.subtitle, query)}
                        </div>
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        textTransform: 'capitalize',
                        color: textMuted,
                        padding: '2px 8px',
                        borderRadius: '6px',
                        background: chipBg,
                        flexShrink: 0,
                      }}
                    >
                      {item.type}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div style={{ padding: '32px 12px', textAlign: 'center', color: textMuted }}>
              {loading ? (
                <span style={{ fontSize: '0.88rem' }}>Searching PawHub...</span>
              ) : (
                <>
                  <div style={{ fontSize: '0.92rem', fontWeight: 600, color: textPrimary, marginBottom: 4 }}>
                    No matches for “{query}”
                  </div>
                  <div style={{ fontSize: '0.8rem' }}>
                    Try another keyword or switch category tabs above.
                  </div>
                </>
              )}
            </div>
          )
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Recent Searches */}
            {recentSearches.length > 0 && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                    padding: '0 4px',
                  }}
                >
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: textMuted }}>
                    Recent searches
                  </span>
                  <button
                    type="button"
                    onClick={clearRecent}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#ff6b1a',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'transparent',
                        color: textPrimary,
                        fontSize: '0.86rem',
                        fontWeight: 500,
                        textAlign: 'left',
                        cursor: 'pointer',
                        transition: 'background 0.14s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = hoverBg)}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <Clock size={14} color={textMuted} />
                      <span>{term}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Try Searching For Pills */}
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: textMuted, marginBottom: '10px', padding: '0 4px' }}>
                Try searching for
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {SUGGESTIONS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '999px',
                      background: chipBg,
                      border: chipBorder,
                      color: textPrimary,
                      fontSize: '0.8rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      transition: 'border-color 0.15s ease, color 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = '#ff6b1a';
                      e.currentTarget.style.color = '#ff6b1a';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = isLightMode ? 'rgba(20, 20, 43, 0.1)' : 'rgba(214, 226, 232, 0.12)';
                      e.currentTarget.style.color = textPrimary;
                    }}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Navigation Rows (21st.dev style) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px', borderTop: `1px solid ${divider}` }}>
              {QUICK_LINKS.map((item) => {
                const IconComp = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleResultClick(item.path, false)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      padding: '9px 10px',
                      borderRadius: '11px',
                      border: 'none',
                      background: 'transparent',
                      color: textPrimary,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background 0.14s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = hoverBg)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: '8px',
                        background: chipBg,
                        border: chipBorder,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: textMuted,
                        flexShrink: 0,
                      }}
                    >
                      <IconComp size={14} />
                    </div>
                    <span style={{ flex: 1, fontSize: '0.86rem', fontWeight: 500 }}>{item.label}</span>
                    <span style={{ fontSize: '0.76rem', color: textMuted }}>{item.tag}</span>
                    <ArrowUpRight size={14} color={textMuted} />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
