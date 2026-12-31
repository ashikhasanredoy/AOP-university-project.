import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  ArrowLeft, Shield, Bell, Calendar, 
  ArrowRight, AlertCircle, CheckCircle,
  PawPrint, Stethoscope
} from 'lucide-react'
import { getMyPets, syncPetVaccinations, updatePet } from '../../api/petApi'
import useAuthStore from '../../store/authStore'
import useNotificationStore from '../../store/notificationStore'
import toast from 'react-hot-toast'
import { errorMessage } from '../../utils/helpers'
import AOS from 'aos'
import 'aos/dist/aos.css'

const VACCINE_DATA = [
  {
    id: 'dog',
    species: 'Dog',
    icon: <PawPrint size={24} />,
    images: ['/assets/vaccines/dog_1.png', '/assets/vaccines/dog_2.png', '/assets/vaccines/dog_3.png', '/assets/vaccines/dog_4.png', '/assets/vaccines/dog_5.png', '/assets/vaccines/dog_6.png', '/assets/vaccines/dog_7.png'],
    puppy: [
      { age: '6–8 weeks', vaccine: 'DHPP (Distemper, Hepatitis, Parvo, Parainfluenza)', notes: '1st dose' },
      { age: '10–12 weeks', vaccine: 'DHPP', notes: '2nd dose' },
      { age: '12–16 weeks', vaccine: 'DHPP', notes: '3rd dose' },
      { age: '12–16 weeks', vaccine: 'Rabies', notes: 'Mandatory' },
    ],
    adult: [
      { time: 'Every year', vaccine: 'DHPP booster' },
      { time: 'Every 1–3 years', vaccine: 'Rabies booster' },
      { time: 'Optional (Yearly)', vaccine: 'Kennel cough, Lyme, Leptospirosis' },
    ]
  },
  {
    id: 'cat',
    species: 'Cat',
    icon: <PawPrint size={24} />,
    images: ['/assets/vaccines/cat_1.png', '/assets/vaccines/cat_2.png', '/assets/vaccines/cat_3.png', '/assets/vaccines/cat_4.png', '/assets/vaccines/cat_5.png', '/assets/vaccines/cat_6.png'],
    puppy: [
      { age: '6–8 weeks', vaccine: 'FVRCP (Rhinotracheitis, Calicivirus, Panleukopenia)', notes: '1st dose' },
      { age: '10–12 weeks', vaccine: 'FVRCP', notes: '2nd dose' },
      { age: '12–16 weeks', vaccine: 'FVRCP', notes: '3rd dose' },
      { age: '12–16 weeks', vaccine: 'Rabies', notes: 'Mandatory' },
    ],
    adult: [
      { time: 'Every year', vaccine: 'FVRCP booster' },
      { time: 'Every 1–3 years', vaccine: 'Rabies booster' },
      { time: 'Optional', vaccine: 'FeLV (Feline Leukemia) if outdoor cat' },
    ]
  },
  {
    id: 'rabbit',
    species: 'Rabbit',
    icon: <PawPrint size={24} />,
    images: ['/assets/vaccines/rabbit_1.png', '/assets/vaccines/rabbit_2.png', '/assets/vaccines/rabbit_3.png', '/assets/vaccines/rabbit_4.png'],
    puppy: [
      { age: '5–7 weeks', vaccine: 'Myxomatosis', notes: 'Initial' },
      { age: '7–10 weeks', vaccine: 'RHD1 + RHD2', notes: 'Initial' },
    ],
    adult: [
      { time: 'Annually', vaccine: 'Booster (Myxomatosis + RHD1 + RHD2)' },
    ]
  },
  {
    id: 'bird',
    species: 'Bird',
    icon: <PawPrint size={24} />,
    images: ['/assets/vaccines/bird_1.png', '/assets/vaccines/bird_2.png', '/assets/vaccines/bird_3.png', '/assets/vaccines/bird_4.png', '/assets/vaccines/bird_5.png'],
    puppy: [
      { age: '3–4 weeks', vaccine: 'Polyomavirus', notes: 'Initial' },
      { age: '6–8 weeks', vaccine: 'Pacheco’s Disease', notes: 'Optional' },
    ],
    adult: [
      { time: 'Yearly', vaccine: 'Polyomavirus booster (for aviary birds)' },
    ]
  }
]

export default function VaccinationPortal() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications)
  const [pets, setPets] = useState([])
  const [selectedPetId, setSelectedPetId] = useState('')
  const [syncing, setSyncing] = useState(false)
  const [loadingPets, setLoadingPets] = useState(false)
  const [birthDate, setBirthDate] = useState('')

  useEffect(() => {
    AOS.init({ duration: 800, once: true })
  }, [])

  useEffect(() => {
    if (isAuthenticated) {
      setLoadingPets(true)
      getMyPets()
        .then(res => setPets(res.data?.results || res.data || []))
        .finally(() => setLoadingPets(false))
    }
  }, [isAuthenticated])

  useEffect(() => {
    const p = pets.find((x) => x.id === parseInt(selectedPetId, 10))
    if (p?.birth_date) {
      setBirthDate(String(p.birth_date).slice(0, 10))
    } else {
      setBirthDate('')
    }
  }, [selectedPetId, pets])

  const handleSync = async () => {
    if (!selectedPetId) {
      toast.error('Please select a pet to sync.')
      return
    }
    setSyncing(true)
    try {
      if (birthDate) {
        await updatePet(selectedPetId, { birth_date: birthDate })
        setPets((prev) =>
          prev.map((p) =>
            p.id === parseInt(selectedPetId, 10) ? { ...p, birth_date: birthDate } : p
          )
        )
      }
      await syncPetVaccinations(selectedPetId)
      toast.success('Vaccination roadmap synced! Check your notifications. 🐾🔔')
      fetchNotifications()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSyncing(false)
    }
  }

  const selectedPet = pets.find(p => p.id === parseInt(selectedPetId))

  const isAgeOver = (pet) => {
    if (!pet) return false
    const age = pet.age // in months
    const type = (pet.pet_type || '').toLowerCase()
    if (type === 'dog' || type === 'cat') return age > 4
    if (type === 'rabbit') return age > 3
    if (type === 'bird') return age > 2
    return false
  }

  const petIsOverAge = isAgeOver(selectedPet)

  return (
    <div className="container page-wrapper">
      {/* Header */}
      <div style={{ marginBottom: 40 }} data-aos="fade-down">
        <button onClick={() => navigate(-1)} className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 20 }}>
          <div>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: 8 }}>Vaccination <span className="text-orange">Portal</span></h1>
            <p style={{ color: 'var(--gray-400)', maxWidth: 600 }}>
              Protect your furry and feathered friends with our automated vaccination tracker. 
              Sync your pet to receive timed alerts based on professional veterinary timelines.
            </p>
          </div>
          
          {/* Tracker Portal Box */}
          <div className="card" style={{ 
            padding: 24, 
            width: '100%', 
            maxWidth: 400, 
            background: 'linear-gradient(145deg, rgba(255, 107, 26,0.1) 0%, rgba(20,20,35,0.8) 100%)',
            border: '1px solid rgba(255, 107, 26,0.2)'
          }} data-aos="zoom-in">
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={18} className="text-orange" /> Track My Pet
            </h3>
            
            {!isAuthenticated ? (
              <div style={{ textAlign: 'center', padding: '10px 0' }}>
                <p style={{ fontSize: '.85rem', color: 'var(--gray-400)', marginBottom: 12 }}>Login to sync your pets with the vaccination roadmap.</p>
                <Link to="/login" className="btn btn-primary btn-sm" style={{ width: '100%', justifyContent: 'center' }}>Login to Start</Link>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <select 
                  className="form-input" 
                  style={{ background: 'var(--gray-900)' }}
                  value={selectedPetId}
                  onChange={(e) => setSelectedPetId(e.target.value)}
                  disabled={loadingPets || syncing}
                >
                  <option value="">{loadingPets ? 'Loading pets...' : 'Select your pet...'}</option>
                  {pets.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.pet_type})</option>
                  ))}
                </select>
                {selectedPetId && (
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '.8rem', color: 'var(--gray-400)' }}>
                    Pet birth date (optional, for accurate due dates)
                    <input
                      type="date"
                      className="form-input"
                      style={{ background: 'var(--gray-900)' }}
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      disabled={syncing}
                    />
                  </label>
                )}
                <button 
                  className="btn btn-primary" 
                  style={{ width: '100%', justifyContent: 'center' }}
                  onClick={handleSync}
                  disabled={syncing || !selectedPetId}
                >
                  {syncing ? <div className="spinner-xs" /> : 'Sync Vaccination Plan'}
                </button>
                {selectedPet && !petIsOverAge && (
                  <p style={{ fontSize: '.75rem', color: 'var(--green-400)', textAlign: 'center', marginTop: 4, animation: 'popIn 0.3s ease' }}>
                    <CheckCircle size={12} style={{ display: 'inline', marginRight: 4 }} /> 
                    Roadmap will be tailored for {selectedPet.name}'s age.
                  </p>
                )}
                {selectedPet && petIsOverAge && (
                  <div style={{ 
                    marginTop: 8, 
                    padding: '8px 12px', 
                    background: 'rgba(239,68,68,0.1)', 
                    border: '1px solid rgba(239,68,68,0.2)', 
                    borderRadius: '8px',
                    fontSize: '.75rem',
                    color: '#fca5a5',
                    animation: 'popIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)'
                  }}>
                    ⚠️ <strong>{selectedPet.name}</strong> is {selectedPet.age} months old. 
                    The early vaccination age is already over. Please prioritize the <strong>Adult Schedule</strong> below!
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: Schedules */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 60 }}>
        {VACCINE_DATA.map((section, sectionIdx) => (
          <section key={section.id} id={section.id} style={{ scrollMarginTop: 100 }} data-aos="fade-up" data-aos-delay={(sectionIdx % 4) * 100}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
              <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'rgba(255, 107, 26,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--orange-400)' }}>
                {section.icon}
              </div>
              <h2 style={{ fontSize: '1.8rem', fontWeight: 800 }}>{section.species} Vaccination Schedule</h2>
            </div>

            {/* Image Gallery */}
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', 
              gap: 20, 
              marginBottom: 32 
            }}>
              {section.images.map((img, idx) => (
                <div key={idx} className="card" style={{ padding: 8, overflow: 'hidden' }}>
                  <img src={img} alt={`${section.species} Vaccine Chart ${idx+1}`} loading="lazy" style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: '8px' }} />
                </div>
              ))}
            </div>

            {/* Tables Container */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28, flexWrap: 'wrap' }}>
              {/* Early Life */}
              <div>
                <h4 style={{ marginBottom: 16, color: 'var(--orange-300)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Calendar size={16} /> Puppy/Kitten (0–16 weeks)
                </h4>
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                        <th style={{ padding: '12px 16px', fontSize: '.85rem', color: 'var(--gray-400)' }}>Age</th>
                        <th style={{ padding: '12px 16px', fontSize: '.85rem', color: 'var(--gray-400)' }}>Vaccine</th>
                        <th style={{ padding: '12px 16px', fontSize: '.85rem', color: 'var(--gray-400)' }}>Notes</th>
                      </tr>
                    </thead>
                    <tbody style={{ color: 'var(--gray-200)', fontSize: '.9rem' }}>
                      {section.puppy.map((row, i) => (
                        <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '12px 16px', fontWeight: 600 }}>{row.age}</td>
                          <td style={{ padding: '12px 16px' }}>{row.vaccine}</td>
                          <td style={{ padding: '12px 16px' }}>
                            <span className={`badge ${row.notes === 'Mandatory' ? 'badge-red' : 'badge-blue'}`} style={{ fontSize: '.7rem' }}>
                              {row.notes}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Adult Life */}
              <div>
                <h4 style={{ marginBottom: 16, color: 'var(--orange-300)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <CheckCircle size={16} /> Adult (1 year and above)
                </h4>
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                        <th style={{ padding: '12px 16px', fontSize: '.85rem', color: 'var(--gray-400)' }}>Time</th>
                        <th style={{ padding: '12px 16px', fontSize: '.85rem', color: 'var(--gray-400)' }}>Vaccine</th>
                      </tr>
                    </thead>
                    <tbody style={{ color: 'var(--gray-200)', fontSize: '.9rem' }}>
                      {section.adult.map((row, i) => (
                        <tr key={i} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                          <td style={{ padding: '12px 16px', fontWeight: 600 }}>{row.time}</td>
                          <td style={{ padding: '12px 16px' }}>{row.vaccine}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Summary Footer */}
      <div className="card" style={{ marginTop: 80, padding: 40, textAlign: 'center', background: 'rgba(255,255,255,0.02)' }} data-aos="zoom-in">
        <h2 style={{ marginBottom: 12 }}>Stay proactive, save lives.</h2>
        <p style={{ color: 'var(--gray-400)', marginBottom: 24, maxWidth: 600, margin: '0 auto 24px' }}>
          By keeping your pets current on their vaccinations, you're not just protecting your best friend—you're protecting the entire community.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          <Link to="/shelters" className="btn btn-secondary"><Stethoscope size={16} /> Find Veterinary Shelters</Link>
          <Link to="/pets" className="btn btn-primary">Adopt a Pet</Link>
        </div>
      </div>
    </div>
  )
}
