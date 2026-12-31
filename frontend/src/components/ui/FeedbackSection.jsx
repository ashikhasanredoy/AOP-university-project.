import { useState, useEffect } from 'react'
import { 
  Bug, 
  ShoppingBag, 
  Home, 
  Stethoscope, 
  Lightbulb, 
  Send, 
  Paperclip, 
  CheckCircle2, 
  Sparkles, 
  ShieldCheck, 
  Zap, 
  X,
  FileText,
  Image as ImageIcon
} from 'lucide-react'
import useAuthStore from '../../store/authStore'
import useThemeStore from '../../store/themeStore'
import { submitComplaint } from '../../api/complaintApi'
import toast from 'react-hot-toast'

const CATEGORIES = [
  { 
    id: 'bug', 
    label: 'Bug Report', 
    desc: 'Glitch, error, or UI issue',
    icon: Bug, 
    color: '#f43f5e', 
    accentBg: 'rgba(244, 63, 94, 0.15)',
    lightBg: '#fff1f2',
    borderGlow: 'rgba(244, 63, 94, 0.4)'
  },
  { 
    id: 'order', 
    label: 'Store & Orders', 
    desc: 'Delivery, product, or seller',
    icon: ShoppingBag, 
    color: '#f59e0b', 
    accentBg: 'rgba(245, 158, 11, 0.15)',
    lightBg: '#fffbeb',
    borderGlow: 'rgba(245, 158, 11, 0.4)'
  },
  { 
    id: 'shelter', 
    label: 'Shelter & Pet', 
    desc: 'Adoption or shelter listings',
    icon: Home, 
    color: '#8b5cf6', 
    accentBg: 'rgba(139, 92, 246, 0.15)',
    lightBg: '#f5f3ff',
    borderGlow: 'rgba(139, 92, 246, 0.4)'
  },
  { 
    id: 'doctor', 
    label: 'Vet & Healthcare', 
    desc: 'Appointments or vet services',
    icon: Stethoscope, 
    color: '#3b82f6', 
    accentBg: 'rgba(59, 130, 246, 0.15)',
    lightBg: '#eff6ff',
    borderGlow: 'rgba(59, 130, 246, 0.4)'
  },
  { 
    id: 'general', 
    label: 'Feature Request', 
    desc: 'Suggestions or general feedback',
    icon: Lightbulb, 
    color: '#10b981', 
    accentBg: 'rgba(16, 185, 129, 0.15)',
    lightBg: '#ecfdf5',
    borderGlow: 'rgba(16, 185, 129, 0.4)'
  },
]

export default function FeedbackSection() {
  const { user, isAuthenticated } = useAuthStore()
  const { isLightMode } = useThemeStore()
  
  const [category, setCategory] = useState('bug')
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    description: '',
    document: null
  })
  const [filePreview, setFilePreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [ticketId, setTicketId] = useState('')

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.username || `${user.first_name || ''} ${user.last_name || ''}`.trim(),
        email: user.email || ''
      }))
    }
  }, [user])

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        return toast.error('File size must be under 10MB')
      }
      setFormData(prev => ({ ...prev, document: file }))
      
      if (file.type.startsWith('image/')) {
        const reader = new FileReader()
        reader.onloadend = () => setFilePreview(reader.result)
        reader.readAsDataURL(file)
      } else {
        setFilePreview(null)
      }
    }
  }

  const removeFile = () => {
    setFormData(prev => ({ ...prev, document: null }))
    setFilePreview(null)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.subject.trim() || !formData.description.trim()) {
      return toast.error('Please enter a subject and detailed description.')
    }

    if (!isAuthenticated && !formData.email.trim()) {
      return toast.error('Please provide an email so our team can follow up.')
    }

    setLoading(true)
    try {
      const data = new FormData()
      data.append('category', category)
      data.append('subject', formData.subject)
      data.append('description', formData.description)
      if (formData.name) data.append('contact_name', formData.name)
      if (formData.email) data.append('contact_email', formData.email)
      if (formData.document) data.append('document', formData.document)

      const res = await submitComplaint(data)
      const newId = res?.data?.id ? `#PH-${res.data.id}` : `#PH-${Math.floor(1000 + Math.random() * 9000)}`
      setTicketId(newId)
      setSubmitted(true)
      toast.success('Your report has been received. Thank you!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to submit report. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setSubmitted(false)
    setFormData({
      name: user ? (user.username || '') : '',
      email: user ? (user.email || '') : '',
      subject: '',
      description: '',
      document: null
    })
    setFilePreview(null)
  }

  // Dynamic Theme Colors
  const sectionBg = isLightMode 
    ? 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)' 
    : 'radial-gradient(ellipse at 50% -10%, rgba(99, 102, 241, 0.1) 0%, transparent 60%), linear-gradient(180deg, #0f172a 0%, #090d16 100%)'

  const borderDivider = isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)'

  const leftCardBg = isLightMode ? '#ffffff' : 'rgba(255, 255, 255, 0.02)'
  const leftCardBorder = isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)'
  const leftCardShadow = isLightMode ? '0 10px 30px -10px rgba(0, 0, 0, 0.05)' : 'none'

  const headingColor = isLightMode ? '#0f172a' : '#ffffff'
  const subtextColor = isLightMode ? '#475569' : '#94a3b8'
  const trustTitleColor = isLightMode ? '#1e293b' : '#f8fafc'
  const trustDescColor = isLightMode ? '#64748b' : '#64748b'

  const rightCardBg = isLightMode ? '#ffffff' : 'rgba(15, 23, 42, 0.75)'
  const rightCardBorder = isLightMode ? '1.5px solid #e2e8f0' : '1.5px solid rgba(255, 255, 255, 0.12)'
  const rightCardShadow = isLightMode ? '0 20px 45px -12px rgba(0, 0, 0, 0.08)' : '0 30px 60px -15px rgba(0, 0, 0, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.15)'

  const labelColor = isLightMode ? '#334155' : '#cbd5e1'
  const inputBg = isLightMode ? '#f8fafc' : 'rgba(15, 23, 42, 0.6)'
  const inputDisabledBg = isLightMode ? '#f1f5f9' : 'rgba(255, 255, 255, 0.04)'
  const inputBorder = isLightMode ? '1.5px solid #cbd5e1' : '1.5px solid rgba(255, 255, 255, 0.12)'
  const inputTextColor = isLightMode ? '#0f172a' : '#ffffff'

  const uploadBoxBg = isLightMode ? '#f8fafc' : 'rgba(255, 255, 255, 0.02)'
  const uploadBoxBorder = isLightMode ? '1.5px dashed #cbd5e1' : '1.5px dashed rgba(255, 255, 255, 0.15)'
  const uploadTextColor = isLightMode ? '#64748b' : '#94a3b8'

  const deskPillBg = isLightMode ? '#f1f5f9' : 'rgba(255, 255, 255, 0.04)'
  const deskPillBorder = isLightMode ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)'
  const deskPillText = isLightMode ? '#1e293b' : '#e2e8f0'

  return (
    <section 
      id="feedback-section" 
      style={{ 
        padding: '110px 0 100px', 
        background: sectionBg,
        borderTop: borderDivider,
        position: 'relative',
        overflow: 'hidden',
        transition: 'background 0.3s ease, border-color 0.3s ease'
      }}
    >
      {/* Decorative Floating Ambient Glows */}
      {!isLightMode && (
        <>
          <div 
            style={{
              position: 'absolute',
              top: '20%',
              left: '-5%',
              width: '500px',
              height: '500px',
              background: 'radial-gradient(circle, rgba(99, 102, 241, 0.06) 0%, transparent 70%)',
              pointerEvents: 'none'
            }}
          />
          <div 
            style={{
              position: 'absolute',
              bottom: '10%',
              right: '-5%',
              width: '500px',
              height: '500px',
              background: 'radial-gradient(circle, rgba(99, 102, 241, 0.07) 0%, transparent 70%)',
              pointerEvents: 'none'
            }}
          />
        </>
      )}

      <div className="container" style={{ position: 'relative', zIndex: 2 }}>
        
        {/* Bento Grid Container */}
        <div 
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: '36px',
            alignItems: 'stretch',
            maxWidth: 1200,
            margin: '0 auto'
          }}
        >
          {/*  LEFT INFO & TRUST PANEL  */}
          <div 
            style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              justifyContent: 'space-between',
              padding: '40px 36px',
              background: leftCardBg,
              border: leftCardBorder,
              borderRadius: '28px',
              boxShadow: leftCardShadow,
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              transition: 'all 0.3s ease'
            }}
            data-aos="fade-right"
          >
            <div>
              <div 
                style={{ 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: 8, 
                  background: 'rgba(99, 102, 241, 0.12)', 
                  border: '1px solid rgba(99, 102, 241, 0.3)', 
                  borderRadius: '999px', 
                  padding: '6px 16px', 
                  marginBottom: 20 
                }}
              >
                <Sparkles size={16} style={{ color: 'var(--orange-500)' }} />
                <span style={{ fontSize: '.84rem', color: 'var(--orange-500)', fontWeight: 800 }}>
                  24/7 Platform Support &amp; Feedback
                </span>
              </div>

              <h2 
                style={{ 
                  fontFamily: 'var(--font-display)', 
                  fontSize: 'clamp(2rem, 3.5vw, 2.8rem)', 
                  fontWeight: 900, 
                  color: headingColor,
                  lineHeight: 1.15,
                  marginBottom: 16,
                  letterSpacing: '-0.02em',
                  transition: 'color 0.3s ease'
                }}
              >
                Have a Problem or Suggestion? <br />
                <span style={{ 
                  background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', 
                  WebkitBackgroundClip: 'text', 
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text'
                }}>
                  We’re Listening.
                </span>
              </h2>

              <p style={{ color: subtextColor, fontSize: '1rem', lineHeight: 1.65, marginBottom: 36, transition: 'color 0.3s ease' }}>
                Every report reaches our core administrative and engineering team directly. Whether you spotted a bug, need help with an order, or have ideas to improve PawHub, tell us below.
              </p>

              {/* Trust Metric Cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 32 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(16, 185, 129, 0.12)', color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Zap size={22} />
                  </div>
                  <div>
                    <h4 style={{ color: trustTitleColor, fontWeight: 800, fontSize: '.95rem', margin: 0, transition: 'color 0.3s ease' }}>Rapid Triage &amp; Review</h4>
                    <p style={{ color: trustDescColor, fontSize: '.84rem', margin: 0 }}>Average response and review under 2 hours</p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <ShieldCheck size={22} />
                  </div>
                  <div>
                    <h4 style={{ color: trustTitleColor, fontWeight: 800, fontSize: '.95rem', margin: 0, transition: 'color 0.3s ease' }}>Direct Admin Oversight</h4>
                    <p style={{ color: trustDescColor, fontSize: '.84rem', margin: 0 }}>All seller, vet, and shelter disputes logged securely</p>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 14, background: 'rgba(244, 63, 94, 0.12)', color: '#f43f5e', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Bug size={22} />
                  </div>
                  <div>
                    <h4 style={{ color: trustTitleColor, fontWeight: 800, fontSize: '.95rem', margin: 0, transition: 'color 0.3s ease' }}>Bug Fixes &amp; UI Polish</h4>
                    <p style={{ color: trustDescColor, fontSize: '.84rem', margin: 0 }}>Live technical updates released regularly</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Status Pill */}
            <div 
              style={{ 
                padding: '14px 18px', 
                background: deskPillBg, 
                border: deskPillBorder, 
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                transition: 'all 0.3s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 10px #10b981', display: 'inline-block' }} />
                <span style={{ fontSize: '.85rem', color: deskPillText, fontWeight: 700 }}>PawHub Support Desk: Online</span>
              </div>
              <span style={{ fontSize: '.78rem', color: subtextColor, fontWeight: 600 }}>All Roles Protected</span>
            </div>
          </div>

          {/*  RIGHT INTERACTIVE FORM PANEL  */}
          <div 
            style={{ 
              background: rightCardBg, 
              backdropFilter: 'blur(24px) saturate(180%)',
              WebkitBackdropFilter: 'blur(24px) saturate(180%)',
              border: rightCardBorder,
              borderRadius: '28px',
              padding: '36px',
              boxShadow: rightCardShadow,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              position: 'relative',
              transition: 'all 0.3s ease'
            }}
            data-aos="fade-left"
          >
            {submitted ? (
              <div style={{ textAlign: 'center', padding: '40px 20px' }}>
                <div 
                  style={{ 
                    width: 80, 
                    height: 80, 
                    borderRadius: '50%', 
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.2))', 
                    color: '#10b981', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    margin: '0 auto 24px',
                    boxShadow: '0 0 40px rgba(16, 185, 129, 0.35)',
                    border: '2px solid rgba(16, 185, 129, 0.4)'
                  }}
                >
                  <CheckCircle2 size={44} />
                </div>
                
                <span 
                  style={{ 
                    fontSize: '.82rem', 
                    fontFamily: 'monospace', 
                    fontWeight: 700, 
                    color: '#6366f1', 
                    background: 'rgba(99, 102, 241, 0.12)', 
                    padding: '4px 12px', 
                    borderRadius: '8px', 
                    border: '1px solid rgba(99, 102, 241, 0.3)',
                    display: 'inline-block',
                    marginBottom: 12
                  }}
                >
                  Ticket ID: {ticketId}
                </span>

                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.75rem', fontWeight: 900, color: headingColor, marginBottom: 10 }}>
                  Report Successfully Logged!
                </h3>
                <p style={{ color: subtextColor, maxWidth: 440, margin: '0 auto 32px', fontSize: '.95rem', lineHeight: 1.6 }}>
                  Thank you for keeping PawHub safe and smooth. Our administrators will review your feedback and resolve any reported problem promptly.
                </p>

                <button 
                  type="button" 
                  onClick={resetForm}
                  className="btn btn-primary"
                  style={{ 
                    padding: '12px 32px', 
                    borderRadius: '14px', 
                    fontWeight: 800,
                    boxShadow: '0 4px 18px rgba(99, 102, 241, 0.4)'
                  }}
                >
                  Submit Another Feedback
                </button>
              </div>
            ) : (
              <div>
                {/* 1. Category Selection Cards */}
                <div style={{ marginBottom: 24 }}>
                  <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em', color: subtextColor, marginBottom: 12 }}>
                    1. Select Issue Category
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                    {CATEGORIES.map(cat => {
                      const IconComp = cat.icon
                      const isSelected = category === cat.id
                      
                      const btnBg = isSelected 
                        ? (isLightMode ? cat.lightBg : cat.accentBg) 
                        : (isLightMode ? '#f8fafc' : 'rgba(255, 255, 255, 0.03)')
                      
                      const btnBorder = isSelected 
                        ? `2px solid ${cat.color}` 
                        : (isLightMode ? '1.5px solid #e2e8f0' : '1.5px solid rgba(255, 255, 255, 0.08)')
                      
                      const textClr = isSelected 
                        ? (isLightMode ? '#0f172a' : '#ffffff') 
                        : (isLightMode ? '#475569' : '#94a3b8')

                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategory(cat.id)}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-start',
                            gap: 6,
                            padding: '12px 14px',
                            borderRadius: '16px',
                            border: btnBorder,
                            background: btnBg,
                            color: textClr,
                            cursor: 'pointer',
                            transition: 'all 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
                            textAlign: 'left',
                            boxShadow: isSelected ? `0 6px 18px ${cat.accentBg}` : 'none'
                          }}
                        >
                          <div 
                            style={{ 
                              width: 32, 
                              height: 32, 
                              borderRadius: 10, 
                              background: isSelected ? cat.color : (isLightMode ? '#e2e8f0' : 'rgba(255, 255, 255, 0.08)'), 
                              color: isSelected ? '#ffffff' : cat.color,
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center' 
                            }}
                          >
                            <IconComp size={16} />
                          </div>
                          <span style={{ fontSize: '.84rem', fontWeight: 800, color: textClr, lineHeight: 1.2 }}>
                            {cat.label}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* 2. Interactive Form */}
                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  
                  {/* User Contact row */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 700, color: labelColor, marginBottom: 6 }}>
                        Your Name {isAuthenticated ? '(Logged in)' : ''}
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Alex Smith"
                        value={formData.name}
                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                        disabled={isAuthenticated}
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          background: isAuthenticated ? inputDisabledBg : inputBg,
                          border: inputBorder,
                          borderRadius: '12px',
                          color: inputTextColor,
                          fontSize: '.88rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 700, color: labelColor, marginBottom: 6 }}>
                        Contact Email *
                      </label>
                      <input
                        type="email"
                        placeholder="name@example.com"
                        value={formData.email}
                        onChange={e => setFormData({ ...formData, email: e.target.value })}
                        disabled={isAuthenticated}
                        required={!isAuthenticated}
                        style={{
                          width: '100%',
                          padding: '11px 14px',
                          background: isAuthenticated ? inputDisabledBg : inputBg,
                          border: inputBorder,
                          borderRadius: '12px',
                          color: inputTextColor,
                          fontSize: '.88rem',
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>
                  </div>

                  {/* Subject Input */}
                  <div>
                    <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 700, color: labelColor, marginBottom: 6 }}>
                      Subject / Issue Summary *
                    </label>
                    <input
                      type="text"
                      placeholder={`e.g. ${category === 'bug' ? 'Error occurred when updating my pet card' : category === 'order' ? 'Issue with order delivery status' : category === 'doctor' ? 'Veterinary consultation schedule question' : 'Feature suggestion for pet adoption flow'}`}
                      value={formData.subject}
                      onChange={e => setFormData({ ...formData, subject: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        background: inputBg,
                        border: inputBorder,
                        borderRadius: '12px',
                        color: inputTextColor,
                        fontSize: '.88rem',
                        outline: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Description Area */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label style={{ fontSize: '.8rem', fontWeight: 700, color: labelColor }}>
                        Describe Problem / Feedback Details *
                      </label>
                      <span style={{ fontSize: '.72rem', color: subtextColor }}>
                        {formData.description.length} chars
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Please explain what happened, steps to reproduce, or your exact thoughts..."
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '11px 14px',
                        background: inputBg,
                        border: inputBorder,
                        borderRadius: '12px',
                        color: inputTextColor,
                        fontSize: '.88rem',
                        outline: 'none',
                        resize: 'none',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  {/* Screenshot / File Upload Zone */}
                  <div>
                    {formData.document ? (
                      <div 
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 14px',
                          background: isLightMode ? '#eff6ff' : 'rgba(59, 130, 246, 0.1)',
                          border: isLightMode ? '1.5px solid #bfdbfe' : '1.5px solid rgba(59, 130, 246, 0.3)',
                          borderRadius: '12px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {filePreview ? (
                            <img src={filePreview} alt="Preview" style={{ width: 36, height: 36, borderRadius: 8, objectFit: 'cover' }} />
                          ) : (
                            <div style={{ width: 36, height: 36, borderRadius: 8, background: isLightMode ? '#dbeafe' : 'rgba(59, 130, 246, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb' }}>
                              <FileText size={18} />
                            </div>
                          )}
                          <div>
                            <div style={{ fontSize: '.84rem', color: inputTextColor, fontWeight: 700 }}>
                              {formData.document.name}
                            </div>
                            <div style={{ fontSize: '.72rem', color: subtextColor }}>
                              {(formData.document.size / 1024).toFixed(1)} KB
                            </div>
                          </div>
                        </div>

                        <button 
                          type="button" 
                          onClick={removeFile}
                          style={{
                            background: 'rgba(239, 68, 68, 0.15)',
                            border: 'none',
                            color: '#ef4444',
                            width: 28,
                            height: 28,
                            borderRadius: '50%',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                          title="Remove attachment"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <label 
                        htmlFor="feedback-file-input"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 10,
                          padding: '12px 16px',
                          background: uploadBoxBg,
                          border: uploadBoxBorder,
                          borderRadius: '12px',
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                          color: uploadTextColor,
                          fontSize: '.84rem'
                        }}
                        onMouseOver={e => e.currentTarget.style.borderColor = 'var(--orange-500)'}
                        onMouseOut={e => e.currentTarget.style.borderColor = isLightMode ? '#cbd5e1' : 'rgba(255, 255, 255, 0.15)'}
                      >
                        <ImageIcon size={16} style={{ color: 'var(--orange-500)' }} />
                        <span>Optional: Attach screenshot or error file (Max 10MB)</span>
                        <input 
                          id="feedback-file-input" 
                          type="file" 
                          onChange={handleFileChange} 
                          style={{ display: 'none' }} 
                          accept="image/*,.pdf,.doc,.docx,.txt"
                        />
                      </label>
                    )}
                  </div>

                  {/* Submit Button */}
                  <div style={{ marginTop: 4 }}>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn btn-primary"
                      style={{
                        width: '100%',
                        padding: '13px 20px',
                        borderRadius: '14px',
                        fontWeight: 800,
                        fontSize: '.95rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 10,
                        background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                        boxShadow: '0 6px 20px rgba(99, 102, 241, 0.4)',
                        opacity: loading ? 0.7 : 1,
                        cursor: loading ? 'not-allowed' : 'pointer'
                      }}
                    >
                      {loading ? (
                        <>
                          <span className="spinner" style={{ width: 18, height: 18 }}></span>
                          <span>Submitting Report...</span>
                        </>
                      ) : (
                        <>
                          <Send size={18} />
                          <span>Submit Feedback &amp; Report</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
