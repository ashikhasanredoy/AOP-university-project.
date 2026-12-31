import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, CheckCircle, AlertCircle, Stethoscope, ArrowRight, ShieldCheck } from 'lucide-react'
import { doctorRegister } from '../../api/authApi'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'

// BVC format: BVC-(REG|PROV)-[A-Z]{3}-\d{5}-\d{2}
const BVC_REGEX = /^BVC-(REG|PROV)-[A-Z]{3}-\d{5}-\d{2}$/

const STEPS = ['Identity', 'BVC Verification', 'Security']

const DIVISION_CODES = ['DHK', 'CHT', 'RAJ', 'KHL', 'BAR', 'SYL', 'RAN', 'MYM']

function StepIndicator({ current }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0, marginBottom: 36 }}>
      {STEPS.map((label, i) => {
        const done = i < current
        const active = i === current
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <div style={{
                width: 36, height: 36, borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: '.85rem',
                background: done ? 'var(--teal-500)' : active ? 'var(--teal-600)' : 'rgba(255,255,255,.08)',
                color: done || active ? '#fff' : 'var(--gray-500)',
                border: `2px solid ${done ? 'var(--teal-500)' : active ? 'var(--teal-400)' : 'rgba(255,255,255,.12)'}`,
                boxShadow: active ? '0 0 18px rgba(20,184,166,.35)' : 'none',
                transition: 'all .3s ease'
              }}>
                {done ? <CheckCircle size={17} /> : i + 1}
              </div>
              <span style={{
                fontSize: '.68rem', fontWeight: 600,
                color: active ? 'var(--teal-400)' : done ? 'var(--teal-500)' : 'var(--gray-500)',
                whiteSpace: 'nowrap', transition: 'color .3s'
              }}>{label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div style={{
                width: 60, height: 2, margin: '-12px 8px 0',
                background: done ? 'var(--teal-500)' : 'rgba(255,255,255,.08)',
                transition: 'background .4s ease', flexShrink: 0,
              }} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function PasswordStrength({ password }) {
  const checks = [
    { label: '8+ chars', pass: password.length >= 8 },
    { label: 'Uppercase', pass: /[A-Z]/.test(password) },
    { label: 'Number', pass: /\d/.test(password) },
    { label: 'Special char', pass: /[@$!%*?&]/.test(password) },
  ]
  const strength = checks.filter(c => c.pass).length
  const color = strength <= 1 ? '#ef4444' : strength <= 2 ? '#f59e0b' : strength === 3 ? '#3b82f6' : '#10b981'
  const label = ['', 'Weak', 'Fair', 'Good', 'Strong'][strength]

  if (!password) return null
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
        {[1,2,3,4].map(i => (
          <div key={i} style={{
            flex: 1, height: 3, borderRadius: 2,
            background: i <= strength ? color : 'rgba(255,255,255,.1)',
            transition: 'background .3s'
          }} />
        ))}
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {checks.map(c => (
          <span key={c.label} style={{ fontSize: '.68rem', color: c.pass ? '#10b981' : 'var(--gray-500)', display: 'flex', alignItems: 'center', gap: 3 }}>
            {c.pass ? '✓' : '○'} {c.label}
          </span>
        ))}
        <span style={{ fontSize: '.68rem', fontWeight: 700, color, marginLeft: 'auto' }}>{label}</span>
      </div>
    </div>
  )
}

export default function DoctorRegisterPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true })
    }
  }, [isAuthenticated, navigate])

  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [bvcStatus, setBvcStatus] = useState(null) // null | 'checking' | 'valid' | 'invalid'
  const [showPass, setShowPass] = useState(false)
  const [err, setErr] = useState('')

  const [form, setForm] = useState({
    first_name: '', last_name: '',
    email: '', phone: '',
    bvc_number: '',
    password: '', password2: '',
  })

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    if (e.target.name === 'bvc_number') setBvcStatus(null)
    setErr('')
  }

  const handlePhoneChange = (e) => {
    const val = e.target.value.replace(/\D/g, '').slice(0, 10)
    setForm({ ...form, phone: val })
  }

  const validateBvc = () => {
    const val = form.bvc_number.trim().toUpperCase()
    setBvcStatus('checking')
    setTimeout(() => {
      if (BVC_REGEX.test(val)) {
        setBvcStatus('valid')
        setForm(f => ({ ...f, bvc_number: val }))
        toast.success('BVC number format is valid ✔', { icon: '🩺' })
      } else {
        setBvcStatus('invalid')
        setErr('Invalid BVC format. Expected: BVC-REG-DHK-07892-23')
      }
    }, 1200) // Simulate async check
  }

  const nextStep = () => {
    setErr('')
    if (step === 0) {
      if (!form.first_name.trim() || !form.last_name.trim()) return setErr('Full name is required.')
      if (!form.email.trim()) return setErr('Email is required.')
      if (!/\S+@\S+\.\S+/.test(form.email)) return setErr('Please enter a valid email address.')
      if (form.phone && form.phone.length !== 10) return setErr('Phone must be exactly 10 digits (excluding +880).')
    }
    if (step === 1) {
      if (bvcStatus !== 'valid') return setErr('Please verify your BVC number before continuing.')
    }
    setStep(s => s + 1)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.password2) return setErr('Passwords do not match.')
    if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/.test(form.password) || form.password.length < 8) {
      return setErr('Password must be 8+ chars with uppercase, number, and special character.')
    }
    setLoading(true); setErr('')
    try {
      const payload = {
        ...form,
        phone: form.phone ? `+880${form.phone}` : '',
        bvc_number: form.bvc_number.trim().toUpperCase(),
      }
      await doctorRegister(payload)
      setSubmitted(true)
    } catch (e) {
      const data = e?.response?.data
      if (typeof data === 'object') {
        const msgs = Object.values(data).flat().join(' ')
        setErr(msgs || 'Registration failed. Please check your details.')
      } else {
        setErr('Registration failed. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  // ── Teal CSS variables (inline so we don't pollute global CSS) ──
  const teal = {
    '--teal-400': '#2dd4bf',
    '--teal-500': '#e39179',
    '--teal-600': '#0d9488',
  }

  if (submitted) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px', background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(20,184,166,.12) 0%, transparent 70%)' }}>
        <div style={{ textAlign: 'center', maxWidth: 480, ...teal }}>
          <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'rgba(20,184,166,.15)', border: '2px solid rgba(20,184,166,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', animation: 'popIn .6s cubic-bezier(0.34,1.56,0.64,1)' }}>
            <ShieldCheck size={38} color="#e39179" />
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', fontWeight: 800, background: 'linear-gradient(135deg,#fff 40%,#2dd4bf)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: 12 }}>
            Application Submitted!
          </h1>
          <p style={{ color: 'var(--gray-400)', lineHeight: 1.7, marginBottom: 8 }}>
            Your doctor registration for <strong style={{ color: 'var(--gray-200)' }}>{form.email}</strong> is now <span style={{ color: '#f59e0b', fontWeight: 700 }}>pending admin approval</span>.
          </p>
          <p style={{ color: 'var(--gray-500)', fontSize: '.88rem', marginBottom: 32 }}>
            Our team will review your BVC credentials (<strong style={{ color: '#2dd4bf' }}>{form.bvc_number}</strong>) and notify you by email once your account is activated.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/login" className="btn btn-primary" style={{ background: '#e39179' }}>
              Go to Login
            </Link>
            <Link to="/" className="btn btn-secondary">
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px', background: 'radial-gradient(ellipse 80% 60% at 50% -10%, rgba(20,184,166,.1) 0%, transparent 70%)', ...teal }}>
      <div style={{ width: '100%', maxWidth: 520 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <Link to="/">
            <span style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', fontWeight: 900 }}>
              🐾 Paw<span className="brand-hub">Hub</span>
            </span>
          </Link>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 14, background: 'rgba(20,184,166,.1)', border: '1px solid rgba(20,184,166,.25)', borderRadius: 'var(--radius-full)', padding: '6px 16px' }}>
            <Stethoscope size={15} color="#2dd4bf" />
            <span style={{ fontSize: '.82rem', fontWeight: 700, color: '#2dd4bf' }}>Veterinary Doctor Registration</span>
          </div>
          <p style={{ color: 'var(--gray-400)', marginTop: 10, fontSize: '.9rem' }}>BVC-verified doctors only · Admin approval required</p>
        </div>

        <div className="card" style={{ padding: '36px 40px' }}>
          <StepIndicator current={step} />

          {err && (
            <div className="alert alert-error" style={{ marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              {err}
            </div>
          )}

          {/* ── Step 0: Identity ── */}
          {step === 0 && (
            <div style={{ animation: 'fadeIn .3s ease' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, marginBottom: 20, color: 'var(--gray-100)' }}>
                Personal Information
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">First Name</label>
                    <input className="form-input" name="first_name" placeholder="Rahim" value={form.first_name} onChange={handleChange} required style={{ borderColor: 'rgba(20,184,166,.3)' }} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Last Name</label>
                    <input className="form-input" name="last_name" placeholder="Uddin" value={form.last_name} onChange={handleChange} required style={{ borderColor: 'rgba(20,184,166,.3)' }} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input className="form-input" type="email" name="email" placeholder="doctor@vet.com" value={form.email} onChange={handleChange} required style={{ borderColor: 'rgba(20,184,166,.3)' }} />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone Number (optional)</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <span style={{ position: 'absolute', left: 12, color: 'var(--gray-400)', fontWeight: 600, fontSize: '.9rem' }}>+880</span>
                    <input className="form-input" name="phone" placeholder="1712345678" value={form.phone} onChange={handlePhoneChange} style={{ paddingLeft: 52, borderColor: 'rgba(20,184,166,.3)' }} />
                  </div>
                  <p style={{ fontSize: '.7rem', color: 'var(--gray-500)', marginTop: 4 }}>Used for emergency notifications and appointment reminders</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={nextStep} style={{ width: '100%', justifyContent: 'center', padding: '12px', background: '#e39179', marginTop: 4 }}>
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {/* ── Step 1: BVC Verification ── */}
          {step === 1 && (
            <div style={{ animation: 'fadeIn .3s ease' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, marginBottom: 8, color: 'var(--gray-100)' }}>
                BVC License Verification
              </h2>
              <p style={{ color: 'var(--gray-400)', fontSize: '.85rem', marginBottom: 20 }}>
                Enter your Bangladesh Veterinary Council registration number.
              </p>

              {/* BVC format info card */}
              <div style={{ background: 'rgba(20,184,166,.06)', border: '1px solid rgba(20,184,166,.2)', borderRadius: 'var(--radius-md)', padding: '14px 16px', marginBottom: 20 }}>
                <p style={{ fontSize: '.78rem', color: '#2dd4bf', fontWeight: 700, marginBottom: 8 }}>📋 BVC Number Format</p>
                <code style={{ display: 'block', fontSize: '.8rem', color: 'var(--gray-200)', background: 'rgba(0,0,0,.2)', padding: '8px 12px', borderRadius: 6, letterSpacing: '.04em' }}>
                  BVC-REG-DHK-07892-23
                </code>
                <div style={{ marginTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {[['BVC', 'Authority'], ['REG/PROV', 'License Type'], ['DHK', 'Division Code'], ['07892', 'Serial No.'], ['23', 'Year']].map(([code, desc]) => (
                    <span key={code} style={{ fontSize: '.68rem', background: 'rgba(20,184,166,.1)', border: '1px solid rgba(20,184,166,.2)', borderRadius: 4, padding: '2px 8px', color: '#2dd4bf' }}>
                      <strong>{code}</strong> = {desc}
                    </span>
                  ))}
                </div>
                <p style={{ fontSize: '.72rem', color: 'var(--gray-500)', marginTop: 10 }}>
                  Division codes: {DIVISION_CODES.join(', ')}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label" style={{ color: bvcStatus === 'valid' ? '#2dd4bf' : 'var(--gray-300)' }}>
                    BVC Registration Number *
                  </label>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <input
                      className="form-input"
                      name="bvc_number"
                      placeholder="BVC-REG-DHK-07892-23"
                      value={form.bvc_number}
                      onChange={handleChange}
                      style={{
                        borderColor: bvcStatus === 'valid' ? '#e39179' : bvcStatus === 'invalid' ? '#ef4444' : 'rgba(20,184,166,.3)',
                        fontFamily: 'monospace', letterSpacing: '.04em', flex: 1
                      }}
                    />
                    <button
                      type="button"
                      onClick={validateBvc}
                      disabled={!form.bvc_number.trim() || bvcStatus === 'checking' || bvcStatus === 'valid'}
                      style={{
                        padding: '0 20px',
                        borderRadius: 'var(--radius-md)',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '.82rem',
                        cursor: bvcStatus === 'checking' || bvcStatus === 'valid' ? 'default' : 'pointer',
                        background: bvcStatus === 'valid' ? '#e39179' : bvcStatus === 'invalid' ? '#ef4444' : 'rgba(20,184,166,.15)',
                        color: bvcStatus === 'valid' || bvcStatus === 'invalid' ? '#fff' : '#2dd4bf',
                        border: '1px solid rgba(20,184,166,.3)',
                        transition: 'all .3s',
                        flexShrink: 0,
                        minWidth: 90,
                      }}
                    >
                      {bvcStatus === 'checking' ? <span className="spinner spinner-sm" /> :
                       bvcStatus === 'valid' ? '✓ Valid' :
                       bvcStatus === 'invalid' ? '✗ Invalid' : 'Verify'}
                    </button>
                  </div>
                  {bvcStatus === 'valid' && (
                    <p style={{ color: '#e39179', fontSize: '.78rem', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <CheckCircle size={13} /> Format verified. Final verification is performed by admin.
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setStep(0)} style={{ flex: 1, justifyContent: 'center', padding: '12px' }}>
                    ← Back
                  </button>
                  <button type="button" className="btn btn-primary" onClick={nextStep} disabled={bvcStatus !== 'valid'} style={{ flex: 2, justifyContent: 'center', padding: '12px', background: bvcStatus === 'valid' ? '#e39179' : undefined }}>
                    Continue <ArrowRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Step 2: Security ── */}
          {step === 2 && (
            <form onSubmit={handleSubmit} style={{ animation: 'fadeIn .3s ease' }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, marginBottom: 20, color: 'var(--gray-100)' }}>
                Set Your Password
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      className="form-input"
                      type={showPass ? 'text' : 'password'}
                      name="password"
                      placeholder="••••••••"
                      value={form.password}
                      onChange={handleChange}
                      required
                      style={{ paddingRight: 44, borderColor: 'rgba(20,184,166,.3)' }}
                    />
                    <button type="button" onClick={() => setShowPass(p => !p)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer' }}>
                      {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                  <PasswordStrength password={form.password} />
                </div>

                <div className="form-group">
                  <label className="form-label">Confirm Password</label>
                  <input
                    className="form-input"
                    type="password"
                    name="password2"
                    placeholder="••••••••"
                    value={form.password2}
                    onChange={handleChange}
                    required
                    style={{
                      borderColor: form.password2 && form.password !== form.password2 ? '#ef4444' : 'rgba(20,184,166,.3)'
                    }}
                  />
                  {form.password2 && form.password !== form.password2 && (
                    <p style={{ color: '#ef4444', fontSize: '.75rem', marginTop: 4 }}>Passwords do not match</p>
                  )}
                </div>

                {/* Summary card */}
                <div style={{ background: 'rgba(20,184,166,.05)', border: '1px solid rgba(20,184,166,.15)', borderRadius: 'var(--radius-md)', padding: '14px 16px', fontSize: '.82rem' }}>
                  <p style={{ fontWeight: 700, color: '#2dd4bf', marginBottom: 8 }}>📋 Registration Summary</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, color: 'var(--gray-300)' }}>
                    <div><span style={{ color: 'var(--gray-500)' }}>Name:</span> Dr. {form.first_name} {form.last_name}</div>
                    <div><span style={{ color: 'var(--gray-500)' }}>Email:</span> {form.email}</div>
                    <div><span style={{ color: 'var(--gray-500)' }}>BVC:</span> <code style={{ color: '#2dd4bf' }}>{form.bvc_number}</code></div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setStep(1)} style={{ flex: 1, justifyContent: 'center', padding: '12px' }}>
                    ← Back
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 2, justifyContent: 'center', padding: '12px', background: '#e39179' }}>
                    {loading ? <span className="spinner spinner-sm" /> : <><ShieldCheck size={16} /> Submit Application</>}
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="divider" />
          <p style={{ textAlign: 'center', color: 'var(--gray-400)', fontSize: '.85rem' }}>
            Not a doctor?{' '}
            <Link to="/register" style={{ color: 'var(--orange-400)', fontWeight: 600 }}>Register as a regular user</Link>
          </p>
          <p style={{ textAlign: 'center', color: 'var(--gray-400)', fontSize: '.85rem', marginTop: 6 }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--orange-400)', fontWeight: 600 }}>Login</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
