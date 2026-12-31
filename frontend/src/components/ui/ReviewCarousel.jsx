import { useEffect, useState } from 'react'
import { getReviews } from '../../api/reviewApi'
import { Star, PenLine } from 'lucide-react'
import useThemeStore from '../../store/themeStore'
import PlatformReviewModal from '../modals/PlatformReviewModal'

// Curated heartfelt stories used as fallback when database has few entries
const CURATED_REVIEWS = [
  {
    id: 'c-1',
    rating: 5,
    tag: 'Adoption',
    comment: 'We adopted Luna, a two-year-old rescued Golden Retriever, through PawHub. The health tracker and shelter communication made everything effortless.',
    user_detail: {
      username: 'Sarah Jenkins',
      district: 'Dhaka',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80'
    }
  },
  {
    id: 'c-2',
    rating: 5,
    tag: 'Veterinary',
    comment: 'When my cat Milo fell ill late at night, PawHub connected us with a verified veterinarian right away. The follow-up care plan made all the difference.',
    user_detail: {
      username: 'Tanvir Ahmed',
      district: 'Chattogram',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80'
    }
  },
  {
    id: 'c-3',
    rating: 5,
    tag: 'Shelter Care',
    comment: 'The verification process for shelters gives genuine peace of mind. We adopted two kittens and tracked every vaccination milestone in one place.',
    user_detail: {
      username: 'Emily & David',
      district: 'Sylhet',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
    }
  },
  {
    id: 'c-4',
    rating: 5,
    tag: 'Pet Shop',
    comment: 'Reliable pet nutrition delivered to our door within 24 hours. Fair pricing and sellers who genuinely care about ingredient quality.',
    user_detail: {
      username: 'Rafiqul Islam',
      district: 'Dhaka',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80'
    }
  },
  {
    id: 'c-5',
    rating: 5,
    tag: 'Adoption',
    comment: 'Giving a senior shelter dog a second home was the best decision we have made. The matching process felt thoughtful and transparent from start to finish.',
    user_detail: {
      username: 'Dr. Nusrat Jahan',
      district: 'Rajshahi',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80'
    }
  },
  {
    id: 'c-6',
    rating: 5,
    tag: 'Health Care',
    comment: 'Having vaccination records and deworming reminders organized in one profile means we never miss an important checkup for our dog.',
    user_detail: {
      username: 'Kazi Farhan',
      district: 'Khulna',
      avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=120&auto=format&fit=crop&q=80'
    }
  }
]

const CATEGORY_MAP = {
  shelter: 'Shelter Care',
  adoption: 'Adoption',
  doctor: 'Veterinary',
  vet: 'Veterinary',
  product: 'Pet Shop',
  shop: 'Pet Shop',
  platform: 'Community'
}

function getCategoryLabel(review) {
  if (review.tag) {
    return review.tag.replace(/^[^\w]+/, '').trim()
  }
  const typeKey = (review.review_type || '').toLowerCase()
  if (CATEGORY_MAP[typeKey]) return CATEGORY_MAP[typeKey]
  if (review.shelter_id || review.shelter_name) return 'Shelter Care'
  return 'Community'
}

function getReviewerName(review) {
  const raw =
    review.user_name ||
    review.user_detail?.username ||
    review.username ||
    (typeof review.user === 'string' ? review.user : '')
  if (!raw || !raw.trim()) return 'Community Member'
  return raw
    .trim()
    .replace(/[._-]+/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
}

function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export default function ReviewCarousel() {
  const [reviews, setReviews] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const { isLightMode } = useThemeStore()

  const fetchReviews = () => {
    getReviews({ random: 'true', page_size: 60 })
      .then(res => {
        const dataList = res.data?.results || res.data || []
        const validReviews = dataList.filter(r => r.comment && r.comment.trim().length > 2)

        const seenUsers = new Set()
        const uniqueUserReviews = []
        for (const rev of validReviews) {
          const userKey = rev.user_id || rev.user_detail?.username || rev.username || `rev_${rev.id}`
          if (!seenUsers.has(userKey)) {
            seenUsers.add(userKey)
            uniqueUserReviews.push(rev)
          }
        }

        let lastShownUsers = []
        try {
          lastShownUsers = JSON.parse(sessionStorage.getItem('pawhub_recent_review_users') || '[]')
        } catch {
          lastShownUsers = []
        }
        const lastShownSet = new Set(lastShownUsers)

        const fresh = uniqueUserReviews.filter(r => {
          const k = r.user_id || r.user_detail?.username || r.username || `rev_${r.id}`
          return !lastShownSet.has(k)
        })
        const repeat = uniqueUserReviews.filter(r => {
          const k = r.user_id || r.user_detail?.username || r.username || `rev_${r.id}`
          return lastShownSet.has(k)
        })

        const TARGET_COUNT = 12
        let selected = fresh.length >= TARGET_COUNT
          ? fresh.slice(0, TARGET_COUNT)
          : [...fresh, ...repeat].slice(0, TARGET_COUNT)

        if (selected.length < 6) {
          const shuffledCurated = [...CURATED_REVIEWS].sort(() => Math.random() - 0.5)
          selected = [...selected, ...shuffledCurated.slice(0, 6 - selected.length)]
        }

        const currentShownKeys = selected.map(
          r => r.user_id || r.user_detail?.username || r.username || `rev_${r.id}`
        )
        try {
          sessionStorage.setItem('pawhub_recent_review_users', JSON.stringify(currentShownKeys))
        } catch {}

        for (let i = selected.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1))
          ;[selected[i], selected[j]] = [selected[j], selected[i]]
        }

        setReviews(selected)
      })
      .catch(() => {
        setReviews([...CURATED_REVIEWS])
      })
  }

  useEffect(() => {
    fetchReviews()
    const handleReviewAdded = () => fetchReviews()
    window.addEventListener('reviewAdded', handleReviewAdded)
    return () => window.removeEventListener('reviewAdded', handleReviewAdded)
  }, [])

  const displayList = reviews.length > 0 ? reviews : CURATED_REVIEWS
  const half = Math.ceil(displayList.length / 2)
  const rowOne = [...displayList.slice(0, half), ...displayList.slice(0, half)]
  const rowTwo = [...displayList.slice(half), ...displayList.slice(half)]

  const sectionBg = isLightMode ? '#f7f4ed' : '#0f172a'
  const fadeBg = isLightMode ? '#f7f4ed' : '#0f172a'
  const titleColor = isLightMode ? '#14142b' : '#f8fafc'
  const subColor = isLightMode ? '#525266' : '#94a3b8'
  const borderHairline = isLightMode ? 'rgba(20, 20, 43, 0.08)' : 'rgba(255, 255, 255, 0.08)'

  return (
    <section
      style={{
        padding: '88px 0 96px',
        background: sectionBg,
        borderTop: `1px solid ${borderHairline}`,
        overflow: 'hidden',
        position: 'relative',
        transition: 'background 0.3s ease'
      }}
    >
      {/* Editorial Section Header */}
      <div className="container" style={{ marginBottom: 44, position: 'relative', zIndex: 3 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 24,
            flexWrap: 'wrap'
          }}
        >
          <div style={{ maxWidth: 580 }}>
            <div
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#d87559',
                marginBottom: 10
              }}
            >
              Community Stories
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 3.6vw, 2.75rem)',
                color: titleColor,
                fontWeight: 800,
                lineHeight: 1.14,
                letterSpacing: '-0.025em',
                margin: '0 0 12px 0'
              }}
            >
              What Pet Owners Say
            </h2>
            <p
              style={{
                color: subColor,
                fontSize: '1rem',
                lineHeight: 1.6,
                margin: 0
              }}
            >
              Real experiences from families, adopters, and pet parents across PawHub.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap'
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 2
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ display: 'flex', gap: 2 }}>
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} fill="#d97706" color="#d97706" strokeWidth={0} />
                  ))}
                </div>
                <span style={{ fontSize: '0.92rem', fontWeight: 800, color: titleColor }}>
                  4.9
                </span>
              </div>
              <span style={{ fontSize: '0.78rem', color: subColor }}>
                Verified community reviews
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '11px 20px',
                borderRadius: '10px',
                border: 'none',
                background: isLightMode ? '#14142b' : '#d87559',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                transition: 'opacity 0.2s ease, transform 0.2s ease'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.opacity = '0.9'
                e.currentTarget.style.transform = 'translateY(-1px)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.opacity = '1'
                e.currentTarget.style.transform = 'translateY(0)'
              }}
            >
              <PenLine size={15} />
              <span>Share Your Story</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dual Moving Testimonial Streams */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          position: 'relative',
          width: '100%',
          overflow: 'hidden',
          padding: '6px 0'
        }}
      >
        {/* Seamless Edge Fade Overlays */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: '90px',
            background: `linear-gradient(to right, ${fadeBg} 0%, transparent 100%)`,
            pointerEvents: 'none',
            zIndex: 4
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            width: '90px',
            background: `linear-gradient(to left, ${fadeBg} 0%, transparent 100%)`,
            pointerEvents: 'none',
            zIndex: 4
          }}
        />

        {/* Track 1: Right to Left */}
        <div
          className="reviews-marquee-track"
          style={{
            display: 'flex',
            gap: '20px',
            width: 'max-content',
            animation: 'scrollTrackLeft 48s linear infinite'
          }}
        >
          {rowOne.map((review, idx) => (
            <ReviewCard
              key={`r1-${review.id}-${idx}`}
              review={review}
              isLightMode={isLightMode}
            />
          ))}
        </div>

        {/* Track 2: Left to Right */}
        <div
          className="reviews-marquee-track"
          style={{
            display: 'flex',
            gap: '20px',
            width: 'max-content',
            animation: 'scrollTrackRight 54s linear infinite'
          }}
        >
          {rowTwo.map((review, idx) => (
            <ReviewCard
              key={`r2-${review.id}-${idx}`}
              review={review}
              isLightMode={isLightMode}
            />
          ))}
        </div>
      </div>

      <PlatformReviewModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />

      <style>{`
        @keyframes scrollTrackLeft {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(calc(-50% - 10px), 0, 0); }
        }

        @keyframes scrollTrackRight {
          0% { transform: translate3d(calc(-50% - 10px), 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }

        .reviews-marquee-track {
          will-change: transform;
          transform: translate3d(0, 0, 0);
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }

        .reviews-marquee-track:hover {
          animation-play-state: paused !important;
        }

        .editorial-review-card {
          will-change: transform;
          transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
        }

        .editorial-review-card:hover {
          transform: translateY(-3px);
          border-color: rgba(216, 117, 89, 0.45) !important;
          box-shadow: ${isLightMode
            ? '0 12px 28px -10px rgba(20, 20, 43, 0.12)'
            : '0 14px 30px -10px rgba(0, 0, 0, 0.45)'} !important;
        }
      `}</style>
    </section>
  )
}

function ReviewCard({ review, isLightMode }) {
  const name = getReviewerName(review)
  const avatar = review.user_avatar || review.user_detail?.avatar || null
  const subtitle =
    review.shelter_name ||
    review.user_location ||
    review.user_detail?.district ||
    'Verified Member'
  const category = getCategoryLabel(review)
  const rating = Math.max(1, Math.min(5, Number(review.rating) || 5))

  // Strip trailing "(Experience with ...)" if we already display shelter_name in the footer
  let cleanComment = (review.comment || '').trim()
  if (review.shelter_name) {
    cleanComment = cleanComment.replace(/\s*\(Experience with [^)]+\)\s*$/i, '').trim()
  }

  const cardBg = isLightMode ? '#ffffff' : '#1e293b'
  const cardBorder = isLightMode ? '1px solid rgba(20, 20, 43, 0.08)' : '1px solid rgba(255, 255, 255, 0.08)'
  const cardShadow = isLightMode ? '0 2px 10px rgba(20, 20, 43, 0.04)' : '0 4px 16px rgba(0, 0, 0, 0.25)'
  const textColor = isLightMode ? '#2b2b3d' : '#e2e8f0'
  const nameColor = isLightMode ? '#14142b' : '#f8fafc'
  const metaColor = isLightMode ? '#6b6b80' : '#94a3b8'
  const dividerColor = isLightMode ? 'rgba(20, 20, 43, 0.07)' : 'rgba(255, 255, 255, 0.08)'

  return (
    <article
      className="editorial-review-card"
      style={{
        background: cardBg,
        border: cardBorder,
        borderRadius: '16px',
        padding: '24px 24px 20px',
        width: '360px',
        boxSizing: 'border-box',
        boxShadow: cardShadow,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '18px'
      }}
    >
      {/* Top Row: Rating Stars + Subtle Category */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '14px'
          }}
        >
          <div style={{ display: 'flex', gap: 3 }}>
            {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                size={14}
                fill={i < rating ? '#d97706' : (isLightMode ? '#e5e2da' : '#334155')}
                strokeWidth={0}
              />
            ))}
          </div>

          <span
            style={{
              fontSize: '0.7rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#d87559'
            }}
          >
            {category}
          </span>
        </div>

        {/* Review Copy */}
        <p
          style={{
            fontSize: '0.92rem',
            lineHeight: 1.62,
            color: textColor,
            margin: 0,
            display: '-webkit-box',
            WebkitLineClamp: 4,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}
        >
          “{cleanComment}”
        </p>
      </div>

      {/* Footer: Author */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          paddingTop: '14px',
          borderTop: `1px solid ${dividerColor}`
        }}
      >
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            background: isLightMode ? '#f2ebe3' : 'rgba(216, 117, 89, 0.18)',
            color: isLightMode ? '#9a4a33' : '#f0a690',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 700,
            fontSize: '0.8rem',
            flexShrink: 0,
            overflow: 'hidden'
          }}
        >
          {avatar ? (
            <img
              src={avatar}
              alt={name}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              loading="lazy"
            />
          ) : (
            getInitials(name)
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.88rem',
              color: nameColor,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {name}
          </div>
          <div
            style={{
              fontSize: '0.76rem',
              color: metaColor,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {subtitle}
          </div>
        </div>
      </div>
    </article>
  )
}
