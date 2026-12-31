import { Stethoscope, MapPin, Contact, FileText, ArrowLeft, Star, HeartPulse, Building, Calendar } from 'lucide-react'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getDoctors } from '../../api/authApi'
import BookAppointmentModal from '../../components/modals/BookAppointmentModal'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'

const SPECIALISTS = [
  { name: 'Dr. Rumman Hossain Tuhin', qualifications: 'DVM (HSTU), MS in Surgery, PGT in Advanced Radiology (India). Leading figure in pet orthopedic surgery in Bangladesh with over 10,000 successful surgeries. CE Secretary of BASAVA, member of AVMA.', specialties: 'Orthopedic surgery, Ophthalmology, Advanced imaging (X-ray, USG, ECG, Echocardiography)', contact: 'Email: tuhinh45@gmail.com / Available via Vetspital' },
  { name: 'Dr. Abdur Rajjak', qualifications: 'DVM (HSTU, 2022), pursuing MS in Physiology (SAU). BVC Reg: 7603. Over 3,000 surgeries performed. IT & Research Secretary of BASAVA.', specialties: 'General & complex surgeries, Sterilization programs, Community animal health', contact: 'Email: abdurrajjakraju@gmail.com' },
  { name: 'Dr. Shishir Sarkar', qualifications: 'DVM, MS (Genetics), CT (Thailand, India). Pet Consultant & Surgeon at Companion Care Clinic.', specialties: 'Soft tissue surgery (e.g., Salivary Mucocele), Pet consultation', contact: 'Companion Care Clinic (Wireless Gate, Mohakhali, Dhaka) Call: 01742715001' }
];

const GOV_VETS = [
  { name: 'Dr. Md. Junaed Kabir', designation: 'Veterinary Surgeon', location: 'Upazila Livestock Office, South Surma, Sylhet', reg: 'Information missing' },
  { name: 'Dr. Md. Raihanul Haque Dewan', designation: 'Private Practitioner', location: 'Khulna, Chuadanga', reg: '5328 (2017)' },
  { name: 'Md. Zahid Al Hasan', designation: 'Veterinary Surgeon', location: 'Upazila Veterinary Hospital, Chatmohar, Pabna, Rajshahi', reg: '4855 (2023)' },
  { name: 'Dr. Md. Rayhan Nabi', designation: 'Upazila Livestock Officer', location: 'Belkuchi, Sirajganj, Rajshahi', reg: '3819 (2012)' },
  { name: 'Dr. Goutom Chandra Das', designation: 'ULO (Upazila Livestock Officer)', location: 'Sadar, Noakhali', reg: '1847 (2000)' },
  { name: 'Dr. Md. Fakhrul Islam', designation: 'ULO', location: 'Subornochar, Noakhali', reg: '3616 (2011)' },
  { name: 'Dr. Muhammad Zakia Hossain', designation: 'Upazila Livestock Officer', location: 'Matlab South, Chandpur, Chittagong', reg: '2871 (2023)' },
  { name: 'Dr. Prodip Kumar Mazumdar', designation: 'ULO', location: 'Rupsa, Khulna', reg: '2941 (2009)' },
  { name: 'Dr. Md Nazmul Hasan Shoun', designation: 'Veterinary Surgeon', location: 'Damurhuda, Chuadanga, Khulna', reg: '5953 (2018)' },
  { name: 'Md. Sadequr Rahman', designation: 'Veterinary Surgeon', location: 'Department of Livestock Services, Barguna, Barisal', reg: '6877 (2021)' },
];

const PRIVATE_VETS = [
  { name: 'Dr. Md. Tajul Islam', affiliation: 'Senior Executive-TS at Aftab Feeds Ltd.', location: 'Barisal', reg: '5119 (2016)' },
  { name: 'Dr. Md Sumon Babu', affiliation: 'Veterinary Surgeon, DLS', location: 'Rangpur', reg: '7508 (2021)' },
  { name: 'Dr. Tapu Raihan', affiliation: 'Deputy Manager-PRAN RFL', location: 'Uttar Khan, Dhaka', reg: '4351 (2014)' },
  { name: 'Dr. Md. Shah Alam', affiliation: 'Senior Executive, Veterinary Services, ACI AH', location: 'Dhaka', reg: '5300 (2017)' },
  { name: 'Md. Abdullah Ansari', affiliation: 'Dairy and Poultry Consultant (Private)', location: 'Nilphamari, Rangpur', reg: '3966 (2012)' },
  { name: 'Dr. Sujan Kanti', affiliation: 'Senior Veterinary Officer', location: 'Khulna', reg: '5803 (2016)' },
  { name: 'Dr. Imran Hasan', affiliation: 'Senior Specialist, ACDI/VOCA (USAID)', location: 'Tangail, Dhaka', reg: '2760 (2008)' },
  { name: 'Dr. Md. Sazzad Hossain', affiliation: 'Livestock Officer, NDP', location: 'Sirajganj, Rajshahi', reg: '4617 (2015)' },
  { name: 'Dr. Mohammed Ahasan Habib', affiliation: 'DLO, DLS', location: 'Dhaka', reg: '1630 (1999)' },
  { name: 'Dr. Mahmudul Hasan', affiliation: 'Khondokar Vet Care', location: 'Rangpur', reg: '5922 (2018)' },
  { name: 'Dr. Sujoy Kirtunia', affiliation: 'Veterinarian, Kazi Farms Ltd.', location: 'Khulna', reg: '5865 (2018)' },
  { name: 'Dr. Tanvir Ashraf Tayen', affiliation: 'Veterinary Doctor (BSc, MS continuing)', location: 'Dhaka', reg: '8078 (2022)' },
  { name: 'Dr. Anik Ahmed', affiliation: 'Veterinary Services Officer, ACI', location: 'Rajshahi', reg: '7769 (2022)' },
  { name: 'Dr. Malek Sarker', affiliation: 'Livestock Extension Officer', location: 'Faridpur, Dhaka', reg: '6237 (2019)' },
  { name: 'Dr. Md. Saidur Rahman', affiliation: 'DVM, MS Fellow in Medicine, CVASU', location: 'Chittagong', reg: '8307 (2022)' },
  { name: 'Dr. Md. Tariqul Islam', affiliation: 'Executive, VSD, Incepta Pharmaceuticals Ltd', location: 'Pabna, Rajshahi', reg: '7269 (2021)' },
  { name: 'Dr. Mir MD. Afzal Hossain', affiliation: 'Senior Veterinary Surgeon, CVASU', location: 'Dhaka', reg: '4767 (2016)' },
  { name: 'Dr. Razu Ahmed', affiliation: 'VSO, ACI Animal Genetics', location: 'Comilla, Chittagong', reg: '8061 (2019)' },
];

const NOTABLE_CLINICS = [
  { name: 'AniMedCare', location: 'Bangladesh (nationwide service)', contact: 'Call: +8801894947410, +8801894947411', notes: 'Multi-species hospital with imported medicines, modern lab equipment, and experienced vets for pets and birds' },
  { name: 'Companion Care Clinic', location: 'Wireless Gate, Mohakhali, Dhaka', contact: 'Call: 01742715001', notes: 'Run by Dr. Shishir Sarkar; performs advanced soft tissue surgeries' }
];

const GENERAL_DIRECTORY = [
  { name: '1. Dr. Md. Luthfor Rahman', info: 'Veterinary Surgeon, Central Veterinary Hospital, Dhaka', contact: '01552457085, 01731492093 | luthfor75@gmail.com', location: 'Nikunja-2, Khilkhet, Dhaka', services: 'Regular Health Check up, Vaccination, Surgical Operation, NOC, Microchip etc' },
  { name: '2. Vet Dr. Md. Mamunur Rashid', info: 'Veterinary Surgeon, DVM, MS in Theriogenology, Central Veterinary Hospital', contact: '01725-808534', location: '48, Kazi Alauddin Road, Dhaka-1000', services: 'Pet animal Treatment, Management, Vaccination, Surgical Procedure, Routine health checkup, Emergency care etc' },
  { name: '3. Dr. Arifur Rabbi', info: 'Veterinary Surgeon, DVM, MS, The Pet Vet BD', contact: '01785-636036 | veterinarybd@hotmail.com', location: 'TA 173/2 Lake view road, Godara ghat to Hatirjheel Road, Dhaka 1212', services: 'Disease Diagnosis & Treatment, Vaccination, Deworming, Health Checkup' },
  { name: '4. Vet Dr. Sagir Uddin Ahmed', info: "Veterinary Surgeon, DVM, MS, PhD. Dr. Sagir's Pet Clinic & Research Center", contact: '+8801912251312, 01752987436, 01706214759 | bdvet.com@gmail.com', location: 'House 3/2, Block D, Lalmatia Dhaka 1207', services: 'Preventative health care, diagnostic and medical care, vaccination' },
  { name: '5. Dr. Siamak Shamsi Bahar', info: 'Veterinary Surgeon', contact: '01711561155', location: 'H-56, R-9/B, Sector: 5, Uttara', services: 'Regular Health Check up, Vaccination' },
  { name: '6. Dr. Md. Azmat Al', info: 'Veterinary Practitioner, (DVM, Msc), Gulshan Pet Clinic', contact: '01912-013615, 01715-078434', location: '4-5 DCC Super Market, Gulshan-2, Dhaka-1212', services: 'Vaccination, Surgical Operation' },
  { name: '7. Dr. Kazi Mujibur Rahman', info: 'Veterinary Surgeon, Central Veterinary Hospital, Dhaka', contact: '01715016218', location: 'Kazi Allaudin Road, Gulistan, Dhaka', services: 'Regular Health Check up, Vaccination, Surgical Operation' },
  { name: '8. Dr. Mohammad Shariful Haque', info: 'Veterinary Surgeon', contact: '02-8619706', location: 'New Elephant Road, Elephant Road, Dhaka', services: 'Regular Health Check up, Vaccination, Surgical Operation, NOC, Microchip etc' },
  { name: '9. PAW Life Care', info: 'Clinic', contact: '+8801909617994', location: '1/12, Block-G, Lalmatia, Dhaka', services: 'N/A' },
  { name: '10. Vet and Pet care', info: 'Clinic', contact: '+8801909617994', location: 'House# 68/10, Europa International School Lane, Zigatola Post Office Road, Dhanmondi, Dhaka', services: 'N/A' },
  { name: '11. Dr. Chowdhury Sultana Sabrina', info: 'Veterinarian', contact: '9883486, 01912-013615', location: '23/10, Banani 2no. Road, Dhaka', services: 'N/A' },
  { name: '12. CFP (Care for Paws)', info: 'Clinic', contact: '01635817270, 01635817271, 01635817272', location: 'Gulshan Pet-Animal Clinic, 4-5 DCC Super Market, Gulshan-2, Dhaka-1212', services: 'N/A' },
  { name: '13. DR. Mir Md. Afzal Hossain', info: 'Veterinary Surgeon, DVM (CVASU), MS(Surgery)', contact: 'N/A', location: 'Branch: Dhanmondi, Dhaka', services: 'N/A' },
  { name: '14. Animal Care Bangladesh', info: 'Rescue / Clinic', contact: '01763672169, 01622444069', location: 'RobinHood The Animal Rescuer Headquarter, Road No. 9, Dhaka-1219', services: 'N/A' },
  { name: '15. Veterinary Specialized Hospital & Diagnostic Center', info: 'Hospital', contact: '01305843505', location: '428/1, Garden View Road, Mirpur-1, Dhaka-1216', services: 'N/A' },
  { name: '16. LD Veterinary Hospital', info: 'Hospital', contact: '01733339597', location: 'Gulshan Pet-Animal Clinic, 4-5 DCC Super Market, Gulshan-2, Dhaka-1212', services: 'N/A' },
  { name: '17. Gulshan Pet Clinic', info: 'Clinic', contact: '01715078434', location: '4,5, DCC Super Market, Gulshan-2, Dhaka 1212', services: 'N/A' },
  { name: '18. Online Pet Clinic Gulshan', info: 'Clinic', contact: '9883486, 01912-013615', location: 'Gulshan Pet-Animal Clinic, 4-5 DCC Super Market, Gulshan-2, Dhaka-1212', services: 'N/A' },
  { name: '19. Biswas Veterinary Clinic', info: 'Clinic', contact: '01322581020', location: 'TA – 131, 109 Gulshan Badda Link Rd, Dhaka 1212', services: 'N/A' },
  { name: '20. Companion Care Clinic', info: 'Clinic', contact: '01774398004', location: 'GP,E-124,School road,Wireless gate, Dhaka 1212', services: 'N/A' },
  { name: '21. AKS Animal Care Centre', info: 'Clinic', contact: '01770476749', location: '13/1 Road No. 12, Dhaka 1212', services: 'N/A' },
  { name: '22. Mirpur Pet Animal Clinic', info: 'Clinic', contact: '01320823299', location: 'House-04 (Ground Floor), Road-01, Mirpur 12, Dhaka', services: 'N/A' },
  { name: '23. Pet Care', info: 'Clinic', contact: '01819263621', location: 'S Paikpara Rd, Mirpur, Dhaka - 1216', services: 'N/A' },
  { name: '24. Vet Abdullah Mujahid', info: 'Veterinarian', contact: '01715728760', location: '68, Harirampur, Golartek Mosque Rd, Dhaka 1216', services: 'N/A' },
  { name: '25. Dr. Imran Pet Care Centre', info: 'Clinic', contact: '01849583864', location: 'Ga-95 Gulshan Badda Link Rd, Dhaka 1212', services: 'N/A' }
];

function formatContact(text) {
  if (!text || typeof text !== 'string') return text;
  const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/gi;
  if (!text.match(emailRegex)) return text;
  
  const parts = text.split(emailRegex);
  return parts.map((part, i) => {
    if (part.match(emailRegex)) {
      return (
        <a key={i} href={`mailto:${part}`} style={{ color: 'var(--orange-400)', textDecoration: 'underline', fontWeight: 600 }}>
          {part}
        </a>
      );
    }
    return part;
  });
}

// ── Doctor Card Shimmer Skeleton ──
function DoctorCardSkeleton() {
  return (
    <div className="doctor-card-skeleton">
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
        <div className="skeleton-box" style={{ width: 72, height: 72, borderRadius: 22, flexShrink: 0 }} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="skeleton-box" style={{ width: '70%', height: 20, borderRadius: 6 }} />
          <div style={{ display: 'flex', gap: 6 }}>
            <div className="skeleton-box" style={{ width: '45%', height: 16, borderRadius: 4 }} />
            <div className="skeleton-box" style={{ width: '35%', height: 16, borderRadius: 4 }} />
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
        <div className="skeleton-box" style={{ width: '60%', height: 15, borderRadius: 4 }} />
        <div className="skeleton-box" style={{ width: '75%', height: 15, borderRadius: 4 }} />
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 'auto' }}>
        <div className="skeleton-box" style={{ flex: 1, height: 40, borderRadius: 8 }} />
        <div className="skeleton-box" style={{ width: 42, height: 40, borderRadius: 8 }} />
      </div>
    </div>
  )
}

export default function VeterinariansPage() {
  const { user } = useAuthStore()
  const [systemDoctors, setSystemDoctors] = useState([])
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [error, setError] = useState(null)
  const [selectedDoctor, setSelectedDoctor] = useState(null)
  const [showBookingModal, setShowBookingModal] = useState(false)

  useEffect(() => {
    try {
      AOS.init({ duration: 400, once: true, offset: 40, easing: 'ease-out' })
    } catch (error) {
      console.error('AOS initialization error:', error)
    }
    fetchSystemDoctors()
  }, [])

  const fetchSystemDoctors = async () => {
    setLoadingDocs(true)
    setError(null)
    try {
      const { data } = await getDoctors({ approval_status: 'approved', page_size: 200 })
      setSystemDoctors(data.results || data || [])
    } catch (err) {
      console.error("Failed to fetch doctors:", err)
      setError(err.message || 'Failed to load doctors')
      setSystemDoctors([])
    } finally {
      setLoadingDocs(false)
    }
  }

  const handleBookClick = (doctor) => {
    if (!user) {
      toast.error("Please login to book an appointment")
      return
    }
    setSelectedDoctor(doctor)
    setShowBookingModal(true)
  }

  return (
    <div className="container page-wrapper">
      <Link to="/" className="btn btn-ghost btn-sm" style={{ marginBottom: 24 }}>
        <ArrowLeft size={15} /> Back to Home
      </Link>
      
      <div style={{ textAlign: 'center', marginBottom: 50 }} data-aos="fade-up">
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(2rem, 5vw, 3.2rem)', fontWeight: 800, marginBottom: 16 }}>
          👨‍⚕️ <span style={{ background: 'linear-gradient(135deg, #ff6b1a, #ff9436)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>Find Veterinarians</span>
        </h1>
        <p style={{ color: 'var(--gray-400)', maxWidth: 650, margin: '0 auto', lineHeight: 1.6, fontSize: '1.05rem' }}>
          Connect with highly experienced specialist surgeons, government vet surgeons, and private practitioners for your pet's healthcare needs across Bangladesh.
        </p>
      </div>

      {/* Section 0: System Registered Doctors (Dynamic) */}
      <section style={{ marginBottom: 60 }} data-aos="fade-up" data-aos-delay="40">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '2px solid var(--orange-500)' }}>
          <HeartPulse size={24} style={{ color: 'var(--orange-500)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Verified PawHub Doctors (Online Booking)</h2>
        </div>
        
        {loadingDocs ? (
          <div className="grid-3">
            {[1, 2, 3].map(n => (
              <DoctorCardSkeleton key={n} />
            ))}
          </div>
        ) : error ? (
          <div className="alert alert-error" style={{ textAlign: 'center', padding: '30px' }}>
            <p style={{ marginBottom: '12px' }}>Failed to load doctors</p>
            <button onClick={fetchSystemDoctors} className="btn btn-primary btn-sm">Try Again</button>
          </div>
        ) : systemDoctors.length > 0 ? (
          <div className="grid-3">
            {systemDoctors.map((doc, idx) => (
              <div 
                key={doc.id}
                data-aos="fade-up"
                data-aos-delay={(idx % 6) * 40}
                style={{ height: '100%' }}
              >
                <div className="doctor-card-wrapper">
                  <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                    <div style={{ position: 'relative' }}>
                      <div className="doctor-avatar-box">
                        <img 
                          src={doc.avatar || `https://ui-avatars.com/api/?name=${doc.full_name || 'Doc'}&background=f97316&color=fff`} 
                          alt={doc.full_name}
                          className="doctor-avatar-img"
                        />
                      </div>
                      <div style={{ position: 'absolute', bottom: -4, right: -4, width: 20, height: 20, borderRadius: '50%', background: '#10b981', border: '3px solid var(--card-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Online Now">
                        <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#fff', animation: 'pulse 2s infinite' }}></div>
                      </div>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: 'var(--gray-100)', letterSpacing: '-0.01em' }}>{doc.full_name}</h4>
                        <div style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', fontSize: '0.65rem', fontWeight: 900, padding: '4px 8px', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.05em', border: '1px solid rgba(59, 130, 246, 0.2)' }}>Online Booking</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--orange-400)', background: 'rgba(255, 107, 26, 0.1)', padding: '2px 8px', borderRadius: '5px' }}>{doc.specialization || 'General Practice'}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--gray-500)' }}>Reg: {doc.bvc_number}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div style={{ flex: 1, marginTop: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gray-300)', fontSize: '0.9rem', marginBottom: 6 }}>
                      <MapPin size={14} style={{ color: 'var(--gray-500)' }} /> {doc.clinic_name || 'Private Practice'}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--gray-300)', fontSize: '0.9rem' }}>
                      <Star size={14} style={{ color: 'var(--amber-400)' }} /> 
                      {doc.rating_stats?.average || '5.0'} ({doc.rating_stats?.count || 0} reviews) • {doc.years_experience || 1}+ years exp.
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                    <button 
                      className="doctor-book-btn" 
                      onClick={() => handleBookClick(doc)}
                    >
                      <Calendar size={16} /> Book Now
                    </button>
                    <Link 
                      to={`/users/${doc.user_id}`} 
                      className="doctor-profile-btn"
                      title="View Doctor Profile"
                    >
                      <ArrowLeft size={16} style={{ transform: 'rotate(180deg)' }} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="alert alert-info" style={{ textAlign: 'center', padding: '30px' }}>
            No PawHub doctors are currently available for online booking. Check the directory below for external contacts.
          </div>
        )}
      </section>

      {/* Section 1: Specialists */}
      <section style={{ marginBottom: 60 }} data-aos="fade-up" data-aos-delay="100">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Star size={24} style={{ color: 'var(--orange-400)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Specialist Surgeons & Consultants (Dhaka & Nationwide)</h2>
        </div>
        <p style={{ color: 'var(--gray-400)', marginBottom: 24 }}>These veterinarians are highly experienced, perform complex surgeries, and are affiliated with professional veterinary associations.</p>
        
        <div className="vet-directory-card">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 900 }}>
              <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <tr>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)', width: '20%' }}>Name</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)', width: '35%' }}>Qualifications & Background</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)', width: '25%' }}>Specialties</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', width: '20%' }}>Contact / Location</th>
                </tr>
              </thead>
              <tbody>
                {SPECIALISTS.map((s, i) => (
                  <tr key={s.name} className="vet-table-row" style={{ borderBottom: i !== SPECIALISTS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', fontWeight: 600, color: 'var(--orange-400)' }}>{s.name}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem', lineHeight: 1.6 }}>{s.qualifications}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem', lineHeight: 1.6 }}>{s.specialties}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-300)', fontSize: '.9rem', lineHeight: 1.6 }}>{formatContact(s.contact)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 2: Government Vets */}
      <section style={{ marginBottom: 60 }} data-aos="fade-up" data-aos-delay="150">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Building size={24} style={{ color: 'var(--blue-400)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Government Veterinary Surgeons (Upazila Level)</h2>
        </div>
        <p style={{ color: 'var(--gray-400)', marginBottom: 24 }}>These are government-registered veterinarians working in Upazila Livestock Offices and Veterinary Hospitals across different districts.</p>
        
        <div className="vet-directory-card">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 800 }}>
              <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <tr>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Name</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Designation</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Location (District/Upazila)</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)' }}>BVC Reg Year</th>
                </tr>
              </thead>
              <tbody>
                {GOV_VETS.map((v, i) => (
                  <tr key={v.name} className="vet-table-row" style={{ borderBottom: i !== GOV_VETS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', fontWeight: 600, color: 'var(--gray-100)' }}>{v.name}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-400)', fontSize: '.9rem' }}>{v.designation}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem' }}><MapPin size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--gray-500)' }} />{v.location}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-400)', fontSize: '.9rem' }}>{v.reg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 3: Private Practitioners */}
      <section style={{ marginBottom: 60 }} data-aos="fade-up" data-aos-delay="200">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <HeartPulse size={24} style={{ color: 'var(--green-400)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Private Practitioners & Corporate Veterinarians</h2>
        </div>
        <p style={{ color: 'var(--gray-400)', marginBottom: 24 }}>These veterinarians work in private practice or for major companies in Bangladesh.</p>
        
        <div className="vet-directory-card">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 800 }}>
              <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <tr>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Name</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Affiliation / Position</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Location</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)' }}>BVC Reg Year</th>
                </tr>
              </thead>
              <tbody>
                {PRIVATE_VETS.map((v, i) => (
                  <tr key={v.name} className="vet-table-row" style={{ borderBottom: i !== PRIVATE_VETS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', fontWeight: 600, color: 'var(--gray-100)' }}>{v.name}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-400)', fontSize: '.9rem' }}>{v.affiliation}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem' }}><MapPin size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--gray-500)' }} />{v.location}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-400)', fontSize: '.9rem' }}>{v.reg}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 4: Notable Clinics */}
      <section style={{ marginBottom: 60 }} data-aos="fade-up" data-aos-delay="250">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Stethoscope size={24} style={{ color: 'var(--purple-400)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Notable Veterinary Hospitals & Clinics</h2>
        </div>
        
        <div className="vet-directory-card">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 800 }}>
              <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <tr>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Hospital / Clinic Name</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Location</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Contact Info</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)' }}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {NOTABLE_CLINICS.map((c, i) => (
                  <tr key={c.name} className="vet-table-row" style={{ borderBottom: i !== NOTABLE_CLINICS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', fontWeight: 600, color: 'var(--purple-400)' }}>{c.name}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem' }}><MapPin size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--gray-500)' }} />{c.location}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem' }}>{formatContact(c.contact)}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-400)', fontSize: '.9rem', lineHeight: 1.6 }}>{c.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 5: Extended Directory */}
      <section style={{ marginBottom: 60 }} data-aos="fade-up" data-aos-delay="300">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <Contact size={24} style={{ color: 'var(--amber-400)' }} />
          <h2 style={{ fontSize: '1.6rem', fontWeight: 700 }}>Comprehensive Directory</h2>
        </div>
        
        <div className="vet-directory-card">
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 900 }}>
              <thead style={{ background: 'rgba(255,255,255,0.05)', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                <tr>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Name & Info</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Location</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)', borderRight: '1px solid rgba(255,255,255,0.05)' }}>Contact</th>
                  <th style={{ padding: '16px 24px', fontWeight: 600, color: 'var(--gray-200)' }}>Services</th>
                </tr>
              </thead>
              <tbody>
                {GENERAL_DIRECTORY.map((v, i) => (
                  <tr key={v.name} className="vet-table-row" style={{ borderBottom: i !== GENERAL_DIRECTORY.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none', background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)' }}>
                      <div style={{ fontWeight: 600, color: 'var(--amber-400)', marginBottom: 4 }}>{v.name}</div>
                      <div style={{ color: 'var(--gray-400)', fontSize: '.85rem' }}>{v.info}</div>
                    </td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem' }}><MapPin size={12} style={{ display: 'inline', marginRight: 4, color: 'var(--gray-500)' }} />{v.location}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', borderRight: '1px solid rgba(255,255,255,0.05)', color: 'var(--gray-300)', fontSize: '.9rem' }}>{formatContact(v.contact)}</td>
                    <td style={{ padding: '16px 24px', verticalAlign: 'top', color: 'var(--gray-400)', fontSize: '.85rem', lineHeight: 1.5 }}>{v.services !== 'N/A' && v.services}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {showBookingModal && (
        <BookAppointmentModal 
          doctor={selectedDoctor} 
          onClose={() => setShowBookingModal(false)} 
        />
      )}
    </div>
  )
}
