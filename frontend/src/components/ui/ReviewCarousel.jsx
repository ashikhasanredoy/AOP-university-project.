import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getReviews } from '../../api/reviewApi'
import {
  Star,
  Quote,
  Heart,
  CheckCircle2,
  Sparkles,
  MessageSquareHeart,
  PenLine,
  ArrowRight,
  ShieldCheck
} from 'lucide-react'
import useThemeStore from '../../store/themeStore'
import PlatformReviewModal from '../modals/PlatformReviewModal'

// Curated heartfelt sample reviews if database has fewer items
const CURATED_REVIEWS = [
  {
    id: 'c-1',
    rating: 5,
    tag: '🐾 Rescue Adoption',
    comment: "We adopted Luna, a 2-year-old rescued Golden Retriever, through PawHub. The digital health tracker and shelter communication made everything effortless. She brought so much joy to our home!",
    user_detail: {
      username: 'Sarah Jenkins',
      district: 'Dhaka',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80'
    },
    created_at: '2026-08-28T10:00:00Z'
  },
  {
    id: 'c-2',
    rating: 5,
    tag: '🩺 Vet Consultation',
    comment: "When my cat Milo suddenly fell ill at midnight, PawHub connected us with a verified veterinary specialist immediately. The digital prescription and care advice saved his life!",
    user_detail: {
      username: 'Tanvir Ahmed',
      district: 'Chattogram',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80'
    },
    created_at: '2026-08-26T14:30:00Z'
  },
  {
    id: 'c-3',
    rating: 5,
    tag: '🐱 Foster & Care',
    comment: "The verification process for shelters gives immense peace of mind. Adopted two stray kittens and all their vaccination milestones were tracked seamlessly on PawHub.",
    user_detail: {
      username: 'Emily & David',
      district: 'Sylhet',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
    },
    created_at: '2026-08-25T09:15:00Z'
  },
  {
    id: 'c-4',
    rating: 5,
    tag: '🛍️ Pet Store Supplies',
    comment: "High quality organic pet food delivered right to our door within 24 hours. The prices are fair and the sellers are truly dedicated to pet nutrition.",
    user_detail: {
      username: 'Rafiqul Islam',
      district: 'Dhaka',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80'
    },
    created_at: '2026-08-22T18:20:00Z'
  },
  {
    id: 'c-5',
    rating: 5,
    tag: '🐾 Senior Pet Adoption',
    comment: "Giving an elderly shelter dog a second chance at happiness was the best decision of my life. PawHub made the matching process so heartwarming and respectful.",
    user_detail: {
      username: 'Dr. Nusrat Jahan',
      district: 'Rajshahi',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80'
    },
    created_at: '2026-08-20T11:45:00Z'
  },
  {
    id: 'c-6',
    rating: 5,
    tag: '🐶 Health & Vaccine Guide',
    comment: "The automated vaccination reminders are a lifesaver. Never missed a deworming or rabies shot since creating my dog's profile on PawHub.",
    user_detail: {
      username: 'Kazi Farhan',
      district: 'Khulna',
      avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=120&auto=format&fit=crop&q=80'
    },
    created_at: '2026-08-18T16:10:00Z'
  }
]

// 12 Distinct, Stylish & Organic Shapes for Review Testimonial Cards
const REVIEW_CARD_SHAPES = [
  {
    name: 'diagonal-leaf-1',
    borderRadius: '44px 14px 44px 14px'
  },
  {
    name: 'chat-bubble-bl',
    borderRadius: '34px 34px 34px 8px'
  },
  {
    name: 'cushion-pill',
    borderRadius: '16px 44px 16px 44px'
  },
  {
    name: 'chat-bubble-br',
    borderRadius: '34px 34px 8px 34px'
  },
  {
    name: 'organic-pebble',
    borderRadius: '42px 20px 36px 50px'
  },
  {
    name: 'arch-top-dome',
    borderRadius: '48px 48px 18px 18px'
  },
  {
    name: 'slanted-teardrop',
    borderRadius: '50px 18px 38px 38px'
  },
  {
    name: 'capsule-flow',
    borderRadius: '20px 48px 48px 20px'
  },
  {
    name: 'playful-pod',
    borderRadius: '38px 18px 48px 20px'
  },
  {
    name: 'squircle-asym',
    borderRadius: '28px 46px 22px 42px'
  },
  {
    name: 'chat-bubble-tl',
    borderRadius: '8px 34px 34px 34px'
  },
  {
    name: 'organic-soft-wave',
    borderRadius: '24px 44px 38px 18px'
  }
]

export default function ReviewCarousel() {
  const [reviews, setReviews] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const { isLightMode } = useThemeStore()

  const fetchReviews = () => {
    // Fetch random reviews pool from backend
    getReviews({ random: 'true', page_size: 60 })
      .then(res => {
        const dataList = res.data?.results || res.data || []
        const validReviews = dataList.filter(r => r.comment && r.comment.length > 2)

        // 1. Deduplicate by unique user so no user has more than 1 review in the active carousel
        const seenUsers = new Set()
        const uniqueUserReviews = []
        for (const rev of validReviews) {
          const userKey = rev.user_detail?.username || rev.user || `rev_${rev.id}`
          if (!seenUsers.has(userKey)) {
            seenUsers.add(userKey)
            uniqueUserReviews.push(rev)
          }
        }

        // 2. Read previously displayed review users from sessionStorage to ensure they do not repeat after refresh
        let lastShownUsers = []
        try {
          lastShownUsers = JSON.parse(sessionStorage.getItem('pawhub_recent_review_users') || '[]')
        } catch (e) {
          lastShownUsers = []
        }
        const lastShownSet = new Set(lastShownUsers)

        // Separate fresh reviewers (not seen on previous load) vs previously seen reviewers
        const freshUserReviews = uniqueUserReviews.filter(r => {
          const userKey = r.user_detail?.username || r.user || `rev_${r.id}`
          return !lastShownSet.has(userKey)
        })
        const repeatUserReviews = uniqueUserReviews.filter(r => {
          const userKey = r.user_detail?.username || r.user || `rev_${r.id}`
          return lastShownSet.has(userKey)
        })

        const TARGET_COUNT = 12
        let selected = []
        if (freshUserReviews.length >= TARGET_COUNT) {
          // Completely fresh reviews from unique users who were not shown previously!
          selected = freshUserReviews.slice(0, TARGET_COUNT)
        } else {
          // Prioritize all fresh reviews, then fill remaining spots
          selected = [...freshUserReviews, ...repeatUserReviews].slice(0, TARGET_COUNT)
        }

        // Merge with randomized curated reviews if count is still small
        if (selected.length < 6) {
          const shuffledCurated = [...CURATED_REVIEWS].sort(() => Math.random() - 0.5)
          selected = [...selected, ...shuffledCurated.slice(0, 6 - selected.length)]
        }

        // 3. Save newly shown users into sessionStorage for the next refresh
        const currentShownKeys = selected.map(r => r.user_detail?.username || r.user || `rev_${r.id}`)
        try {
          sessionStorage.setItem('pawhub_recent_review_users', JSON.stringify(currentShownKeys))
        } catch (e) {}

        // 4. Shuffle selected array with Fisher-Yates
        for (let i = selected.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [selected[i], selected[j]] = [selected[j], selected[i]];
        }

        setReviews(selected)
      })
      .catch(err => {
        console.error("Could not fetch reviews, using curated stories:", err)
        const shuffledCurated = [...CURATED_REVIEWS].sort(() => Math.random() - 0.5)
        setReviews(shuffledCurated)
      })
  }

  useEffect(() => {
    fetchReviews()

    const handleReviewAdded = () => fetchReviews()
    window.addEventListener('reviewAdded', handleReviewAdded)
    return () => window.removeEventListener('reviewAdded', handleReviewAdded)
  }, [])

  // Split reviews into two moving rows for dynamic dual-track marquee
  const displayList = reviews.length > 0 ? reviews : CURATED_REVIEWS
  const half = Math.ceil(displayList.length / 2)
  const rowOne = [...displayList.slice(0, half), ...displayList.slice(0, half)]
  const rowTwo = [...displayList.slice(half), ...displayList.slice(half)]

  // Dynamic Theme Palette
  const sectionBg = isLightMode
    ? 'linear-gradient(180deg, #f8fafc 0%, #ffffff 50%, #f8fafc 100%)'
    : 'radial-gradient(ellipse at 50% 0%, rgba(99, 102, 241, 0.08) 0%, transparent 70%), linear-gradient(180deg, #090d16 0%, #0f172a 50%, #090d16 100%)'

  const titleColor = isLightMode ? '#0f172a' : '#ffffff'
  const subColor = isLightMode ? '#475569' : '#94a3b8'

  const cardBg = isLightMode ? '#ffffff' : '#131b2e'
  const cardBorder = isLightMode ? '1px solid #e2e8f0' : '1.5px solid rgba(255, 255, 255, 0.1)'
  const cardShadow = isLightMode ? '0 8px 24px -6px rgba(0, 0, 0, 0.06)' : '0 12px 30px -8px rgba(0, 0, 0, 0.5)'
  const quoteWatermarkColor = isLightMode ? 'rgba(99, 102, 241, 0.07)' : 'rgba(99, 102, 241, 0.1)'

  const cardText = isLightMode ? '#334155' : '#cbd5e1'
  const nameColor = isLightMode ? '#0f172a' : '#ffffff'
  const locationColor = isLightMode ? '#64748b' : '#94a3b8'

  return (
    <section
      style={{
        padding: '110px 0 100px',
        background: sectionBg,
        overflow: 'hidden',
        position: 'relative',
        transition: 'background 0.3s ease'
      }}
    >
      {/* Decorative Warm Ambient Lighting */}
      {!isLightMode && (
        <>
          <div
            style={{
              position: 'absolute',
              top: '15%',
              left: '10%',
              width: '450px',
              height: '450px',
              background: 'radial-gradient(circle, rgba(99, 102, 241, 0.07) 0%, transparent 70%)',
              pointerEvents: 'none'
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '10%',
              right: '10%',
              width: '500px',
              height: '500px',
              background: 'radial-gradient(circle, rgba(139, 92, 246, 0.06) 0%, transparent 70%)',
              pointerEvents: 'none'
            }}
          />
        </>
      )}

      {/* ── Section Header ── */}
      <div className="container" style={{ textAlign: 'center', marginBottom: 52, position: 'relative', zIndex: 3 }}>

        {/* Glowing Pill Tag */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: 'rgba(99, 102, 241, 0.12)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: '999px',
            padding: '6px 18px',
            marginBottom: 18
          }}
          data-aos="fade-down"
        >
          <MessageSquareHeart size={16} style={{ color: 'var(--orange-500)' }} />
          <span style={{ fontSize: '.84rem', color: 'var(--orange-500)', fontWeight: 800 }}>
            Loved by 15,000+ Pet Families &amp; Rescuers
          </span>
        </div>

        {/* Main Heading */}
        <h2
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2.1rem, 4.5vw, 3.2rem)',
            color: titleColor,
            fontWeight: 900,
            lineHeight: 1.15,
            letterSpacing: '-0.02em',
            marginBottom: 16
          }}
          data-aos="fade-up"
        >
          What Pet Owners Say <br />
          <span style={{
            background: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text'
          }}>
            Heartfelt Stories &amp; Happy Paws
          </span>
        </h2>

        {/* Subtitle */}
        <p
          style={{
            color: subColor,
            fontSize: 'clamp(0.95rem, 2vw, 1.1rem)',
            maxWidth: 640,
            margin: '0 auto 32px',
            lineHeight: 1.65
          }}
          data-aos="fade-up"
          data-aos-delay="100"
        >
          Discover how PawHub connects loving families with adorable pets, trusted veterinary surgeons, and verified shelters across the country.
        </p>

        {/* Trust Badges & Call to Action */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            flexWrap: 'wrap'
          }}
          data-aos="fade-up"
          data-aos-delay="200"
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 18px',
              background: isLightMode ? '#ffffff' : 'rgba(255, 255, 255, 0.05)',
              border: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '999px',
              boxShadow: isLightMode ? '0 4px 12px rgba(0,0,0,0.04)' : 'none'
            }}
          >
            <div style={{ display: 'flex', gap: 2, color: '#f59e0b' }}>
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={15} fill="#f59e0b" strokeWidth={0} />
              ))}
            </div>
            <span style={{ fontSize: '.88rem', fontWeight: 800, color: titleColor }}>
              4.9 / 5.0 Rating
            </span>
            <span style={{ fontSize: '.8rem', color: subColor }}>
              (1,200+ Verified Adopters)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 22px',
              borderRadius: '999px',
              fontWeight: 800,
              fontSize: '.88rem',
              boxShadow: '0 4px 16px rgba(99, 102, 241, 0.35)'
            }}
          >
            <PenLine size={16} />
            <span>Share Your Story</span>
          </button>
        </div>
      </div>

      {/* ── Dual Moving Testimonial Streams ── */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          position: 'relative',
          width: '100%',
          overflow: 'hidden'
        }}
      >
        {/* Hardware-accelerated Edge Fade Overlays */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: '100px',
            background: isLightMode
              ? 'linear-gradient(to right, rgba(248, 250, 252, 1) 0%, transparent 100%)'
              : 'linear-gradient(to right, #090d16 0%, transparent 100%)',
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
            width: '100px',
            background: isLightMode
              ? 'linear-gradient(to left, rgba(248, 250, 252, 1) 0%, transparent 100%)'
              : 'linear-gradient(to left, #090d16 0%, transparent 100%)',
            pointerEvents: 'none',
            zIndex: 4
          }}
        />

        {/* Track 1: Moving Right-to-Left */}
        <div
          className="reviews-marquee-track track-left"
          style={{
            display: 'flex',
            gap: '24px',
            width: 'max-content',
            animation: 'scrollTrackLeft 42s linear infinite'
          }}
        >
          {rowOne.map((review, idx) => (
            <ReviewCard
              key={`r1-${review.id}-${idx}`}
              review={review}
              cardBg={cardBg}
              cardBorder={cardBorder}
              cardShadow={cardShadow}
              cardText={cardText}
              nameColor={nameColor}
              locationColor={locationColor}
              quoteWatermarkColor={quoteWatermarkColor}
              isLightMode={isLightMode}
              shape={REVIEW_CARD_SHAPES[idx % REVIEW_CARD_SHAPES.length]}
            />
          ))}
        </div>

        {/* Track 2: Moving Left-to-Right */}
        <div
          className="reviews-marquee-track track-right"
          style={{
            display: 'flex',
            gap: '24px',
            width: 'max-content',
            animation: 'scrollTrackRight 46s linear infinite'
          }}
        >
          {rowTwo.map((review, idx) => (
            <ReviewCard
              key={`r2-${review.id}-${idx}`}
              review={review}
              cardBg={cardBg}
              cardBorder={cardBorder}
              cardShadow={cardShadow}
              cardText={cardText}
              nameColor={nameColor}
              locationColor={locationColor}
              quoteWatermarkColor={quoteWatermarkColor}
              isLightMode={isLightMode}
              shape={REVIEW_CARD_SHAPES[(idx + 4) % REVIEW_CARD_SHAPES.length]}
            />
          ))}
        </div>
      </div>

      {/* Review submission modal */}
      <PlatformReviewModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />

      {/* CSS Animations & Interactive Hover Controls */}
      <style>{`
        @keyframes scrollTrackLeft {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(calc(-50% - 12px), 0, 0); }
        }

        @keyframes scrollTrackRight {
          0% { transform: translate3d(calc(-50% - 12px), 0, 0); }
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

        .review-moving-card {
          will-change: transform;
          transform: translateZ(0);
          transition: transform 0.2s ease-out, border-color 0.2s ease-out, box-shadow 0.2s ease-out !important;
        }

        .review-moving-card:hover {
          transform: translateY(-5px) scale(1.02) translateZ(0) !important;
          z-index: 10 !important;
          border-color: rgba(99, 102, 241, 0.45) !important;
          box-shadow: 0 16px 36px -8px rgba(0, 0, 0, 0.5), 0 0 20px rgba(99, 102, 241, 0.2) !important;
        }
      `}</style>
    </section>
  )
}

// ── Heartfelt Review Card Component ──
function ReviewCard({
  review,
  cardBg,
  cardBorder,
  cardShadow,
  cardText,
  nameColor,
  locationColor,
  quoteWatermarkColor,
  isLightMode,
  shape
}) {
  const username = review.user_detail?.username || (typeof review.user === 'string' ? review.user : 'Pet Parent')
  const avatar = review.user_detail?.avatar
  const district = review.user_detail?.district || 'Verified Adopter'
  const tag = review.tag || '🐾 Happy Adoption'
  const cardRadius = shape?.borderRadius || '24px'

  return (
    <div
      className="review-moving-card"
      style={{
        background: cardBg,
        border: cardBorder,
        borderRadius: cardRadius,
        padding: '28px 26px',
        width: '380px',
        boxSizing: 'border-box',
        boxShadow: cardShadow,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Decorative Quote Icon Watermark */}
      <div
        style={{
          position: 'absolute',
          top: 18,
          right: 20,
          color: quoteWatermarkColor,
          pointerEvents: 'none',
          zIndex: 1
        }}
      >
        <Quote size={48} />
      </div>

      {/* Top Meta: Stars & Category Tag */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, position: 'relative', zIndex: 2 }}>
        <div style={{ display: 'flex', gap: 3, color: '#f59e0b' }}>
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              size={16}
              fill={i < (review.rating || 5) ? "#f59e0b" : "rgba(128,128,128,0.2)"}
              strokeWidth={0}
            />
          ))}
        </div>

        <span
          style={{
            fontSize: '.74rem',
            fontWeight: 800,
            padding: '3px 10px',
            borderRadius: '999px',
            background: isLightMode ? '#eef2ff' : 'rgba(99, 102, 241, 0.12)',
            color: '#6366f1',
            border: '1px solid rgba(99, 102, 241, 0.25)',
            letterSpacing: '0.02em'
          }}
        >
          {tag}
        </span>
      </div>

      {/* Testimonial Quote */}
      <p
        style={{
          fontSize: '.94rem',
          lineHeight: 1.65,
          color: cardText,
          margin: '0 0 22px 0',
          fontStyle: 'normal',
          position: 'relative',
          zIndex: 2
        }}
      >
        "{review.comment}"
      </p>

      {/* User Info Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'relative', zIndex: 2, borderTop: isLightMode ? '1px solid #f1f5f9' : '1px solid rgba(255,255,255,0.06)', paddingTop: 14 }}>
        {/* Avatar */}
        <div
          style={{
            width: '42px',
            height: '42px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '0.95rem',
            textTransform: 'uppercase',
            flexShrink: 0,
            overflow: 'hidden',
            boxShadow: '0 2px 10px rgba(99, 102, 241, 0.3)',
            border: '2px solid rgba(255, 255, 255, 0.2)'
          }}
        >
          {avatar ? (
            <img src={avatar} alt={username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
          ) : (
            username.substring(0, 2)
          )}
        </div>

        {/* Name & District */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontWeight: 800, fontSize: '.92rem', color: nameColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {username}
            </span>
            <ShieldCheck size={15} style={{ color: '#10b981', flexShrink: 0 }} />
          </div>
          <div style={{ fontSize: '.78rem', color: locationColor, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {district}
          </div>
        </div>

        {/* Small Heart Badge */}
        <div
          style={{
            color: '#f43f5e',
            background: isLightMode ? '#fff1f2' : 'rgba(244, 63, 94, 0.12)',
            width: 28,
            height: 28,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
          title="Verified Happy Story"
        >
          <Heart size={14} fill="#f43f5e" strokeWidth={0} />
        </div>
      </div>
    </div>
  )
}
