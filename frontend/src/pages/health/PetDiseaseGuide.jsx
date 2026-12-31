import React, { useEffect, useState } from 'react'
import { ArrowLeft, Shield, Heart, Stethoscope, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import AOS from 'aos'
import 'aos/dist/aos.css'

const DISEASES = [
  {
    category: 'Cats',
    subtitle: 'Feline viral, urinary & dermatological conditions',
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'Feline Upper Respiratory Infection (URI)',
        urgency: 'Vet Visit',
        symptoms: 'Sneezing, runny nose, watery eyes, nasal congestion, mild fever, reduced appetite.',
        desc: 'A common, contagious viral or bacterial infection of the upper respiratory tract (cat flu), frequently caused by Feline Herpesvirus or Calicivirus.',
        prevention: 'Keep core FVRCP vaccinations up to date, reduce stress, and isolate sick cats.'
      },
      {
        name: 'Feline Parvovirus (Panleukopenia)',
        urgency: 'Emergency',
        symptoms: 'Severe vomiting, watery or bloody diarrhea, rapid dehydration, extreme lethargy, high fever.',
        desc: 'A highly contagious and potentially fatal viral disease attacking rapidly dividing cells in the gut and immune system, especially dangerous for kittens.',
        prevention: 'Vaccinate kittens starting at 6–8 weeks with booster series and sanitize litter areas regularly.'
      },
      {
        name: 'Feline Lower Urinary Tract Disease (FLUTD)',
        urgency: 'Emergency',
        symptoms: 'Straining to urinate, crying in the litter box, blood in urine, frequent small urinations, licking genitals.',
        desc: 'Inflammation, crystals, or blockage of the bladder and urethra. Urinary obstruction in male cats is a life-threatening emergency.',
        prevention: 'Provide fresh running water, wet food hydration, and clean, low-stress litter boxes.'
      },
      {
        name: 'Fungal Ringworm (Dermatophytosis)',
        urgency: 'Treatable',
        symptoms: 'Circular hairless patches, flaky or scaly skin, mild redness, broken whiskers.',
        desc: 'A contagious fungal skin infection that can spread to other pets and humans; treated effectively with veterinary antifungal medication.',
        prevention: 'Wash bedding in hot water, vacuum thoroughly, and quarantine affected pets during treatment.'
      }
    ]
  },
  {
    category: 'Dogs',
    subtitle: 'Canine viral, vector-borne & respiratory illnesses',
    image: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'Canine Parvovirus',
        urgency: 'Emergency',
        symptoms: 'Severe persistent vomiting, foul-smelling bloody diarrhea, rapid dehydration, weakness, refusal to eat.',
        desc: 'A highly resilient and contagious virus spread through contaminated soil, bowls, or paws. Immediate IV fluid therapy dramatically improves survival.',
        prevention: 'Complete the DHPP puppy vaccination series and avoid high-traffic public areas until fully vaccinated.'
      },
      {
        name: 'Canine Distemper',
        urgency: 'Emergency',
        symptoms: 'Thick eye/nose discharge, coughing, high fever, hardened paw pads, muscle twitches or seizures.',
        desc: 'A serious multisystem viral disease affecting the respiratory, gastrointestinal, and nervous systems.',
        prevention: 'Routine core DHPP vaccinations and avoiding contact with unvaccinated stray animals.'
      },
      {
        name: 'Tick Fever (Ehrlichiosis & Babesiosis)',
        urgency: 'Vet Visit',
        symptoms: 'Recurring fever, pale gums, lethargy, swollen lymph nodes, loss of appetite, nosebleeds.',
        desc: 'Tick-borne bacterial and protozoal blood infections very common in warm, humid climates; requires targeted antibiotic therapy.',
        prevention: 'Use monthly vet-approved tick/flea preventatives and inspect coat after outdoor walks.'
      },
      {
        name: 'Kennel Cough (Infectious Tracheobronchitis)',
        urgency: 'Treatable',
        symptoms: 'Dry honking cough, gagging or retching, mild nasal discharge, normal energy in mild cases.',
        desc: 'A highly contagious respiratory infection commonly spread in boarding facilities, shelters, and dog parks.',
        prevention: 'Bordetella vaccination before boarding or grooming and good indoor ventilation.'
      }
    ]
  },
  {
    category: 'Rabbits',
    subtitle: 'Lagomorph digestive, respiratory & dental care',
    image: 'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'GI Stasis (Gastrointestinal Stasis)',
        urgency: 'Emergency',
        symptoms: 'Refusing food or treats for 12+ hours, very small or absent droppings, hunched posture, loud teeth grinding.',
        desc: 'A critical, life-threatening slowdown of gut motility that causes painful gas buildup and rapid decline if untreated.',
        prevention: 'Feed unlimited fresh timothy hay (80% of diet), leafy greens, clean water, and daily exercise.'
      },
      {
        name: 'Snuffles (Pasteurellosis)',
        urgency: 'Vet Visit',
        symptoms: 'White nasal discharge, frequent sneezing, matted fur on inner front paws, watery eyes, noisy breathing.',
        desc: 'A common bacterial respiratory infection triggered by stress, poor ventilation, or ammonia buildup in enclosures.',
        prevention: 'Keep enclosures spotless, dust-free, and well-ventilated; seek rabbit-safe antibiotics promptly.'
      },
      {
        name: 'Dental Malocclusion (Overgrown Teeth)',
        urgency: 'Vet Visit',
        symptoms: 'Drooling (wet chin), dropping food, selective eating, facial swelling, weight loss.',
        desc: 'Rabbit teeth grow continuously; misalignment leads to painful molar spurs and cheek ulcers.',
        prevention: 'Provide fibrous hay and safe wooden chew toys daily, plus regular dental checks.'
      },
      {
        name: 'Ear Mites (Psoroptes cuniculi)',
        urgency: 'Treatable',
        symptoms: 'Thick brown crusts inside ears, intense scratching, frequent head shaking, ear drooping.',
        desc: 'External parasites causing painful ear canal irritation and secondary bacterial infections.',
        prevention: 'Never pull crusts off; treat with vet-prescribed selamectin or ivermectin and disinfect housing.'
      }
    ]
  },
  {
    category: 'Birds',
    subtitle: 'Avian respiratory, nutritional & plumage conditions',
    image: 'https://images.unsplash.com/photo-1552728089-57bdde30beb3?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'Psittacosis (Parrot Fever)',
        urgency: 'Emergency',
        symptoms: 'Fluffed feathers, lime-green droppings, swollen watery eyes, labored tail-bobbing breathing, lethargy.',
        desc: 'A contagious bacterial infection (Chlamydia psittaci) dangerous to pet birds and transmissible to humans.',
        prevention: 'Quarantine new birds for 30 days, maintain strict cage hygiene, and consult an avian vet immediately.'
      },
      {
        name: 'Feather Mites & Scaly Face Mites',
        urgency: 'Treatable',
        symptoms: 'Crusty buildup around beak/cere and legs, ragged feathers, constant preening or scratching.',
        desc: 'Microscopic parasites common in budgies and parrots that damage plumage and beak tissue.',
        prevention: 'Regular cage disinfection, clean perches, and avian-safe antiparasitic drops.'
      },
      {
        name: 'Egg Binding',
        urgency: 'Emergency',
        symptoms: 'Sitting on cage floor, straining, swollen vent/abdomen, fluffed appearance, labored breathing.',
        desc: 'When a female bird cannot pass an egg normally—often linked to calcium or Vitamin D3 deficiency.',
        prevention: 'Offer cuttlebone, mineral blocks, balanced pellets, and safe UVB exposure.'
      }
    ]
  },
  {
    category: 'Hamsters & Guinea Pigs',
    subtitle: 'Small rodent digestive, skin & Vitamin C health',
    image: 'https://images.unsplash.com/photo-1425082661705-1834bfd09dca?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'Wet Tail (Proliferative Ileitis)',
        urgency: 'Emergency',
        symptoms: 'Wet matted fur around tail, severe watery diarrhea, hunched back, loss of appetite, lethargy.',
        desc: 'A fast-moving bacterial intestinal infection primarily affecting young Syrian hamsters, often triggered by stress.',
        prevention: 'Minimize handling during the first week in a new home, keep cages clean, and seek immediate vet fluids/antibiotics.'
      },
      {
        name: 'Scurvy (Vitamin C Deficiency — Guinea Pigs)',
        urgency: 'Vet Visit',
        symptoms: 'Swollen joints, reluctance to move, rough coat, diarrhea, poor appetite, bleeding gums.',
        desc: 'Guinea pigs cannot synthesize their own Vitamin C and quickly develop painful joint and immune problems without daily intake.',
        prevention: 'Serve fresh bell peppers, leafy greens, and fortified guinea pig pellets every day.'
      },
      {
        name: 'Respiratory Infection (Pneumonia)',
        urgency: 'Vet Visit',
        symptoms: 'Clicking or wheezing sounds when breathing, crusty eyes/nose, hunched posture, weight loss.',
        desc: 'Small rodents have delicate lungs sensitive to drafts, dusty bedding, and cedar/pine shavings.',
        prevention: 'Use paper-based dust-free bedding, keep cages away from cold drafts, and maintain warm room temperatures.'
      }
    ]
  },
  {
    category: 'Aquarium Fish',
    subtitle: 'Freshwater & tropical aquatic parasites and water care',
    image: 'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'Ich (White Spot Disease)',
        urgency: 'Treatable',
        symptoms: 'Tiny white salt-like spots on fins and body, flashing/rubbing against tank decor, clamped fins.',
        desc: 'A common protozoan parasite (Ichthyophthirius multifiliis) triggered by sudden water temperature drops or stress.',
        prevention: 'Quarantine new fish, keep heater temperature stable, and treat promptly with aquarium ich medication.'
      },
      {
        name: 'Fin Rot',
        urgency: 'Treatable',
        symptoms: 'Frayed, ragged, or discolored fin edges, receding tail fins, white or red inflamed margins.',
        desc: 'A bacterial infection usually caused by poor water quality, ammonia spikes, or fin nipping.',
        prevention: 'Perform weekly 25% water changes, test ammonia/nitrite levels, and avoid overcrowding.'
      },
      {
        name: 'Swim Bladder Disorder',
        urgency: 'Vet Visit',
        symptoms: 'Floating upside down, sinking to the bottom, swimming tilted or struggling to stay upright.',
        desc: 'Disruption of the buoyancy organ caused by overfeeding, constipation, gulping air, or internal infection.',
        prevention: 'Feed pre-soaked sinking pellets in small portions and maintain clean, well-oxygenated water.'
      }
    ]
  },
  {
    category: 'Turtles & Reptiles',
    subtitle: 'Shell health, metabolic bone & habitat conditions',
    image: 'https://images.unsplash.com/photo-1437622368342-7a3d73a34c8f?w=800&auto=format&fit=crop&q=85',
    items: [
      {
        name: 'Shell Rot (Ulcerative Shell Disease)',
        urgency: 'Vet Visit',
        symptoms: 'Soft, pitted, or foul-smelling patches on shell, discoloration, flaking scutes, redness underneath.',
        desc: 'Bacterial or fungal infection of the shell caused by dirty water, shell injuries, or lack of a dry basking area.',
        prevention: 'Provide a completely dry basking platform with proper heat and UVB lighting, plus clean filtered water.'
      },
      {
        name: 'Metabolic Bone Disease (MBD)',
        urgency: 'Emergency',
        symptoms: 'Soft or rubbery shell/jaw, swollen limbs, tremors, difficulty walking or swimming.',
        desc: 'A serious calcium and Vitamin D3 deficiency resulting from improper diet or missing/expired UVB bulbs.',
        prevention: 'Replace UVB bulbs every 6 months and dust reptile diets with calcium + D3 supplements.'
      },
      {
        name: 'Reptile Respiratory Infection',
        urgency: 'Vet Visit',
        symptoms: 'Open-mouth breathing, bubbles from nose, wheezing, lop-sided swimming in aquatic turtles.',
        desc: 'Triggered by low tank temperatures, cold drafts, or poor humidity control.',
        prevention: 'Use a reliable thermometer/thermostat to maintain species-specific basking and water temperatures.'
      }
    ]
  }
]

const URGENCY_STYLE = {
  Emergency: { bg: 'rgba(239, 68, 68, 0.1)', color: '#dc2626', border: 'rgba(239, 68, 68, 0.25)' },
  'Vet Visit': { bg: 'rgba(255, 107, 26, 0.12)', color: '#c25e42', border: 'rgba(255, 107, 26, 0.3)' },
  Treatable: { bg: 'rgba(16, 185, 129, 0.1)', color: '#059669', border: 'rgba(16, 185, 129, 0.25)' },
}

export default function PetDiseaseGuide() {
  const [selectedCategory, setSelectedCategory] = useState('All')

  useEffect(() => {
    AOS.init({ duration: 600, once: true })
  }, [])

  const visibleCategories = selectedCategory === 'All'
    ? DISEASES
    : DISEASES.filter(d => d.category === selectedCategory)

  return (
    <div className="container page-wrapper" style={{ maxWidth: 1080 }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }} data-aos="fade-down">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
          <Link to="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={16} /> Back to Home
          </Link>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link to="/veterinarians" className="btn btn-ghost btn-sm">
              Find a Vet
            </Link>
            <Link to="/vaccination-portal" className="btn btn-primary btn-sm">
              <Stethoscope size={16} /> Vaccination Portal
            </Link>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 60, height: 60, borderRadius: '16px', background: 'rgba(255, 107, 26, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ff6b1a', flexShrink: 0 }}>
            <Heart size={28} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.9rem, 4vw, 2.5rem)', fontWeight: 900, marginBottom: 4, color: 'var(--gray-50)' }}>
              Pet Disease Guide
            </h1>
            <p style={{ color: 'var(--gray-400)', fontSize: '1.05rem', margin: 0 }}>
              Recognize early warning signs, understand prevention, and protect every companion species.
            </p>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 24 }}>
          {['All', ...DISEASES.map(d => d.category)].map(cat => {
            const active = selectedCategory === cat
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '999px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? '1px solid #ff6b1a' : '1px solid var(--border-color)',
                  background: active ? '#ff6b1a' : 'var(--gray-800)',
                  color: active ? '#fff' : 'var(--gray-200)',
                  transition: 'all 0.2s ease',
                }}
              >
                {cat === 'All' ? `All Pets (${DISEASES.length})` : cat}
              </button>
            )
          })}
        </div>
      </div>

      {visibleCategories.map((cat, idx) => (
        <section key={cat.category} style={{ marginBottom: 56 }} data-aos="fade-up" data-aos-delay={Math.min(idx * 60, 240)}>
          <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'start' }}>
            {/* Natural Real Pet Photography Card */}
            <div style={{ flex: '1 1 300px', maxWidth: 360, position: 'sticky', top: 96 }}>
              <div style={{ position: 'relative', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(20, 20, 43, 0.08)', border: '1px solid var(--border-color)' }}>
                <img
                  src={cat.image}
                  alt={cat.category}
                  loading="lazy"
                  style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }}
                />
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '24px 20px 18px', background: 'linear-gradient(to top, rgba(15, 23, 42, 0.82), rgba(15, 23, 42, 0.25) 65%, transparent)' }}>
                  <h2 style={{ color: '#fff', fontSize: '1.55rem', fontWeight: 800, margin: 0 }}>{cat.category}</h2>
                  <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: '0.82rem', margin: '4px 0 0 0' }}>{cat.subtitle}</p>
                </div>
              </div>
            </div>

            {/* Disease Cards */}
            <div style={{ flex: '2 1 520px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {cat.items.map(item => {
                const badge = URGENCY_STYLE[item.urgency] || URGENCY_STYLE['Vet Visit']
                return (
                  <div key={item.name} className="card" style={{ padding: 22, border: '1px solid var(--border-color)', borderRadius: '18px' }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'start' }}>
                      <div style={{ flexShrink: 0, width: 38, height: 38, borderRadius: '10px', background: badge.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: badge.color }}>
                        <Shield size={19} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                          <h3 style={{ fontWeight: 800, fontSize: '1.08rem', margin: 0, color: 'var(--gray-50)' }}>{item.name}</h3>
                          <span style={{
                            fontSize: '0.7rem', fontWeight: 700, padding: '3px 10px', borderRadius: '999px',
                            background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`,
                            textTransform: 'uppercase', letterSpacing: '0.04em'
                          }}>
                            {item.urgency}
                          </span>
                        </div>

                        <div style={{ marginBottom: 10 }}>
                          <span style={{ fontSize: '.72rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#dc2626', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                            <AlertCircle size={13} /> Key Symptoms
                          </span>
                          <p style={{ color: 'var(--gray-200)', fontSize: '.9rem', lineHeight: 1.55, margin: 0 }}>{item.symptoms}</p>
                        </div>

                        <p style={{ color: 'var(--gray-400)', fontSize: '.86rem', lineHeight: 1.6, margin: '0 0 10px 0' }}>{item.desc}</p>

                        <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.06)', border: '1px solid rgba(16, 185, 129, 0.16)' }}>
                          <span style={{ fontSize: '.72rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                            <CheckCircle2 size={13} /> Prevention & Care
                          </span>
                          <p style={{ color: 'var(--gray-300)', fontSize: '.84rem', lineHeight: 1.5, margin: 0 }}>{item.prevention}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      ))}

      {/* Advice Section */}
      <div className="card" style={{ padding: '36px', textAlign: 'center', background: 'rgba(255, 107, 26, 0.04)', border: '1px solid rgba(255, 107, 26, 0.15)', borderRadius: '20px' }} data-aos="zoom-in">
        <div style={{ width: 54, height: 54, borderRadius: '50%', background: '#ff6b1a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', margin: '0 auto 18px' }}>
          <Stethoscope size={26} />
        </div>
        <h2 style={{ fontSize: '1.45rem', fontWeight: 800, marginBottom: 10 }}>Unsure about your pet's health?</h2>
        <p style={{ color: 'var(--gray-400)', maxWidth: 600, margin: '0 auto 24px', lineHeight: 1.6 }}>
          This guide is for educational reference only. If your pet shows emergency or persistent symptoms, consult a licensed veterinarian promptly.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to="/veterinarians" className="btn btn-primary" style={{ padding: '12px 28px' }}>
            Consult a Veterinarian <ArrowRight size={17} />
          </Link>
          <Link to="/shelters" className="btn btn-ghost" style={{ padding: '12px 24px' }}>
            Find Veterinary Shelters
          </Link>
        </div>
      </div>
    </div>
  )
}
