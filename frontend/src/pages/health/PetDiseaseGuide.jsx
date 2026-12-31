import React, { useEffect } from 'react'
import { ArrowLeft, Shield, Heart, Stethoscope, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import AOS from 'aos'
import 'aos/dist/aos.css'

const DISEASES = [
  {
    category: 'Cats',
    image: '/assets/health/cat_health.png',
    items: [
      {
        name: 'Feline Upper Respiratory Infection (URI)',
        symptoms: 'Sneezing, runny nose, watery eyes, coughing, fever.',
        desc: 'A common, contagious viral or bacterial infection of the upper respiratory tract (cat flu).'
      },
      {
        name: 'Feline Parvovirus (Panleukopenia)',
        symptoms: 'Vomiting, diarrhea, dehydration, sudden death in kittens.',
        desc: 'A highly fatal viral disease affecting the immune system; preventable by vaccination.'
      },
      {
        name: 'Fungal Ringworm',
        symptoms: 'Circular hairless patches, redness, itching.',
        desc: 'A skin fungal infection that can spread to humans; treated with antifungals.'
      }
    ]
  },
  {
    category: 'Dogs',
    image: '/assets/health/dog_health.png',
    items: [
      {
        name: 'Canine Parvovirus',
        symptoms: 'Severe vomiting, bloody diarrhea, lethargy, loss of appetite.',
        desc: 'A highly contagious and potentially fatal virus spread through contact with infected surfaces.'
      },
      {
        name: 'Canine Distemper',
        symptoms: 'Coughing, fever, seizures, nasal discharge.',
        desc: 'A serious viral disease affecting respiratory and nervous systems.'
      },
      {
        name: 'Tick Fever (Ehrlichiosis)',
        symptoms: 'Fever, loss of appetite, lethargy, bleeding tendencies (e.g., nosebleeds).',
        desc: 'A bacterial infection transmitted by ticks, common in tropical areas.'
      }
    ]
  },
  {
    category: 'Rabbits',
    image: '/assets/health/rabbit_health.png',
    items: [
      {
        name: 'Snuffles (Pasteurellosis)',
        symptoms: 'Runny nose, noisy breathing, watery eyes.',
        desc: 'A common bacterial infection similar to a cold.'
      },
      {
        name: 'GI Stasis (Gastrointestinal Stasis)',
        symptoms: 'Not eating, small or no droppings, lethargy.',
        desc: 'A life-threatening condition where the digestive system slows or stops.'
      },
      {
        name: 'Ear Mites',
        symptoms: 'Crusty ears, scratching, shaking head.',
        desc: 'External parasites causing intense itching and infection.'
      }
    ]
  },
  {
    category: 'Birds',
    image: '/assets/health/bird_health.png',
    items: [
      {
        name: 'Psittacosis (Parrot Fever)',
        symptoms: 'Swollen face, breathing issues, sudden death.',
        desc: 'A contagious infection that is dangerous for birds and potentially humans.'
      },
      {
        name: 'Feather Mites / Feather Loss',
        symptoms: 'Feather loss, constant scratching, skin damage.',
        desc: 'Tiny parasites that live on feathers and cause discomfort.'
      }
    ]
  }
]

export default function PetDiseaseGuide() {
  useEffect(() => {
    AOS.init({ duration: 800, once: true })
  }, [])

  return (
    <div className="container page-wrapper" style={{ maxWidth: 1000 }}>
      {/* Header */}
      <div style={{ marginBottom: 40 }} data-aos="fade-down">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Link to="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={16} /> Back to Home
          </Link>
          <Link to="/vaccination-portal" className="btn btn-primary btn-sm">
            <Stethoscope size={16} /> Vaccination Portal
          </Link>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: '18px', background: 'rgba(216, 117, 89,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--orange-400)' }}>
            <Heart size={32} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.5rem', fontWeight: 900, marginBottom: 4 }}>Pet Disease Guide</h1>
            <p style={{ color: 'var(--gray-400)', fontSize: '1.1rem' }}>Know the symptoms, protect your furry friends.</p>
          </div>
        </div>
      </div>

      {DISEASES.map((cat, idx) => (
        <section key={cat.category} style={{ marginBottom: 64 }} data-aos="fade-up" data-aos-delay={idx * 100}>
          <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', alignItems: 'start' }}>
            {/* Category Image */}
            <div style={{ flex: '1 1 300px' }}>
              <div style={{ position: 'relative', borderRadius: '24px', overflow: 'hidden', boxShadow: 'var(--shadow-lg)', border: '1px solid rgba(128,128,128,0.2)' }}>
                <img src={cat.image} alt={cat.category} style={{ width: '100%', aspectRatio: '16/9', objectFit: 'cover' }} />
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '24px', background: 'linear-gradient(to top, rgba(0,0,0,0.8), transparent)' }}>
                  <h2 style={{ color: '#fff', fontSize: '1.8rem', fontWeight: 800 }}>{cat.category}</h2>
                </div>
              </div>
            </div>

            {/* Disease List */}
            <div style={{ flex: '2 1 500px', display: 'flex', flexDirection: 'column', gap: 20 }}>
              {cat.items.map(item => (
                <div key={item.name} className="card" style={{ padding: 24, transition: 'var(--transition)', border: '1px solid rgba(128,128,128,0.1)' }}>
                  <div style={{ display: 'flex', gap: 16, alignItems: 'start' }}>
                    <div style={{ flexShrink: 0, width: 40, height: 40, borderRadius: '10px', background: 'rgba(239, 68, 68, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--red-400)' }}>
                      <Shield size={20} />
                    </div>
                    <div>
                      <h3 style={{ fontWeight: 800, fontSize: '1.1rem', marginBottom: 8, color: 'var(--gray-50)' }}>{item.name}</h3>
                      <div style={{ marginBottom: 12 }}>
                        <span style={{ fontSize: '.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--red-400)', fontWeight: 700, display: 'block', marginBottom: 4 }}>🆘 Key Symptoms</span>
                        <p style={{ color: 'var(--gray-300)', fontSize: '.9rem', lineHeight: 1.5 }}>{item.symptoms}</p>
                      </div>
                      <p style={{ color: 'var(--gray-500)', fontSize: '.85rem', lineHeight: 1.6 }}>{item.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ))}

      {/* Advice Section */}
      <div className="card" style={{ padding: '40px', textAlign: 'center', background: 'rgba(216, 117, 89,0.03)', border: '1px solid rgba(216, 117, 89,0.1)' }} data-aos="zoom-in">
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--orange-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', margin: '0 auto 20px' }}>
          <Stethoscope size={28} />
        </div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: 12 }}>Unsure about your pet's health?</h2>
        <p style={{ color: 'var(--gray-400)', maxWidth: 600, margin: '0 auto 28px' }}>
          This guide is for informational purposes only. If your pet shows any of these symptoms, please consult a professional veterinarian immediately.
        </p>
        <Link to="/shelters" className="btn btn-primary" style={{ padding: '12px 32px' }}>
          Find Veterinary Shelters <ArrowRight size={18} />
        </Link>
      </div>
    </div>
  )
}
