import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { 
  Heart, 
  ShieldCheck, 
  ShoppingBag, 
  Stethoscope, 
  Home, 
  Users, 
  Settings, 
  Upload, 
  Video, 
  Image as ImageIcon, 
  X, 
  Check, 
  Sparkles,
  Link as LinkIcon,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Compass,
  ArrowRight,
  BookOpen,
  Clock,
  Activity,
  FileText,
  HelpCircle,
  Star,
  Shield,
  HeartHandshake,
  CheckCircle,
  AlertCircle,
  Eye,
  Calendar
} from 'lucide-react'
import { getPublicStats } from '../../api/authApi'
import useThemeStore from '../../store/themeStore'

const ServiceCard = ({ icon: Icon, title, description, color, link, badge }) => (
  <div className="card" style={{ 
    padding: '32px 28px', 
    display: 'flex', 
    flexDirection: 'column', 
    alignItems: 'center', 
    textAlign: 'center',
    transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
    position: 'relative',
    overflow: 'hidden',
    cursor: link ? 'pointer' : 'default'
  }}
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = 'translateY(-8px)'
    e.currentTarget.style.boxShadow = '0 20px 40px rgba(0,0,0,0.15)'
    e.currentTarget.style.borderColor = 'var(--orange-500)'
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = 'translateY(0)'
    e.currentTarget.style.boxShadow = 'var(--shadow-sm)'
    e.currentTarget.style.borderColor = 'var(--card-border, rgba(255,255,255,0.08))'
  }}
  >
    {badge && (
      <span style={{
        position: 'absolute',
        top: 14,
        right: 14,
        fontSize: '0.72rem',
        fontWeight: 800,
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        padding: '3px 10px',
        borderRadius: '999px',
        background: 'rgba(216, 117, 89,0.14)',
        color: 'var(--orange-500)',
        border: '1px solid rgba(216, 117, 89,0.25)'
      }}>
        {badge}
      </span>
    )}
    <div style={{ 
      width: '64px', 
      height: '64px', 
      borderRadius: '20px', 
      backgroundColor: `var(--${color}-50, rgba(216, 117, 89,0.1))`, 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center', 
      marginBottom: '20px',
      color: `var(--${color}-500)`,
      boxShadow: '0 8px 20px rgba(216, 117, 89,0.15)'
    }}>
      <Icon size={30} />
    </div>
    <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '12px', color: 'var(--gray-100)' }}>{title}</h3>
    <p style={{ color: 'var(--gray-400)', fontSize: '0.92rem', lineHeight: 1.65, marginBottom: link ? '20px' : 0 }}>{description}</p>
    {link && (
      <Link 
        to={link}
        style={{
          marginTop: 'auto',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: 'var(--orange-500)',
          fontWeight: 700,
          fontSize: '0.88rem',
          textDecoration: 'none'
        }}
      >
        <span>Explore Service</span>
        <ArrowRight size={15} />
      </Link>
    )}
  </div>
)

export default function AboutPage() {
  const { isLightMode } = useThemeStore()
  const [stats, setStats] = useState({ users: null, shelters: null, adoptions: null })
  const [activeFaq, setActiveFaq] = useState(null)

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await getPublicStats()
        setStats({
          users: res.data.total_users,
          shelters: res.data.total_shelters,
          adoptions: res.data.total_adoptions
        })
      } catch (err) {
        console.error('Failed to fetch public stats', err)
      }
    }
    fetchStats()
  }, [])

  const toggleFaq = (index) => {
    setActiveFaq(activeFaq === index ? null : index)
  }

  // FAQs Data
  const FAQS = [
    {
      q: "What is PawHub's verification process for pets and shelters?",
      a: "Every shelter on PawHub must submit valid legal registration, proof of physical facilities, and undergo administrative review. Pets listed for adoption require medical history records (vaccinations, spay/neuter status, and age verification) to guarantee safety, authenticity, and eliminate fraudulent breeding operations."
    },
    {
      q: "Can shelter staff and pet shop owners share their live GPS locations?",
      a: "Yes! PawHub includes an integrated Google Maps location-sharing module. Shelter managers and shop owners can share their exact pin or real-time device GPS coordinates directly, allowing adopters and customers to get turn-by-turn directions, visit facilities, and coordinate meet-ups smoothly."
    },
    {
      q: "What is the PawHub Pet Digital Health Passport?",
      a: "The Digital Health Passport is an immutable health record linked to your pet. It securely tracks rabies, core vaccine schedules, deworming history, veterinary consultation notes, and upcoming booster reminders, accessible directly from your user dashboard."
    },
    {
      q: "Are there adoption fees on PawHub?",
      a: "Adoption fees are strictly governed by our ethical guidelines. Most rescue animals have zero adoption fees. In cases where verified shelters ask for an adoption contribution, it covers documented medical expenses such as vaccinations, microchipping, and sterilization."
    },
    {
      q: "How can licensed veterinarians and animal clinics partner with PawHub?",
      a: "Licensed veterinarians and clinics can sign up for a professional profile. Once verified with licensing credentials (e.g. DVM registration), practitioners can offer online tele-consultations, accept clinic appointments, and prescribe medications through our pet care network."
    },
    {
      q: "What happens if a pet goes missing or needs emergency triage?",
      a: "PawHub features an emergency community broadcast network. Registered pet parents can trigger a localized missing pet alert with photos, microchip IDs, and last known locations to nearby shelters, users, and participating vet clinics."
    }
  ]

  // Charter Pillars
  const CHARTER_PILLARS = [
    {
      icon: ShieldCheck,
      title: "Zero-Tolerance Cruelty Policy",
      desc: "We strictly prohibit puppy mills, unethical breeders, and unauthorized commercial exploitation. All rescue organizations adhere to no-kill principles."
    },
    {
      icon: Stethoscope,
      title: "100% Medical Transparency",
      desc: "Every adoptable pet comes with verified vaccination logs, clinical history, and parasite prevention records verified by certified veterinary surgeons."
    },
    {
      icon: MapPin,
      title: "Verified GPS & Physical Audits",
      desc: "Every shelter facility is physically mapped with interactive GPS coordinates, enabling full community transparency and on-site shelter visits."
    },
    {
      icon: Award,
      title: "Licensed Vet Network",
      desc: "Direct partnerships with specialist surgeons, university animal clinics, and licensed practitioners ensuring gold-standard medical oversight."
    },
    {
      icon: HeartHandshake,
      title: "Lifelong Adopter Support",
      desc: "Adoption is just step one. We support pet parents with behavioral guidance, nutritional advice, and lifetime health tracking from day one."
    },
    {
      icon: Users,
      title: "Community-Led Welfare",
      desc: "Transparent public ratings, adopter success stories, and open volunteer opportunities empower animal lovers to actively improve local pet welfare."
    }
  ]

  // Leadership & Advisory Board
  const TEAM_MEMBERS = [
    {
      name: "Dr. Amina Rahman, DVM, MS",
      role: "Chief Veterinary Advisor",
      specialty: "Small Animal Surgery & Preventive Care",
      bio: "12+ years championing ethical veterinary standards, leading vaccination drives, and authoring digital health protocols for companion animals.",
      avatar: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?ixlib=rb-1.2.1&auto=format&fit=crop&w=400&q=80",
      badge: "Clinical Lead"
    },
    {
      name: "Tanvir Ahmed",
      role: "Co-Founder & Head of Shelter Relations",
      specialty: "Rescue Operations & Foster Networks",
      bio: "Pioneered community animal rescues across metropolitan areas and built trusted partnerships with over 50 animal shelters and rescue sanctuaries.",
      avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?ixlib=rb-1.2.1&auto=format&fit=crop&w=400&q=80",
      badge: "Rescue Lead"
    },
    {
      name: "Nusrat Jahan",
      role: "Animal Behavior & Adoption Specialist",
      specialty: "Canine/Feline Rehabilitation",
      bio: "Dedicated behaviorist helping formerly abandoned and traumatized pets transition smoothly into loving, stress-free permanent adoptive homes.",
      avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?ixlib=rb-1.2.1&auto=format&fit=crop&w=400&q=80",
      badge: "Behaviorist"
    },
    {
      name: "Farhan Karim",
      role: "Platform Safety & Technology Lead",
      specialty: "Digital Health Records & Trust Infrastructure",
      bio: "Architect behind PawHub's real-time GPS tracking, microchip health passport encryption, and anti-fraud verification algorithms.",
      avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-1.2.1&auto=format&fit=crop&w=400&q=80",
      badge: "Tech Architect"
    }
  ]

  // Happy Rescue Stories
  const RESCUE_STORIES = [
    {
      petName: "Milo",
      petType: "Golden Retriever Mix",
      adopter: "Tahmid & Sabiha",
      city: "Gulshan, Dhaka",
      story: "Milo was rescued from an abandoned warehouse with severe skin dermatitis. After 3 months of shelter medical rehab on PawHub, we found his profile. Today he's the happiest, energetic family dog!",
      image: "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80",
      shelter: "Dhaka Paws Animal Shelter"
    },
    {
      petName: "Luna",
      petType: "Calico Rescue Cat",
      adopter: "Rafiul Hasan",
      city: "Dhanmondi, Dhaka",
      story: "The transparent vaccination history and shelter GPS directions made the adoption process so reassuring. Luna is now curled up on my desk every workday.",
      image: "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80",
      shelter: "Care For Paws Sanctuary"
    },
    {
      petName: "Bruno",
      petType: "Indie Rescue Pup",
      adopter: "Dr. Anika Sayed",
      city: "Chattogram",
      story: "Adopting Bruno through PawHub opened our eyes to how smart and loving local rescue pups are. His digital health passport made follow-up vet visits effortless.",
      image: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80",
      shelter: "Chittagong Animal Rescue"
    }
  ]

  return (
    <div style={{ minHeight: '100vh', background: isLightMode ? '#ffffff' : 'var(--gray-950)', transition: 'background 0.3s ease' }}>
      
      {/* ── 1. Hero Section ── */}
      <section style={{ 
        padding: '120px 0 80px', 
        background: isLightMode ? 'radial-gradient(circle at 50% 0%, rgba(216, 117, 89,0.08) 0%, transparent 60%)' : 'radial-gradient(circle at 50% 0%, rgba(216, 117, 89,0.12) 0%, transparent 50%)',
        textAlign: 'center',
        position: 'relative'
      }}>
        <div className="container" style={{ maxWidth: 1100 }}>
          <div style={{ 
            display: 'inline-flex', 
            alignItems: 'center',
            gap: 8,
            padding: '8px 20px', 
            borderRadius: '999px', 
            backgroundColor: 'rgba(216, 117, 89,0.12)', 
            color: 'var(--orange-500)', 
            fontSize: '0.85rem', 
            fontWeight: 800, 
            marginBottom: '24px',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            border: '1px solid rgba(216, 117, 89,0.25)'
          }}>
            <Sparkles size={16} />
            <span>About PawHub Community & Mission</span>
          </div>
          <h1 style={{ 
            fontSize: 'clamp(2.5rem, 5.5vw, 4.4rem)', 
            fontFamily: 'var(--font-display)', 
            fontWeight: 900, 
            marginBottom: '24px',
            lineHeight: 1.12,
            color: isLightMode ? '#0f172a' : 'var(--gray-100)'
          }}>
            Reimagining the Future of <br />
            <span style={{ 
              background: 'linear-gradient(135deg, var(--orange-400), var(--orange-600))',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text'
            }}>Pet Care & Animal Welfare</span>
          </h1>
          <p style={{ 
            maxWidth: '740px', 
            margin: '0 auto 36px', 
            fontSize: '1.18rem', 
            color: isLightMode ? '#475569' : 'var(--gray-300)', 
            lineHeight: 1.75 
          }}>
            PawHub brings animal rescues, certified shelters, verified veterinary clinics, and compassionate 
            pet parents into one unified, transparent ecosystem—ensuring every animal finds a safe home, 
            world-class medical care, and lifelong companionship.
          </p>

          {/* Quick Action Chips */}
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/pets" className="btn btn-primary btn-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Heart size={18} fill="currentColor" /> Browse Adoptable Pets <ArrowRight size={16} />
            </Link>
            <Link to="/shelters" className="btn btn-secondary btn-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Home size={18} /> Explore Verified Shelters
            </Link>
          </div>
        </div>
      </section>

      {/* ── 2. Enhanced Impact Metrics & Status Bar ── */}
      <section style={{ 
        padding: '50px 0', 
        borderTop: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.06)', 
        borderBottom: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.06)',
        background: isLightMode ? '#f8fafc' : 'rgba(255,255,255,0.015)'
      }}>
        <div className="container">
          {/* Live Platform Status Pill */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 18px',
              borderRadius: '999px',
              background: isLightMode ? '#ffffff' : 'rgba(15, 23, 42, 0.6)',
              border: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.1)',
              boxShadow: '0 4px 14px rgba(0,0,0,0.04)'
            }}>
              <span style={{ position: 'relative', display: 'flex', width: 10, height: 10 }}>
                <span style={{ 
                  animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite', 
                  position: 'absolute', 
                  display: 'inline-flex', 
                  height: '100%', 
                  width: '100%', 
                  borderRadius: '50%', 
                  backgroundColor: '#10b981', 
                  opacity: 0.75 
                }}></span>
                <span style={{ position: 'relative', display: 'inline-flex', borderRadius: '50%', height: 10, width: 10, backgroundColor: '#10b981' }}></span>
              </span>
              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: isLightMode ? '#334155' : 'var(--gray-300)' }}>
                Active Pet Welfare Operations & Shelters Across Bangladesh
              </span>
            </div>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
            gap: '24px' 
          }}>
            <div style={{ 
              textAlign: 'center', 
              padding: '28px 20px', 
              borderRadius: '20px',
              background: isLightMode ? '#ffffff' : 'rgba(255,255,255,0.03)',
              border: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.07)'
            }}>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--orange-500)', marginBottom: '6px', lineHeight: 1 }}>
                {stats.adoptions !== null ? stats.adoptions.toLocaleString() : '1,420+'}
              </div>
              <p style={{ color: isLightMode ? '#64748b' : 'var(--gray-400)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.78rem', margin: 0 }}>
                🐾 Happy Adoptions
              </p>
            </div>

            <div style={{ 
              textAlign: 'center', 
              padding: '28px 20px', 
              borderRadius: '20px',
              background: isLightMode ? '#ffffff' : 'rgba(255,255,255,0.03)',
              border: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.07)'
            }}>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--orange-500)', marginBottom: '6px', lineHeight: 1 }}>
                {stats.shelters !== null ? stats.shelters.toLocaleString() : '48+'}
              </div>
              <p style={{ color: isLightMode ? '#64748b' : 'var(--gray-400)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.78rem', margin: 0 }}>
                🏡 Partner Shelters
              </p>
            </div>

            <div style={{ 
              textAlign: 'center', 
              padding: '28px 20px', 
              borderRadius: '20px',
              background: isLightMode ? '#ffffff' : 'rgba(255,255,255,0.03)',
              border: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.07)'
            }}>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: 'var(--orange-500)', marginBottom: '6px', lineHeight: 1 }}>
                {stats.users !== null ? stats.users.toLocaleString() : '15,000+'}
              </div>
              <p style={{ color: isLightMode ? '#64748b' : 'var(--gray-400)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.78rem', margin: 0 }}>
                👥 Verified Pet Lovers
              </p>
            </div>

            <div style={{ 
              textAlign: 'center', 
              padding: '28px 20px', 
              borderRadius: '20px',
              background: isLightMode ? '#ffffff' : 'rgba(255,255,255,0.03)',
              border: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.07)'
            }}>
              <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#10b981', marginBottom: '6px', lineHeight: 1 }}>
                99.4%
              </div>
              <p style={{ color: isLightMode ? '#64748b' : 'var(--gray-400)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', fontSize: '0.78rem', margin: 0 }}>
                🩺 Care & Recovery Success
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. Mission Section with Dynamic Showcase Media ── */}
      <section style={{ padding: '100px 0' }}>
        <div className="container">
          <div className="grid-2" style={{ alignItems: 'center', gap: '60px' }}>
            <div>
              <div style={{ 
                display: 'inline-block', 
                padding: '6px 14px', 
                borderRadius: '16px', 
                backgroundColor: 'rgba(216, 117, 89,0.1)', 
                color: 'var(--orange-500)', 
                fontSize: '0.82rem', 
                fontWeight: 800, 
                marginBottom: '16px',
                textTransform: 'uppercase'
              }}>
                Our Philosophy
              </div>
              <h2 style={{ fontSize: '2.4rem', fontWeight: 800, marginBottom: '24px', color: isLightMode ? '#0f172a' : 'var(--gray-100)', lineHeight: 1.2 }}>
                Every Animal Deserves Dignity, Love & World-Class Care
              </h2>
              <p style={{ color: isLightMode ? '#475569' : 'var(--gray-300)', fontSize: '1.08rem', lineHeight: 1.8, marginBottom: '24px' }}>
                PawHub was founded on the firm conviction that pet adoption and animal rescue should not be fragmented, 
                stressful, or opaque. By combining digital health passports, real-time GPS shelter verification, 
                licensed veterinarian consultations, and safe marketplace goods, we empower our community to save lives with confidence.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                {[
                  { icon: ShieldCheck, text: 'Zero tolerance for illicit breeding, fake listings, and commercial animal exploitation.' },
                  { icon: Heart, text: 'Empowering ethical shelters with modern software, adoption logistics, and donation support.' },
                  { icon: Stethoscope, text: 'Certified veterinary partnerships providing preventive care and medical triage.' },
                  { icon: Users, text: 'Fostering an inclusive, warm community of compassionate animal champions and volunteers.' }
                ].map((item, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', color: isLightMode ? '#334155' : 'var(--gray-300)' }}>
                    <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}>
                      <item.icon size={16} />
                    </div>
                    <span style={{ fontWeight: 600, fontSize: '0.98rem', lineHeight: 1.5 }}>{item.text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Media Showcase */}
            <div style={{ position: 'relative' }}>
              <div style={{ 
                width: '100%', 
                height: '440px', 
                backgroundColor: isLightMode ? '#f1f5f9' : 'rgba(255,255,255,0.02)', 
                borderRadius: '28px',
                border: isLightMode ? '1.5px solid #e2e8f0' : '1.5px solid rgba(255,255,255,0.08)',
                boxShadow: isLightMode ? '0 20px 45px -10px rgba(0,0,0,0.08)' : '0 25px 50px -15px rgba(0,0,0,0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                position: 'relative'
              }}>
                <video 
                  autoPlay 
                  loop 
                  muted 
                  playsInline 
                  poster="https://images.unsplash.com/photo-1548191265-cc70d3d45ba1?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                >
                  <source src="/videos/about-showcase.mp4" type="video/mp4" />
                  <source src="/videos/about-showcase.webm" type="video/webm" />
                  Your browser does not support the video tag.
                </video>
              </div>

              {/* Floating Badge */}
              <div style={{ 
                position: 'absolute', 
                bottom: '-24px', 
                right: '-20px', 
                backgroundColor: isLightMode ? '#ffffff' : 'var(--gray-900)', 
                padding: '20px 26px', 
                borderRadius: '22px', 
                boxShadow: isLightMode ? '0 20px 40px -10px rgba(0,0,0,0.12)' : '0 25px 50px rgba(0,0,0,0.6)',
                border: isLightMode ? '1.5px solid #e2e8f0' : '1px solid rgba(255,255,255,0.12)',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
                zIndex: 5
              }}>
                <div style={{ color: 'var(--orange-500)', fontWeight: 900, fontSize: '1.75rem', lineHeight: 1.1 }}>
                  100%
                </div>
                <div style={{ color: isLightMode ? '#64748b' : 'var(--gray-400)', fontSize: '0.84rem', fontWeight: 700 }}>
                  Committed to Pets
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. How PawHub Works — The 4-Step Welfare Journey ── */}
      <section style={{ 
        padding: '90px 0', 
        backgroundColor: isLightMode ? '#f8fafc' : 'rgba(255,255,255,0.015)',
        borderTop: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
        borderBottom: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)'
      }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <div style={{ 
              display: 'inline-block', 
              padding: '6px 16px', 
              borderRadius: '16px', 
              backgroundColor: 'rgba(216, 117, 89,0.1)', 
              color: 'var(--orange-500)', 
              fontSize: '0.82rem', 
              fontWeight: 800, 
              marginBottom: '14px',
              textTransform: 'uppercase'
            }}>
              The PawHub Process
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '16px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
              How We Protect Every Paw
            </h2>
            <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', maxWidth: '640px', margin: '0 auto', fontSize: '1.05rem', lineHeight: 1.7 }}>
              From the instant a rescued animal enters shelter care to their happy forever home and beyond, our 4-step framework guarantees safety, medical care, and transparency.
            </p>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', 
            gap: '26px' 
          }}>
            {[
              {
                step: '01',
                title: 'Ethical Rescue & Intake',
                desc: 'Rescued animals undergo professional quarantine, behavioral assessment, and emergency triage by our partner veterinarians.',
                icon: Shield,
                badge: 'Triage & Safety'
              },
              {
                step: '02',
                title: 'Digital Health Passport',
                desc: 'Vaccinations, sterilization, deworming, and microchip numbers are permanently logged into the pet’s digital health record.',
                icon: Stethoscope,
                badge: '100% Documented'
              },
              {
                step: '03',
                title: 'Live Location & Meetup',
                desc: 'Adopters browse verified profiles, locate shelters via real-time Google Maps directions, and complete friendly in-person visits.',
                icon: MapPin,
                badge: 'GPS Verified'
              },
              {
                step: '04',
                title: 'Lifetime Health & Care',
                desc: 'New pet parents receive ongoing vet appointment booking, automated vaccine reminders, and delivery of verified food and toys.',
                icon: Heart,
                badge: 'Lifelong Family'
              }
            ].map((st, i) => (
              <div 
                key={i}
                className="card"
                style={{
                  padding: '32px 26px',
                  borderRadius: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  position: 'relative',
                  overflow: 'hidden',
                  transition: 'all 0.3s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-6px)'
                  e.currentTarget.style.borderColor = 'var(--orange-500)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.borderColor = 'var(--card-border, rgba(255,255,255,0.08))'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
                  <span style={{ 
                    fontSize: '2rem', 
                    fontWeight: 900, 
                    color: 'rgba(216, 117, 89,0.3)', 
                    fontFamily: 'var(--font-display)',
                    lineHeight: 1
                  }}>
                    {st.step}
                  </span>
                  <span style={{
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: 'rgba(216, 117, 89,0.12)',
                    color: 'var(--orange-500)',
                    border: '1px solid rgba(216, 117, 89,0.2)'
                  }}>
                    {st.badge}
                  </span>
                </div>
                <div style={{
                  width: 50,
                  height: 50,
                  borderRadius: 16,
                  background: 'rgba(216, 117, 89,0.1)',
                  color: 'var(--orange-500)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 18
                }}>
                  <st.icon size={26} />
                </div>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '10px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
                  {st.title}
                </h3>
                <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', fontSize: '0.94rem', lineHeight: 1.65, margin: 0 }}>
                  {st.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 5. Services Section (The PawHub Ecosystem) ── */}
      <section style={{ padding: '100px 0' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <div style={{ 
              display: 'inline-block', 
              padding: '6px 16px', 
              borderRadius: '16px', 
              backgroundColor: 'rgba(216, 117, 89,0.1)', 
              color: 'var(--orange-500)', 
              fontSize: '0.82rem', 
              fontWeight: 800, 
              marginBottom: '14px',
              textTransform: 'uppercase'
            }}>
              Unified Platform
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 800, marginBottom: '16px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
              The PawHub Ecosystem
            </h2>
            <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', maxWidth: '620px', margin: '0 auto', fontSize: '1.05rem', lineHeight: 1.7 }}>
              Everything your pet needs under one roof. Designed by animal advocates, veterinarians, and experienced rescue organizers.
            </p>
          </div>
          <div className="grid-3" style={{ gap: '30px' }}>
            <ServiceCard 
              icon={Home} 
              title="Adoption & Foster Portal" 
              description="Connecting rescued dogs, cats, and small pets with verified families through transparent screening, home visits, and zero-fee listings."
              color="orange"
              link="/pets"
              badge="Ethical Adoption"
            />
            <ServiceCard 
              icon={ShoppingBag} 
              title="Pet Shop & Essential Supplies" 
              description="Certified pet nutrition, grooming accessories, safe toys, and boarding accommodations with authentic user reviews and fast delivery."
              color="orange"
              link="/shop"
              badge="Verified Goods"
            />
            <ServiceCard 
              icon={Stethoscope} 
              title="Veterinary Care & Hospitals" 
              description="Book clinical appointments with licensed veterinary surgeons, animal hospitals, and access tele-consultations and vaccination reminders."
              color="orange"
              link="/veterinarians"
              badge="Licensed Clinicians"
            />
          </div>
        </div>
      </section>

      {/* ── 6. Our Animal Welfare Charter & Core Values (6 Pillars) ── */}
      <section style={{ 
        padding: '100px 0', 
        backgroundColor: isLightMode ? '#f8fafc' : 'rgba(255,255,255,0.015)',
        borderTop: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
        borderBottom: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)'
      }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <div style={{ 
              display: 'inline-block', 
              padding: '6px 16px', 
              borderRadius: '16px', 
              backgroundColor: 'rgba(216, 117, 89,0.1)', 
              color: 'var(--orange-500)', 
              fontSize: '0.82rem', 
              fontWeight: 800, 
              marginBottom: '14px',
              textTransform: 'uppercase'
            }}>
              Our Standards
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '16px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
              The PawHub Animal Welfare Charter
            </h2>
            <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', maxWidth: '640px', margin: '0 auto', fontSize: '1.05rem', lineHeight: 1.7 }}>
              Our charter sets an unprecedented ethical benchmark in pet welfare, ensuring the safety of animals and security for every pet parent.
            </p>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', 
            gap: '24px' 
          }}>
            {CHARTER_PILLARS.map((pillar, idx) => (
              <div 
                key={idx}
                className="card"
                style={{
                  padding: '28px 24px',
                  borderRadius: '20px',
                  display: 'flex',
                  gap: 18,
                  alignItems: 'flex-start',
                  transition: 'all 0.25s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-4px)'
                  e.currentTarget.style.borderColor = 'var(--orange-500)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.borderColor = 'var(--card-border, rgba(255,255,255,0.08))'
                }}
              >
                <div style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  background: 'rgba(216, 117, 89,0.12)',
                  color: 'var(--orange-500)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}>
                  <pillar.icon size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: 8, color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
                    {pillar.title}
                  </h3>
                  <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>
                    {pillar.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. Leadership & Veterinary Advisory Board ── */}
      <section style={{ padding: '100px 0' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <div style={{ 
              display: 'inline-block', 
              padding: '6px 16px', 
              borderRadius: '16px', 
              backgroundColor: 'rgba(216, 117, 89,0.1)', 
              color: 'var(--orange-500)', 
              fontSize: '0.82rem', 
              fontWeight: 800, 
              marginBottom: '14px',
              textTransform: 'uppercase'
            }}>
              People Behind PawHub
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '16px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
              Veterinary & Leadership Advisory Board
            </h2>
            <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', maxWidth: '640px', margin: '0 auto', fontSize: '1.05rem', lineHeight: 1.7 }}>
              Guided by experienced veterinarians, animal behaviorists, and community rescue organizers committed to humane animal care.
            </p>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', 
            gap: '28px' 
          }}>
            {TEAM_MEMBERS.map((member, idx) => (
              <div 
                key={idx}
                className="card"
                style={{
                  padding: '28px 24px',
                  borderRadius: '24px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  transition: 'all 0.3s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-6px)'
                  e.currentTarget.style.borderColor = 'var(--orange-500)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.borderColor = 'var(--card-border, rgba(255,255,255,0.08))'
                }}
              >
                <div style={{ position: 'relative', marginBottom: 20 }}>
                  <img 
                    src={member.avatar} 
                    alt={member.name} 
                    style={{
                      width: 100,
                      height: 100,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '3px solid var(--orange-500)',
                      boxShadow: '0 8px 24px rgba(216, 117, 89,0.2)'
                    }}
                  />
                  <span style={{
                    position: 'absolute',
                    bottom: -6,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    whiteSpace: 'nowrap',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    background: 'var(--orange-500)',
                    color: '#ffffff',
                    letterSpacing: '0.04em'
                  }}>
                    {member.badge}
                  </span>
                </div>
                <h3 style={{ fontSize: '1.18rem', fontWeight: 800, marginBottom: 4, color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
                  {member.name}
                </h3>
                <div style={{ color: 'var(--orange-500)', fontWeight: 700, fontSize: '0.85rem', marginBottom: 6 }}>
                  {member.role}
                </div>
                <div style={{ color: isLightMode ? '#64748b' : 'var(--gray-400)', fontSize: '0.78rem', fontWeight: 600, marginBottom: 14 }}>
                  {member.specialty}
                </div>
                <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', fontSize: '0.86rem', lineHeight: 1.6, margin: 0 }}>
                  {member.bio}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 8. Heartwarming Rescue Stories ("Happy Tails") ── */}
      <section style={{ 
        padding: '100px 0', 
        backgroundColor: isLightMode ? '#f8fafc' : 'rgba(255,255,255,0.015)',
        borderTop: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)',
        borderBottom: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.05)'
      }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <div style={{ 
              display: 'inline-block', 
              padding: '6px 16px', 
              borderRadius: '16px', 
              backgroundColor: 'rgba(216, 117, 89,0.1)', 
              color: 'var(--orange-500)', 
              fontSize: '0.82rem', 
              fontWeight: 800, 
              marginBottom: '14px',
              textTransform: 'uppercase'
            }}>
              Real Impact
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '16px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
              Happy Tails & Adopter Stories
            </h2>
            <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', maxWidth: '640px', margin: '0 auto', fontSize: '1.05rem', lineHeight: 1.7 }}>
              Nothing brings us more joy than seeing rescued pets flourish in loving homes. Read firsthand experiences from our community.
            </p>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
            gap: '28px' 
          }}>
            {RESCUE_STORIES.map((story, idx) => (
              <div 
                key={idx}
                className="card"
                style={{
                  borderRadius: '24px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'all 0.3s ease'
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = 'translateY(-6px)'
                  e.currentTarget.style.borderColor = 'var(--orange-500)'
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = 'translateY(0)'
                  e.currentTarget.style.borderColor = 'var(--card-border, rgba(255,255,255,0.08))'
                }}
              >
                <div style={{ height: 210, width: '100%', position: 'relative' }}>
                  <img 
                    src={story.image} 
                    alt={story.petName} 
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div style={{
                    position: 'absolute',
                    top: 14,
                    left: 14,
                    background: 'rgba(15, 23, 42, 0.75)',
                    backdropFilter: 'blur(8px)',
                    color: '#ffffff',
                    borderRadius: '999px',
                    padding: '4px 12px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}>
                    <Heart size={12} fill="#ef4444" color="#ef4444" />
                    <span>Adopted: {story.petName}</span>
                  </div>
                </div>

                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={15} fill="var(--orange-400)" color="var(--orange-400)" />
                    ))}
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--orange-400)', marginLeft: 4 }}>
                      Verified Adoption
                    </span>
                  </div>
                  
                  <p style={{ 
                    color: isLightMode ? '#334155' : 'var(--gray-300)', 
                    fontSize: '0.94rem', 
                    lineHeight: 1.65, 
                    fontStyle: 'italic', 
                    marginBottom: 20,
                    flex: 1 
                  }}>
                    "{story.story}"
                  </p>

                  <div style={{ borderTop: isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.08)', paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.92rem', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
                        {story.adopter}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: isLightMode ? '#64748b' : 'var(--gray-400)' }}>
                        {story.city}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.74rem', color: 'var(--orange-500)', fontWeight: 700 }}>
                      via {story.shelter}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 9. Frequently Asked Questions (FAQ Accordion) ── */}
      <section style={{ padding: '100px 0' }}>
        <div className="container" style={{ maxWidth: 860 }}>
          <div style={{ textAlign: 'center', marginBottom: '50px' }}>
            <div style={{ 
              display: 'inline-flex', 
              alignItems: 'center',
              gap: 8,
              padding: '6px 16px', 
              borderRadius: '16px', 
              backgroundColor: 'rgba(216, 117, 89,0.1)', 
              color: 'var(--orange-500)', 
              fontSize: '0.82rem', 
              fontWeight: 800, 
              marginBottom: '14px',
              textTransform: 'uppercase'
            }}>
              <HelpCircle size={16} />
              <span>Got Questions?</span>
            </div>
            <h2 style={{ fontSize: '2.4rem', fontWeight: 900, marginBottom: '16px', color: isLightMode ? '#0f172a' : 'var(--gray-100)' }}>
              Frequently Asked Questions
            </h2>
            <p style={{ color: isLightMode ? '#475569' : 'var(--gray-400)', fontSize: '1.05rem', lineHeight: 1.7 }}>
              Answers to common inquiries about adoption policies, veterinary oversight, and shelter verification.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {FAQS.map((faq, idx) => {
              const isOpen = activeFaq === idx
              return (
                <div 
                  key={idx}
                  style={{
                    borderRadius: '18px',
                    border: isOpen ? '1.5px solid var(--orange-500)' : isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255,255,255,0.08)',
                    background: isLightMode ? '#ffffff' : 'rgba(255,255,255,0.025)',
                    overflow: 'hidden',
                    transition: 'all 0.25s ease',
                    boxShadow: isOpen ? '0 10px 30px rgba(216, 117, 89,0.08)' : 'none'
                  }}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    style={{
                      width: '100%',
                      padding: '22px 24px',
                      background: 'none',
                      border: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 16,
                      textAlign: 'left',
                      cursor: 'pointer',
                      color: isLightMode ? '#0f172a' : 'var(--gray-100)'
                    }}
                  >
                    <span style={{ fontSize: '1.05rem', fontWeight: 700, lineHeight: 1.4 }}>
                      {faq.q}
                    </span>
                    <div style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: isOpen ? 'var(--orange-500)' : isLightMode ? '#f1f5f9' : 'rgba(255,255,255,0.06)',
                      color: isOpen ? '#ffffff' : isLightMode ? '#334155' : 'var(--gray-300)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}>
                      {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </button>

                  {isOpen && (
                    <div style={{
                      padding: '0 24px 24px',
                      color: isLightMode ? '#475569' : 'var(--gray-300)',
                      fontSize: '0.96rem',
                      lineHeight: 1.7,
                      borderTop: isLightMode ? '1px solid #f1f5f9' : '1px solid rgba(255,255,255,0.04)',
                      paddingTop: 16
                    }}>
                      {faq.a}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── 10. Call to Action Banner (Dual Action) ── */}
      <section style={{ padding: '80px 0 120px' }}>
        <div className="container">
          <div style={{
            position: 'relative',
            borderRadius: '32px',
            background: 'linear-gradient(135deg, rgba(216, 117, 89,0.18) 0%, rgba(234,88,12,0.28) 100%)',
            border: '1.5px solid rgba(216, 117, 89,0.4)',
            padding: '60px 40px',
            textAlign: 'center',
            overflow: 'hidden',
            boxShadow: '0 30px 60px -20px rgba(216, 117, 89,0.25)'
          }}>
            {/* Background Glow Mesh */}
            <div style={{
              position: 'absolute',
              top: '-50%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '600px',
              height: '350px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(216, 117, 89,0.3) 0%, transparent 70%)',
              filter: 'blur(50px)',
              pointerEvents: 'none',
              zIndex: 0
            }} />

            <div style={{ position: 'relative', zIndex: 1, maxWidth: 680, margin: '0 auto' }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 16px',
                borderRadius: '999px',
                backgroundColor: 'rgba(255,255,255,0.15)',
                color: isLightMode ? '#c2410c' : '#e9b09e',
                fontSize: '0.82rem',
                fontWeight: 800,
                marginBottom: '20px',
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}>
                <HeartHandshake size={16} />
                <span>Join The Movement</span>
              </div>

              <h2 style={{
                fontSize: 'clamp(2rem, 4.5vw, 3.2rem)',
                fontWeight: 900,
                color: isLightMode ? '#0f172a' : '#ffffff',
                marginBottom: '18px',
                lineHeight: 1.18
              }}>
                Ready to Give a Pet Their Forever Home?
              </h2>

              <p style={{
                fontSize: '1.1rem',
                color: isLightMode ? '#334155' : 'rgba(255,255,255,0.85)',
                lineHeight: 1.7,
                marginBottom: '36px'
              }}>
                Whether you're looking to adopt, volunteer at a nearby shelter, or register your veterinary clinic, 
                your participation directly changes animal lives today.
              </p>

              <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link to="/pets" className="btn btn-primary btn-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '14px 28px', fontSize: '1rem', fontWeight: 800 }}>
                  <Heart size={18} fill="currentColor" /> Browse Pets for Adoption
                </Link>
                <Link to="/shelters" className="btn btn-secondary btn-lg" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '14px 28px', fontSize: '1rem', fontWeight: 800, background: isLightMode ? '#ffffff' : 'rgba(15,23,42,0.8)' }}>
                  <Home size={18} /> Partner Shelters Directory
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
