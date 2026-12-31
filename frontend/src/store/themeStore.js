import { create } from 'zustand'

const useThemeStore = create((set) => ({
  isLightMode: localStorage.getItem('theme') === 'light',
  
  toggleTheme: () => set((state) => {
    const newMode = !state.isLightMode
    localStorage.setItem('theme', newMode ? 'light' : 'dark')
    return { isLightMode: newMode }
  }),

  setTheme: (isLight) => {
    localStorage.setItem('theme', isLight ? 'light' : 'dark')
    set({ isLightMode: isLight })
  }
}))

export default useThemeStore
