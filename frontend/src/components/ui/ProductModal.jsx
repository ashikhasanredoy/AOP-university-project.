import React, { useState } from 'react'
import { X, Info, Calendar, Package, Tag, User, Mail, Phone, ShoppingBag, ShoppingCart, Heart, Star, CheckCircle, ShieldCheck, MapPin } from 'lucide-react'
import { formatDate } from '../../utils/helpers'
import useCartStore from '../../store/cartStore'
import useWishlistStore from '../../store/wishlistStore'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import LocationShareModal from './LocationShareModal'

export default function ProductModal({ isOpen, onClose, product }) {
  if (!isOpen || !product) return null

  const { addItem } = useCartStore()
  const { toggleWishlist, isInWishlist } = useWishlistStore()
  const { isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  const quantity = 1
  const [locationModalOpen, setLocationModalOpen] = useState(false)

  const inWishlist = isInWishlist(product.id)
  const finalPrice = parseFloat(product.final_price || product.price || 0)
  const originalPrice = parseFloat(product.price || 0)
  const hasDiscount = product.discount_percent > 0

  const handleAddToCart = () => {
    if (!isAuthenticated) {
      toast.error('Please login to add items to your cart!')
      navigate('/login')
      return
    }
    for (let i = 0; i < quantity; i++) {
      addItem(product)
    }
    toast.success(`${quantity}x ${product.name} added to cart! 🛒`)
    onClose()
  }

  const handleWishlist = () => {
    if (!isAuthenticated) {
      toast.error('Please login to manage your wishlist! 🧡')
      navigate('/login')
      return
    }
    toggleWishlist(product)
    toast.success(inWishlist ? 'Removed from wishlist' : 'Saved to wishlist! 🧡')
  }

  const DetailItem = ({ icon: Icon, label, value, color = 'var(--orange-500)', bg = 'rgba(216, 117, 89,0.1)' }) => (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 14px',
      background: 'rgba(255, 255, 255, 0.03)',
      border: '1px solid rgba(255, 255, 255, 0.06)',
      borderRadius: '14px',
      transition: 'all 0.2s ease'
    }}>
      <div style={{ 
        width: 36, height: 36, borderRadius: '10px', 
        background: bg, 
        color: color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0
      }}>
        <Icon size={18} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ fontSize: '0.72rem', color: 'var(--gray-500)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 700 }}>{label}</p>
        <p style={{ fontSize: '0.9rem', color: 'var(--gray-200)', margin: 0, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value || 'N/A'}</p>
      </div>
    </div>
  )

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
      <div
        className="modal-box"
        style={{
          maxWidth: '640px',
          width: '100%',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
          borderRadius: '24px',
          background: 'var(--gray-900)',
          border: '1px solid var(--gray-800)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* ── Scrollable Body ── */}
        <div style={{ overflowY: 'auto', flex: 1, paddingBottom: 20 }}>
          {/* Banner Image Container */}
          <div style={{ 
            height: '240px', 
            background: [
              'linear-gradient(135deg, #ede9fe 0%, #e0f2fe 100%)',
              'linear-gradient(135deg, #f8e8e2 0%, #dbeafe 100%)',
              'linear-gradient(135deg, #f3e8ff 0%, #e0f2fe 100%)',
              'linear-gradient(135deg, #e0f2fe 0%, #ede9fe 100%)'
            ][(product.id || 0) % 4], 
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            borderBottom: '1px solid var(--gray-800)'
          }}>
            {product.image ? (
              <img
                src={product.image}
                alt={product.name}
                style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', borderRadius: '14px', boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)', transition: 'transform 0.3s ease' }}
              />
            ) : (
              <span style={{ fontSize: '4.5rem' }}>📦</span>
            )}

            {/* Top Close Button */}
            <button
              onClick={onClose}
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'rgba(0,0,0,0.6)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                zIndex: 10
              }}
              title="Close modal"
            >
              <X size={18} />
            </button>
            
            {/* Discount Badge */}
            {hasDiscount && (
              <div style={{ 
                position: 'absolute', top: 14, left: 14, 
                background: 'linear-gradient(135deg, #d87559 0%, #c26247 100%)',
                color: 'white', 
                padding: '6px 12px', borderRadius: '10px', 
                fontWeight: 800, fontSize: '0.82rem',
                boxShadow: '0 4px 12px rgba(234, 88, 12, 0.4)',
                letterSpacing: '0.02em'
              }}>
                {product.discount_percent}% OFF
              </div>
            )}

            {/* Stock Tag */}
            <div style={{
              position: 'absolute',
              bottom: 12,
              right: 14,
              background: product.stock > 0 ? 'rgba(16,185,129,0.9)' : 'rgba(239,68,68,0.9)',
              color: '#fff',
              fontSize: '0.75rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '20px',
              backdropFilter: 'blur(6px)'
            }}>
              {product.stock > 0 ? `In Stock (${product.stock})` : 'Out of Stock'}
            </div>
          </div>

          {/* Product Details Section */}
          <div style={{ padding: '24px 28px 10px' }}>
            {/* Title & Category Tag */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <span style={{
                  background: product.category === 'food' ? 'rgba(216, 117, 89,0.15)' : 'rgba(59,130,246,0.15)',
                  color: product.category === 'food' ? 'var(--orange-400)' : 'var(--blue-400)',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  padding: '3px 10px',
                  borderRadius: '20px',
                  textTransform: 'uppercase'
                }}>
                  {product.category === 'food' ? '🍖 Pet Food' : '🎾 Accessory & Gear'}
                </span>
                {product.brand && (
                  <span style={{ color: 'var(--gray-400)', fontSize: '0.84rem', fontWeight: 600 }}>
                    by <strong style={{ color: 'var(--gray-200)' }}>{product.brand}</strong>
                  </span>
                )}
              </div>

              <h2 style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--gray-100)', lineHeight: 1.35, margin: 0 }}>
                {product.name}
              </h2>
            </div>

            {/* Description */}
            <div style={{
              background: 'rgba(255, 255, 255, 0.02)',
              border: '1px solid rgba(255, 255, 255, 0.05)',
              borderRadius: '14px',
              padding: '14px 16px',
              marginBottom: 20
            }}>
              <p style={{ color: 'var(--gray-300)', fontSize: '0.92rem', lineHeight: 1.6, margin: 0 }}>
                {product.description || 'Premium authentic pet supply item tested for safety, nutrition, and pet happiness.'}
              </p>
            </div>

            {/* Spec Matrix */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px', marginBottom: 20 }}>
              <DetailItem icon={Tag} label="Brand" value={product.brand || 'Authentic'} color="#d87559" bg="rgba(216, 117, 89,0.12)" />
              <DetailItem icon={Package} label="Package Weight" value={product.weight || 'Standard'} color="#3b82f6" bg="rgba(59,130,246,0.12)" />
              <DetailItem icon={Calendar} label="Production Date" value={product.production_date ? formatDate(product.production_date) : 'Fresh Batch'} color="#10b981" bg="rgba(16,185,129,0.12)" />
              <DetailItem icon={Calendar} label="Expiry Date" value={product.expiry_date ? formatDate(product.expiry_date) : 'Long Shelf Life'} color="#8b5cf6" bg="rgba(139,92,246,0.12)" />
              <DetailItem icon={ShoppingBag} label="Availability" value={product.stock > 0 ? `${product.stock} units available` : 'Restocking Soon'} color="#ec4899" bg="rgba(236,72,153,0.12)" />
              <DetailItem icon={ShieldCheck} label="Authenticity" value="100% Genuine Guaranteed" color="#e39179" bg="rgba(20,184,166,0.12)" />
            </div>

            {/* Verified Seller Information Card */}
            <div style={{ 
              padding: '16px 18px', 
              background: 'linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.01) 100%)', 
              borderRadius: '16px',
              border: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 12
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, #d87559, #ef4444)',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: '1rem'
                  }}>
                    {product.seller_details?.username ? product.seller_details.username[0].toUpperCase() : 'S'}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <strong style={{ color: 'var(--gray-100)', fontSize: '0.92rem' }}>
                        @{product.seller_details?.username || 'verified_shop'}
                      </strong>
                      <CheckCircle size={14} color="#10b981" />
                    </div>
                    <span style={{ color: 'var(--gray-500)', fontSize: '0.78rem' }}>PawHub Verified Partner Store</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(250,204,21,0.12)', padding: '4px 10px', borderRadius: '12px' }}>
                  <Star size={14} fill="#facc15" color="#facc15" />
                  <span style={{ color: '#facc15', fontSize: '0.84rem', fontWeight: 800 }}>
                    {product.seller_details?.rating_avg ? product.seller_details.rating_avg.toFixed(1) : '4.9'}
                  </span>
                  <span style={{ color: 'var(--gray-400)', fontSize: '0.76rem' }}>
                    ({product.seller_details?.total_reviews || 24} reviews)
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 10 }}>
                {product.seller_details?.location && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-300)', fontSize: '0.82rem' }}>
                    <MapPin size={14} color="var(--orange-400)" /> {product.seller_details.location}
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-400)', fontSize: '0.82rem' }}>
                  <Mail size={14} color="var(--gray-500)" /> {product.seller_details?.email || 'support@pawhub.bd'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gray-400)', fontSize: '0.82rem' }}>
                  <Phone size={14} color="var(--gray-500)" /> {product.seller_details?.phone || '+880 1700-000000'}
                </div>
                <button
                  type="button"
                  onClick={() => setLocationModalOpen(true)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: '8px',
                    background: 'rgba(216, 117, 89,0.12)',
                    border: '1px solid rgba(216, 117, 89,0.3)',
                    color: 'var(--orange-400)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    marginLeft: 'auto'
                  }}
                  title="View seller store on Google Maps & Share"
                >
                  <MapPin size={13} /> 📍 Google Map & Share
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Sticky Bottom Action Bar ── */}
        <div style={{
          padding: '16px 28px',
          background: 'var(--gray-800)',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16
        }}>
          {/* Price Tag */}
          <div>
            <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>
              Final Price
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ color: 'var(--orange-400)', fontSize: '1.45rem', fontWeight: 900, fontFamily: 'var(--font-display)' }}>
                ৳{finalPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              {hasDiscount && (
                <span style={{ color: 'var(--gray-500)', fontSize: '0.92rem', textDecoration: 'line-through' }}>
                  ৳{originalPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Wishlist Button */}
            <button
              onClick={handleWishlist}
              style={{
                width: 44,
                height: 44,
                borderRadius: '14px',
                border: inWishlist ? '1px solid rgba(236,72,153,0.4)' : '1px solid var(--border-color)',
                background: inWishlist ? 'rgba(236,72,153,0.12)' : 'var(--gray-900)',
                color: inWishlist ? '#ec4899' : 'var(--gray-100)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease'
              }}
              title={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart size={20} fill={inWishlist ? '#ec4899' : 'none'} />
            </button>

            {/* Add to Cart Button */}
            <button
              onClick={handleAddToCart}
              disabled={product.stock <= 0}
              className="btn btn-primary"
              style={{
                padding: '12px 24px',
                borderRadius: '14px',
                fontWeight: 800,
                fontSize: '0.95rem',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 4px 16px rgba(216, 117, 89,0.3)',
                cursor: product.stock <= 0 ? 'not-allowed' : 'pointer',
                opacity: product.stock <= 0 ? 0.6 : 1
              }}
            >
              <ShoppingCart size={18} />
              {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
            </button>
          </div>
        </div>
      </div>

      {/* Location Share Modal for Shop / Seller */}
      <LocationShareModal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title={product.seller_details?.first_name ? `${product.seller_details.first_name}'s Store` : `@${product.seller_details?.username || 'Shop'} Store`}
        subtitle="Shop Location & Directions"
        locationName={product.seller_details?.location || 'PawHub Verified Partner Store, Dhaka, Bangladesh'}
        latitude={product.seller_details?.latitude}
        longitude={product.seller_details?.longitude}
      />
    </div>
  )
}
