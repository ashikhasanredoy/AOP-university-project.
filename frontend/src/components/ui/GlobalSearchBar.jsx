import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Search, ChevronDown, User, HeartPulse, Stethoscope, FileText, 
  CreditCard, Ambulance, Home, Loader2, Calendar, ShoppingBag, 
  AlertTriangle, Bell, CheckSquare, Heart, ShieldCheck, Tag, X,
  ArrowRight, Sparkles, Activity
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axiosInstance';
import toast from 'react-hot-toast';

export default function GlobalSearchBar({ onClose, onSelect }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const debounceTimeout = useRef(null);

  const categories = [
    { id: 'all', label: 'All Ecosystem', icon: <Sparkles size={14} />, color: '#4680ff' },
    { id: 'pets', label: 'Pets', icon: <Heart size={14} />, color: '#f59e0b' },
    { id: 'adoptions', label: 'Adoptions', icon: <HeartPulse size={14} />, color: '#ec4899' },
    { id: 'bookings', label: 'Bookings', icon: <CheckSquare size={14} />, color: '#10b981' },
    { id: 'appointments', label: 'Appointments', icon: <Calendar size={14} />, color: '#3b82f6' },
    { id: 'health', label: 'Health & Rx', icon: <Activity size={14} />, color: '#ef4444' },
    { id: 'products', label: 'Products & Shop', icon: <ShoppingBag size={14} />, color: '#05cd99' },
    { id: 'payments', label: 'Payments', icon: <CreditCard size={14} />, color: '#8b5cf6' },
    { id: 'complaints', label: 'Complaints', icon: <AlertTriangle size={14} />, color: '#6366f1' },
    { id: 'notifications', label: 'Notifications', icon: <Bell size={14} />, color: '#06b6d4' },
    { id: 'shelters', label: 'Shelters', icon: <Home size={14} />, color: '#a855f7' },
    { id: 'users', label: 'Users & Doctors', icon: <User size={14} />, color: '#6366f1' },
  ];

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
        setShowCategoryMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchResults = useCallback(async (searchQuery, searchCategory) => {
    if (!searchQuery || searchQuery.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.get(
        `/api/core/search/?q=${encodeURIComponent(searchQuery)}&category=${encodeURIComponent(searchCategory)}`
      );
      setResults(data.results || []);
      setIsOpen(true);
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
    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }

    if (query.trim().length >= 2) {
      debounceTimeout.current = setTimeout(() => {
        fetchResults(query, category);
      }, 250);
    } else {
      setResults([]);
      setIsOpen(false);
    }

    return () => clearTimeout(debounceTimeout.current);
  }, [query, category, fetchResults]);

  const handleResultClick = (link) => {
    setIsOpen(false);
    setQuery('');
    if (onSelect) onSelect();
    if (onClose) onClose();
    if (link.startsWith('/admin/')) {
      window.location.href = link;
    } else {
      navigate(link);
    }
  };

  const handleKeyDown = (e) => {
    if (!isOpen || results.length === 0) {
      if (e.key === 'Escape') {
        setIsOpen(false);
        if (onClose) onClose();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < results.length) {
        handleResultClick(results[selectedIndex].link);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      if (onClose) onClose();
    }
  };

  const highlightMatch = (text, term) => {
    if (!term || !text) return text;
    const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = String(text).split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <span key={i} style={{ color: '#4680ff', fontWeight: 800, background: 'rgba(70, 128, 255, 0.12)', borderRadius: 3, padding: '0 2px' }}>
          {part}
        </span>
      ) : part
    );
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'pet': return <Heart size={16} color="#f59e0b" />;
      case 'adoption': return <HeartPulse size={16} color="#ec4899" />;
      case 'booking': return <CheckSquare size={16} color="#10b981" />;
      case 'appointment': return <Calendar size={16} color="#3b82f6" />;
      case 'health': return <Activity size={16} color="#ef4444" />;
      case 'product': return <ShoppingBag size={16} color="#05cd99" />;
      case 'payment': return <CreditCard size={16} color="#8b5cf6" />;
      case 'complaint': return <AlertTriangle size={16} color="#6366f1" />;
      case 'notification': return <Bell size={16} color="#06b6d4" />;
      case 'shelter': return <Home size={16} color="#a855f7" />;
      case 'doctor': return <Stethoscope size={16} color="#10b981" />;
      case 'user': return <User size={16} color="#4680ff" />;
      default: return <Search size={16} color="#94a3b8" />;
    }
  };

  const activeCategoryObj = categories.find(c => c.id === category) || categories[0];

  return (
    <div className="global-search-wrapper" ref={wrapperRef} style={{ position: 'relative', width: '100%', maxWidth: '440px', zIndex: 999 }}>
      {/* Search Input Bar */}
      <div 
        style={{
          display: 'flex',
          alignItems: 'center',
          background: 'var(--admin-card-bg, #ffffff)',
          border: isOpen ? '1.5px solid #4680ff' : '1px solid var(--admin-border, #e2e8f0)',
          borderRadius: 24,
          padding: '4px 6px 4px 14px',
          boxShadow: isOpen ? '0 0 0 3px rgba(70, 128, 255, 0.15)' : '0 2px 8px rgba(0, 0, 0, 0.04)',
          transition: 'all 0.25s ease',
          gap: 6
        }}
      >
        <Search size={17} color={loading ? '#4680ff' : 'var(--admin-txt-secondary, #94a3b8)'} />
        
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={`Search ${activeCategoryObj.label.toLowerCase()}...`}
          style={{
            flex: 1,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            padding: '6px 8px',
            fontSize: '0.86rem',
            fontWeight: 600,
            color: 'var(--admin-txt-primary, #1e293b)',
            minWidth: 0
          }}
          onFocus={() => { if (query.trim().length >= 2) setIsOpen(true); }}
        />

        {query && (
          <button
            onClick={() => { setQuery(''); setResults([]); setIsOpen(false); }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--admin-txt-secondary, #94a3b8)', display: 'flex', alignItems: 'center' }}
            title="Clear Search"
          >
            <X size={14} />
          </button>
        )}

        {/* Category Selector Chip */}
        <button
          type="button"
          onClick={() => setShowCategoryMenu(prev => !prev)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 10px',
            background: 'var(--admin-bg, #f8fafc)',
            border: '1px solid var(--admin-border, #e2e8f0)',
            borderRadius: 20,
            fontSize: '0.74rem',
            fontWeight: 700,
            color: activeCategoryObj.color,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: 'all 0.2s ease',
          }}
        >
          {activeCategoryObj.icon}
          <span>{activeCategoryObj.label}</span>
          <ChevronDown size={11} />
        </button>
      </div>

      {/* Category Dropdown Picker */}
      {showCategoryMenu && (
        <div
          className="no-scrollbar"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            background: 'var(--admin-card-bg, #ffffff)',
            border: '1px solid var(--admin-border, #e2e8f0)',
            borderRadius: 14,
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.12)',
            padding: 6,
            width: '210px',
            maxHeight: '340px',
            overflowY: 'auto',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            zIndex: 1001,
          }}
        >
          <div style={{ padding: '6px 10px', fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--admin-txt-muted, #94a3b8)' }}>
            Search Scope
          </div>
          {categories.map(c => (
            <div
              key={c.id}
              onClick={() => {
                setCategory(c.id);
                setShowCategoryMenu(false);
                if (query.trim().length >= 2) {
                  fetchResults(query, c.id);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: category === c.id ? 800 : 600,
                background: category === c.id ? 'rgba(70, 128, 255, 0.1)' : 'transparent',
                color: category === c.id ? '#4680ff' : 'var(--admin-txt-primary, #334155)',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => { if (category !== c.id) e.currentTarget.style.background = 'var(--admin-bg, #f1f5f9)'; }}
              onMouseLeave={(e) => { if (category !== c.id) e.currentTarget.style.background = 'transparent'; }}
            >
              <span style={{ color: c.color }}>{c.icon}</span>
              <span style={{ flex: 1 }}>{c.label}</span>
              {category === c.id && <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4680ff' }}></span>}
            </div>
          ))}
        </div>
      )}

      {/* Auto-Suggestions Results Dropdown */}
      {isOpen && query.trim().length >= 2 && (
        <div
          className="no-scrollbar"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            background: 'var(--admin-card-bg, #ffffff)',
            border: '1px solid var(--admin-border, #e2e8f0)',
            borderRadius: 16,
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.14)',
            maxHeight: '440px',
            overflowY: 'auto',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            zIndex: 1000,
            padding: 8,
          }}
        >
          {loading ? (
            <div style={{ padding: '24px 16px', display: 'flex', justifyContent: 'center', alignItems: 'center', color: 'var(--admin-txt-secondary, #94a3b8)', gap: 8, fontSize: '0.85rem' }}>
              <Loader2 className="spinner" size={16} style={{ borderTopColor: '#4680ff', width: 16, height: 16 }} />
              <span>Searching across {activeCategoryObj.label}...</span>
            </div>
          ) : results.length > 0 ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 8px 8px', borderBottom: '1px solid var(--admin-border, #e2e8f0)', marginBottom: 6 }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--admin-txt-muted, #94a3b8)' }}>
                  {results.length} Suggestions Found
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--admin-txt-muted, #94a3b8)' }}>
                  Use ↑ ↓ to navigate, ↵ to view
                </span>
              </div>

              {results.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={`${item.type}-${item.id}-${idx}`}
                    onClick={() => handleResultClick(item.link)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      background: isSelected ? 'rgba(70, 128, 255, 0.08)' : 'transparent',
                      border: isSelected ? '1px solid rgba(70, 128, 255, 0.25)' : '1px solid transparent',
                      transition: 'all 0.15s ease',
                      marginBottom: 3,
                    }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: 'var(--admin-bg, #f1f5f9)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {getTypeIcon(item.type)}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            color: 'var(--admin-txt-primary, #0f172a)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {highlightMatch(item.title, query)}
                        </div>
                        <span
                          style={{
                            fontSize: '0.65rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: 12,
                            background: 'rgba(70, 128, 255, 0.1)',
                            color: '#4680ff',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.badge}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: 'var(--admin-txt-secondary, #64748b)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {highlightMatch(item.subtitle, query)}
                      </div>
                    </div>

                    <ArrowRight size={14} color={isSelected ? '#4680ff' : 'var(--admin-txt-muted, #cbd5e1)'} style={{ flexShrink: 0 }} />
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--admin-txt-secondary, #94a3b8)' }}>
              <Search size={24} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
              <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--admin-txt-primary, #334155)', marginBottom: 2 }}>
                No matches found in {activeCategoryObj.label}
              </div>
              <div style={{ fontSize: '0.76rem' }}>
                Try switching the category selector to <strong>"All Ecosystem"</strong> or check spelling.
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
