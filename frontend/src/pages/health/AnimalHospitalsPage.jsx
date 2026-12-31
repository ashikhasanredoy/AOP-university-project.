import { Building2, MapPin, Phone, Star, ArrowLeft } from 'lucide-react'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const HOSPITALS = [
  {
    name: 'AKS Animal Care Centre',
    location: 'House 24, Rd 36, Dhaka 1212',
    contact: '+880 1770-476749',
    services: 'General vet services, check-ups, grooming, diagnostics, microchipping',
    reputation: 'Highly rated (4.6 stars on Google) for caring and professional service; praised as one of the best in Dhaka. Some reports of higher fees and occasional long waits or staff issues.',
    images: [
      'https://dummyimage.com/800x600/f97316/ffffff&text=AKS+Khan+Holdings',
      'https://dummyimage.com/800x600/f97316/ffffff&text=Pet+Vaccination+Record',
      'https://dummyimage.com/800x600/f97316/ffffff&text=Oxygen+Cylinder+Room',
      'https://dummyimage.com/800x600/f97316/ffffff&text=Operating+Room'
    ]
  },
  {
    name: 'Central Veterinary Hospital',
    location: '48 Kazi Alauddin Rd, Old Dhaka-1000',
    contact: '01745-137090',
    services: 'Large, full-service, government-run hospital: routine care, emergency services, surgeries, vaccinations',
    reputation: 'Most affordable option in the country. Often very crowded, and hygiene can be a concern. Has highly qualified vets on staff.'
  },
  {
    name: 'BAU Veterinary Teaching Hospital',
    location: 'Mymensingh (part of Bangladesh Agricultural University)',
    contact: '+88 01729301016',
    services: 'Full-service hospital: preventive care, online pharmacy, specialized consultations',
    reputation: 'Open 9 AM - 5 PM, 7 days a week. Operated by university faculty, so you get care from highly qualified professors and vets.'
  },
  {
    name: 'Veterinary Specialized Hospital & Diagnostic Center',
    location: 'House-13 Road-2, Dhaka 1230 (Uttara)',
    contact: 'Information missing',
    services: 'Advanced diagnostics, surgeries, 24/7 services mentioned, general check-ups',
    reputation: 'Reviews are mixed (4.1 stars). Some praise certain doctors (e.g., Dr. Nafis), but there are serious complaints about misdiagnosis, long waits, and staff attitude.'
  },
  {
    name: 'Teaching & Training Pet Hospital and Research Center',
    location: 'Plot: 5B, Road: 114, Sector: 18, Dhaka',
    contact: '01960-136749',
    services: 'Advanced surgeries, diagnostics, general check-ups, vaccinations',
    reputation: 'Operated by the Chattogram Veterinary and Animal Sciences University (CVASU). A well-equipped, research-oriented teaching hospital.'
  },
  {
    name: 'Gulshan Pet-Animal Clinic',
    location: '4-5 DCC Super Market, Gulshan-2, Dhaka-1212',
    contact: '01715-078434',
    services: 'Routine check-ups, vaccinations, surgical procedures, emergency care for small animals, grooming',
    reputation: 'Led by Dr. Azmat Ali; known for professional, high-quality care in a clean, modern environment.'
  },
  {
    name: 'LD Veterinary Hospital',
    location: 'House 15, Sonargaon Janapath, Sector-07, Uttara, Dhaka-1230',
    contact: '01733-339597',
    services: 'Full-service with modern equipment: check-ups, grooming, diagnostics, emergency services',
    reputation: 'A newer clinic (founded 2019) that has quickly gained a reputation for its modern approach and highly skilled team.'
  },
  {
    name: 'Dr. Sagir\'s Pet Clinic',
    location: 'Lalmatia & Gulshan locations',
    contact: '01912-251312',
    services: 'Not specified',
    reputation: 'Various services across two locations.'
  }
]

export default function AnimalHospitalsPage() {
  const [selectedHospital, setSelectedHospital] = useState(null)

  useEffect(() => {
    AOS.init({ duration: 800, once: true })
  }, [])

  return (
    <div className="container page-wrapper">
      <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 24 }}>
        <ArrowLeft size={15} /> Back to Home
      </Link>
      
      <div style={{ textAlign: 'center', marginBottom: 40 }} data-aos="fade-up">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(2rem, 5vw, 3rem)', fontWeight: 800, marginBottom: 16 }}>
          🏥 Top-Rated & Notable<br />
          <span style={{ color: 'var(--orange-400)' }}>Animal Hospitals in Bangladesh</span>
        </h1>
        <p style={{ color: 'var(--gray-400)', maxWidth: 600, margin: '0 auto', lineHeight: 1.6 }}>
          To help you compare your options, the table below outlines the key details for several well-regarded facilities.
        </p>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }} data-aos="fade-up" data-aos-delay="100">
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 900 }}>
            <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <tr>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Name</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Location</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Contact Information</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Key Services / Notes</th>
                <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)' }}>Reputation / Considerations</th>
              </tr>
            </thead>
            <tbody>
              {HOSPITALS.map((h, i) => (
                <tr key={h.name} style={{ borderBottom: i !== HOSPITALS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent', transition: 'var(--transition)' }}
                  onMouseOver={e => e.currentTarget.style.background = 'rgba(216, 117, 89,0.05)'}
                  onMouseOut={e => e.currentTarget.style.background = i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent'}
                >
                  <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)' }}>
                    <div 
                      style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: h.images ? 'pointer' : 'default', transition: 'color 0.2s' }}
                      onClick={() => h.images && setSelectedHospital(h)}
                      onMouseOver={e => h.images && (e.currentTarget.style.color = 'var(--orange-400)')}
                      onMouseOut={e => h.images && (e.currentTarget.style.color = 'inherit')}
                    >
                      <Building2 size={16} style={{ color: 'var(--orange-400)', marginTop: 4, flexShrink: 0 }} />
                      <span style={{ fontWeight: 600, color: h.images ? 'var(--orange-400)' : 'var(--gray-100)', textDecoration: h.images ? 'underline' : 'none' }}>{h.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-300)', fontSize: '.9rem', borderRight: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <MapPin size={14} style={{ color: 'var(--gray-500)', marginTop: 2, flexShrink: 0 }} />
                      <span>{h.location}</span>
                    </div>
                  </td>
                  <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-300)', fontSize: '.9rem', borderRight: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <Phone size={14} style={{ color: 'var(--gray-500)', marginTop: 2, flexShrink: 0 }} />
                      <span>{h.contact}</span>
                    </div>
                  </td>
                  <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-400)', fontSize: '.85rem', lineHeight: 1.6, borderRight: '1px solid rgba(255,255,255,0.05)' }}>
                    {h.services}
                  </td>
                  <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-400)', fontSize: '.85rem', lineHeight: 1.6 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                      <Star size={14} style={{ color: 'var(--amber-400)', marginTop: 2, flexShrink: 0 }} />
                      <span>{h.reputation}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedHospital && (
        <div className="modal-overlay" onClick={() => setSelectedHospital(null)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 700 }}>
            <div className="modal-header">
              <h2 className="modal-title">{selectedHospital.name} Photos</h2>
              <button className="modal-close" onClick={() => setSelectedHospital(null)}>✕</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginTop: 16 }}>
              {selectedHospital.images.map((img, i) => (
                <img 
                  key={i} 
                  src={img} 
                  alt={`${selectedHospital.name} ${i + 1}`} 
                  style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 'var(--radius-lg)', border: '1px solid rgba(255,255,255,0.1)' }} 
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
