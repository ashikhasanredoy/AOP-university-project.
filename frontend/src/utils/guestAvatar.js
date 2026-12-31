import { useState, useEffect } from 'react'

export const GUEST_AVATARS = [
  {
    id: 'guest_avatar_1',
    name: 'Cozy Cardigan',
    url: '/assets/guest_avatars/guest_avatar_1.png'
  },
  {
    id: 'guest_avatar_2',
    name: 'Winter Knit',
    url: '/assets/guest_avatars/guest_avatar_2.png'
  },
  {
    id: 'guest_avatar_3',
    name: 'Lavender Curls',
    url: '/assets/guest_avatars/guest_avatar_3.png'
  },
  {
    id: 'guest_avatar_4',
    name: 'Urban Beats',
    url: '/assets/guest_avatars/guest_avatar_4.png'
  },
  {
    id: 'guest_avatar_5',
    name: 'Tech Visionary',
    url: '/assets/guest_avatars/guest_avatar_5.png'
  },
  {
    id: 'guest_avatar_6',
    name: 'Friendly Host',
    url: '/assets/guest_avatars/guest_avatar_6.png'
  },
  {
    id: 'guest_avatar_7',
    name: 'Orange Explorer',
    url: '/assets/guest_avatars/guest_avatar_7.png'
  },
  {
    id: 'guest_avatar_8',
    name: 'Adventure Gaucho',
    url: '/assets/guest_avatars/guest_avatar_8.png'
  },
  {
    id: 'guest_avatar_9',
    name: 'Nature Dreamer',
    url: '/assets/guest_avatars/guest_avatar_9.png'
  },
  {
    id: 'guest_avatar_10',
    name: 'Rainbow Spirit',
    url: '/assets/guest_avatars/guest_avatar_10.png'
  },
  {
    id: 'guest_avatar_11',
    name: 'Urban Beanie',
    url: '/assets/guest_avatars/guest_avatar_11.png'
  }
]

/**
 * Deterministically hash any string/number to an integer index
 */
export function hashSeed(seed) {
  if (!seed) return Math.floor(Math.random() * GUEST_AVATARS.length)
  const str = String(seed)
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash)
}

/**
 * Returns a totally random guest avatar URL from the available 3D character collection,
 * optionally excluding a specific avatar URL to guarantee a visible change.
 */
export function getRandomGuestAvatar(excludeUrl = null) {
  let pool = GUEST_AVATARS
  if (excludeUrl) {
    const filtered = GUEST_AVATARS.filter(a => a.url !== excludeUrl)
    if (filtered.length > 0) {
      pool = filtered
    }
  }
  const idx = Math.floor(Math.random() * pool.length)
  return pool[idx].url
}

/**
 * Generates the next different guest avatar, updating both sessionStorage and localStorage
 * so that subsequent requests/tabs/refreshes cycle through different characters.
 */
export function getNextGuestAvatar(currentUrl = null) {
  let prev = currentUrl
  if (!prev && typeof window !== 'undefined') {
    try {
      prev = sessionStorage.getItem('pawhub_guest_avatar') || localStorage.getItem('pawhub_guest_avatar')
    } catch {
      // ignore
    }
  }

  const nextAvatar = getRandomGuestAvatar(prev)

  if (typeof window !== 'undefined') {
    try {
      sessionStorage.setItem('pawhub_guest_avatar', nextAvatar)
      localStorage.setItem('pawhub_guest_avatar', nextAvatar)
    } catch {
      // ignore
    }
  }

  return nextAvatar
}

/**
 * Called on store initialization (page load / refresh / new tab).
 * Always selects a DIFFERENT avatar from whatever was previously saved.
 */
export function getInitialGuestAvatar() {
  let prev = null
  if (typeof window !== 'undefined') {
    try {
      prev = sessionStorage.getItem('pawhub_guest_avatar') || localStorage.getItem('pawhub_guest_avatar')
    } catch {
      // ignore
    }
  }
  return getNextGuestAvatar(prev)
}

/**
 * Returns a guest avatar deterministically based on message id or timestamp
 * Different times & different messages display different profile photos!
 */
export function getGuestAvatarForMessage(seed) {
  if (!seed) return getRandomGuestAvatar()
  const idx = hashSeed(seed) % GUEST_AVATARS.length
  return GUEST_AVATARS[idx].url
}

/**
 * Returns an avatar based on time intervals (e.g. rotates every 2 minutes or by hour/time)
 */
export function getTimeBasedGuestAvatar(time = Date.now()) {
  const timeSlot = Math.floor(new Date(time).getTime() / (2 * 60 * 1000))
  return GUEST_AVATARS[timeSlot % GUEST_AVATARS.length].url
}

/**
 * React Hook for persistent / time-rotating guest profile photo
 */
export function useGuestAvatar() {
  const [avatar, setAvatar] = useState(() => {
    return getInitialGuestAvatar()
  })

  useEffect(() => {
    // Check & rotate every 3 minutes so different times show different photos
    const timer = setInterval(() => {
      const next = getNextGuestAvatar()
      setAvatar(next)
    }, 3 * 60 * 1000)

    return () => clearInterval(timer)
  }, [])

  const randomize = () => {
    const next = getNextGuestAvatar()
    setAvatar(next)
    return next
  }

  return { avatar, randomize, allAvatars: GUEST_AVATARS }
}

export default getRandomGuestAvatar
