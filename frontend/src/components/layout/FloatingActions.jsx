import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MessageCircle, ShoppingBag, Heart } from 'lucide-react'
import useAuthStore from '../../store/authStore'
import useChatStore from '../../store/chatStore'
import useCartStore from '../../store/cartStore'
import useWishlistStore from '../../store/wishlistStore'

export default function FloatingActions() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()
  const { unreadTotal } = useChatStore()
  const { getTotalItems: getCartCount, setModalOpen: setCartModalOpen } = useCartStore()
  const { items: wishlistItems, setModalOpen: setWishlistModalOpen } = useWishlistStore()

  // Only show floating buttons (cart, messenger, love) when user is signed in
  if (!isAuthenticated) return null

  // Don't show in admin dashboard
  if (user?.role === 'admin' && location.pathname === '/dashboard') return null

  const isChatPage = location.pathname === '/chat'
  const isShopPage = location.pathname.startsWith('/shop')
  const isCheckoutPage = location.pathname === '/shop/checkout'
  const cartCount = getCartCount ? getCartCount() : 0
  const wishlistCount = wishlistItems ? wishlistItems.length : 0

  const handleMessengerClick = () => {
    sessionStorage.setItem('pawhub_chat_return_to', location.pathname + location.search)
    navigate('/chat')
  }

  const handleCartClick = () => {
    setCartModalOpen(true)
  }

  const handleWishlistClick = () => {
    setWishlistModalOpen(true)
  }

  return (
    <div className="floating-actions-container">
      {/* Floating Love / Wishlist Button (only on Shop page) */}
      {isShopPage && (
        <button
          type="button"
          onClick={handleWishlistClick}
          className="floating-action-btn floating-wishlist-btn"
          aria-label="View Wishlist"
          title={`View Wishlist${wishlistCount > 0 ? ` (${wishlistCount} items)` : ''}`}
        >
          <Heart 
            size={21} 
            className="floating-action-icon" 
            fill={wishlistCount > 0 ? "rgba(99, 102, 241, 0.25)" : "none"} 
          />

          {wishlistCount > 0 && (
            <span className="floating-action-badge floating-wishlist-badge">
              {wishlistCount > 99 ? '99+' : wishlistCount}
            </span>
          )}
        </button>
      )}

      {/* Floating Cart Button (always on Shop page, or on other pages when cart has items) */}
      {!isCheckoutPage && (isShopPage || cartCount > 0) && (
        <button
          type="button"
          onClick={handleCartClick}
          className="floating-action-btn floating-cart-btn"
          aria-label="View Shopping Cart"
          title={`View Cart${cartCount > 0 ? ` (${cartCount} items)` : ''}`}
        >
          <ShoppingBag size={21} className="floating-action-icon" />

          {cartCount > 0 && (
            <span className="floating-action-badge floating-cart-badge">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </button>
      )}

      {/* Floating Messenger Button */}
      {!isChatPage && (
        <button
          type="button"
          onClick={handleMessengerClick}
          className="floating-action-btn floating-messenger-btn"
          aria-label="Open Messenger"
          title="Open Messenger"
        >
          <MessageCircle size={22} className="floating-action-icon" />

          {unreadTotal > 0 && (
            <span className="floating-action-badge floating-messenger-badge">
              {unreadTotal > 99 ? '99+' : unreadTotal}
            </span>
          )}
        </button>
      )}
    </div>
  )
}
