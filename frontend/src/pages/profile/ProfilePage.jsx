import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, Save, Camera, Trash2, Mail, Phone, MapPin, Calendar, ShieldCheck, Sparkles } from 'lucide-react'
import { getProfile, updateProfile, deleteProfile } from '../../api/authApi'
import useAuthStore from '../../store/authStore'
import { errorMessage, formatDate } from '../../utils/helpers'
import toast from 'react-hot-toast'
import ConfirmModal from '../../components/ui/ConfirmModal'
import ChangePasswordCard from '../../components/profile/ChangePasswordCard'

export default function ProfilePage() {
  const navigate = useNavigate()
  const { setUser, logout } = useAuthStore()
  const [profileData, setProfileData] = useState(null)
  const [form, setForm] = useState({ username: '', phone: '', location: '', bio: '', email: '' })
  const [avatar, setAvatar] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')
  const [confirmState, setConfirmState] = useState({ isOpen: false })

  useEffect(() => {
    getProfile().then(({ data }) => {
      setProfileData(data)
      setForm({ 
        username: data.username || '', 
        phone: data.phone || '', 
        location: data.location || '', 
        bio: data.bio || '',
        email: data.email || '' 
      })
      if (data.avatar) setPreview(data.avatar)
    }).finally(() => setLoading(false))
  }, [])

  const handleAvatarChange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    setAvatar(file)
    setPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true); setErr('')
    try {
      const fd = new FormData()
      fd.append('username', form.username)
      fd.append('phone', form.phone)
      fd.append('location', form.location)
      fd.append('bio', form.bio)
      if (avatar) fd.append('avatar', avatar)
      const { data } = await updateProfile(fd)
      setUser(data)
      setProfileData(data)
      toast.success('Profile updated successfully! ✓')
    } catch (e) {
      setErr(errorMessage(e))
    } finally { setSaving(false) }
  }

  const requestDeleteAccount = () => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Account',
      message: 'Are you absolutely sure you want to delete your account? All your pets, shelters, and services will be permanently removed.',
      confirmText: 'Delete Account',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState({ isOpen: false })
        setLoading(true)
        try {
          await deleteProfile()
          logout()
          toast.success('Your account has been permanently deleted.')
          navigate('/')
        } catch (e) {
          toast.error(errorMessage(e))
          setLoading(false)
        }
      }
    })
  }

  if (loading) return <div style={{ padding: '80px 0', display: 'flex', justifyContent: 'center' }}><div className="spinner" /></div>

  return (
    <div className="container page-wrapper" style={{ maxWidth: 1240, margin: '0 auto', padding: '24px 20px 60px' }}>
      {/* Page Title */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ 
          fontFamily: 'var(--font-display)', 
          fontSize: '2.2rem', 
          fontWeight: 800, 
          marginBottom: 6,
          letterSpacing: '-0.02em',
          background: 'linear-gradient(135deg, var(--gray-100) 0%, var(--orange-400) 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent'
        }}>
          My Profile
        </h1>
        <p style={{ color: 'var(--gray-400)', fontSize: '1rem', margin: 0 }}>
          Manage your personal account details, credentials, and profile presence.
        </p>
      </div>

      {err && <div className="alert alert-error" style={{ marginBottom: 24 }}>{err}</div>}

      {/* Hero Profile Banner Card (Full Width) */}
      <div className="card" style={{ 
        padding: '24px 30px', 
        marginBottom: 28, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 20,
        background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255, 107, 26,0.04) 100%)',
        border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 'var(--radius-xl)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
          {/* Avatar with Camera upload trigger */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            {preview ? (
              <img 
                src={preview} 
                alt="avatar" 
                style={{ width: 92, height: 92, borderRadius: '24px', objectFit: 'cover', border: '3px solid var(--orange-500)', boxShadow: '0 8px 24px rgba(255, 107, 26,0.25)' }} 
              />
            ) : (
              <div className="avatar" style={{ width: 92, height: 92, fontSize: '1.9rem', borderRadius: '24px', background: 'linear-gradient(135deg, var(--orange-500) 0%, #ea580c 100%)', color: '#fff', fontWeight: 800 }}>
                {form.username?.slice(0, 2).toUpperCase() || 'PH'}
              </div>
            )}
            <label 
              htmlFor="avatar-input" 
              title="Upload new photo"
              style={{
                position: 'absolute', bottom: -4, right: -4, background: 'var(--orange-500)', borderRadius: '10px',
                width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', border: '2.5px solid var(--gray-900, #0f0f1a)', boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
                transition: 'all 0.2s ease'
              }} 
              onMouseOver={e => e.currentTarget.style.transform = 'scale(1.1)'} 
              onMouseOut={e => e.currentTarget.style.transform = 'scale(1)'}
            >
              <Camera size={15} color="#fff" />
              <input id="avatar-input" type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
            </label>
          </div>

          {/* User Meta Information */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--gray-100)', margin: 0 }}>
                {form.username || 'User'}
              </h2>
              <span className="badge badge-orange" style={{ textTransform: 'capitalize', fontWeight: 700, fontSize: '.76rem', padding: '3px 10px' }}>
                {profileData?.role ? profileData.role.replace('_', ' ') : 'Pet Owner'}
              </span>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', color: 'var(--gray-400)', fontSize: '.86rem' }}>
              {profileData?.email && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Mail size={14} color="var(--orange-400)" /> {profileData.email}
                </span>
              )}
              {form.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MapPin size={14} color="var(--orange-400)" /> {form.location}
                </span>
              )}
              {profileData?.created_at && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={14} color="var(--orange-400)" /> Member since {formatDate(profileData.created_at)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action button */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <label 
            htmlFor="avatar-input" 
            className="btn btn-secondary btn-sm" 
            style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 14px' }}
          >
            <Camera size={14} /> Change Photo
          </label>
          <span style={{ fontSize: '.74rem', color: 'var(--gray-500)' }}>JPG, PNG or WEBP up to 5MB</span>
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div className="profile-layout-grid" style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 24, alignItems: 'start' }}>
        {/* Left Column: Personal Information Form */}
        <div className="card" style={{ padding: 32, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <User size={20} color="var(--orange-400)" />
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--gray-100)', margin: 0 }}>
              Personal Information
            </h3>
          </div>
          <p style={{ color: 'var(--gray-400)', fontSize: '.88rem', marginBottom: 24 }}>
            Update your public display name, phone, location, and bio.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Display Name *</label>
                <input 
                  className="form-input" 
                  name="username" 
                  value={form.username} 
                  onChange={e => setForm(f => ({ ...f, username: e.target.value }))} 
                  required
                  placeholder="e.g. Ashik Hasan"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email Address (Account ID)</label>
                <input 
                  className="form-input" 
                  value={profileData?.email || form.email || ''} 
                  disabled 
                  style={{ opacity: 0.7, cursor: 'not-allowed', background: 'rgba(0,0,0,0.08)' }} 
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input 
                  className="form-input" 
                  name="phone" 
                  placeholder="+880 1700-000000" 
                  value={form.phone} 
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Primary Location</label>
                <input 
                  className="form-input" 
                  name="location" 
                  placeholder="e.g. Dhaka, Bangladesh" 
                  value={form.location} 
                  onChange={e => setForm(f => ({ ...f, location: e.target.value }))} 
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Professional & Personal Bio</label>
              <textarea 
                className="form-textarea" 
                placeholder="Describe your experience and love for animals..." 
                value={form.bio} 
                onChange={e => setForm(f => ({ ...f, bio: e.target.value }))} 
                style={{ minHeight: 130 }} 
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-start', paddingTop: 6 }}>
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={saving} 
                style={{ padding: '11px 26px', fontSize: '.95rem', fontWeight: 700, gap: 8 }}
              >
                {saving ? <span className="spinner spinner-sm" /> : <><Save size={16} /> Update Profile</>}
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Security Settings & Account Deletion */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Change Password Card */}
          <ChangePasswordCard style={{ marginTop: 0 }} />

          {/* Permanent Deletion Danger Zone */}
          <div className="card" style={{ padding: 28, border: '1px solid rgba(239, 68, 68, 0.2)', background: 'rgba(239, 68, 68, 0.02)' }}>
            <h3 style={{ fontWeight: 800, color: '#f87171', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8, fontSize: '1.15rem' }}>
              <Trash2 size={18} /> Permanent Deletion
            </h3>
            <p style={{ color: 'var(--gray-400)', fontSize: '.88rem', marginBottom: 18, lineHeight: 1.55 }}>
              Warning: deleting your account is irreversible. All records, blogs, and patient consultations will be permanently erased from our servers.
            </p>
            <button onClick={requestDeleteAccount} className="btn btn-danger btn-sm" style={{ fontWeight: 700, padding: '9px 16px' }}>
              Delete My Account
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal {...confirmState} onCancel={() => setConfirmState({ isOpen: false })} />
    </div>
  )
}
