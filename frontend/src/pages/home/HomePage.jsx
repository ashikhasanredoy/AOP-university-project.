import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { getPetCategoryCounts, getPlatformStats } from '../../api/petApi'
import { ArrowRight, Shield, Star, Heart, Search, Building2, PawPrint, Stethoscope, Calendar, ShoppingBag } from 'lucide-react'
import AOS from 'aos'
import 'aos/dist/aos.css'
import ReviewCarousel from '../../components/ui/ReviewCarousel'
import FeedbackSection from '../../components/ui/FeedbackSection'
import AdoptionDogInBox from '../../components/ui/AdoptionDogInBox'

const HERO_PETS_DEF = [
  { emoji: '🐶', label: 'Dogs', key: 'dog' },
  { emoji: '🐱', label: 'Cats', key: 'cat' },
  { emoji: '🐦', label: 'Birds', key: 'bird' },
  { emoji: '🐇', label: 'Rabbits', key: 'rabbit' },
]

const FEATURES = [
  { icon: <ShoppingBag size={24} />, title: 'Buy Pet Food or Accessories', desc: 'Shop top quality pet food, toys, and accessories from verified sellers.', link: '/shop', cta: 'Shop Now' },
  { icon: <Building2 size={24} />, title: 'Animals hospital', desc: 'Explore top-rated and notable animal hospitals in Bangladesh for your pet.', link: '/animal-hospitals', cta: 'View Hospitals' },
  { icon: <Stethoscope size={24} />, title: 'Health Tracker', desc: 'Log vaccinations, treatments, and get reminders — all in your pet\'s digital health card.', link: '/health-guide', cta: 'Explore Health Guide' },
  { icon: <Calendar size={24} />, title: 'Contact with veterinarians', desc: 'Find highly experienced specialist surgeons, government vet surgeons, and private practitioners for your pet.', link: '/veterinarians', cta: 'Find Veterinarians' },
  { icon: <Shield size={24} />, title: 'Verified Shelters', desc: 'All shelters are reviewed and verified. Ratings and reviews keep the community honest.' },
  { icon: <Star size={24} />, title: 'Rate & Review', desc: 'Share your experience and help others find the best care for their furry friends.', link: '/reviews', cta: 'Write a Review' },
]

const STEPS = [
  { num: '01', title: 'Create Account', desc: 'Sign up as a pet owner or shelter staff in under 60 seconds.' },
  { num: '02', title: 'Browse Pets or Shelters', desc: 'Search and filter by type, location, breed, and services.' },
  { num: '03', title: 'Connect & Book', desc: 'Send adoption requests or book shelter services with one click.' },
  { num: '04', title: 'Give or Receive Love', desc: 'Complete the adoption, enjoy the service, and leave a review.' },
]

export default function HomePage() {
  const [counts, setCounts] = useState({})
  const [stats, setStats] = useState({ total_pets: 0, total_shelters: 0, total_adoptions: 0, happy_owners_percent: 100 })

  useEffect(() => {
    AOS.init({ duration: 400, once: true, offset: 40, easing: 'ease-out' })

    getPetCategoryCounts()
      .then(res => setCounts(res.data))
      .catch(err => console.error("Could not fetch pet counts:", err))
      
    getPlatformStats()
      .then(res => setStats(res.data))
      .catch(err => console.error("Could not fetch platform stats:", err))
  }, [])

  return (
    <div>
      {/* ── Hero ── */}
      <section className="hero-gradient" style={{ padding: '90px 0 70px', textAlign: 'center', overflow: 'hidden' }}>
        <div className="container" style={{ maxWidth: 1200, padding: '0 16px' }}>
          <div data-aos="zoom-in" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(99, 102, 241,.12)', border: '1px solid rgba(99, 102, 241,.25)', borderRadius: 'var(--radius-full)', padding: '6px 16px', marginBottom: 24 }}>
            <span style={{ fontSize: '.82rem', color: 'var(--orange-400)', fontWeight: 600 }}>🐾 Find your perfect companion</span>
          </div>
          <h1 data-aos="fade-up" data-aos-delay="100" style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(2.4rem, 6.5vw, 4.2rem)', fontWeight: 900, lineHeight: 1.1, marginBottom: 20 }}>
            Every Pet Deserves<br />
            <span style={{ background: 'linear-gradient(135deg, #6366f1, #818cf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>A Loving Home</span>
          </h1>
          <p data-aos="fade-up" data-aos-delay="150" style={{ color: 'var(--gray-200, #e2e8f0)', fontSize: 'clamp(1rem, 2.2vw, 1.15rem)', maxWidth: 560, margin: '0 auto 36px', lineHeight: 1.7 }}>
            Adopt, buy, board, and care for pets — all on one beautiful platform. Join thousands of pet lovers today.
          </p>

          <div data-aos="fade-up" data-aos-delay="200" style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 48 }}>
            <Link to="/pets" className="btn btn-primary btn-lg">
              <Search size={18} /> Browse Pets <ArrowRight size={16} />
            </Link>
            <Link to="/shelters" className="btn btn-secondary btn-lg">
              <Building2 size={18} /> Find Shelters
            </Link>
          </div>

          {/* Pet type chips & Adoption Spotlight */}
          <div data-aos="fade-up" data-aos-delay="250" style={{ display: 'flex', gap: 14, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', maxWidth: '100%', margin: '0 auto' }}>
            {/* Animated Adoption Spotlight Card */}
            <Link
              to="/pets?listing_type=adoption"
              className="adoption-hero-card"
            >
              <div style={{ fontWeight: 800, fontSize: '.92rem', color: '#10b981', marginTop: 2 }}>Adoption</div>
              <div style={{ fontSize: '.76rem', color: 'var(--gray-300)', fontWeight: 600 }}>{stats.total_adoptions || 0}+ Happy Paws</div>
            </Link>

            {HERO_PETS_DEF.map(({ label, key }) => (
              <Link
                key={label}
                to={`/pets?pet_type=${key}`}
                className="hero-category-card"
              >
                <div style={{ fontWeight: 700, fontSize: '.9rem', color: 'var(--gray-200)' }}>{label}</div>
                <div style={{ fontSize: '.78rem', color: 'var(--orange-400)' }}>{counts[key] || 0} Listed</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      <section style={{ padding: '60px 0', background: 'var(--gray-900)', borderTop: '1px solid rgba(128,128,128,.08)' }}>
        <div className="container">
          <div className="grid-4">
            {[[`${stats.total_pets}+`,'Pets Listed'],[`${stats.total_shelters}+`,'Shelters'],[`${stats.total_adoptions}+`,'Adoptions'],[`${stats.happy_owners_percent}%`,'Happy Owners']].map(([v, l], i) => (
              <div key={l} className="stat-card" data-aos="fade-up" data-aos-delay={i * 60}>
                <div className="stat-value">{v}</div>
                <div className="stat-label">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section style={{ padding: '80px 0' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 56 }} data-aos="fade-up">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800, marginBottom: 12 }}>Everything You Need</h2>
            <p style={{ color: 'var(--gray-400)', maxWidth: 500, margin: '0 auto' }}>A complete ecosystem for pets, owners, and shelters — in one seamless platform.</p>
          </div>
          <div className="grid-3">
            {FEATURES.map(({ icon, title, desc, link, cta }, idx) => {
              const cardContent = (
                <div className="home-feature-card">
                  <div className="feature-icon-box">{icon}</div>
                  <h3 style={{ fontWeight: 700, marginBottom: 8, color: 'var(--gray-100)' }}>{title}</h3>
                  <p style={{ color: 'var(--gray-400)', fontSize: '.88rem', lineHeight: 1.6, marginBottom: cta ? 20 : 0 }}>{desc}</p>
                  {cta && (
                    <div className="feature-cta-row" style={{ marginTop: 'auto' }}>
                      {cta} <ArrowRight size={14} className="feature-cta-arrow" />
                    </div>
                  )}
                </div>
              )

              if (link) {
                return (
                  <Link key={title} to={link} style={{ textDecoration: 'none', display: 'block', height: '100%' }} data-aos="fade-up" data-aos-delay={idx * 80}>
                    {cardContent}
                  </Link>
                )
              }

              return (
                <div key={title} style={{ height: '100%' }} data-aos="fade-up" data-aos-delay={idx * 80}>
                  {cardContent}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── How it Works ── */}
      <section style={{ padding: '80px 0', background: 'var(--gray-900)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: 56 }} data-aos="fade-up">
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)', fontWeight: 800, marginBottom: 12 }}>How It Works</h2>
            <p style={{ color: 'var(--gray-400)', maxWidth: 480, margin: '0 auto' }}>Get started in minutes. No complicated steps.</p>
          </div>
          <div className="grid-4">
            {STEPS.map(({ num, title, desc }, idx) => (
              <div key={num} data-aos="fade-up" data-aos-delay={idx * 100}>
                <div className="home-step-card">
                  <div className="step-num-badge">{num}</div>
                  <h3 style={{ fontWeight: 700, marginBottom: 8, color: 'var(--gray-100)' }}>{title}</h3>
                  <p style={{ color: 'var(--gray-400)', fontSize: '.85rem', lineHeight: 1.6, margin: 0 }}>{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Reviews Carousel ── */}
      <ReviewCarousel />

      {/* ── Feedback & Issue Reporting Box ── */}
      <FeedbackSection />

      {/* ── CTA ── */}
      <section style={{ padding: '80px 0' }} data-aos="zoom-in">
        <div className="container" style={{ textAlign: 'center' }}>
          <div className="home-cta-box">
            <div className="home-cta-paw">🐾</div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.8rem, 4vw, 2.6rem)', fontWeight: 800, marginBottom: 16 }}>
              Ready to Find Your Perfect Pet?
            </h2>
            <p style={{ color: 'var(--gray-400)', marginBottom: 36, maxWidth: 460, margin: '0 auto 36px' }}>
              Join thousands of families who found their best friend on Paw<span className="brand-hub">Hub</span>.
            </p>
            <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/register" className="btn btn-primary btn-lg">
                Get Started Free <ArrowRight size={16} />
              </Link>
              <Link to="/pets" className="btn btn-ghost btn-lg">
                <PawPrint size={18} /> Browse Pets
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
