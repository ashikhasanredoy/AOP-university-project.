import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search, Send, MessageSquare, Paperclip, MessageCircle,
  Check, CheckCheck, User, Building2, ShoppingBag, X,
  ArrowLeft, Sparkles, ShieldCheck, Image as ImageIcon
} from 'lucide-react'
import useChatStore from '../../store/chatStore'
import useAuthStore from '../../store/authStore'
import useStatusStore from '../../store/statusStore'
import api from '../../api/axiosInstance'
import toast from 'react-hot-toast'
import { formatDistanceToNow } from 'date-fns'
import { capitalize } from '../../utils/helpers'
import '../../styles/chatPage.css'

// Helper to format user display name with doctor title prefix
const getUserDisplayName = (u) => {
  if (!u) return 'User'
  if (u.first_name || u.last_name) {
    const isDoctor = u.role === 'doctor'
    const hasDrPrefix = u.first_name?.toLowerCase().includes('dr') || u.last_name?.toLowerCase().includes('dr')
    const prefix = isDoctor && !hasDrPrefix ? 'Dr. ' : ''
    return `${prefix}${u.first_name || ''} ${u.last_name || ''}`.trim()
  }
  return u.username || 'User'
}

// Helper to highlight matching letters/words in search results (Messenger-style)
const highlightMatch = (text, query) => {
  if (!text || !query || !query.trim()) return text
  const rawTokens = query.trim().split(/\s+/).filter(Boolean)
  if (!rawTokens.length) return text

  // Escape special regex characters and sort by length descending
  const escapedTokens = rawTokens
    .map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .sort((a, b) => b.length - a.length)

  const regex = new RegExp(`(${escapedTokens.join('|')})`, 'gi')
  const parts = String(text).split(regex)
  return parts.map((part, i) =>
    regex.test(part) ? (
      <span key={i} className="chat-highlight">
        {part}
      </span>
    ) : (
      part
    )
  )
}

export default function ChatPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()

  // Safe helper to get the other participant in a conversation
  const getOtherUser = (conv) => {
    return conv?.participants?.find(p => p?.id !== user?.id) || {}
  }

  const {
    conversations, activeConversation, messages, isLoading,
    fetchConversations, setActiveConversation, sendMessage, uploadImage,
    startConversationWithUser
  } = useChatStore()
  const { onlineStatuses, setInitialStatuses } = useStatusStore()
  const [msgInput, setMsgInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [dbUsers, setDbUsers] = useState([])
  const [isSearchingDb, setIsSearchingDb] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef(null)
  const scrollRef = useRef(null)

  useEffect(() => {
    fetchConversations().then(() => {
      // Collect all participants to initialize status
      const allUsers = useChatStore.getState().conversations.flatMap(c => c.participants || [])
      setInitialStatuses(allUsers)
    })
    return () => setActiveConversation(null)
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = (e) => {
    if (e) e.preventDefault()
    if (!msgInput.trim()) return
    sendMessage(msgInput.trim())
    setMsgInput('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files[0]
    if (!file || !activeConversation) return
    setIsUploading(true)
    try {
      await uploadImage(file, activeConversation.id)
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  useEffect(() => {
    const q = searchTerm.trim()
    if (!q) {
      setDbUsers([])
      setIsSearchingDb(false)
      return
    }

    setIsSearchingDb(true)
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/api/auth/users/?search=${encodeURIComponent(q)}`)
        const results = Array.isArray(data) ? data : (data.results || [])
        
        // Prioritize names starting with search query
        const sorted = [...results].sort((a, b) => {
          const target = q.toLowerCase()
          const nameA = getUserDisplayName(a).toLowerCase()
          const nameB = getUserDisplayName(b).toLowerCase()
          const userA = (a.username || '').toLowerCase()
          const userB = (b.username || '').toLowerCase()

          const aStarts = nameA.startsWith(target) || userA.startsWith(target)
          const bStarts = nameB.startsWith(target) || userB.startsWith(target)
          if (aStarts && !bStarts) return -1
          if (!aStarts && bStarts) return 1
          return nameA.localeCompare(nameB)
        })

        setDbUsers(sorted)
      } catch (err) {
        console.error('Failed to search database users', err)
        setDbUsers([])
      } finally {
        setIsSearchingDb(false)
      }
    }, 120)

    return () => clearTimeout(timer)
  }, [searchTerm])

  const handleSelectDbUser = async (targetUser) => {
    // Check if an existing conversation with this user is already in our conversations list
    const existingConv = conversations.find(c =>
      c?.participants?.some(p => p.id === targetUser.id)
    )
    if (existingConv) {
      setActiveConversation(existingConv)
      setSearchTerm('')
    } else {
      try {
        const conv = await startConversationWithUser(targetUser.id)
        setSearchTerm('')
        if (conv) setActiveConversation(conv)
      } catch (err) {
        console.error('Could not start conversation:', err)
        toast.error('Could not start conversation.')
      }
    }
  }

  const filteredConversations = conversations
    .filter(c => {
      const other = c.participants?.find(p => p.id !== user?.id)
      if (!other) return false
      const q = searchTerm.toLowerCase().trim()
      if (!q) return true
      const name = getUserDisplayName(other).toLowerCase()
      const username = (other.username || '').toLowerCase()
      const email = (other.email || '').toLowerCase()
      const lastContent = (c.last_message?.content || '').toLowerCase()

      if (name.includes(q) || username.includes(q) || email.includes(q) || lastContent.includes(q)) {
        return true
      }

      const tokens = q.split(/\s+/).filter(Boolean)
      if (tokens.length > 0 && tokens.every(t => name.includes(t) || username.includes(t) || email.includes(t) || lastContent.includes(t))) {
        return true
      }

      return false
    })
    .sort((a, b) => {
      const q = searchTerm.toLowerCase().trim()
      if (!q) return 0
      const nameA = getUserDisplayName(getOtherUser(a)).toLowerCase()
      const nameB = getUserDisplayName(getOtherUser(b)).toLowerCase()
      const userA = (getOtherUser(a).username || '').toLowerCase()
      const userB = (getOtherUser(b).username || '').toLowerCase()

      const aStarts = nameA.startsWith(q) || userA.startsWith(q)
      const bStarts = nameB.startsWith(q) || userB.startsWith(q)
      if (aStarts && !bStarts) return -1
      if (!aStarts && bStarts) return 1
      return 0
    })

  // Contacts from database who are NOT already shown in filtered conversations (Messenger style)
  const morePeople = dbUsers.filter(u =>
    !filteredConversations.some(c => c?.participants?.some(p => p.id === u.id))
  )

  // Icons for participant roles
  const RoleIcon = ({ role }) => {
    if (role === 'shelter_staff') return <Building2 size={11} className="text-orange-500" />
    if (role === 'seller') return <ShoppingBag size={11} className="text-orange-500" />
    return <User size={11} className="text-gray-400" />
  }

  const handleClose = () => {
    const returnTo = sessionStorage.getItem('pawhub_chat_return_to')
    if (returnTo && returnTo !== '/chat') {
      sessionStorage.removeItem('pawhub_chat_return_to')
      navigate(returnTo)
    } else if (window.history.length > 1 && window.history.state?.idx > 0) {
      navigate(-1)
    } else {
      navigate('/')
    }
  }

  return (
    <div className="chat-page-root">
      <div className="chat-card">
        {/* ── Sidebar (Conversation List) ── */}
        <aside className={`chat-sidebar ${activeConversation ? 'mobile-hide' : ''}`}>
          <div className="chat-sidebar-header">
            <div className="chat-header-row">
              <div className="chat-title-wrap">
                <h1 className="chat-title">Messages</h1>
                <span className="chat-badge-count">
                  {conversations.length} {conversations.length === 1 ? 'chat' : 'chats'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="chat-close-btn"
                title="Close Messages"
                aria-label="Close Messages"
              >
                <X size={16} />
              </button>
            </div>

            {/* Search Input (Messenger Style) */}
            <div className="chat-search-wrap">
              <Search size={16} className="chat-search-icon" />
              <input
                type="text"
                className="chat-search-input"
                placeholder="Search Messenger..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setSearchTerm('')
                }}
              />
              {searchTerm && (
                <button
                  type="button"
                  className="chat-search-clear"
                  onClick={() => setSearchTerm('')}
                  title="Clear search (Esc)"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Conversations & Users (Messenger Sections) */}
          <div className="chat-conversations-list">
            {!searchTerm.trim() ? (
              /* Standard conversation list */
              conversations.length === 0 ? (
                <div className="chat-conv-empty">
                  <div className="chat-conv-empty-icon">
                    <MessageSquare size={24} />
                  </div>
                  <p style={{ fontWeight: 600, fontSize: '.9rem', margin: 0 }}>
                    No conversations yet
                  </p>
                  <span style={{ fontSize: '.78rem', lineHeight: 1.4 }}>
                    Type a name in search above to find any user and start chatting!
                  </span>
                </div>
              ) : (
                conversations.map(conv => {
                  const other = getOtherUser(conv)
                  const isActive = activeConversation?.id === conv.id
                  const lastMsg = conv.last_message
                  const isOnline = onlineStatuses[other.id]?.is_online

                  return (
                    <div
                      key={conv.id}
                      onClick={() => setActiveConversation(conv)}
                      className={`chat-conv-item ${isActive ? 'active' : ''}`}
                    >
                      <div className="chat-avatar-wrap">
                        {other.avatar ? (
                          <img src={other.avatar} alt={getUserDisplayName(other)} className="chat-avatar-img" />
                        ) : (
                          <div className="chat-avatar-fallback">
                            {getUserDisplayName(other)?.slice(0, 2).toUpperCase() || 'U'}
                          </div>
                        )}
                        <div className="chat-role-icon-badge">
                          <RoleIcon role={other.role} />
                        </div>
                        <div
                          className={`chat-status-dot ${isOnline ? 'online' : 'offline'}`}
                          title={isOnline ? 'Online' : 'Offline'}
                        />
                      </div>

                      <div className="chat-conv-meta">
                        <div className="chat-conv-top">
                          <span className="chat-conv-name">{getUserDisplayName(other)}</span>
                          {conv.unread_count > 0 && (
                            <span className="chat-unread-badge">{conv.unread_count}</span>
                          )}
                        </div>
                        <p className="chat-conv-snippet">
                          {lastMsg ? lastMsg.content : 'No messages yet'}
                        </p>
                      </div>
                    </div>
                  )
                })
              )
            ) : (
              /* ── Messenger Search Mode ── */
              <>
                {/* 1. Chats Section (Conversations) */}
                {filteredConversations.length > 0 && (
                  <div>
                    <div className="chat-section-label">
                      <span>Chats</span>
                      <span className="chat-section-count">{filteredConversations.length}</span>
                    </div>
                    {filteredConversations.map(conv => {
                      const other = getOtherUser(conv)
                      const isActive = activeConversation?.id === conv.id
                      const lastMsg = conv.last_message
                      const isOnline = onlineStatuses[other.id]?.is_online

                      return (
                        <div
                          key={conv.id}
                          onClick={() => {
                            setActiveConversation(conv)
                            setSearchTerm('')
                          }}
                          className={`chat-conv-item ${isActive ? 'active' : ''}`}
                        >
                          <div className="chat-avatar-wrap">
                            {other.avatar ? (
                              <img src={other.avatar} alt={getUserDisplayName(other)} className="chat-avatar-img" />
                            ) : (
                              <div className="chat-avatar-fallback">
                                {getUserDisplayName(other)?.slice(0, 2).toUpperCase() || 'U'}
                              </div>
                            )}
                            <div className="chat-role-icon-badge">
                              <RoleIcon role={other.role} />
                            </div>
                            <div
                              className={`chat-status-dot ${isOnline ? 'online' : 'offline'}`}
                              title={isOnline ? 'Online' : 'Offline'}
                            />
                          </div>

                          <div className="chat-conv-meta">
                            <div className="chat-conv-top">
                              <span className="chat-conv-name">{highlightMatch(getUserDisplayName(other), searchTerm)}</span>
                              {conv.unread_count > 0 && (
                                <span className="chat-unread-badge">{conv.unread_count}</span>
                              )}
                            </div>
                            <p className="chat-conv-snippet">
                              {lastMsg ? highlightMatch(lastMsg.content, searchTerm) : 'No messages yet'}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* 2. More People Section (PawHub Users Directory) */}
                {(morePeople.length > 0 || isSearchingDb) && (
                  <div style={{ marginTop: filteredConversations.length > 0 ? 12 : 0 }}>
                    <div className="chat-section-label">
                      <span>More People</span>
                      <span className="chat-section-count">
                        {isSearchingDb ? 'Searching...' : `${morePeople.length} found`}
                      </span>
                    </div>

                    {isSearchingDb && morePeople.length === 0 ? (
                      <div className="chat-search-loading">
                        <span className="chat-loading-spinner" />
                        <span>Searching users...</span>
                      </div>
                    ) : (
                      morePeople.map(u => {
                        const isOnline = onlineStatuses[u.id]?.is_online ?? u.is_online
                        const isCurrentChat = activeConversation?.participants?.some(p => p.id === u.id)

                        return (
                          <div
                            key={u.id}
                            onClick={() => handleSelectDbUser(u)}
                            className={`chat-user-item ${isCurrentChat ? 'active' : ''}`}
                          >
                            <div className="chat-user-info-left">
                              <div className="chat-avatar-wrap">
                                {u.avatar ? (
                                  <img src={u.avatar} alt={getUserDisplayName(u)} className="chat-avatar-img" style={{ width: 42, height: 42 }} />
                                ) : (
                                  <div className="chat-avatar-fallback" style={{ width: 42, height: 42, fontSize: '.9rem' }}>
                                    {getUserDisplayName(u)?.slice(0, 2).toUpperCase() || 'U'}
                                  </div>
                                )}
                                <div className="chat-role-icon-badge">
                                  <RoleIcon role={u.role} />
                                </div>
                                <div
                                  className={`chat-status-dot ${isOnline ? 'online' : 'offline'}`}
                                  title={isOnline ? 'Online' : 'Offline'}
                                />
                              </div>

                              <div className="chat-user-meta">
                                <span className="chat-user-name">{highlightMatch(getUserDisplayName(u), searchTerm)}</span>
                                <span className="chat-user-sub">
                                  {u.role === 'doctor' ? 'Veterinary Doctor' : capitalize(u.role?.replace('_', ' ') || 'User')}
                                  {u.username ? <> • @{highlightMatch(u.username, searchTerm)}</> : ''}
                                </span>
                              </div>
                            </div>

                            <span className="chat-start-badge">
                              <MessageCircle size={13} />
                              <span>Message</span>
                            </span>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}

                {/* Empty State when no results in either section */}
                {!isSearchingDb && filteredConversations.length === 0 && morePeople.length === 0 && (
                  <div className="chat-conv-empty">
                    <div className="chat-conv-empty-icon">
                      <Search size={24} />
                    </div>
                    <p style={{ fontWeight: 700, fontSize: '.95rem', margin: '4px 0 2px' }}>
                      No results found for &ldquo;{searchTerm}&rdquo;
                    </p>
                    <span style={{ fontSize: '.8rem', lineHeight: 1.4, color: 'var(--chat-text-muted)' }}>
                      Check the spelling or try searching for another name or username.
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* ── Main: Chat Window ── */}
        <main className={`chat-window ${!activeConversation ? 'mobile-hide' : ''}`}>
          {activeConversation ? (
            <>
              {/* Active Header */}
              <div className="chat-win-header">
                <div className="chat-win-user-info">
                  <button
                    type="button"
                    className="chat-mobile-back"
                    onClick={() => setActiveConversation(null)}
                    title="Back to conversations"
                  >
                    <ArrowLeft size={20} />
                  </button>

                  <div className="chat-avatar-wrap">
                    {getOtherUser(activeConversation).avatar ? (
                      <img
                        src={getOtherUser(activeConversation).avatar}
                        alt={getUserDisplayName(getOtherUser(activeConversation))}
                        className="chat-avatar-img"
                        style={{ width: 40, height: 40 }}
                      />
                    ) : (
                      <div
                        className="chat-avatar-fallback"
                        style={{ width: 40, height: 40, fontSize: '.9rem' }}
                      >
                        {getUserDisplayName(getOtherUser(activeConversation))?.slice(0, 2).toUpperCase() || 'U'}
                      </div>
                    )}
                  </div>

                  <div className="chat-win-details">
                    <div className="chat-win-name-row">
                      <span className="chat-win-name">
                        {getUserDisplayName(getOtherUser(activeConversation))}
                      </span>
                      <span className="chat-role-tag">
                        {capitalize(getOtherUser(activeConversation).role?.replace('_', ' ') || 'User')}
                      </span>
                    </div>

                    <div className="chat-win-status-row">
                      {onlineStatuses[getOtherUser(activeConversation).id]?.is_online ? (
                        <>
                          <div className="chat-live-pulse" />
                          <span className="chat-win-status-text">Active Now</span>
                        </>
                      ) : (
                        <span className="chat-win-status-text offline">
                          {onlineStatuses[getOtherUser(activeConversation).id]?.last_active
                            ? `Last seen ${formatDistanceToNow(new Date(onlineStatuses[getOtherUser(activeConversation).id].last_active), { addSuffix: true })}`
                            : 'Offline'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="chat-close-btn"
                    title="Close Messages"
                    aria-label="Close Messages"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Messages Stream */}
              <div ref={scrollRef} className="chat-messages-stream">
                {isLoading ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--chat-text-muted)', fontSize: '.9rem' }}>
                    Loading conversation history...
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender === user?.id
                    return (
                      <div
                        key={m.id}
                        className={`chat-bubble-row ${isMine ? 'mine' : 'theirs'}`}
                      >
                        <div className="chat-bubble">
                          {m.image ? (
                            <div className="chat-bubble-image-wrap">
                              <img
                                src={m.image}
                                alt="uploaded media"
                                className="chat-bubble-image"
                              />
                              {m.content && <span>{m.content}</span>}
                            </div>
                          ) : (
                            m.content
                          )}
                        </div>

                        <div className="chat-bubble-time">
                          <span>
                            {formatDistanceToNow(new Date(m.created_at), { addSuffix: true })}
                          </span>
                          {isMine && (
                            m.is_read ? (
                              <CheckCheck size={14} style={{ color: '#38bdf8' }} />
                            ) : (
                              <Check size={14} style={{ opacity: 0.7 }} />
                            )
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Input Footer */}
              <div className="chat-input-footer">
                <input
                  type="file"
                  hidden
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleImageUpload}
                />
                <form onSubmit={handleSend} className="chat-input-box">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="chat-attach-btn"
                    title="Attach pet photo"
                  >
                    {isUploading ? (
                      <span className="spinner" style={{ width: 18, height: 18 }} />
                    ) : (
                      <Paperclip size={18} />
                    )}
                  </button>

                  <input
                    type="text"
                    className="chat-text-field"
                    placeholder="Type a message... (Press Enter to send)"
                    value={msgInput}
                    onChange={(e) => setMsgInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                  />

                  <button
                    type="submit"
                    disabled={!msgInput.trim()}
                    className="chat-send-btn"
                    title="Send message"
                  >
                    <Send size={16} />
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* ── Gorgeous Empty State (when no conversation is selected) ── */
            <div className="chat-empty-state">
              <div className="chat-empty-illustration">
                <MessageSquare size={42} strokeWidth={1.8} />
                <div className="chat-empty-sparkle">
                  <Sparkles size={15} />
                </div>
              </div>

              <h2 className="chat-empty-title">Select a conversation</h2>
              <p className="chat-empty-subtitle">
                Stay connected with shelter staff, adopters, veterinarians, and sellers in real time.
              </p>

              <div className="chat-empty-pills">
                <div className="chat-empty-pill">
                  <span style={{ color: 'var(--orange-500)' }}>⚡</span>
                  <span>Instant Live Messaging</span>
                </div>
                <div className="chat-empty-pill">
                  <span style={{ color: '#10b981' }}>📸</span>
                  <span>Photo & Pet Inquiries</span>
                </div>
                <div className="chat-empty-pill">
                  <span style={{ color: '#3b82f6' }}>🔒</span>
                  <span>Verified Safe Community</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
