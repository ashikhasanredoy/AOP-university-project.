import { create } from 'zustand'
import api from '../api/axiosInstance'

let wsInstance = null

const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversation: null,
  messages: [],
  isLoading: false,
  unreadTotal: 0,

  fetchConversations: async () => {
    try {
      const { data } = await api.get('/api/chat/conversations/')
      set({ conversations: data.results || data })
      const total = (data.results || data).reduce((acc, c) => acc + c.unread_count, 0)
      set({ unreadTotal: total })
    } catch (err) {
      console.error('Fetch conversations error', err)
    }
  },

  startConversationWithUser: async (userId) => {
    try {
      const { data } = await api.get(`/api/chat/conversations/find_or_create/?user_id=${userId}`)
      set(state => {
        const convList = state.conversations || []
        const exists = convList.some(c => c.id === data.id)
        return {
          conversations: exists ? convList : [data, ...convList]
        }
      })
      get().setActiveConversation(data)
      return data
    } catch (err) {
      console.error('startConversationWithUser error', err)
      throw err
    }
  },

  setActiveConversation: (conv) => {
    set({ activeConversation: conv, messages: [] })
    if (conv) {
      get().fetchMessages(conv.id)
      get().initChatWS(conv.id)
    } else {
      get().closeChatWS()
    }
  },

  fetchMessages: async (convId) => {
    set({ isLoading: true })
    try {
      const { data } = await api.get(`/api/chat/messages/?conversation_id=${convId}`)
      set({ messages: data.results || data, isLoading: false })
      // Mark as read
      await api.post('/api/chat/messages/mark_as_read/', { conversation_id: convId })
      get().fetchConversations() // update unread counts
    } catch {
      set({ isLoading: false })
    }
  },

  sendMessage: async (content) => {
    const activeConv = get().activeConversation
    if (!activeConv || !content || !content.trim()) return
    try {
      const { data: savedMsg } = await api.post('/api/chat/messages/', {
        conversation_id: activeConv.id,
        content: content.trim()
      })
      set(state => {
        const exists = state.messages.some(m => m.id === savedMsg.id)
        const nextMessages = exists ? state.messages : [...state.messages, savedMsg]
        const nextConvs = state.conversations.map(c =>
          c.id === activeConv.id
            ? { ...c, last_message: savedMsg, updated_at: savedMsg.created_at }
            : c
        )
        return { messages: nextMessages, conversations: nextConvs }
      })
      if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
        wsInstance.send(JSON.stringify({ type: 'CHAT_MESSAGE', data: savedMsg }))
      }
    } catch (err) {
      console.error('Send message error', err)
    }
  },

  uploadImage: async (file, convId) => {
    const formData = new FormData()
    formData.append('image', file)
    formData.append('conversation_id', convId)
    
    try {
      const { data: savedMsg } = await api.post('/api/chat/messages/upload_image/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      set(state => {
        const exists = state.messages.some(m => m.id === savedMsg.id)
        return exists ? state : { messages: [...state.messages, savedMsg] }
      })
      if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
        wsInstance.send(JSON.stringify({ type: 'CHAT_MESSAGE', data: savedMsg }))
      }
    } catch (err) {
      console.error('Image upload error', err)
    }
  },

  initChatWS: (convId) => {
    get().closeChatWS()
    
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
      ? '127.0.0.1:8001' 
      : (window.location.port === '5174' ? `${window.location.hostname}:8001` : window.location.host)
    
    const token = sessionStorage.getItem('access_token')
    const wsUrl = `${protocol}//${host}/ws/chat/${convId}/?token=${token}`
    
    wsInstance = new WebSocket(wsUrl)
    
    wsInstance.onopen = () => console.log('[ChatWS] Connected ✅')
    wsInstance.onerror = (err) => console.error('[ChatWS] Error ❌', err)
    
    wsInstance.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'CHAT_MESSAGE' && data.data) {
          set(state => {
            if (state.messages.some(m => m.id === data.data.id)) return state
            return { messages: [...state.messages, data.data] }
          })
          // Automatically mark as read if this is the active chat
          if (get().activeConversation?.id === convId) {
             api.post('/api/chat/messages/mark_as_read/', { conversation_id: convId })
          }
        }
      } catch { /* ignore non-json frames */ }
    }

    wsInstance.onclose = () => {
      wsInstance = null
    }
  },

  closeChatWS: () => {
    if (wsInstance) {
      wsInstance.close()
      wsInstance = null
    }
  },

  clearChat: () => {
    get().closeChatWS()
    set({ conversations: [], activeConversation: null, messages: [], unreadTotal: 0 })
  }
}))

export default useChatStore
