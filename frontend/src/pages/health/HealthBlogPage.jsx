import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Activity, Search, Sparkles, BookOpen, Clock, User, ShieldCheck, ChevronLeft, ChevronRight, LayoutGrid, Check } from 'lucide-react'
import { getHealthBlogs } from '../../api/healthBlogApi'
import { formatDate } from '../../utils/helpers'

const CATEGORIES = [
  { id: 'all', label: 'All Guides', icon: '🐾' },
  { id: 'nutrition', label: 'Nutrition & Diet', icon: '🍖', keywords: ['nutrition', 'food', 'diet', 'feeding', 'kibble', 'weaning', 'toxic', 'obesity', 'taurine', 'raw food', 'formula', 'hypoallergenic', 'grain-free'] },
  { id: 'vaccines', label: 'Vaccines & Immunity', icon: '💉', keywords: ['vaccin', 'rabies', 'parvo', 'distemper', 'deworm', 'flea', 'tick', 'heartworm', 'titre', 'kennel cough', 'felv', 'panleukopenia', 'immune', 'parasite'] },
  { id: 'seasonal', label: 'Seasonal & Environment', icon: '🌦️', keywords: ['summer', 'monsoon', 'winter', 'heatstroke', 'firework', 'thunderstorm', 'plant', 'asphalt', 'paw pad', 'ear infection', 'odor', 'hydration', 'otitis', 'eye health', 'climate'] },
  { id: 'dental', label: 'Dental & Grooming', icon: '🧼', keywords: ['dental', 'tooth', 'brush', 'bath', 'nail', 'hairball', 'grooming', 'shedding', 'anal gland', 'tear stain', 'shaving', 'fur', 'hygiene', 'skin', 'gingiv'] },
  { id: 'surgery', label: 'Surgery & First Aid', icon: '🚑', keywords: ['spay', 'neuter', 'cpr', 'bloat', 'gdv', 'first aid', 'choking', 'pyometra', 'foreign body', 'fracture', 'urinary blockage', 'flutd', 'seizure', 'surgery', 'ccl', 'tplo', 'poison', 'antifreeze', 'rodenticide', 'sepsis'] },
  { id: 'chronic', label: 'Chronic & Geriatric', icon: '🧬', keywords: ['kidney', 'ckd', 'diabetes', 'insulin', 'arthritis', 'cushing', 'addison', 'thyroid', 'blood', 'dementia', 'heart murmur', 'liver', 'asthma', 'glaucoma', 'hypertension', 'senior', 'hip dysplasia', 'spondylosis'] },
  { id: 'behavior', label: 'Behavior & Exotics', icon: '🦜', keywords: ['anxiety', 'litter box', 'bird', 'parrot', 'rabbit', 'turtle', 'guinea pig', 'hamster', 'crate', 'biting', 'scratching', 'travel', 'socialization', 'littermate', 'scent work', 'training'] }
]

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=600&auto=format&fit=crop&q=80'

export default function HealthBlogPage() {
  const [blogs, setBlogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(24) // 12, 24, 48, or all (102+)

  useEffect(() => {
    fetchBlogs()
  }, [])

  const fetchBlogs = async () => {
    setLoading(true)
    try {
      // Request large page size to ensure all articles are loaded client-side
      const { data } = await getHealthBlogs({ page_size: 300 })
      const blogList = data.results || data || []
      setBlogs(blogList)
    } catch (err) {
      console.error("Error fetching health blogs:", err)
      setBlogs([])
    } finally {
      setLoading(false)
    }
  }

  // Filter blogs by search & category
  const filteredBlogs = useMemo(() => {
    return blogs.filter(blog => {
      const title = (blog.title || '').toLowerCase()
      const content = (blog.content || '').toLowerCase()
      const excerpt = (blog.excerpt || '').toLowerCase()
      const author = (blog.author_name || '').toLowerCase()

      const matchesSearch = !searchQuery || 
        title.includes(searchQuery.toLowerCase()) || 
        content.includes(searchQuery.toLowerCase()) || 
        excerpt.includes(searchQuery.toLowerCase()) ||
        author.includes(searchQuery.toLowerCase())

      if (!matchesSearch) return false

      if (selectedCategory === 'all') return true

      const catObj = CATEGORIES.find(c => c.id === selectedCategory)
      if (!catObj || !catObj.keywords) return true

      return catObj.keywords.some(kw => 
        title.includes(kw) || excerpt.includes(kw) || content.includes(kw)
      )
    })
  }, [blogs, searchQuery, selectedCategory])

  // Dynamic category counts
  const categoryCounts = useMemo(() => {
    const counts = { all: blogs.length }
    CATEGORIES.forEach(cat => {
      if (cat.id === 'all') return
      const count = blogs.filter(b => {
        const title = (b.title || '').toLowerCase()
        const content = (b.content || '').toLowerCase()
        const excerpt = (b.excerpt || '').toLowerCase()
        return cat.keywords.some(kw => title.includes(kw) || excerpt.includes(kw) || content.includes(kw))
      }).length
      counts[cat.id] = count
    })
    return counts
  }, [blogs])

  // Pagination calculation
  const itemsPerPage = pageSize === 'all' ? (filteredBlogs.length || 1) : Number(pageSize)
  const totalPages = Math.ceil(filteredBlogs.length / itemsPerPage) || 1
  
  const paginatedBlogs = useMemo(() => {
    if (pageSize === 'all') return filteredBlogs
    const start = (currentPage - 1) * itemsPerPage
    return filteredBlogs.slice(start, start + itemsPerPage)
  }, [filteredBlogs, currentPage, itemsPerPage, pageSize])

  const handleCategoryChange = (catId) => {
    setSelectedCategory(catId)
    setCurrentPage(1)
  }

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value)
    setCurrentPage(1)
  }

  const handlePageSizeChange = (newSize) => {
    setPageSize(newSize)
    setCurrentPage(1)
  }

  return (
    <div className="page-wrapper" style={{ padding: '40px 20px 80px 20px' }}>
      <div className="container" style={{ maxWidth: 1300, margin: '0 auto' }}>
        
        {/* ── Page Header ── */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <span style={{ 
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '7px 18px', borderRadius: 999, 
            background: 'rgba(255, 107, 26, 0.12)', color: 'var(--orange-400)',
            fontWeight: 800, fontSize: '.84rem', marginBottom: 14,
            border: '1px solid rgba(255, 107, 26, 0.25)',
            textTransform: 'uppercase', letterSpacing: '0.05em'
          }}>
            <Activity size={17} /> BVC-Verified Veterinary Advice
          </span>
          <h1 style={{ 
            fontFamily: 'var(--font-display)', fontSize: 'clamp(2.2rem, 5vw, 3.2rem)', 
            fontWeight: 900, color: 'var(--gray-50)', marginBottom: 12,
            letterSpacing: '-0.02em'
          }}>
            Pet Health &amp; Care Guides
          </h1>
          <p style={{ color: 'var(--gray-400)', fontSize: '1.05rem', maxWidth: 680, margin: '0 auto', lineHeight: 1.6 }}>
            Explore our comprehensive repository of <strong style={{ color: 'var(--orange-400)' }}>{blogs.length}+ expert guides</strong> authored by licensed Veterinary Doctors across Bangladesh.
          </p>
        </div>

        {/* ── Search Bar & Category Controls ── */}
        <div style={{ marginBottom: 30, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Search bar */}
          <div style={{ maxWidth: 600, margin: '0 auto', width: '100%' }}>
            <div style={{
              display: 'flex', alignItems: 'center',
              background: 'var(--gray-800)', border: '1.5px solid rgba(255,255,255,0.1)',
              borderRadius: 999, padding: '6px 18px',
              boxShadow: '0 8px 24px rgba(0,0,0,0.18)'
            }}>
              <Search size={19} style={{ color: 'var(--gray-400)', marginRight: 10, flexShrink: 0 }} />
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search by topic, symptom, condition, doctor, or keyword..."
                style={{
                  width: '100%', background: 'transparent', border: 'none', outline: 'none',
                  color: 'var(--gray-100)', fontSize: '0.96rem', padding: '8px 0'
                }}
              />
              {searchQuery && (
                <button 
                  onClick={() => { setSearchQuery(''); setCurrentPage(1); }}
                  style={{ background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer', padding: '4px', fontSize: '1rem' }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Topic Pills Bar with Live Counts */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 10, flexWrap: 'wrap', padding: '4px 0'
          }}>
            {CATEGORIES.map(cat => {
              const isActive = selectedCategory === cat.id
              const count = categoryCounts[cat.id] || 0
              return (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryChange(cat.id)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 7,
                    padding: '8px 16px', borderRadius: 999,
                    fontSize: '0.86rem', fontWeight: 700,
                    background: isActive ? 'var(--orange-500)' : 'var(--gray-800)',
                    color: isActive ? '#ffffff' : 'var(--gray-300)',
                    border: isActive ? '1.5px solid var(--orange-500)' : '1.5px solid rgba(255,255,255,0.08)',
                    cursor: 'pointer', transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                    boxShadow: isActive ? '0 4px 14px rgba(255, 107, 26, 0.35)' : 'none'
                  }}
                >
                  <span>{cat.label}</span>
                  <span style={{ 
                    fontSize: '0.74rem', 
                    padding: '2px 7px', 
                    borderRadius: 12, 
                    background: isActive ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.08)',
                    color: isActive ? '#ffffff' : 'var(--gray-400)'
                  }}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* ── Toolbar: Stats & Page Size Switcher ── */}
        <div style={{ 
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
          marginBottom: 26, paddingBottom: 14, borderBottom: '1px solid rgba(255,255,255,0.08)',
          flexWrap: 'wrap', gap: 14
        }}>
          <div style={{ fontSize: '0.92rem', color: 'var(--gray-400)', fontWeight: 600 }}>
            Showing <strong style={{ color: 'var(--gray-100)' }}>{paginatedBlogs.length}</strong> of <strong style={{ color: 'var(--orange-400)' }}>{filteredBlogs.length}</strong> articles
            {selectedCategory !== 'all' && (
              <span style={{ marginLeft: 8, fontSize: '0.84rem', color: 'var(--gray-400)' }}>
                in <em>{CATEGORIES.find(c => c.id === selectedCategory)?.label}</em>
              </span>
            )}
          </div>

          {/* Display Per Page Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--gray-400)', fontWeight: 600 }}>View:</span>
            {[12, 24, 48, 'all'].map(size => {
              const isSelected = pageSize === size
              return (
                <button
                  key={size}
                  onClick={() => handlePageSizeChange(size)}
                  style={{
                    padding: '5px 12px', borderRadius: 8,
                    fontSize: '0.82rem', fontWeight: 700,
                    background: isSelected ? 'var(--orange-500)' : 'var(--gray-800)',
                    color: isSelected ? '#ffffff' : 'var(--gray-300)',
                    border: isSelected ? '1px solid var(--orange-500)' : '1px solid rgba(255,255,255,0.08)',
                    cursor: 'pointer', transition: 'all 0.15s'
                  }}
                >
                  {size === 'all' ? `All (${filteredBlogs.length})` : size}
                </button>
              )
            })}
          </div>
        </div>

        {/* ── Articles Grid ── */}
        {loading ? (
          <div style={{ padding: '80px 0', textAlign: 'center' }}>
            <span className="spinner spinner-lg"></span>
            <p style={{ color: 'var(--gray-400)', marginTop: 16, fontSize: '1.05rem' }}>Loading veterinary care guides...</p>
          </div>
        ) : filteredBlogs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '70px 20px', background: 'var(--gray-800)', borderRadius: 24, border: '1px solid rgba(255,255,255,0.08)' }}>
            <BookOpen size={48} style={{ color: 'var(--gray-500)', marginBottom: 14, margin: '0 auto' }} />
            <h3 style={{ color: 'var(--gray-200)', marginBottom: 8, fontSize: '1.3rem' }}>No articles matched your criteria</h3>
            <p style={{ color: 'var(--gray-400)', maxWidth: 450, margin: '0 auto' }}>Try clearing your search query or selecting "All Guides" above.</p>
            <button 
              onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
              className="btn btn-primary btn-sm" 
              style={{ marginTop: 20 }}
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', 
            gap: 30 
          }}>
            {paginatedBlogs.map(blog => (
              <div 
                key={blog.id} 
                className="card" 
                style={{ 
                  display: 'flex', flexDirection: 'column',
                  padding: 0, overflow: 'hidden',
                  background: 'var(--card-bg)', borderRadius: 20,
                  border: '1px solid rgba(255,255,255,0.08)',
                  transition: 'transform 0.25s ease, box-shadow 0.25s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-4px)'
                  e.currentTarget.style.boxShadow = '0 12px 30px rgba(0,0,0,0.25)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              >
                {/* Featured Photo Banner */}
                <Link to={`/health-blogs/${blog.slug}`} style={{ display: 'block', position: 'relative', overflow: 'hidden', height: 210, background: 'var(--gray-900)' }}>
                  <img 
                    src={blog.featured_image || FALLBACK_IMAGE} 
                    alt={blog.title} 
                    onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = FALLBACK_IMAGE; }}
                    style={{ 
                      width: '100%', height: '100%', objectFit: 'cover',
                      transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}
                    onMouseOver={e => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
                  />
                  <div style={{
                    position: 'absolute', top: 12, right: 12,
                    background: 'rgba(15, 23, 42, 0.78)', backdropFilter: 'blur(8px)',
                    color: '#ffffff', padding: '4px 10px', borderRadius: 20,
                    fontSize: '0.72rem', fontWeight: 700,
                    display: 'flex', alignItems: 'center', gap: 5,
                    border: '1px solid rgba(255,255,255,0.15)'
                  }}>
                    <Clock size={12} /> 4 min read
                  </div>
                </Link>

                {/* Body Details */}
                <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  {/* Author & Date */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <img 
                        src={blog.author_avatar || `https://ui-avatars.com/api/?name=${blog.author_name || 'Doctor'}&background=f97316&color=fff`} 
                        alt={blog.author_name}
                        style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid var(--orange-500)' }}
                      />
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--gray-300)' }}>
                        {blog.author_name || 'Dr. Veterinary Specialist'}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 600 }}>
                      {formatDate(blog.created_at)}
                    </span>
                  </div>

                  {/* Title */}
                  <Link to={`/health-blogs/${blog.slug}`} style={{ textDecoration: 'none', marginBottom: 10 }}>
                    <h3 style={{ 
                      fontFamily: 'var(--font-display)', fontSize: '1.18rem', 
                      fontWeight: 800, color: 'var(--gray-50)', 
                      lineHeight: 1.45, letterSpacing: '-0.01em',
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                    }}>
                      {blog.title}
                    </h3>
                  </Link>

                  {/* Excerpt */}
                  <p style={{ 
                    color: 'var(--gray-400)', fontSize: '0.9rem', 
                    lineHeight: 1.6, marginBottom: 20,
                    display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden'
                  }}>
                    {blog.excerpt || (blog.content ? blog.content.substring(0, 140) + '...' : '')}
                  </p>

                  {/* Footer Link */}
                  <div style={{ marginTop: 'auto', paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.74rem', color: '#10b981', fontWeight: 700 }}>
                      <ShieldCheck size={14} /> BVC Verified
                    </span>
                    <Link 
                      to={`/health-blogs/${blog.slug}`} 
                      style={{ 
                        display: 'inline-flex', alignItems: 'center', gap: 6, 
                        color: 'var(--orange-400)', fontWeight: 800, fontSize: '0.85rem',
                        textDecoration: 'none', transition: 'gap 0.2s'
                      }}
                      onMouseEnter={e => e.currentTarget.style.gap = '9px'}
                      onMouseLeave={e => e.currentTarget.style.gap = '6px'}
                    >
                      Read Guide <ArrowRight size={15} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Centered Pagination Controls ── */}
        {pageSize !== 'all' && totalPages > 1 && (
          <div style={{ 
            display: 'flex', justifyContent: 'center', alignItems: 'center', 
            gap: 8, marginTop: 50, flexWrap: 'wrap' 
          }}>
            <button
              onClick={() => { setCurrentPage(prev => Math.max(prev - 1, 1)); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
              disabled={currentPage === 1}
              className="btn btn-ghost btn-sm"
              style={{ padding: '8px 14px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <ChevronLeft size={16} /> Prev
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNum => {
              if (totalPages > 8 && Math.abs(pageNum - currentPage) > 3 && pageNum !== 1 && pageNum !== totalPages) {
                if (Math.abs(pageNum - currentPage) === 4) {
                  return <span key={pageNum} style={{ color: 'var(--gray-500)', padding: '0 4px' }}>...</span>
                }
                return null
              }

              const isCurrent = pageNum === currentPage
              return (
                <button
                  key={pageNum}
                  onClick={() => { setCurrentPage(pageNum); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
                  style={{
                    width: 40, height: 40, borderRadius: 10,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    fontWeight: 800, fontSize: '0.9rem',
                    background: isCurrent ? 'var(--orange-500)' : 'var(--gray-800)',
                    color: isCurrent ? '#ffffff' : 'var(--gray-300)',
                    border: isCurrent ? '1.5px solid var(--orange-500)' : '1px solid rgba(255,255,255,0.08)',
                    cursor: 'pointer', transition: 'all 0.18s ease',
                    boxShadow: isCurrent ? '0 4px 12px rgba(255, 107, 26, 0.3)' : 'none'
                  }}
                >
                  {pageNum}
                </button>
              )
            })}

            <button
              onClick={() => { setCurrentPage(prev => Math.min(prev + 1, totalPages)); window.scrollTo({ top: 300, behavior: 'smooth' }); }}
              disabled={currentPage === totalPages}
              className="btn btn-ghost btn-sm"
              style={{ padding: '8px 14px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
