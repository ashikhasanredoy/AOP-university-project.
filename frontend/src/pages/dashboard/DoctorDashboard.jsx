import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Stethoscope, Calendar, MessageCircle, FileText, BarChart3,
  Star, ShieldCheck, Clock, Users, TrendingUp, Zap, Activity, CreditCard,
  CheckCircle2, PawPrint, Trash2
} from 'lucide-react'
import useAuthStore from '../../store/authStore'
import ManageBlogs from './doctor/ManageBlogs'
import ManagePrescriptions from './doctor/ManagePrescriptions'
import api from '../../api/axiosInstance'
import toast from 'react-hot-toast'
import { approveAppointment, rejectAppointment, completeAppointment } from '../../api/appointmentApi'
import { formatDate } from '../../utils/helpers'
import EmergencyCommandModal from '../../components/modals/EmergencyCommandModal'
import OngoingConsultsModal from '../../components/modals/OngoingConsultsModal'
import PrescriptionModal from '../../components/modals/PrescriptionModal'
import TotalPatientsModal from '../../components/modals/TotalPatientsModal'
import ConfirmModal from '../../components/ui/ConfirmModal'

const COMING_SOON_FEATURES = [
  { icon: MessageCircle, label: 'Consultation System',  desc: 'Conduct online TeleVet consultations', color: '#8b5cf6' },
  { icon: Activity,      label: 'Pet Health Records',   desc: 'Update records and add treatments',    color: '#ec4899' },
  { icon: TrendingUp,    label: 'Health Campaigns',     desc: 'Post vaccination camps & alerts',      color: '#06b6d4' },
]

const STATS = (profile, incoming = [], active = [], patientCount = 0) => [
  { icon: Users,     label: 'Total Patients',     value: patientCount || '0', color: '#3b82f6' },
  { icon: Zap,       label: 'Urgent Requests',    value: incoming.length || '0', color: '#ef4444', sub: incoming[0]?.message || 'No new requests' },
  { icon: MessageCircle, label: 'Ongoing Consults', value: active.length || '0', color: '#8b5cf6' },
  { icon: Star,      label: 'Avg. Rating',        value: profile?.rating_stats?.average || '0.0', color: '#f59e0b' },
]

export default function DoctorDashboard() {
  const { user } = useAuthStore()
  const [activeTab, setActiveTab] = useState('overview')
  const [statusLoading, setStatusLoading] = useState(false)
  const [emergencyOpen, setEmergencyOpen] = useState(false)
  const [ongoingOpen, setOngoingOpen] = useState(false)
  const [prescriptionOpen, setPrescriptionOpen] = useState(false)
  const [patientsOpen, setPatientsOpen] = useState(false)
  const [apptForPrescription, setApptForPrescription] = useState(null)
  const [incomingEmergencies, setIncomingEmergencies] = useState([])
  const [ongoingConsults, setOngoingConsults] = useState([])
  const [appointments, setAppointments] = useState([])
  const [dateSchedules, setDateSchedules] = useState([])
  const [uniquePatientCount, setUniquePatientCount] = useState(0)
  const [saving, setSaving] = useState(false)
  const [savingDateSchedule, setSavingDateSchedule] = useState(false)
  const [newDateSchedule, setNewDateSchedule] = useState({ date: '', max_slots: 25 })
  const [confirmState, setConfirmState] = useState({ isOpen: false })
  const [profileForm, setProfileForm] = useState({
    specialization: user?.doctor_profile?.specialization || 'general',
    years_experience: user?.doctor_profile?.years_experience || '',
    emergency_fee: user?.doctor_profile?.emergency_fee || '',
    clinic_name: user?.doctor_profile?.clinic_name || '',
    clinic_address: user?.doctor_profile?.clinic_address || '',
  })
  const [availability, setAvailability] = useState({
    start_time: '09:00',
    end_time: '17:00',
    slot_duration: 30,
    days: [1, 2, 3, 4, 5] // Mon-Fri
  })
  const [managedSlots, setManagedSlots] = useState([])
  const [loadingAvail, setLoadingAvail] = useState(false)

  const handleToggleStatus = async () => {
    setStatusLoading(true)
    try {
      const { data } = await api.post('/api/auth/toggle-status/')
      // Update local store
      const updatedUser = { ...user, is_available: data.is_available }
      useAuthStore.getState().setUser(updatedUser)
      
      toast.success(data.detail, {
        icon: (
          <div style={{
            width: 14, height: 14, borderRadius: '50%',
            background: data.is_available ? '#10b981' : '#111827',
            boxShadow: data.is_available ? '0 0 10px #10b981' : 'inset 0 2px 4px rgba(0,0,0,0.5)',
            border: data.is_available ? '1px solid #34d399' : '1px solid #374151'
          }} />
        ),
        style: { 
          borderRadius: '12px', 
          background: '#1e293b', 
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.08)',
          fontWeight: 600,
          padding: '12px 20px'
        }
      })
    } catch (err) {
      toast.error('Failed to update availability status.')
    } finally {
      setStatusLoading(false)
    }
  }

  // Auto-Restore Guard: If doctor refreshed, the WebSocket might have reset is_online to false.
  // We check our sessionStorage "intent" and restore it automatically.
  // Persistent availability state management
  useEffect(() => {
    if (user?.role === 'doctor') {
      // No more need for sessionStorage intent hacks! 
      // The backend 'is_available' field is the single source of truth.
    }
  }, [user?.is_available, user?.role])
  
  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { data } = await api.patch('/api/vet/profile/', profileForm)
      // Sync local store
      const updatedUser = { ...user, doctor_profile: data }
      useAuthStore.getState().setUser(updatedUser)
      toast.success('Professional profile updated successfully!')
    } catch (err) {
      toast.error('Failed to update profile settings.')
    } finally {
      setSaving(false)
    }
  }

  const handleApprove = async (id) => {
    try {
      await approveAppointment(id)
      setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: 'confirmed', status_display: 'Scheduled' } : a))
      toast.success("Appointment confirmed!")
    } catch (err) { toast.error("Action failed") }
  }

  const handleReject = async (id) => {
    setConfirmState({
      isOpen: true,
      title: 'Reject Appointment',
      message: 'Are you sure you want to reject this appointment request? This will notify the pet owner.',
      onConfirm: async () => {
        try {
          await rejectAppointment(id)
          setAppointments(prev => prev.map(a => a.id === id ? { ...a, status: 'rejected', status_display: 'Rejected' } : a))
          toast.success("Appointment rejected")
          setConfirmState({ isOpen: false })
        } catch (err) { toast.error("Action failed") }
      }
    })
  }

  const handleCompleteAppt = async (appt) => {
    try {
      await completeAppointment(appt.id)
      setAppointments(prev => prev.map(a => a.id === appt.id ? { ...a, status: 'completed', status_display: 'Completed' } : a))
      
      // Open Prescription Modal with appointment context
      setApptForPrescription({
        owner_id: appt.pet_owner,
        owner_name: appt.owner_name,
        pet_name: appt.pet_name,
        diagnosis: appt.symptoms || ''
      })
      setPrescriptionOpen(true)
      toast.success("Appointment completed! Now writing prescription.")
    } catch (err) { toast.error("Failed to complete appointment") }
  }

  const fetchEmergenciesCount = async () => {
    try {
      // 1. Fetch Incoming
      const { data: incoming } = await api.get('/api/vet/emergencies/my_emergencies/')
      setIncomingEmergencies(incoming || [])

      // 2. Fetch Ongoing
      const { data: ongoing } = await api.get('/api/vet/emergencies/active_consultations/')
      setOngoingConsults(ongoing || [])

      // 2.5 Fetch Appointments
      try {
        const { data: appts } = await api.get('/api/appointments/bookings/')
        let data = appts.results || appts || []
        if (!Array.isArray(data)) data = []
        setAppointments(data)
      } catch (e) { console.warn("Appointment fetch failed") }

      // 3. Fetch Unique Patients
      try {
        const { data: pData } = await api.get('/api/vet/patients/')
        setUniquePatientCount(pData.unique_patient_count || 0)
      } catch (e) { console.warn("Patient count sync failed") }

      // 4. Sync Profile (for real-time rating updates)
      const { data: profileData } = await api.get('/api/auth/profile/')
      const updatedUser = { ...user, ...profileData }
      if (JSON.stringify(user) !== JSON.stringify(updatedUser)) {
        useAuthStore.getState().setUser(updatedUser)
      }
    } catch (err) {
      console.error("Failed to sync dashboard data")
    }
  }

  const fetchAvailability = async () => {
    try {
      const { data } = await api.get('/api/appointments/availability/')
      if (data.length > 0) {
        // Just take the first one for the simple version
        const a = data[0]
        setAvailability({
          id: a.id,
          start_time: a.start_time.substring(0, 5),
          end_time: a.end_time.substring(0, 5),
          slot_duration: a.slot_duration,
          days: data.map(avail => avail.day_of_week)
        })
      }
    } catch (e) { console.warn("Avail fetch failed") }
  }

  const fetchDateSchedules = async () => {
    try {
      const { data } = await api.get('/api/appointments/date-schedules/')
      setDateSchedules(data.results || data || [])
    } catch (e) { console.warn("Date schedule fetch failed") }
  }

  const fetchManagedSlots = async () => {
    try {
      const { data } = await api.get('/api/vet/slots/')
      setManagedSlots(data.results || data || [])
    } catch (e) { console.warn("Managed slots fetch failed") }
  }

  useEffect(() => {
    fetchAvailability()
    fetchDateSchedules()
    fetchManagedSlots()
    if (!user?.doctor_profile?.bvc_number) {
      api.get('/api/vet/profile/').then(({ data }) => {
        if (data && data.bvc_number) {
          useAuthStore.getState().setUser({ ...user, doctor_profile: data })
        }
      }).catch(() => {})
    }
  }, [])

  const handleAddDateSchedule = async (e) => {
    e.preventDefault()
    if (!newDateSchedule.date) return toast.error("Please select a date")
    setSavingDateSchedule(true)
    try {
      const { data } = await api.post('/api/appointments/date-schedules/', newDateSchedule)
      setDateSchedules(prev => [data, ...prev])
      setNewDateSchedule({ date: '', max_slots: 25 })
      toast.success("Daily limit set!")
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to set daily limit")
    } finally {
      setSavingDateSchedule(false)
    }
  }

  const handleUpdateAvailability = async () => {
    setLoadingAvail(true)
    try {
      const payload = {
        days: availability.days,
        start_time: availability.start_time,
        end_time: availability.end_time,
        slot_duration: availability.slot_duration,
        capacity: 1 // Default or could be mapped if UI allowed it
      }
      await api.post('/api/appointments/availability/bulk_setup/', payload)
      toast.success("Schedule updated successfully!")
    } catch (err) {
      toast.error("Failed to update schedule")
    } finally {
      setLoadingAvail(false)
    }
  }

  const handleDeleteDateSchedule = async (id) => {
    setConfirmState({
      isOpen: true,
      title: 'Remove Capacity Limit',
      message: 'Are you sure you want to remove the patient limit for this date? The default capacity will be restored.',
      onConfirm: async () => {
        try {
          await api.delete(`/api/appointments/date-schedules/${id}/`)
          setDateSchedules(prev => prev.filter(s => s.id !== id))
          toast.success("Limit removed")
          setConfirmState({ isOpen: false })
        } catch (err) { toast.error("Failed to remove limit") }
      }
    })
  }

  useEffect(() => {
    fetchEmergenciesCount()
    const interval = setInterval(fetchEmergenciesCount, 30000)
    return () => clearInterval(interval)
  }, [])

  // Global trigger for Prescription Modal from other components
  useEffect(() => {
    const handleOpenPx = (e) => {
      setPrescriptionOpen(true)
    }
    window.addEventListener('open-prescription-modal', handleOpenPx)
    return () => window.removeEventListener('open-prescription-modal', handleOpenPx)
  }, [])

  const fullName = user ? [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username : 'Doctor'

  return (
    <div className="page-wrapper">
      {/* ── Hero Banner ── */}
      <div style={{
        background: 'transparent',
        padding: '28px 0 8px',
      }}>
        <div className="container">
          <div style={{ 
            background: 'var(--gray-800)',
            borderRadius: '20px',
            border: '1px solid var(--border-color)',
            padding: '28px 32px',
            display: 'flex', 
            alignItems: 'center', 
            gap: 28, 
            flexWrap: 'wrap',
            boxShadow: '0 4px 20px rgba(20, 20, 43, 0.04)'
          }}>
            
            {/* Presence Indicator */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div style={{
                width: 72, height: 72, borderRadius: '18px',
                background: '#ff6b1a',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Stethoscope size={32} color="#fff" strokeWidth={2} />
              </div>
              <div style={{
                position: 'absolute', bottom: -3, right: -3, width: 20, height: 20,
                borderRadius: '50%', border: '3px solid var(--gray-800)',
                background: user?.is_available ? '#10b981' : '#94a3b8',
              }} />
            </div>

            <div style={{ flex: 1, minWidth: 250 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                <h1 style={{ 
                  fontFamily: 'var(--font-display)', fontSize: 'clamp(1.45rem, 3.5vw, 2rem)', 
                  fontWeight: 800, margin: 0, letterSpacing: '-0.025em', color: 'var(--gray-50)' 
                }}>
                  Welcome, Dr. {fullName}
                </h1>
                <span style={{
                  background: 'rgba(255, 107, 26, 0.12)', border: '1px solid rgba(255, 107, 26, 0.25)',
                  borderRadius: '999px', padding: '4px 12px',
                  fontSize: '0.68rem', fontWeight: 700, color: '#ff6b1a', letterSpacing: '0.08em'
                }}>
                  VETERINARY SPECIALIST
                </span>
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <button 
                  onClick={handleToggleStatus}
                  disabled={statusLoading}
                  style={{ 
                    borderRadius: '999px', padding: '7px 18px', fontSize: '0.78rem',
                    fontWeight: 700, border: '1px solid', display: 'inline-flex', alignItems: 'center', gap: 8,
                    background: user?.is_available ? 'rgba(16, 185, 129, 0.12)' : 'var(--gray-900)',
                    borderColor: user?.is_available ? 'rgba(16, 185, 129, 0.35)' : 'var(--border-color)',
                    color: user?.is_available ? '#059669' : 'var(--gray-300)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: user?.is_available ? '#10b981' : '#94a3b8' }} />
                  {statusLoading ? 'Updating...' : (user?.is_available ? 'ACTIVE NOW' : 'GO ONLINE')}
                </button>
                <p style={{ color: 'var(--gray-400)', fontSize: '0.85rem', margin: 0, fontWeight: 500 }}>
                  {user?.is_available 
                    ? 'Available for emergency consults.' 
                    : 'Emergency portal disabled.'
                  }
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end', minWidth: 165 }}>
              <div style={{
                background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)',
                borderRadius: '10px', padding: '8px 14px',
                display: 'inline-flex', alignItems: 'center', gap: 7
              }}>
                <ShieldCheck size={16} color="#059669" />
                <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700 }}>ID Verified</span>
              </div>
              <div style={{
                background: 'var(--gray-900)', borderRadius: '8px', padding: '5px 12px',
                fontSize: '0.72rem', color: 'var(--gray-400)', fontWeight: 600, border: '1px solid var(--border-color)'
              }}>
                BVC ID: {user?.doctor_profile?.bvc_number || 'N/A'}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container" style={{ paddingTop: 32 }}>
        {/* ── Tabs ── */}
        <div className="tabs">
          {['overview', 'appointments', 'blogs', 'profile'].map(t => (
            <button key={t} className={`tab-btn ${activeTab === t ? 'active' : ''}`}
              onClick={() => setActiveTab(t)}
              style={{ color: activeTab === t ? 'var(--orange-400)' : undefined, borderBottomColor: activeTab === t ? 'var(--orange-400)' : undefined }}>
              {t === 'overview' ? '📊 Overview' : t === 'appointments' ? '📅 Appointments' : t === 'blogs' ? '📝 My Blogs' : '👤 My Profile'}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <>
            {/* ── Stat Cards ── */}
            <div className="grid-4" style={{ marginBottom: 40, gap: 24 }}>
              {STATS(user?.doctor_profile, incomingEmergencies, ongoingConsults, uniquePatientCount).map(({ icon: Icon, label, value, color, sub }) => (
                <div 
                  key={label} 
                  onClick={() => {
                    if (label === 'Avg. Rating') {
                      setActiveTab('reviews')
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    } else if (label === 'Urgent Requests') {
                      setEmergencyOpen(true)
                    } else if (label === 'Ongoing Consults') {
                      setOngoingOpen(true)
                    } else if (label === 'Digital Prescription' || label === 'Prescriptions') {
                      setActiveTab('prescriptions')
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    } else if (label === 'Total Patients') {
                      setPatientsOpen(true)
                    }
                  }}
                  style={{
                    background: 'var(--card-bg)', 
                    border: '1px solid var(--border-color)',
                    borderRadius: '20px', 
                    padding: '30px 24px',
                    transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)', 
                    position: 'relative', 
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    cursor: (label === 'Avg. Rating' || label === 'Urgent Requests' || label === 'Ongoing Consults' || label === 'Total Patients') ? 'pointer' : 'default',
                    boxShadow: (label === 'Avg. Rating' || label === 'Urgent Requests' || label === 'Ongoing Consults' || label === 'Total Patients') ? '0 10px 30px rgba(0,0,0,0.1)' : 'none'
                  }}
                  onMouseOver={e => {
                    if (label === 'Avg. Rating' || label === 'Urgent Requests' || label === 'Ongoing Consults' || label === 'Total Patients') e.currentTarget.style.borderColor = 'var(--orange-400)'
                  }}
                  onMouseOut={e => {
                    if (label === 'Avg. Rating' || label === 'Urgent Requests' || label === 'Ongoing Consults' || label === 'Total Patients') e.currentTarget.style.borderColor = 'var(--border-color)'
                  }}
                >
                  <div style={{
                    position: 'absolute', top: -30, right: -30, width: 100, height: 100,
                    borderRadius: '50%', background: color, opacity: 0.05
                  }} />
                  <div style={{ 
                    width: 48, height: 48, borderRadius: '14px', 
                    background: `${color}15`, 
                    display: 'flex', alignItems: 'center', justifyContent: 'center', 
                    marginBottom: 16,
                    boxShadow: `0 8px 16px ${color}10`
                  }}>
                    <Icon size={24} color={color} />
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 900, marginBottom: 4 }}>
                    {value === '—' ? <span style={{ opacity: 0.3 }}>—</span> : value}
                  </div>
                  <div style={{ color: 'var(--gray-400)', fontSize: '0.85rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
                  <div style={{ 
                    fontSize: '0.65rem', color: 'var(--gray-500)', marginTop: 10, padding: '4px 10px', 
                    background: 'rgba(255,255,255,0.03)', borderRadius: '6px',
                    width: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'
                  }}>
                    {label === 'Urgent Requests' && incomingEmergencies.length > 0 ? `Latest: "${sub}"` : 'Auto-syncing data'}
                  </div>
                </div>
              ))}
            </div>

            {/* ── Feature Modules ── */}
            <div style={{ marginBottom: 28 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, color: 'var(--gray-100)', marginBottom: 6 }}>
                🚀 Your Medical Toolkit
              </h2>
              <p style={{ color: 'var(--gray-500)', fontSize: '.85rem', marginBottom: 20 }}>
                The following features are being built specifically for verified veterinary doctors.
              </p>
              <div className="grid-3">
                {/* 🚨 Active Emergency Module */}
                <div 
                  onClick={() => setEmergencyOpen(true)}
                  style={{
                    background: 'var(--gray-800)', border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-lg)', padding: '24px 20px',
                    position: 'relative', overflow: 'hidden', cursor: 'pointer',
                    transition: 'var(--transition)', boxShadow: '0 4px 15px rgba(239, 68, 68, 0.1)'
                  }}
                  onMouseOver={e => e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.5)'}
                  onMouseOut={e => e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.2)'}
                >
                  <div style={{
                    position: 'absolute', top: 12, right: 12,
                    background: 'rgba(239, 68, 68, 0.1)', borderRadius: 'var(--radius-full)',
                    padding: '3px 10px', fontSize: '.6rem', fontWeight: 800,
                    color: '#f87171', letterSpacing: '.06em', display: 'flex', alignItems: 'center', gap: 5
                  }}>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#ef4444', animation: 'pulse 1.2s infinite' }} />
                    LIVE SYSTEM
                  </div>
                  <div style={{
                    width: 44, height: 44, borderRadius: 'var(--radius-md)',
                    background: 'rgba(239, 68, 68, 0.15)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', marginBottom: 14
                  }}>
                    <Zap size={22} color="#ef4444" />
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '.95rem', color: 'var(--gray-100)', marginBottom: 6 }}>Emergency</div>
                  <div style={{ fontSize: '.8rem', color: 'var(--gray-400)' }}>Handle incoming medical cases and view patient evidence.</div>
                </div>

                {/* 💰 Fee Management Module */}
                <div 
                  onClick={() => setActiveTab('profile')}
                  style={{
                    background: 'var(--card-bg)', border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-lg)', padding: '24px 20px',
                    position: 'relative', overflow: 'hidden', cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                  onMouseOver={e => e.currentTarget.style.borderColor = 'var(--orange-400)'}
                  onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                >
                  <div style={{
                    position: 'absolute', top: 12, right: 12,
                    background: 'rgba(255, 107, 26, 0.1)', borderRadius: 'var(--radius-full)',
                    padding: '3px 10px', fontSize: '.6rem', fontWeight: 800,
                    color: 'var(--orange-500)', letterSpacing: '.06em'
                  }}>
                    ACTIVE SETTINGS
                  </div>
                  <div style={{
                    width: 44, height: 44, borderRadius: 'var(--radius-md)',
                    background: 'rgba(255, 107, 26, 0.1)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', marginBottom: 14
                  }}>
                    <CreditCard size={22} color="var(--orange-500)" />
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '.95rem', color: 'var(--gray-100)', marginBottom: 6 }}>Professional Fees</div>
                  <div style={{ fontSize: '.8rem', color: 'var(--gray-400)' }}>
                    Current Emergency Charge: <span style={{ color: 'var(--green-400)', fontWeight: 700 }}>
                      {user?.doctor_profile?.emergency_fee ? `৳${user.doctor_profile.emergency_fee}` : 'Free'}
                    </span>
                  </div>
                </div>

                {/* 📄 Digital Prescription Module */}
                <div 
                  onClick={() => setActiveTab('prescriptions')}
                  style={{
                    background: 'var(--card-bg)', border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-lg)', padding: '24px 20px',
                    position: 'relative', overflow: 'hidden', cursor: 'pointer',
                    transition: 'var(--transition)'
                  }}
                  onMouseOver={e => e.currentTarget.style.borderColor = '#10b981'}
                  onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
                >
                  <div style={{
                    position: 'absolute', top: 12, right: 12,
                    background: 'rgba(16, 185, 129, 0.1)', borderRadius: 'var(--radius-full)',
                    padding: '3px 10px', fontSize: '.6rem', fontWeight: 800,
                    color: '#10b981', letterSpacing: '.06em'
                  }}>
                    READY TO ISSUE
                  </div>
                  <div style={{
                    width: 44, height: 44, borderRadius: 'var(--radius-md)',
                    background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center',
                    justifyContent: 'center', marginBottom: 14
                  }}>
                    <FileText size={22} color="#10b981" />
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '.95rem', color: 'var(--gray-100)', marginBottom: 6 }}>Digital Prescription</div>
                  <div style={{ fontSize: '.8rem', color: 'var(--gray-400)' }}>Generate professional PDF prescriptions for your patients.</div>
                </div>

                {COMING_SOON_FEATURES.map(({ icon: Icon, label, desc, color }) => (
                  <div key={label} style={{
                    background: 'var(--gray-800)', border: '1px solid rgba(255,255,255,.06)',
                    borderRadius: 'var(--radius-lg)', padding: '24px 20px',
                    position: 'relative', overflow: 'hidden',
                    opacity: .75, cursor: 'not-allowed',
                  }}>
                    <div style={{
                      position: 'absolute', top: 12, right: 12,
                      background: 'rgba(255,255,255,.06)', borderRadius: 'var(--radius-full)',
                      padding: '3px 10px', fontSize: '.6rem', fontWeight: 700,
                      color: 'var(--gray-500)', letterSpacing: '.06em'
                    }}>COMING SOON</div>
                    <div style={{
                      width: 44, height: 44, borderRadius: 'var(--radius-md)',
                      background: `${color}18`, display: 'flex', alignItems: 'center',
                      justifyContent: 'center', marginBottom: 14
                    }}>
                      <Icon size={22} color={color} />
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '.95rem', color: 'var(--gray-200)', marginBottom: 6 }}>{label}</div>
                    <div style={{ fontSize: '.8rem', color: 'var(--gray-500)' }}>{desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'reviews' && (
          <div style={{ marginBottom: 40 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <div>
                <button 
                  onClick={() => setActiveTab('overview')}
                  style={{ 
                    background: 'none', border: 'none', color: 'var(--orange-400)', 
                    display: 'flex', alignItems: 'center', gap: 6, fontSize: '.85rem', 
                    fontWeight: 700, cursor: 'pointer', marginBottom: 12, padding: 0
                  }}
                >
                  ← Back to Overview
                </button>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', fontWeight: 900, color: 'var(--gray-100)', margin: 0 }}>
                  ⭐ Patient Feedback & Ratings
                </h2>
                <p style={{ color: 'var(--gray-500)', fontSize: '.9rem', marginTop: 4 }}>
                  Detailed reviews and ratings from your TeleVet patients.
                </p>
              </div>
              <div style={{ textAlign: 'right', background: 'var(--card-bg)', padding: '16px 24px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#ff9436', lineHeight: 1 }}>
                  {user?.doctor_profile?.rating_stats?.average || '0.0'}
                </div>
                <div style={{ fontSize: '.6rem', color: 'var(--gray-500)', fontWeight: 800, textTransform: 'uppercase', marginTop: 4, letterSpacing: '.05em' }}>
                  OVERALL RATING
                </div>
              </div>
            </div>
            <div className="card" style={{ padding: 32, background: 'var(--gray-850)', border: '1px solid var(--border-color)' }}>
              <ReviewsList targetUserId={user?.id} />
            </div>
          </div>
        )}

        {activeTab === 'appointments' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
            {/* New Managed Slots System */}
            <div className="card" style={{ padding: 32, background: 'rgba(59, 130, 246, 0.05)', border: '1.5px solid rgba(59, 130, 246, 0.2)', borderRadius: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(59, 130, 246, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6' }}>
                      <Clock size={20} />
                    </div>
                    <div>
                      <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Admin Managed Slots</h2>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--gray-500)' }}>Counselling time windows generated by administrator</p>
                    </div>
                  </div>
                </div>

                {managedSlots.length === 0 ? (
                  <div style={{ padding: '40px', textAlign: 'center', border: '1px dashed rgba(59, 130, 246, 0.2)', background: 'transparent', borderRadius: '16px' }}>
                    <p style={{ color: 'var(--gray-500)' }}>No managed slots assigned to you yet.</p>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
                    {managedSlots.map(slot => (
                      <div key={slot.id} style={{ 
                        padding: '16px', 
                        background: 'var(--card-bg)', 
                        borderRadius: '16px', 
                        border: '1.5px solid var(--border-color)',
                        position: 'relative',
                        borderLeft: `4px solid ${slot.status === 'blocked' ? '#64748b' : '#3b82f6'}`
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--gray-400)', textTransform: 'uppercase' }}>
                            {formatDate(slot.date)}
                          </span>
                          <span style={{ 
                            fontSize: '0.65rem', 
                            fontWeight: 800, 
                            padding: '2px 8px', 
                            borderRadius: '6px',
                            background: slot.status === 'blocked' ? 'rgba(100, 116, 139, 0.1)' : 'rgba(59, 130, 246, 0.1)',
                            color: slot.status === 'blocked' ? '#64748b' : '#3b82f6'
                          }}>
                            {slot.status.toUpperCase()}
                          </span>
                        </div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 900, color: 'var(--gray-100)', marginBottom: 4 }}>
                          {slot.start_time} - {slot.end_time}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', color: 'var(--gray-400)' }}>
                          <Users size={14} />
                          <span>{slot.current_patients} / {slot.max_patients} Patients</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </div>

            {/* 0. Schedule Management (Date-based limits) */}
            <div className="card" style={{ padding: 32, background: 'rgba(255, 107, 26, 0.02)', border: '1px solid var(--orange-500)', opacity: 0.9 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(255, 107, 26,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--orange-500)' }}>
                    <Activity size={20} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Daily Patient Capacity (Overrides)</h2>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--gray-500)' }}>Set specific appointment limits for certain dates</p>
                  </div>
                </div>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                <form onSubmit={handleAddDateSchedule} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 16, alignItems: 'end', background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '16px', border: '1px solid var(--border-color)' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Select Date</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      min={new Date().toISOString().split('T')[0]}
                      value={newDateSchedule.date}
                      onChange={e => setNewDateSchedule({...newDateSchedule, date: e.target.value})}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Max Patients</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      placeholder="e.g. 25"
                      value={newDateSchedule.max_slots}
                      onChange={e => setNewDateSchedule({...newDateSchedule, max_slots: e.target.value})}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={savingDateSchedule} style={{ height: '42px' }}>
                    {savingDateSchedule ? '...' : 'Set Limit'}
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <h3 style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Active Date Limits</h3>
                  {dateSchedules.length === 0 ? (
                    <div style={{ padding: '20px', textAlign: 'center', color: 'var(--gray-500)', fontSize: '0.85rem', background: 'rgba(255,255,255,0.01)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
                      No specific date limits set. All dates will use standard availability.
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                      {dateSchedules.map(item => (
                        <div key={item.id} style={{ padding: '12px 16px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--gray-200)' }}>{item.date}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--orange-400)', fontWeight: 600 }}>Limit: {item.max_slots} patients</div>
                          </div>
                          <button 
                            onClick={() => handleDeleteDateSchedule(item.id)}
                            style={{ background: 'none', border: 'none', color: 'var(--gray-500)', cursor: 'pointer', padding: 4 }}
                            onMouseOver={e => e.currentTarget.style.color = '#ef4444'}
                            onMouseOut={e => e.currentTarget.style.color = 'var(--gray-500)'}
                          >
                            <Trash2 size={14} /> 
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 1. Pending Requests */}
            <section>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(255, 107, 26,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--orange-500)' }}>
                  <Zap size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>New Appointment Requests</h2>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--gray-500)' }}>Respond to new patient inquiries</p>
                </div>
              </div>

              {(!Array.isArray(appointments) || appointments.filter(a => a.status === 'pending').length === 0) ? (
                <div className="card" style={{ padding: '40px', textAlign: 'center', border: '1px dashed var(--border-color)', background: 'transparent' }}>
                  <p style={{ color: 'var(--gray-500)' }}>No pending requests at the moment.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {Array.isArray(appointments) && appointments.filter(a => a.status === 'pending').map(appt => (
                    <div key={appt.id} className="card" style={{ padding: '20px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid var(--orange-500)' }}>
                      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                        <img 
                          src={`https://ui-avatars.com/api/?name=${appt.owner_name}&background=1e293b&color=fff`} 
                          style={{ width: 50, height: 50, borderRadius: '12px' }} 
                        />
                        <div>
                          <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>{appt.owner_name}</h4>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 4 }}>
                            <span className="badge badge-gray" style={{ fontSize: '0.7rem' }}><PawPrint size={10} /> {appt.pet_name}</span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Calendar size={12} /> {formatDate(appt.appointment_date)}
                            </span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--gray-400)', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={12} /> {appt.time_slot}
                            </span>
                          </div>
                          <p style={{ margin: '8px 0 0 0', fontSize: '0.85rem', color: 'var(--gray-500)', fontStyle: 'italic' }}>
                            Symptoms: "{appt.symptoms}"
                          </p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 10 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => handleApprove(appt.id)}>Approve</button>
                        <button className="btn btn-ghost btn-sm" style={{ color: 'var(--red-400)' }} onClick={() => handleReject(appt.id)}>Reject</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2. Confirmed Schedule */}
            <section style={{ marginBottom: 60 }}>
               <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
                <div style={{ width: 40, height: 40, borderRadius: '10px', background: 'rgba(16,185,129,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
                  <Calendar size={20} />
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Confirmed Schedule</h2>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--gray-500)' }}>Your upcoming consultations</p>
                </div>
              </div>

              {(!Array.isArray(appointments) || appointments.filter(a => a.status === 'confirmed').length === 0) ? (
                <div className="card" style={{ padding: '40px', textAlign: 'center', border: '1px dashed var(--border-color)', background: 'transparent' }}>
                  <p style={{ color: 'var(--gray-500)' }}>No confirmed appointments scheduled.</p>
                </div>
              ) : (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid var(--border-color)' }}>
                      <tr>
                        <th style={{ textAlign: 'left', padding: '16px 24px', fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 700, textTransform: 'uppercase' }}>Patient & Pet</th>
                        <th style={{ textAlign: 'left', padding: '16px 24px', fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 700, textTransform: 'uppercase' }}>Date & Time</th>
                        <th style={{ textAlign: 'right', padding: '16px 24px', fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 700, textTransform: 'uppercase' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody style={{ divideY: '1px solid var(--border-color)' }}>
                      {Array.isArray(appointments) && appointments.filter(a => a.status === 'confirmed').map(appt => (
                        <tr key={appt.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '16px 24px' }}>
                            <div style={{ fontWeight: 700, color: 'var(--gray-100)' }}>{appt.owner_name}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}><PawPrint size={10} style={{ display: 'inline' }} /> {appt.pet_name}</div>
                          </td>
                          <td style={{ padding: '16px 24px' }}>
                             <div style={{ fontSize: '0.85rem', color: 'var(--gray-300)' }}>{formatDate(appt.appointment_date)}</div>
                             <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>{appt.time_slot}</div>
                          </td>
                          <td style={{ padding: '16px 24px', textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                              <button className="btn btn-ghost btn-sm" onClick={() => handleCompleteAppt(appt)} style={{ color: 'var(--emerald-400)', gap: 6 }}>
                                <CheckCircle2 size={14} /> Mark Done
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        ) }

        {activeTab === 'blogs' && (
          <ManageBlogs />
        )}

        {activeTab === 'prescriptions' && (
          <ManagePrescriptions />
        )}

        {activeTab === 'profile' && (
          <div className="grid-2" style={{ alignItems: 'start', gap: 32 }}>
            {/* Account Info */}
            <div className="card" style={{ padding: 32 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldCheck size={18} className="text-orange-400" /> Account Identity
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  { label: 'Full Name', value: `Dr. ${fullName}` },
                  { label: 'Email', value: user?.email },
                  { label: 'BVC License', value: user?.doctor_profile?.bvc_number },
                  { label: 'Status', value: user?.doctor_profile?.approval_status?.toUpperCase() },
                ].map(({ label, value }) => (
                  <div key={label} style={{ padding: '12px 16px', background: 'rgba(255,255,255,.02)', borderRadius: 'var(--radius-md)', border: '1px solid rgba(255,255,255,.04)' }}>
                    <div style={{ color: 'var(--gray-500)', fontSize: '.7rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: 2 }}>{label}</div>
                    <div style={{ color: 'var(--gray-200)', fontSize: '.9rem', fontWeight: 600 }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Professional Settings Form */}
            <div className="card" style={{ padding: 32 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
                <Zap size={18} className="text-danger" /> Emergency & Professional Settings
              </h2>
              
              <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div className="form-group">
                  <label className="form-label" style={{ color: '#ef4444', fontWeight: 800 }}>🚨 Emergency Service Charge (BDT)</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    placeholder="e.g. 500" 
                    value={profileForm.emergency_fee}
                    onChange={e => setProfileForm({...profileForm, emergency_fee: e.target.value})}
                    style={{ border: '2px solid rgba(239, 68, 68, 0.2)', fontSize: '1.1rem', fontWeight: 700 }}
                  />
                  <p style={{ fontSize: '.75rem', color: 'var(--gray-500)', marginTop: 6 }}>
                    This fee will be displayed to users requesting emergency help. Leave empty or 0 if free.
                  </p>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Specialization</label>
                    <select 
                      className="form-input"
                      value={profileForm.specialization}
                      onChange={e => setProfileForm({...profileForm, specialization: e.target.value})}
                    >
                      <option value="general">General Practice</option>
                      <option value="surgery">Surgery</option>
                      <option value="cardiology">Cardiology</option>
                      <option value="dermatology">Dermatology</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Years of Exp.</label>
                    <input 
                      type="number" 
                      className="form-input" 
                      value={profileForm.years_experience}
                      onChange={e => setProfileForm({...profileForm, years_experience: e.target.value})}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Clinic / Hospital Name</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="My Vet Clinic" 
                    value={profileForm.clinic_name}
                    onChange={e => setProfileForm({...profileForm, clinic_name: e.target.value})}
                  />
                </div>

                <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: 10, justifyContent: 'center' }}>
                  {saving ? <div className="spinner-sm" /> : 'Save Professional Profile'}
                </button>
              </form>
            </div>

            {/* Availability Settings */}
            <div className="card" style={{ padding: 32 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, marginBottom: 24, display: 'flex', alignItems: 'center', gap: 10 }}>
                <Clock size={18} className="text-orange-400" /> Working Hours & Appointments
              </h2>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>Start Time</label>
                    <input 
                      type="time" 
                      className="form-input" 
                      value={availability.start_time}
                      onChange={e => setAvailability({...availability, start_time: e.target.value})}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>End Time</label>
                    <input 
                      type="time" 
                      className="form-input" 
                      value={availability.end_time}
                      onChange={e => setAvailability({...availability, end_time: e.target.value})}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>Slot Size</label>
                    <select 
                      className="form-input"
                      value={availability.slot_duration}
                      onChange={e => setAvailability({...availability, slot_duration: parseInt(e.target.value)})}
                    >
                      <option value="15">15 Min</option>
                      <option value="30">30 Min</option>
                      <option value="45">45 Min</option>
                      <option value="60">1 Hr</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Active Working Days</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => (
                      <button 
                        key={day}
                        onClick={() => {
                          const newDays = availability.days.includes(idx)
                            ? availability.days.filter(d => d !== idx)
                            : [...availability.days, idx]
                          setAvailability({...availability, days: newDays})
                        }}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '10px',
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          background: availability.days.includes(idx) ? 'rgba(255, 107, 26,0.1)' : 'var(--gray-800)',
                          color: availability.days.includes(idx) ? 'var(--orange-400)' : 'var(--gray-400)',
                          border: '1px solid',
                          borderColor: availability.days.includes(idx) ? 'var(--orange-500)' : 'var(--border-color)',
                          cursor: 'pointer',
                          transition: '0.2s'
                        }}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                <button 
                  className="btn btn-primary" 
                  style={{ width: 'fit-content', padding: '12px 24px' }}
                  onClick={handleUpdateAvailability}
                  disabled={loadingAvail}
                >
                  {loadingAvail ? 'Saving...' : 'Save Schedule Settings'}
                </button>
              </div>
            </div>
          </div>
        )}
        </div>
        <EmergencyCommandModal isOpen={emergencyOpen} onClose={() => setEmergencyOpen(false)} />
        <OngoingConsultsModal isOpen={ongoingOpen} onClose={() => setOngoingOpen(false)} />
        <PrescriptionModal isOpen={prescriptionOpen} onClose={() => { setPrescriptionOpen(false); setApptForPrescription(null); }} initialPatientData={apptForPrescription} />
        <TotalPatientsModal isOpen={patientsOpen} onClose={() => setPatientsOpen(false)} />
        <ConfirmModal {...confirmState} onCancel={() => setConfirmState({ isOpen: false })} />
      </div>
  )
}

function ReviewsList({ targetUserId }) {
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (targetUserId) {
      api.get(`/api/reviews/?target_user=${targetUserId}`)
        .then(res => setReviews(res.data?.results || res.data || []))
        .catch(() => toast.error('Could not load reviews.'))
        .finally(() => setLoading(false))
    }
  }, [targetUserId])

  if (loading) return <div style={{ textAlign: 'center', padding: 20 }}><div className="spinner-sm" /></div>
  if (reviews.length === 0) return <div style={{ textAlign: 'center', color: 'var(--gray-500)', padding: '20px 0' }}>No reviews yet.</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {reviews.map(r => (
        <div key={r.id} style={{ 
          padding: 20, borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--gray-700)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '.8rem', fontWeight: 800, overflow: 'hidden' }}>
                {r.user_detail?.avatar ? (
                  <img src={r.user_detail.avatar} alt="User" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  r.user_detail?.username?.[0]?.toUpperCase() || 'U'
                )}
              </div>
              <div>
                <div style={{ fontSize: '.9rem', fontWeight: 700 }}>{r.user_detail?.username || 'Anonymous'}</div>
                <div style={{ fontSize: '.7rem', color: 'var(--gray-500)' }}>{new Date(r.created_at).toLocaleDateString()}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 2 }}>
              {[...Array(5)].map((_, i) => (
                <Star key={i} size={14} fill={i < r.rating ? "#ff9436" : "none"} stroke={i < r.rating ? "#ff9436" : "var(--gray-600)"} />
              ))}
            </div>
          </div>
          <p style={{ fontSize: '.9rem', color: 'var(--gray-300)', lineHeight: 1.5, margin: 0 }}>{r.comment}</p>
        </div>
      ))}
    </div>
  )
}
