import { useState, useEffect } from 'react'
import {
  MapPin, Navigation, Copy, Check, Share2, ExternalLink,
  Locate, X, Compass, Globe, CheckCircle
} from 'lucide-react'
import toast from 'react-hot-toast'

export default function LocationShareModal({
  isOpen,
  onClose,
  title = 'Location Details',
  subtitle = '',
  location = '',
  locationName = '',
  latitude = null,
  longitude = null,
  isEditable = false,
  editable = false,
  onSave = null,
  onSaveLocation = null,
}) {
  const resolvedLocation = location || locationName || ''
  const resolvedEditable = Boolean(isEditable || editable)
  const resolvedOnSave = onSave || onSaveLocation

  const [activeTab, setActiveTab] = useState('view') // 'view' | 'edit'
  const [copied, setCopied] = useState(false)
  const [detectingGps, setDetectingGps] = useState(false)

  // Edit form state
  const [editAddress, setEditAddress] = useState(resolvedLocation)
  const [editLat, setEditLat] = useState(latitude !== null && latitude !== undefined ? latitude : '')
  const [editLng, setEditLng] = useState(longitude !== null && longitude !== undefined ? longitude : '')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    setEditAddress(resolvedLocation)
    setEditLat(latitude !== null && latitude !== undefined ? latitude : '')
    setEditLng(longitude !== null && longitude !== undefined ? longitude : '')
    setActiveTab('view')
  }, [resolvedLocation, latitude, longitude, isOpen])

  if (!isOpen) return null

  // Calculate Google Maps URLs
  const hasCoordinates = Boolean(editLat && editLng && !isNaN(parseFloat(editLat)) && !isNaN(parseFloat(editLng)))
  const query = hasCoordinates
    ? `${parseFloat(editLat)},${parseFloat(editLng)}`
    : (editAddress || resolvedLocation || 'Dhaka, Bangladesh')

  const mapsUrl = hasCoordinates
    ? `https://www.google.com/maps/search/?api=1&query=${parseFloat(editLat)},${parseFloat(editLng)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

  const directionsUrl = hasCoordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${parseFloat(editLat)},${parseFloat(editLng)}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`

  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&t=&z=15&ie=UTF8&iwloc=&output=embed`

  // Copy link
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(mapsUrl)
      setCopied(true)
      toast.success('Google Maps location link copied! 📋')
      setTimeout(() => setCopied(false), 2500)
    } catch (err) {
      toast.error('Could not copy link')
    }
  }

  // Native Web Share
  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${title} on Google Maps`,
          text: `Check out the location for ${title} (${editAddress || resolvedLocation}) on Google Maps:`,
          url: mapsUrl,
        })
      } catch (e) {
        // User cancelled share
      }
    } else {
      handleCopyLink()
    }
  }

  // Auto-detect GPS location
  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.')
      return
    }

    setDetectingGps(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))
        setEditLat(lat)
        setEditLng(lng)

        // Reverse-geocode to get friendly address if available
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
          const data = await res.json()
          if (data && data.display_name) {
            const parts = data.display_name.split(', ')
            const shortLoc = parts.slice(0, 3).join(', ')
            setEditAddress(shortLoc)
          }
        } catch (e) {
          if (!editAddress) {
            setEditAddress(`GPS Location (${lat}, ${lng})`)
          }
        }

        setDetectingGps(false)
        toast.success(`Location captured: ${lat}, ${lng} 📍`)
      },
      (err) => {
        setDetectingGps(false)
        toast.error(`GPS Error: ${err.message || 'Permission denied'}`)
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  // Direct GPS Share: 1-click acquires live GPS coordinates and directly opens native share / copies map link
  const handleDirectGpsShare = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.')
      return
    }

    setDetectingGps(true)
    const toastId = toast.loading('Acquiring high-accuracy GPS coordinates... 🛰️')

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6))
        const lng = Number(pos.coords.longitude.toFixed(6))

        setEditLat(lat)
        setEditLng(lng)

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
          const data = await res.json()
          if (data && data.display_name) {
            const parts = data.display_name.split(', ')
            const shortLoc = parts.slice(0, 3).join(', ')
            setEditAddress(shortLoc)
          }
        } catch (e) {
          if (!editAddress) {
            setEditAddress(`GPS Location (${lat}, ${lng})`)
          }
        }

        const directGpsUrl = `https://www.google.com/maps?q=${lat},${lng}`
        toast.dismiss(toastId)
        setDetectingGps(false)

        if (resolvedOnSave) {
          resolvedOnSave({
            location: editAddress || `GPS Location (${lat}, ${lng})`,
            latitude: lat,
            longitude: lng,
          }).catch(() => {})
        }

        if (navigator.share) {
          try {
            await navigator.share({
              title: `${title} - Live GPS Google Maps`,
              text: `📍 Find ${title} directly at our exact live GPS location on Google Maps:`,
              url: directGpsUrl,
            })
            toast.success(`Direct GPS location shared! (${lat}, ${lng}) 🗺️`)
          } catch (err) {
            if (err.name !== 'AbortError') {
              await navigator.clipboard.writeText(directGpsUrl)
              toast.success(`Google Maps GPS link copied: ${directGpsUrl} 📋`)
            }
          }
        } else {
          await navigator.clipboard.writeText(directGpsUrl)
          toast.success(`Google Maps GPS link copied to clipboard! (${lat}, ${lng}) 📋`)
        }
      },
      (err) => {
        toast.dismiss(toastId)
        setDetectingGps(false)
        toast.error(`GPS Error: ${err.message || 'Location permission denied'}`)
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    )
  }

  // Handle Save
  const handleSaveLocation = async (e) => {
    e.preventDefault()
    if (!resolvedOnSave) return
    setIsSaving(true)
    try {
      await resolvedOnSave({
        location: editAddress.trim(),
        latitude: editLat ? parseFloat(editLat) : null,
        longitude: editLng ? parseFloat(editLng) : null,
      })
      toast.success('Location updated successfully! 🗺️')
      setActiveTab('view')
    } catch (err) {
      toast.error(err?.message || 'Failed to save location.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.72)',
        backdropFilter: 'blur(8px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        animation: 'fadeIn 0.2s ease-out'
      }}
    >
      <div
        className="modal-box no-scrollbar"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          background: 'var(--gray-800)',
          color: 'var(--gray-100)',
          borderRadius: 24,
          border: '1.5px solid var(--border-color, rgba(128,128,128,0.2))',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.4), 0 0 30px rgba(255, 107, 26, 0.12)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '90vh',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--border-color, rgba(128,128,128,0.15))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'rgba(255, 107, 26, 0.05)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #ff6b1a 0%, #ea580c 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(255, 107, 26, 0.35)',
                color: '#ffffff',
                flexShrink: 0
              }}
            >
              <Compass size={22} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3
                  style={{
                    fontFamily: 'var(--font-display, Outfit, sans-serif)',
                    fontSize: '1.18rem',
                    fontWeight: 800,
                    margin: 0,
                    color: 'var(--gray-100)',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                  title={title}
                >
                  {title}
                </h3>
                {subtitle && (
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: 20,
                      background: 'rgba(255, 107, 26, 0.14)',
                      color: 'var(--orange-500)',
                      border: '1px solid rgba(255, 107, 26, 0.3)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {subtitle}
                  </span>
                )}
              </div>
              <p
                style={{
                  margin: '4px 0 0 0',
                  fontSize: '0.82rem',
                  color: 'var(--gray-400)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
                title={editAddress || resolvedLocation}
              >
                <MapPin size={13} style={{ color: 'var(--orange-500)', flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {editAddress || resolvedLocation || 'Location available on Google Maps'}
                </span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="modal-close"
            style={{
              background: 'var(--card-bg-light, rgba(128, 128, 128, 0.08))',
              border: 'none',
              width: 32,
              height: 32,
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--gray-400)',
              cursor: 'pointer',
              transition: 'all 0.2s',
              flexShrink: 0,
              marginLeft: 8
            }}
          >
            <X size={17} />
          </button>
        </div>

        {/* Optional Staff/Owner Tabs */}
        {resolvedEditable && (
          <div style={{
            display: 'flex',
            borderBottom: '1px solid var(--border-color, rgba(128,128,128,0.15))',
            padding: '4px 20px 0',
            gap: 10,
            background: 'var(--card-bg-light, rgba(128,128,128,0.02))'
          }}>
            <button
              type="button"
              onClick={() => setActiveTab('view')}
              style={{
                padding: '8px 14px',
                border: 'none',
                background: 'transparent',
                borderBottom: activeTab === 'view' ? '2.5px solid var(--orange-500)' : '2.5px solid transparent',
                color: activeTab === 'view' ? 'var(--orange-500)' : 'var(--gray-400)',
                fontWeight: 700,
                fontSize: '.82rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              📍 Live Map & Share
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('edit')}
              style={{
                padding: '8px 14px',
                border: 'none',
                background: 'transparent',
                borderBottom: activeTab === 'edit' ? '2.5px solid var(--orange-500)' : '2.5px solid transparent',
                color: activeTab === 'edit' ? 'var(--orange-500)' : 'var(--gray-400)',
                fontWeight: 700,
                fontSize: '.82rem',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
            >
              ✏️ Set Address & Coordinates
            </button>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          
          {activeTab === 'view' && (
            <>
              {/* Direct GPS Share Hero Banner for Staff / Users */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 14,
                  background: 'rgba(255, 107, 26, 0.08)',
                  border: '1.5px solid rgba(255, 107, 26, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: 'linear-gradient(135deg, #ff6b1a 0%, #ea580c 100%)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 10px rgba(255, 107, 26, 0.35)',
                    flexShrink: 0
                  }}>
                    <Locate size={18} className={detectingGps ? 'animate-spin' : ''} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '.86rem', color: 'var(--gray-100)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      Direct GPS Location Share
                      <span style={{ fontSize: '.65rem', padding: '1px 5px', borderRadius: 4, background: '#10b981', color: '#fff', fontWeight: 800 }}>LIVE</span>
                    </div>
                    <div style={{ fontSize: '.74rem', color: 'var(--gray-400)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      Acquire live device GPS pin & share via Google Maps
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDirectGpsShare}
                  disabled={detectingGps}
                  style={{
                    background: 'linear-gradient(135deg, #ff6b1a 0%, #ea580c 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: 10,
                    padding: '8px 13px',
                    fontSize: '.8rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    boxShadow: '0 4px 12px rgba(255, 107, 26, 0.35)',
                    flexShrink: 0,
                    transition: 'all 0.2s ease'
                  }}
                >
                  <Share2 size={13} /> {detectingGps ? 'Locating…' : 'Share GPS Pin'}
                </button>
              </div>

              {/* Interactive Google Map Iframe */}
              <div
                style={{
                  width: '100%',
                  height: 190,
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1.5px solid var(--border-color, rgba(128, 128, 128, 0.2))',
                  marginBottom: 14,
                  position: 'relative',
                  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.15)',
                  background: '#1e293b',
                }}
              >
                <iframe
                  title={`Map for ${title}`}
                  width="100%"
                  height="100%"
                  frameBorder="0"
                  scrolling="no"
                  marginHeight="0"
                  marginWidth="0"
                  src={embedUrl}
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                />
                <div
                  style={{
                    position: 'absolute',
                    bottom: 8,
                    left: 10,
                    background: 'rgba(15, 23, 42, 0.88)',
                    backdropFilter: 'blur(8px)',
                    padding: '3px 8px',
                    borderRadius: 20,
                    fontSize: '0.7rem',
                    color: '#ffffff',
                    fontWeight: 600,
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Globe size={11} color="#ff6b1a" />
                  <span>Google Maps Live View</span>
                </div>
              </div>

              {/* Quick Actions Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                {/* Open in Google Maps */}
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(255, 107, 26, 0.12)',
                    color: 'var(--orange-500)',
                    border: '1.5px solid rgba(255, 107, 26, 0.35)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    textDecoration: 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  <ExternalLink size={15} />
                  <span>Open in Maps</span>
                </a>

                {/* Get Directions */}
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(37, 99, 235, 0.12)',
                    color: '#2563eb',
                    border: '1.5px solid rgba(37, 99, 235, 0.35)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    textDecoration: 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  <Navigation size={15} />
                  <span>Get Directions</span>
                </a>

                {/* Copy Map Link */}
                <button
                  type="button"
                  onClick={handleCopyLink}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--card-bg-light, rgba(128, 128, 128, 0.08))',
                    color: copied ? 'var(--green-500)' : 'var(--gray-100)',
                    border: `1.5px solid ${copied ? 'rgba(52, 211, 153, 0.5)' : 'var(--border-color, rgba(128, 128, 128, 0.25))'}`,
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? 'Link Copied!' : 'Copy Map Link'}</span>
                </button>

                {/* Native Share */}
                <button
                  type="button"
                  onClick={handleNativeShare}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(147, 51, 234, 0.12)',
                    color: '#9333ea',
                    border: '1.5px solid rgba(147, 51, 234, 0.35)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                >
                  <Share2 size={15} />
                  <span>Share Location</span>
                </button>
              </div>

              {/* Coordinates Details Pill */}
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: 'var(--card-bg-light, rgba(128, 128, 128, 0.05))',
                  border: '1px solid var(--border-color, rgba(128, 128, 128, 0.15))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  color: 'var(--gray-400)',
                }}
              >
                <span>GPS Coordinates:</span>
                <span style={{ fontFamily: 'monospace', color: 'var(--gray-100)', fontWeight: 700 }}>
                  {hasCoordinates ? `${parseFloat(editLat).toFixed(4)}° N, ${parseFloat(editLng).toFixed(4)}° E` : 'Geocoded by City/Address'}
                </span>
              </div>
            </>
          )}

          {/* ── Staff / Seller Edit Tab ── */}
          {activeTab === 'edit' && resolvedEditable && (
            <form onSubmit={handleSaveLocation} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--orange-500)', letterSpacing: '0.04em' }}>
                  Update Google Maps Pin
                </span>

                <button
                  type="button"
                  onClick={handleDetectGps}
                  disabled={detectingGps}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '5px 12px',
                    borderRadius: 20,
                    background: 'rgba(56, 189, 248, 0.15)',
                    color: '#0284c7',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Locate size={13} className={detectingGps ? 'animate-spin' : ''} />
                  <span>{detectingGps ? 'Detecting GPS…' : 'Use My GPS'}</span>
                </button>
              </div>

              {/* Address input */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--gray-200)', marginBottom: 5 }}>
                  Physical Location Address / Area
                </label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="e.g. House 12, Road 5, Mirpur, Dhaka"
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--gray-900, rgba(128,128,128,0.08))',
                    border: '1.5px solid var(--border-color, rgba(128,128,128,0.25))',
                    color: 'var(--gray-100)',
                    fontSize: '0.86rem',
                    outline: 'none',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              {/* Latitude & Longitude inputs */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--gray-200)', marginBottom: 5 }}>
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editLat}
                    onChange={(e) => setEditLat(e.target.value)}
                    placeholder="e.g. 23.8103"
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--gray-900, rgba(128,128,128,0.08))',
                      border: '1.5px solid var(--border-color, rgba(128,128,128,0.25))',
                      color: 'var(--gray-100)',
                      fontSize: '0.82rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--gray-200)', marginBottom: 5 }}>
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={editLng}
                    onChange={(e) => setEditLng(e.target.value)}
                    placeholder="e.g. 90.4125"
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'var(--gray-900, rgba(128,128,128,0.08))',
                      border: '1.5px solid var(--border-color, rgba(128,128,128,0.25))',
                      color: 'var(--gray-100)',
                      fontSize: '0.82rem',
                      outline: 'none',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('view')}
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1, justifyContent: 'center' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{
                    flex: 1,
                    padding: '10px 16px',
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #ff6b1a 0%, #ea580c 100%)',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 800,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    boxShadow: '0 4px 14px rgba(255, 107, 26, 0.4)',
                  }}
                >
                  {isSaving ? <span className="spinner spinner-sm" /> : <><CheckCircle size={15} /> Save Location</>}
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  )
}
