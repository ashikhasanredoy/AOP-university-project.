import { useState, useEffect } from 'react'
import { Send, CheckCircle2, X, FileText, Paperclip } from 'lucide-react'
import useAuthStore from '../../store/authStore'
import useThemeStore from '../../store/themeStore'
import { submitComplaint } from '../../api/complaintApi'
import toast from 'react-hot-toast'

const CATEGORIES = [
  { id: 'bug', label: 'Bug Report' },
  { id: 'order', label: 'Store & Orders' },
  { id: 'shelter', label: 'Shelter & Pet' },
  { id: 'doctor', label: 'Vet & Healthcare' },
  { id: 'general', label: 'Feature Request' },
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

  const sectionBg = isLightMode ? '#f7f4ed' : 'var(--gray-950)'
  const cardBg = isLightMode ? '#ffffff' : 'var(--gray-900)'
  const borderCol = isLightMode ? 'rgba(20, 20, 43, 0.09)' : 'rgba(255, 255, 255, 0.09)'
  const headingColor = isLightMode ? '#14142b' : '#f8fafc'
  const subtextColor = isLightMode ? '#57534e' : '#94a3b8'
  const labelColor = isLightMode ? '#292524' : '#cbd5e1'
  const inputBg = isLightMode ? '#faf8f4' : 'rgba(255, 255, 255, 0.04)'
  const inputDisabledBg = isLightMode ? '#f2eee6' : 'rgba(255, 255, 255, 0.03)'
  const inputBorder = isLightMode ? '1px solid rgba(20, 20, 43, 0.14)' : '1px solid rgba(255, 255, 255, 0.12)'

  return (
    <section
      id="feedback-section"
      style={{
        padding: '88px 0 96px',
        background: sectionBg,
        borderTop: `1px solid ${borderCol}`,
        position: 'relative',
      }}
    >
      <div className="container" style={{ maxWidth: 1140, margin: '0 auto' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: '48px',
            alignItems: 'start',
          }}
        >
          {/* Left Editorial Column */}
          <div style={{ paddingTop: 12 }}>
            <p
              style={{
                fontSize: '.76rem',
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: '#d87559',
                marginBottom: 14,
              }}
            >
              Support &amp; Feedback
            </p>

            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 3.2vw, 2.55rem)',
                fontWeight: 800,
                color: headingColor,
                lineHeight: 1.18,
                letterSpacing: '-0.025em',
                marginBottom: 16,
              }}
            >
              Have a problem or suggestion?
            </h2>

            <p style={{ color: subtextColor, fontSize: '.98rem', lineHeight: 1.7, marginBottom: 36, maxWidth: 440 }}>
              Every message goes straight to the PawHub team. Whether you spotted a bug, have an order question, or want to suggest an improvement, share the details here.
            </p>

            <div style={{ borderTop: `1px solid ${borderCol}`, paddingTop: 28, display: 'flex', flexDirection: 'column', gap: 22 }}>
              {[
                { num: '01', title: 'Fast review', desc: 'Most reports are triaged and answered within two hours.' },
                { num: '02', title: 'Direct oversight', desc: 'Seller, shelter, and veterinary issues are logged directly with platform admins.' },
                { num: '03', title: 'Continuous fixes', desc: 'Reported bugs and usability suggestions feed straight into our release queue.' },
              ].map(item => (
                <div key={item.num} style={{ display: 'flex', gap: 16, alignItems: 'baseline' }}>
                  <span style={{ fontSize: '.78rem', fontWeight: 700, color: '#d87559', fontVariantNumeric: 'tabular-nums', minWidth: 22 }}>
                    {item.num}
                  </span>
                  <div>
                    <h4 style={{ color: headingColor, fontWeight: 700, fontSize: '.94rem', margin: '0 0 3px 0' }}>{item.title}</h4>
                    <p style={{ color: subtextColor, fontSize: '.86rem', margin: 0, lineHeight: 1.55 }}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Form Card */}
          <div
            style={{
              background: cardBg,
              border: `1px solid ${borderCol}`,
              borderRadius: '20px',
              padding: '32px',
              boxShadow: isLightMode ? '0 8px 30px rgba(20, 20, 43, 0.04)' : 'none',
            }}
          >
            {submitted ? (
              <div style={{ textAlign: 'center', padding: '36px 16px' }}>
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: '50%',
                    background: 'rgba(16, 185, 129, 0.1)',
                    color: '#059669',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    margin: '0 auto 18px',
                  }}
                >
                  <CheckCircle2 size={28} />
                </div>

                <span
                  style={{
                    fontSize: '.8rem',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    color: '#d87559',
                    display: 'inline-block',
                    marginBottom: 10,
                  }}
                >
                  Ticket {ticketId}
                </span>

                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.45rem', fontWeight: 800, color: headingColor, marginBottom: 8 }}>
                  Report received
                </h3>
                <p style={{ color: subtextColor, maxWidth: 400, margin: '0 auto 28px', fontSize: '.92rem', lineHeight: 1.6 }}>
                  Thanks for letting us know. Our team will review your message and follow up shortly.
                </p>

                <button
                  type="button"
                  onClick={resetForm}
                  style={{
                    padding: '11px 24px',
                    borderRadius: '10px',
                    fontWeight: 700,
                    fontSize: '.9rem',
                    background: '#d87559',
                    color: '#fff',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Send another message
                </button>
              </div>
            ) : (
              <div>
                {/* Issue Category — clean monochrome/terracotta pills */}
                <div style={{ marginBottom: 22 }}>
                  <label style={{ display: 'block', fontSize: '.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: subtextColor, marginBottom: 10 }}>
                    Issue Category
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {CATEGORIES.map(cat => {
                      const isSelected = category === cat.id
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategory(cat.id)}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '999px',
                            border: isSelected
                              ? `1px solid ${isLightMode ? '#14142b' : '#d87559'}`
                              : `1px solid ${borderCol}`,
                            background: isSelected
                              ? (isLightMode ? '#14142b' : '#d87559')
                              : inputBg,
                            color: isSelected ? '#ffffff' : headingColor,
                            fontSize: '.83rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'all 0.18s ease',
                          }}
                        >
                          {cat.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: labelColor, marginBottom: 6 }}>
                        Your Name
                      </label>
                      <input
                        type="text"
                        placeholder="Alex Smith"
                        value={formData.name}
                        onChange={e => setFormData({ ...formData, name: e.target.value })}
                        disabled={isAuthenticated}
                        style={{
                          width: '100%',
                          padding: '10px 13px',
                          background: isAuthenticated ? inputDisabledBg : inputBg,
                          border: inputBorder,
                          borderRadius: '10px',
                          color: headingColor,
                          fontSize: '.88rem',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: labelColor, marginBottom: 6 }}>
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
                          padding: '10px 13px',
                          background: isAuthenticated ? inputDisabledBg : inputBg,
                          border: inputBorder,
                          borderRadius: '10px',
                          color: headingColor,
                          fontSize: '.88rem',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '.8rem', fontWeight: 600, color: labelColor, marginBottom: 6 }}>
                      Subject *
                    </label>
                    <input
                      type="text"
                      placeholder={category === 'bug' ? 'Error when updating my pet profile' : 'Brief summary of your message'}
                      value={formData.subject}
                      onChange={e => setFormData({ ...formData, subject: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 13px',
                        background: inputBg,
                        border: inputBorder,
                        borderRadius: '10px',
                        color: headingColor,
                        fontSize: '.88rem',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <label style={{ fontSize: '.8rem', fontWeight: 600, color: labelColor }}>
                        Details *
                      </label>
                      <span style={{ fontSize: '.72rem', color: subtextColor }}>
                        {formData.description.length} chars
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      placeholder="Explain what happened, steps to reproduce, or your suggestion..."
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 13px',
                        background: inputBg,
                        border: inputBorder,
                        borderRadius: '10px',
                        color: headingColor,
                        fontSize: '.88rem',
                        outline: 'none',
                        resize: 'vertical',
                        boxSizing: 'border-box',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>

                  <div>
                    {formData.document ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 12px',
                          background: inputBg,
                          border: inputBorder,
                          borderRadius: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {filePreview ? (
                            <img src={filePreview} alt="Preview" style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover' }} />
                          ) : (
                            <FileText size={18} style={{ color: '#d87559' }} />
                          )}
                          <div>
                            <div style={{ fontSize: '.84rem', color: headingColor, fontWeight: 600 }}>{formData.document.name}</div>
                            <div style={{ fontSize: '.72rem', color: subtextColor }}>{(formData.document.size / 1024).toFixed(1)} KB</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={removeFile}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: subtextColor,
                            cursor: 'pointer',
                            padding: 4,
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title="Remove attachment"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ) : (
                      <label
                        htmlFor="feedback-file-input"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          padding: '11px 14px',
                          background: inputBg,
                          border: `1px dashed ${borderCol}`,
                          borderRadius: '10px',
                          cursor: 'pointer',
                          color: subtextColor,
                          fontSize: '.84rem',
                        }}
                      >
                        <Paperclip size={15} />
                        <span>Attach screenshot or file (optional, max 10MB)</span>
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

                  <button
                    type="submit"
                    disabled={loading}
                    style={{
                      width: '100%',
                      padding: '13px 20px',
                      borderRadius: '10px',
                      fontWeight: 700,
                      fontSize: '.92rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      background: '#d87559',
                      color: '#ffffff',
                      border: 'none',
                      opacity: loading ? 0.7 : 1,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      marginTop: 4,
                    }}
                  >
                    {loading ? (
                      <>
                        <span className="spinner" style={{ width: 16, height: 16 }} />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <Send size={16} />
                        <span>Submit Feedback</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
