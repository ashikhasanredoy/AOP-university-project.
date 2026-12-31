import { create } from 'zustand'

let wsInstance = null;
let reconnectAttempts = 0;
let reconnectTimer = null;
const MAX_RECONNECT_ATTEMPTS = 3;

const connectStatusWS = (set, get) => {
  if (wsInstance) return;

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const apiUrl = import.meta.env.VITE_API_URL || '';
  let host;
  try {
    host = apiUrl ? new URL(apiUrl).host : null;
  } catch {
    host = null;
  }
  if (!host) {
    host = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? '127.0.0.1:8001'
      : (window.location.port === '5174' ? `${window.location.hostname}:8001` : window.location.host);
  }
  
  const token = sessionStorage.getItem('access_token') || localStorage.getItem('access_token');
  if (!token) return;

  const wsUrl = `${protocol}//${host}/ws/status/?token=${token}`;
  
  try {
    wsInstance = new WebSocket(wsUrl);
  } catch (err) {
    console.warn('[Status WS] Connection initialization failed:', err);
    return;
  }

  wsInstance.onopen = () => {
    reconnectAttempts = 0;
  };

  wsInstance.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'USER_STATUS') {
        set((state) => ({
          onlineStatuses: {
            ...state.onlineStatuses,
            [data.user_id]: {
              is_online: data.is_online,
              last_active: data.last_active
            }
          }
        }));
      }
    } catch (e) {
      console.error('[Status WS] Error parsing message:', e);
    }
  };

  wsInstance.onclose = (e) => {
    wsInstance = null;
    // Do not reconnect if unauthorized or if max attempts reached
    if (e.code === 4001 || e.code === 4003 || e.code === 1008) {
      return;
    }
    const currentToken = sessionStorage.getItem('access_token') || localStorage.getItem('access_token');
    if (currentToken && reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      reconnectAttempts++;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        connectStatusWS(set, get);
      }, 10000);
    }
  };
};

const disconnectStatusWS = () => {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (wsInstance) {
    wsInstance.close();
    wsInstance = null;
  }
};

const useStatusStore = create((set, get) => ({
  onlineStatuses: {}, // { userId: { is_online: true, last_active: '2023-...' } }

  initStatusWS: () => {
    connectStatusWS(set, get);
  },

  closeStatusWS: () => {
    disconnectStatusWS();
  },

  // This can be used to set initial status fetched from API
  setInitialStatuses: (usersArray) => {
    const statuses = {};
    usersArray.forEach(user => {
      if (user.id !== undefined) {
         statuses[user.id] = {
           is_online: user.is_online,
           last_active: user.last_active
         };
      }
    });
    set((state) => ({
      onlineStatuses: { ...state.onlineStatuses, ...statuses }
    }));
  },

  clearStatus: () => {
    get().closeStatusWS();
    set({ onlineStatuses: {} });
  }
}));

export default useStatusStore;
