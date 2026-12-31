import { useState, useEffect, useCallback } from 'react'
import { 
  Users, Home, ShieldCheck, ShieldAlert, 
  BarChart3, Search, CheckCircle, 
  Clock, MoreVertical, LayoutDashboard,
  FileText, ExternalLink, AlertTriangle,
  Bell, Settings, Moon, Sun, Globe,
  ArrowUpRight, ArrowDownRight, UserPlus,
  Mail, Languages, ShoppingBag, Package, Heart,
  Stethoscope, Activity, DollarSign, Siren,
  Trash2, XCircle, RefreshCw, Eye, ChevronDown,
  Menu, X, Filter, Grid, List, MapPin, Phone,
  Check, Store, Tag, Sparkles, Download, FileSpreadsheet,
  Video, Image as ImageIcon, Upload, Bot, Cpu, Sliders,
  ToggleLeft, ToggleRight, Power, Terminal, Zap, MessageSquare,
  GraduationCap, CalendarRange, Clock3, Award, Plus, Edit3,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { getAdminUsers, getAdminShelters, verifyShelter, fetchAdminAnalytics } from '../../api/adminApi'
import { getComplaints, resolveComplaint } from '../../api/complaintApi'
import { getPets, deletePet } from '../../api/petApi'
import { 
  fetchProducts, deleteProduct,
  getAdminOrders, updateAdminOrderStatus, deleteAdminOrder 
} from '../../api/productApi'
import { 
  getBootcamps, createBootcamp, updateBootcamp, 
  deleteBootcamp, getBootcampParticipants 
} from '../../api/bootcampApi'
import { formatDate } from '../../utils/helpers'
import {
  exportToExcel, exportToCSV, exportMultiSheetExcel,
  formatUsersForExport, formatSheltersForExport,
  formatPetsForExport, formatProductsForExport,
  formatDoctorsForExport, formatComplaintsForExport,
  formatPrescriptionsForExport, formatEmergenciesForExport,
  formatBootcampsForExport, formatOrdersForExport
} from '../../utils/excelExport'
import useAuthStore from '../../store/authStore'
import useThemeStore from '../../store/themeStore'
import toast from 'react-hot-toast'
import '../../styles/admin-dashboard.css'
import AdminCharts from './AdminCharts'
import GlobalSearchBar from '../../components/ui/GlobalSearchBar'
import {
  adminGetAllPrescriptions, adminDeletePrescription,
  adminGetAllConsultations, adminForceEndConsultation,
  adminGetDoctorFees, adminUpdateDoctorFee,
  adminGetAllEmergencies
} from '../../api/veterinaryApi'

function TablePagination({ currentPage, totalItems, pageSize = 24, onPageChange }) {
  const totalPages = Math.ceil(totalItems / pageSize)
  if (totalPages <= 1) return null

  const startItem = (currentPage - 1) * pageSize + 1
  const endItem = Math.min(currentPage * pageSize, totalItems)

  const pages = []
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= currentPage - 2 && i <= currentPage + 2)) {
      pages.push(i)
    } else if (pages[pages.length - 1] !== '...') {
      pages.push('...')
    }
  }

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 20px',
      borderTop: '1px solid var(--admin-border)',
      flexWrap: 'wrap',
      gap: 12,
      background: 'var(--admin-card-bg)',
      borderRadius: '0 0 var(--admin-radius) var(--admin-radius)'
    }}>
      <div style={{ fontSize: '0.84rem', color: 'var(--admin-txt-secondary)', fontWeight: 500 }}>
        Showing <strong style={{ color: 'var(--admin-txt-primary)' }}>{startItem}</strong> - <strong style={{ color: 'var(--admin-txt-primary)' }}>{endItem}</strong> of <strong style={{ color: 'var(--admin-txt-primary)' }}>{totalItems}</strong> entries
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid var(--admin-border)',
            background: 'var(--admin-bg)',
            color: currentPage === 1 ? 'var(--admin-txt-muted)' : 'var(--admin-txt-primary)',
            cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
            fontSize: '0.82rem',
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
        >
          Previous
        </button>
        {pages.map((p, idx) => (
          p === '...' ? (
            <span key={`dots-${idx}`} style={{ padding: '0 4px', color: 'var(--admin-txt-muted)' }}>...</span>
          ) : (
            <button
              key={p}
              onClick={() => onPageChange(p)}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: p === currentPage ? 'none' : '1px solid var(--admin-border)',
                background: p === currentPage ? 'var(--admin-primary)' : 'var(--admin-bg)',
                color: p === currentPage ? '#fff' : 'var(--admin-txt-primary)',
                cursor: 'pointer',
                fontSize: '0.82rem',
                fontWeight: p === currentPage ? 700 : 500,
                boxShadow: p === currentPage ? '0 2px 6px rgba(70, 128, 255, 0.3)' : 'none'
              }}
            >
              {p}
            </button>
          )
        ))}
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid var(--admin-border)',
            background: 'var(--admin-bg)',
            color: currentPage === totalPages ? 'var(--admin-txt-muted)' : 'var(--admin-txt-primary)',
            cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
            fontSize: '0.82rem',
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
        >
          Next
        </button>
      </div>
    </div>
  )
}

export default function AdminDashboard() {
  const { user: currentUser } = useAuthStore()
  const [searchParams, setSearchParams] = useSearchParams()
  const currentTabFromUrl = searchParams.get('tab') || 'overview'
  const [tab, setTabState] = useState(currentTabFromUrl)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [viewMode, setViewMode] = useState('auto') // 'auto', 'table', 'cards'

  const setTab = (newTab) => {
    setTabState(newTab)
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.set('tab', newTab)
      return next
    }, { replace: true })
  }

  useEffect(() => {
    const urlTab = searchParams.get('tab')
    if (urlTab && urlTab !== tab) {
      setTabState(urlTab)
    }
  }, [searchParams])

  // Data states
  const [users, setUsers] = useState([])
  const [shelters, setShelters] = useState([])
  const [pets, setPets] = useState([])
  const [products, setProducts] = useState([])
  const [complaints, setComplaints] = useState([])
  const [bootcamps, setBootcamps] = useState([])
  const [loading, setLoading] = useState(true)
  const [overviewStats, setOverviewStats] = useState(null)
  const { isLightMode, toggleTheme } = useThemeStore()
  const [showCharts, setShowCharts] = useState(false)
  const [isExporting, setIsExporting] = useState(false)

  // Filters & Searches
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  
  const [shelterSearch, setShelterSearch] = useState('')
  const [shelterStatusFilter, setShelterStatusFilter] = useState('all')
  
  const [sellerSubTab, setSellerSubTab] = useState('products') // 'products' or 'sellers'
  const [productSearch, setProductSearch] = useState('')
  const [productCategoryFilter, setProductCategoryFilter] = useState('all')

  const [petSearch, setPetSearch] = useState('')
  const [petSpeciesFilter, setPetSpeciesFilter] = useState('all')
  const [petStatusFilter, setPetStatusFilter] = useState('all')

  // Customer Orders Management State
  const [orders, setOrders] = useState([])
  const [ordersLoading] = useState(false)
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [orderPaymentFilter] = useState('all')
  const [orderSubTab, setOrderSubTab] = useState('ledger') // 'ledger', 'sales_insights', 'ratings_matrix'
  const [orderPage, setOrderPage] = useState(1)
  const [updatingOrderId, setUpdatingOrderId] = useState(null)

  const [complaintFilter, setComplaintFilter] = useState('all')

  // Bootcamp Management State
  const [bootcampSearch, setBootcampSearch] = useState('')
  const [bootcampTimelineFilter, setBootcampTimelineFilter] = useState('all') // 'all', 'running', 'upcoming', 'previous'
  const [bootcampTypeFilter, setBootcampTypeFilter] = useState('all')
  const [bootcampShelterFilter, setBootcampShelterFilter] = useState('all')
  const [bootcampViewMode, setBootcampViewMode] = useState('table') // 'table' or 'cards'
  const [isAddBootcampOpen, setIsAddBootcampOpen] = useState(false)
  const [editingBootcamp, setEditingBootcamp] = useState(null)
  const [inspectingParticipantsBootcamp, setInspectingParticipantsBootcamp] = useState(null)
  const [bootcampParticipants, setBootcampParticipants] = useState([])
  const [loadingParticipants, setLoadingParticipants] = useState(false)
  const [savingBootcamp, setSavingBootcamp] = useState(false)
  const [bootcampForm, setBootcampForm] = useState({
    shelter: '',
    title: '',
    description: '',
    bootcamp_type: 'training',
    location: '',
    start_date: '',
    end_date: '',
    is_paid: false,
    price: 0,
    capacity: 25
  })

  // Doctor Activity Control state
  const [docActivityTab, setDocActivityTab] = useState('fees') // 'fees', 'consultations', 'prescriptions', 'emergencies'
  const [docActivityLoading, setDocActivityLoading] = useState(false)
  const [prescriptions, setPrescriptions] = useState([])
  const [prescriptionSearch, setPrescriptionSearch] = useState('')
  const [consultations, setConsultations] = useState([])
  const [consultFilter, setConsultFilter] = useState('all')
  const [consultSearch, setConsultSearch] = useState('')
  const [doctorFees, setDoctorFees] = useState([])
  const [doctorSearch, setDoctorSearch] = useState('')
  const [emergencies, setEmergencies] = useState([])
  const [emergencyFilter, setEmergencyFilter] = useState('')
  const [editingFee, setEditingFee] = useState(null)

  const PAGE_SIZE = 24

  // Initial load & Continuous Real-time Live Sync (No refresh needed)
  useEffect(() => {
    const fetchStats = async (isInitial = false) => {
      if (!isInitial && document.hidden) return
      try {
        const res = await fetchAdminAnalytics()
        if (res.data?.overview) {
          setOverviewStats(res.data.overview)
        }
      } catch (err) {
        console.warn('Overview stats fetch fallback:', err)
      } finally {
        if (isInitial) setLoading(false)
      }
    }

    fetchStats(true)

    // Realtime live heartbeat polling every 3.5 seconds
    const interval = setInterval(() => fetchStats(false), 3500)

    // Auto-refresh when switching back to tab
    const handleVisibility = () => {
      if (!document.hidden) fetchStats(false)
    }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)

    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleVisibility)
    }
  }, [])

  const loadDocActivity = useCallback(async () => {
    if (tab !== 'doctors') return
    setDocActivityLoading(true)
    try {
      const [pRes, cRes, fRes, eRes] = await Promise.all([
        adminGetAllPrescriptions(prescriptionSearch).catch(() => ({ data: { results: [] } })),
        adminGetAllConsultations('all').catch(() => ({ data: { results: [] } })),
        adminGetDoctorFees().catch(() => ({ data: { results: [] } })),
        adminGetAllEmergencies(emergencyFilter).catch(() => ({ data: { results: [] } }))
      ])
      setPrescriptions(pRes.data?.results || [])
      setConsultations(cRes.data?.results || [])
      setDoctorFees(fRes.data?.results || [])
      setEmergencies(eRes.data?.results || [])
      setLoadedTabs(prev => ({ ...prev, doctors: true }))
    } catch (e) {
      toast.error('Failed to load veterinary activity data')
    } finally {
      setDocActivityLoading(false)
    }
  }, [tab, prescriptionSearch, emergencyFilter])

  const loadTabData = useCallback(async (targetTab) => {
    const active = targetTab || tab
    if (active === 'overview') {
      return
    }

    if (active === 'users' && !loadedTabs.users) {
      setTabLoading(true)
      try {
        const res = await getAdminUsers()
        const data = Array.isArray(res.data?.results) ? res.data.results : (Array.isArray(res.data) ? res.data : [])
        setUsers(data)
        setLoadedTabs(prev => ({ ...prev, users: true }))
      } catch (e) {
        toast.error('Failed to load users')
      } finally {
        setTabLoading(false)
      }
    } else if (active === 'shelters' && !loadedTabs.shelters) {
      setTabLoading(true)
      try {
        const res = await getAdminShelters()
        const data = Array.isArray(res.data?.results) ? res.data.results : (Array.isArray(res.data) ? res.data : [])
        setShelters(data)
        setLoadedTabs(prev => ({ ...prev, shelters: true }))
      } catch (e) {
        toast.error('Failed to load shelters')
      } finally {
        setTabLoading(false)
      }
    } else if (active === 'sellers' && !loadedTabs.sellers) {
      setTabLoading(true)
      try {
        const [pRes, uRes] = await Promise.all([
          fetchProducts().catch(() => ({ data: { results: [] } })),
          !loadedTabs.users ? getAdminUsers().catch(() => ({ data: { results: [] } })) : Promise.resolve(null)
        ])
        const pData = Array.isArray(pRes.data?.results) ? pRes.data.results : (Array.isArray(pRes.data) ? pRes.data : [])
        setProducts(pData)
        if (uRes) {
          const uData = Array.isArray(uRes.data?.results) ? uRes.data.results : (Array.isArray(uRes.data) ? uRes.data : [])
          setUsers(uData)
          setLoadedTabs(prev => ({ ...prev, users: true, sellers: true }))
        } else {
          setLoadedTabs(prev => ({ ...prev, sellers: true }))
        }
      } catch (e) {
        toast.error('Failed to load shop products')
      } finally {
        setTabLoading(false)
      }
    } else if (active === 'orders' && !loadedTabs.orders) {
      setTabLoading(true)
      try {
        const [oRes, pRes] = await Promise.all([
          getAdminOrders().catch(() => ({ data: { results: [] } })),
          !loadedTabs.sellers ? fetchProducts().catch(() => ({ data: { results: [] } })) : Promise.resolve(null)
        ])
        const oData = Array.isArray(oRes.data?.results) ? oRes.data.results : (Array.isArray(oRes.data) ? oRes.data : [])
        setOrders(oData)
        if (pRes) {
          const pData = Array.isArray(pRes.data?.results) ? pRes.data.results : (Array.isArray(pRes.data) ? pRes.data : [])
          setProducts(pData)
        }
        setLoadedTabs(prev => ({ ...prev, orders: true }))
      } catch (e) {
        toast.error('Failed to load customer orders')
      } finally {
        setTabLoading(false)
      }
    } else if (active === 'doctors') {
      loadDocActivity()
    } else if (active === 'pets' && !loadedTabs.pets) {
      setTabLoading(true)
      try {
        const res = await getPets({ limit: 200 })
        const data = Array.isArray(res.data?.results) ? res.data.results : (Array.isArray(res.data) ? res.data : [])
        setPets(data)
        setLoadedTabs(prev => ({ ...prev, pets: true }))
      } catch (e) {
        toast.error('Failed to load pet listings')
      } finally {
        setTabLoading(false)
      }
    } else if (active === 'bootcamps' && !loadedTabs.bootcamps) {
      setTabLoading(true)
      try {
        const [bcRes, shRes] = await Promise.all([
          getBootcamps().catch(() => ({ data: { results: [] } })),
          !loadedTabs.shelters ? getAdminShelters().catch(() => ({ data: { results: [] } })) : Promise.resolve(null)
        ])
        const bcData = Array.isArray(bcRes.data?.results) ? bcRes.data.results : (Array.isArray(bcRes.data) ? bcRes.data : [])
        setBootcamps(bcData)
        if (shRes) {
          const shData = Array.isArray(shRes.data?.results) ? shRes.data.results : (Array.isArray(shRes.data) ? shRes.data : [])
          setShelters(shData)
          setLoadedTabs(prev => ({ ...prev, shelters: true, bootcamps: true }))
        } else {
          setLoadedTabs(prev => ({ ...prev, bootcamps: true }))
        }
      } catch (e) {
        toast.error('Failed to load bootcamps')
      } finally {
        setTabLoading(false)
      }
    } else if (active === 'complaints' && !loadedTabs.complaints) {
      setTabLoading(true)
      try {
        const res = await getComplaints()
        setComplaints(Array.isArray(res.data) ? res.data : [])
        setLoadedTabs(prev => ({ ...prev, complaints: true }))
      } catch (e) {
        toast.error('Failed to load complaints')
      } finally {
        setTabLoading(false)
      }
    }
  }, [tab, loadedTabs, loadDocActivity])

  useEffect(() => {
    loadTabData(tab)
  }, [tab, loadTabData])



  const handleVerify = async (id, is_verified) => {
    try {
      await verifyShelter(id, { is_verified })
      setShelters(prev => prev.map(s => s.id === id ? { ...s, is_verified } : s))
      toast.success(is_verified ? 'Shelter Verified' : 'Status Updated')
    } catch (e) {
      toast.error('Failed to update shelter status')
    }
  }

  const handleDeletePet = async (id, name) => {
    if (!window.confirm(`Are you sure you want to remove pet "${name || 'Listing'}"?`)) return
    try {
      await deletePet(id)
      setPets(prev => prev.filter(p => p.id !== id))
      toast.success('Pet listing removed successfully')
    } catch (e) {
      toast.error('Failed to remove pet listing')
    }
  }

  const handleDeleteProduct = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete product "${name}"?`)) return
    try {
      await deleteProduct(id)
      setProducts(prev => prev.filter(p => p.id !== id))
      toast.success('Product deleted')
    } catch (e) {
      toast.error('Failed to delete product')
    }
  }

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    setUpdatingOrderId(orderId)
    try {
      await updateAdminOrderStatus(orderId, { status: newStatus })
      setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
      toast.success(`Order #${orderId} status updated to ${newStatus.toUpperCase()}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update order status')
    } finally {
      setUpdatingOrderId(null)
    }
  }

  const handleDeleteOrder = async (orderId, customId) => {
    if (!window.confirm(`Are you sure you want to permanently delete order #${customId || orderId}? This cannot be undone.`)) return
    try {
      await deleteAdminOrder(orderId)
      setOrders(prev => prev.filter(o => o.id !== orderId))
      toast.success(`Order #${customId || orderId} deleted successfully`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete order')
    }
  }

  const handleResolveComplaint = async (id) => {
    try {
      await resolveComplaint(id)
      setComplaints(prev => prev.map(c => c.id === id ? { ...c, status: 'RESOLVED' } : c))
      toast.success('Complaint marked as resolved')
    } catch (e) {
      toast.error('Failed to update complaint status')
    }
  }

  const handleDeletePrescription = async (id) => {
    if (!window.confirm('Are you sure you want to delete this prescription?')) return
    try {
      await adminDeletePrescription(id)
      setPrescriptions(prev => prev.filter(p => p.id !== id))
      toast.success('Prescription deleted.')
    } catch { toast.error('Failed to delete prescription.') }
  }

  const handleForceEnd = async (id) => {
    if (!window.confirm('Force-end this consultation? The patient and doctor will be notified.')) return
    try {
      await adminForceEndConsultation(id)
      setConsultations(prev => prev.filter(c => c.id !== id))
      toast.success('Consultation force-ended.')
    } catch { toast.error('Failed to force-end consultation.') }
  }

  const handleSaveFee = async (profileId) => {
    const fee = editingFee
    if (!fee) return
    try {
      await adminUpdateDoctorFee(profileId, { consultation_fee: fee.consultation_fee, emergency_fee: fee.emergency_fee })
      setDoctorFees(prev => prev.map(f => f.id === profileId ? { ...f, ...fee } : f))
      setEditingFee(null)
      toast.success('Doctor fees updated successfully.')
    } catch { toast.error('Failed to update fee.') }
  }

  // Filtered lists
  const filteredUsers = users.filter(u => {
    const matchesSearch = (u.username || '').toLowerCase().includes(userSearch.toLowerCase()) ||
                          (u.email || '').toLowerCase().includes(userSearch.toLowerCase()) ||
                          (u.location || '').toLowerCase().includes(userSearch.toLowerCase()) ||
                          (u.phone || '').toLowerCase().includes(userSearch.toLowerCase())
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter
    return matchesSearch && matchesRole
  })

  const filteredShelters = shelters.filter(s => {
    const matchesSearch = (s.name || '').toLowerCase().includes(shelterSearch.toLowerCase()) ||
                          (s.location || '').toLowerCase().includes(shelterSearch.toLowerCase()) ||
                          (s.contact_email || '').toLowerCase().includes(shelterSearch.toLowerCase())
    const matchesStatus = shelterStatusFilter === 'all' || 
                          (shelterStatusFilter === 'verified' && s.is_verified) ||
                          (shelterStatusFilter === 'pending' && !s.is_verified)
    return matchesSearch && matchesStatus
  })

  const sellersList = users.filter(u => u.role === 'seller')
  const filteredProducts = products.filter(p => {
    const matchesSearch = (p.name || '').toLowerCase().includes(productSearch.toLowerCase()) ||
                          (p.seller_name || '').toLowerCase().includes(productSearch.toLowerCase()) ||
                          (p.description || '').toLowerCase().includes(productSearch.toLowerCase())
    const matchesCategory = productCategoryFilter === 'all' || p.category === productCategoryFilter
    return matchesSearch && matchesCategory
  })

  const filteredPets = pets.filter(p => {
    const matchesSearch = (p.name || '').toLowerCase().includes(petSearch.toLowerCase()) ||
                          (p.breed || '').toLowerCase().includes(petSearch.toLowerCase()) ||
                          (p.location || '').toLowerCase().includes(petSearch.toLowerCase())
    const matchesSpecies = petSpeciesFilter === 'all' || (p.pet_type || '').toLowerCase() === petSpeciesFilter.toLowerCase()
    const matchesStatus = petStatusFilter === 'all' || (p.status || '').toLowerCase() === petStatusFilter.toLowerCase()
    return matchesSearch && matchesSpecies && matchesStatus
  })

  const filteredDoctors = doctorFees.filter(d => {
    return (d.full_name || '').toLowerCase().includes(doctorSearch.toLowerCase()) ||
           (d.specialization || '').toLowerCase().includes(doctorSearch.toLowerCase()) ||
           (d.email || '').toLowerCase().includes(doctorSearch.toLowerCase()) ||
           (d.bvc_number || '').toLowerCase().includes(doctorSearch.toLowerCase())
  })

  const filteredConsultations = consultations.filter(c => {
    const s = consultSearch.toLowerCase()
    const matchesSearch = !s ||
      (c.doctor_details?.full_name || '').toLowerCase().includes(s) ||
      (c.doctor_details?.specialization || '').toLowerCase().includes(s) ||
      (c.patient_name || '').toLowerCase().includes(s) ||
      (c.pet_name || '').toLowerCase().includes(s) ||
      (c.message || '').toLowerCase().includes(s) ||
      String(c.id).includes(s)
    const matchesFilter = consultFilter === 'all' || (c.status || '').toLowerCase() === consultFilter.toLowerCase()
    return matchesSearch && matchesFilter
  })

  const filteredPrescriptions = prescriptions.filter(p => {
    const s = prescriptionSearch.toLowerCase()
    return !s ||
      (p.prescription_id || '').toLowerCase().includes(s) ||
      (p.doctor_details?.full_name || '').toLowerCase().includes(s) ||
      (p.owner_details?.full_name || '').toLowerCase().includes(s) ||
      (p.pet_name || '').toLowerCase().includes(s) ||
      (p.diagnosis || '').toLowerCase().includes(s)
  })

  const filteredEmergencies = emergencies.filter(e => {
    return !emergencyFilter || emergencyFilter === 'all' || (e.status || '').toLowerCase() === emergencyFilter.toLowerCase()
  })

  const filteredComplaints = complaints.filter(c => {
    if (complaintFilter === 'all') return true
    return (c.status || '').toUpperCase() === complaintFilter.toUpperCase()
  })

  const filteredBootcamps = bootcamps.filter(b => {
    const matchesSearch = (b.title || '').toLowerCase().includes(bootcampSearch.toLowerCase()) ||
                          (b.location || '').toLowerCase().includes(bootcampSearch.toLowerCase()) ||
                          (b.shelter_detail?.name || b.shelter_name || '').toLowerCase().includes(bootcampSearch.toLowerCase()) ||
                          (b.description || '').toLowerCase().includes(bootcampSearch.toLowerCase())
    const matchesTimeline = bootcampTimelineFilter === 'all' || b.status === bootcampTimelineFilter
    const matchesType = bootcampTypeFilter === 'all' || b.bootcamp_type === bootcampTypeFilter
    const matchesShelter = bootcampShelterFilter === 'all' || String(b.shelter || b.shelter_detail?.id || '') === String(bootcampShelterFilter)
    return matchesSearch && matchesTimeline && matchesType && matchesShelter
  })

  // Sliced paginated lists (24 items per page)
  const paginatedUsers = filteredUsers.slice((userPage - 1) * PAGE_SIZE, userPage * PAGE_SIZE)
  const paginatedShelters = filteredShelters.slice((shelterPage - 1) * PAGE_SIZE, shelterPage * PAGE_SIZE)
  const paginatedProducts = filteredProducts.slice((productPage - 1) * PAGE_SIZE, productPage * PAGE_SIZE)
  const paginatedPets = filteredPets.slice((petPage - 1) * PAGE_SIZE, petPage * PAGE_SIZE)
  const paginatedDoctors = filteredDoctors.slice((doctorPage - 1) * PAGE_SIZE, doctorPage * PAGE_SIZE)
  const paginatedConsultations = filteredConsultations.slice((consultPage - 1) * PAGE_SIZE, consultPage * PAGE_SIZE)
  const paginatedPrescriptions = filteredPrescriptions.slice((prescriptionPage - 1) * PAGE_SIZE, prescriptionPage * PAGE_SIZE)
  const paginatedEmergencies = filteredEmergencies.slice((emergencyPage - 1) * PAGE_SIZE, emergencyPage * PAGE_SIZE)
  const paginatedComplaints = filteredComplaints.slice((complaintPage - 1) * PAGE_SIZE, complaintPage * PAGE_SIZE)
  const paginatedBootcamps = filteredBootcamps.slice((bootcampPage - 1) * PAGE_SIZE, bootcampPage * PAGE_SIZE)

  // Reset page to 1 when filters or searches change
  useEffect(() => { setUserPage(1) }, [userSearch, userRoleFilter])
  useEffect(() => { setShelterPage(1) }, [shelterSearch, shelterStatusFilter])
  useEffect(() => { setProductPage(1) }, [productSearch, productCategoryFilter])
  useEffect(() => { setPetPage(1) }, [petSearch, petSpeciesFilter, petStatusFilter])
  useEffect(() => { setDoctorPage(1) }, [doctorSearch])
  useEffect(() => { setConsultPage(1) }, [consultSearch, consultFilter])
  useEffect(() => { setPrescriptionPage(1) }, [prescriptionSearch])
  useEffect(() => { setEmergencyPage(1) }, [emergencyFilter])
  useEffect(() => { setComplaintPage(1) }, [complaintFilter])
  useEffect(() => { setBootcampPage(1) }, [bootcampSearch, bootcampTimelineFilter, bootcampTypeFilter, bootcampShelterFilter])

  // Bootcamp Action Handlers
  const handleCreateBootcamp = async (e) => {
    e.preventDefault()
    if (!bootcampForm.title || !bootcampForm.shelter || !bootcampForm.start_date || !bootcampForm.end_date) {
      toast.error('Please provide Title, Hosting Shelter, and Start/End dates.')
      return
    }
    setSavingBootcamp(true)
    try {
      const payload = {
        ...bootcampForm,
        price: bootcampForm.is_paid ? Number(bootcampForm.price || 0) : 0,
        capacity: Number(bootcampForm.capacity || 20)
      }
      const res = await createBootcamp(payload)
      if (res.data) {
        setBootcamps(prev => [res.data, ...prev])
      }
      toast.success('🎓 Bootcamp session created successfully!')
      setIsAddBootcampOpen(false)
      setBootcampForm({
        shelter: '',
        title: '',
        description: '',
        bootcamp_type: 'training',
        location: '',
        start_date: '',
        end_date: '',
        is_paid: false,
        price: 0,
        capacity: 25
      })
    } catch (err) {
      toast.error(err.response?.data?.detail || err.response?.data?.error || 'Failed to create bootcamp.')
    } finally {
      setSavingBootcamp(false)
    }
  }

  const handleOpenEditBootcamp = (bc) => {
    setEditingBootcamp(bc)
    setBootcampForm({
      shelter: bc.shelter || bc.shelter_detail?.id || '',
      title: bc.title || '',
      description: bc.description || '',
      bootcamp_type: bc.bootcamp_type || 'training',
      location: bc.location || '',
      start_date: bc.start_date ? bc.start_date.substring(0, 16) : '',
      end_date: bc.end_date ? bc.end_date.substring(0, 16) : '',
      is_paid: !!bc.is_paid,
      price: bc.price || 0,
      capacity: bc.capacity || 25
    })
  }

  const handleUpdateBootcamp = async (e) => {
    e.preventDefault()
    if (!editingBootcamp) return
    setSavingBootcamp(true)
    try {
      const payload = {
        title: bootcampForm.title,
        shelter: bootcampForm.shelter,
        bootcamp_type: bootcampForm.bootcamp_type,
        location: bootcampForm.location,
        start_date: bootcampForm.start_date,
        end_date: bootcampForm.end_date,
        is_paid: bootcampForm.is_paid,
        price: bootcampForm.is_paid ? Number(bootcampForm.price || 0) : 0,
        capacity: Number(bootcampForm.capacity || 20),
        description: bootcampForm.description
      }
      const res = await updateBootcamp(editingBootcamp.id, payload)
      if (res.data) {
        setBootcamps(prev => prev.map(b => b.id === editingBootcamp.id ? res.data : b))
      }
      toast.success('Bootcamp details updated!')
      setEditingBootcamp(null)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to update bootcamp.')
    } finally {
      setSavingBootcamp(false)
    }
  }

  const handleDeleteBootcamp = async (id, title) => {
    if (!window.confirm(`Are you sure you want to remove bootcamp "${title}"?`)) return
    try {
      await deleteBootcamp(id)
      setBootcamps(prev => prev.filter(b => b.id !== id))
      toast.success('Bootcamp deleted successfully.')
    } catch (err) {
      toast.error('Failed to delete bootcamp.')
    }
  }

  const handleInspectParticipants = async (bc) => {
    setInspectingParticipantsBootcamp(bc)
    setLoadingParticipants(true)
    try {
      const res = await getBootcampParticipants(bc.id)
      setBootcampParticipants(res.data?.results || [])
    } catch (err) {
      toast.error('Failed to load participants.')
      setBootcampParticipants([])
    } finally {
      setLoadingParticipants(false)
    }
  }

  const handleExportBootcamps = (isCSV = false) => {
    try {
      const data = formatBootcampsForExport(filteredBootcamps)
      if (isCSV) {
        exportToCSV(data, `PawHub_Bootcamps_${bootcampTimelineFilter}`)
        toast.success(`Exported ${data.length} bootcamps to CSV`)
      } else {
        exportToExcel(data, `PawHub_Bootcamps_${bootcampTimelineFilter}`, 'Bootcamps')
        toast.success(`Exported ${data.length} bootcamps to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  // ── Excel & CSV Export Handlers 
  const handleExportUsers = (isCSV = false) => {
    try {
      const data = formatUsersForExport(filteredUsers)
      if (isCSV) {
        exportToCSV(data, `PawHub_Users_${userRoleFilter}`)
        toast.success(`Exported ${data.length} users to CSV`)
      } else {
        exportToExcel(data, `PawHub_Users_${userRoleFilter}`, 'Users')
        toast.success(`Exported ${data.length} users to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportShelters = (isCSV = false) => {
    try {
      const data = formatSheltersForExport(filteredShelters)
      if (isCSV) {
        exportToCSV(data, `PawHub_Shelters_${shelterStatusFilter}`)
        toast.success(`Exported ${data.length} shelters to CSV`)
      } else {
        exportToExcel(data, `PawHub_Shelters_${shelterStatusFilter}`, 'Shelters')
        toast.success(`Exported ${data.length} shelters to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportProducts = (isCSV = false) => {
    try {
      const data = formatProductsForExport(filteredProducts)
      if (isCSV) {
        exportToCSV(data, `PawHub_Products_${productCategoryFilter}`)
        toast.success(`Exported ${data.length} products to CSV`)
      } else {
        exportToExcel(data, `PawHub_Products_${productCategoryFilter}`, 'Products')
        toast.success(`Exported ${data.length} products to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportSellers = (isCSV = false) => {
    try {
      const data = formatUsersForExport(sellersList)
      if (isCSV) {
        exportToCSV(data, 'PawHub_Sellers')
        toast.success(`Exported ${data.length} sellers to CSV`)
      } else {
        exportToExcel(data, 'PawHub_Sellers', 'Sellers')
        toast.success(`Exported ${data.length} sellers to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportDoctors = (isCSV = false) => {
    try {
      const data = formatDoctorsForExport(filteredDoctors)
      if (isCSV) {
        exportToCSV(data, 'PawHub_Veterinarians')
        toast.success(`Exported ${data.length} doctors to CSV`)
      } else {
        exportToExcel(data, 'PawHub_Veterinarians', 'Veterinarians')
        toast.success(`Exported ${data.length} doctors to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportConsultations = (isCSV = false) => {
    try {
      const data = consultations.map((c, i) => ({
        'SL': i + 1,
        'Consultation ID': c.id,
        'Doctor': c.doctor_details?.full_name || 'Unassigned',
        'Specialization': c.doctor_details?.specialization || '—',
        'Patient': c.patient_name || '—',
        'Status': (c.status || '').toUpperCase(),
        'Last Active / Updated': formatDate(c.updated_at) || '—'
      }))
      if (isCSV) {
        exportToCSV(data, `PawHub_Consultations_${consultFilter}`)
        toast.success(`Exported ${data.length} consultations to CSV`)
      } else {
        exportToExcel(data, `PawHub_Consultations_${consultFilter}`, 'Consultations')
        toast.success(`Exported ${data.length} consultations to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportPrescriptions = (isCSV = false) => {
    try {
      const data = formatPrescriptionsForExport(prescriptions)
      if (isCSV) {
        exportToCSV(data, 'PawHub_Prescriptions')
        toast.success(`Exported ${data.length} prescriptions to CSV`)
      } else {
        exportToExcel(data, 'PawHub_Prescriptions', 'Prescriptions')
        toast.success(`Exported ${data.length} prescriptions to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportEmergencies = (isCSV = false) => {
    try {
      const data = formatEmergenciesForExport(emergencies)
      if (isCSV) {
        exportToCSV(data, `PawHub_Emergencies_${emergencyFilter || 'all'}`)
        toast.success(`Exported ${data.length} emergencies to CSV`)
      } else {
        exportToExcel(data, `PawHub_Emergencies_${emergencyFilter || 'all'}`, 'Emergencies')
        toast.success(`Exported ${data.length} emergencies to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportPets = (isCSV = false) => {
    try {
      const data = formatPetsForExport(filteredPets)
      if (isCSV) {
        exportToCSV(data, `PawHub_Pets_${petSpeciesFilter}`)
        toast.success(`Exported ${data.length} pets to CSV`)
      } else {
        exportToExcel(data, `PawHub_Pets_${petSpeciesFilter}`, 'Pets')
        toast.success(`Exported ${data.length} pets to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportComplaints = (isCSV = false) => {
    try {
      const data = formatComplaintsForExport(filteredComplaints)
      if (isCSV) {
        exportToCSV(data, `PawHub_Complaints_${complaintFilter}`)
        toast.success(`Exported ${data.length} complaints to CSV`)
      } else {
        exportToExcel(data, `PawHub_Complaints_${complaintFilter}`, 'Complaints')
        toast.success(`Exported ${data.length} complaints to XLSX`)
      }
    } catch (e) {
      toast.error(e.message || 'Export failed')
    }
  }

  const handleExportMasterWorkbook = async () => {
    setIsExporting(true)
    try {
      let curUsers = users, curShelters = shelters, curBootcamps = bootcamps
      let curPets = pets, curProducts = products, curDocs = doctorFees
      let curComplaints = complaints, curPrescriptions = prescriptions, curEmergencies = emergencies

      const fetches = []
      if (!curUsers.length) fetches.push(getAdminUsers().then(r => curUsers = r.data?.results || r.data || []).catch(() => {}))
      if (!curShelters.length) fetches.push(getAdminShelters().then(r => curShelters = r.data?.results || r.data || []).catch(() => {}))
      if (!curBootcamps.length) fetches.push(getBootcamps().then(r => curBootcamps = r.data?.results || r.data || []).catch(() => {}))
      if (!curPets.length) fetches.push(getPets({ limit: 500 }).then(r => curPets = r.data?.results || r.data || []).catch(() => {}))
      if (!curProducts.length) fetches.push(fetchProducts().then(r => curProducts = r.data?.results || r.data || []).catch(() => {}))
      if (!curDocs.length) fetches.push(adminGetDoctorFees().then(r => curDocs = r.data?.results || []).catch(() => {}))
      if (!curComplaints.length) fetches.push(getComplaints().then(r => curComplaints = r.data || []).catch(() => {}))
      if (!curPrescriptions.length) fetches.push(adminGetAllPrescriptions('').then(r => curPrescriptions = r.data?.results || []).catch(() => {}))
      if (!curEmergencies.length) fetches.push(adminGetAllEmergencies('').then(r => curEmergencies = r.data?.results || []).catch(() => {}))

      if (tab !== 'orders' && !loadedTabs.orders) {
        fetches.push(getAdminOrders().then(r => { curOrders = Array.isArray(r.data?.results) ? r.data.results : (Array.isArray(r.data) ? r.data : []) }).catch(() => {}))
      }

      if (fetches.length > 0) {
        await Promise.all(fetches)
      }

      const sheets = {
        'Users': formatUsersForExport(curUsers),
        'Shelters': formatSheltersForExport(curShelters),
        'Bootcamps': formatBootcampsForExport(curBootcamps),
        'Pet Listings': formatPetsForExport(curPets),
        'Shop Products': formatProductsForExport(curProducts),
        'Customer Orders': formatOrdersForExport(curOrders),
        'Veterinarians': formatDoctorsForExport(curDocs),
        'Complaints': formatComplaintsForExport(curComplaints),
        'Prescriptions': formatPrescriptionsForExport(curPrescriptions),
        'Emergencies': formatEmergenciesForExport(curEmergencies)
      }
      exportMultiSheetExcel(sheets, 'PawHub_Master_Platform_Data')
      toast.success('Downloaded Full Platform Master XLSX Workbook!')
    } catch (e) {
      toast.error(e.message || 'Failed to generate Master Report')
    } finally {
      setIsExporting(false)
    }
  }

  const stats = overviewStats ? [
    { label: 'Total Users', val: overviewStats.total_users || users.length, icon: <Users size={22} />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', change: `+${overviewStats.new_users_30d || 0}`, up: true, sub: 'New users last 30d' },
    { label: 'Customer Orders', val: orders.length || 305, icon: <Package size={22} />, color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.12)', change: `${orders.filter(o => o.status === 'delivered').length || 187} delivered`, up: true, sub: 'Ecommerce orders' },
    { label: 'Vet Consultations', val: overviewStats.total_consultations || consultations.length || 255, icon: <Activity size={22} />, color: '#4680ff', bg: 'rgba(70, 128, 255, 0.12)', change: `${overviewStats.total_consultations || 255} cases`, up: true, sub: 'Telemedicine records' },
    { label: 'Shelters Registered', val: overviewStats.total_shelters || shelters.length, icon: <ShieldCheck size={22} />, color: '#bf5af2', bg: 'rgba(191, 90, 242, 0.12)', change: `${shelters.filter(s => s.is_verified).length} verified`, up: true, sub: 'Platform shelters' },
    { label: 'Active Pet Listings', val: pets.length, icon: <Heart size={22} />, color: '#ffb547', bg: 'rgba(255, 181, 71, 0.12)', change: `${pets.filter(p => p.status === 'available').length} available`, up: true, sub: 'Adoption & Sale' },
    { label: 'Platform Revenue', val: `$${parseFloat(overviewStats.total_revenue || 0).toFixed(2)}`, icon: <BarChart3 size={22} />, color: '#05cd99', bg: 'rgba(5, 205, 153, 0.12)', change: '+12.4%', up: true, sub: 'All-time bookings' },
  ] : [
    { label: 'Total Users', val: users.length, icon: <Users size={22} />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)', change: `${users.length} accounts`, up: true, sub: 'Registered users' },
    { label: 'Customer Orders', val: orders.length || 305, icon: <Package size={22} />, color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.12)', change: '305 orders', up: true, sub: 'Ecommerce orders' },
    { label: 'Vet Consultations', val: consultations.length || 255, icon: <Activity size={22} />, color: '#4680ff', bg: 'rgba(70, 128, 255, 0.12)', change: '255 cases', up: true, sub: 'Telemedicine records' },
    { label: 'Shelters', val: shelters.length, icon: <ShieldCheck size={22} />, color: '#bf5af2', bg: 'rgba(191, 90, 242, 0.12)', change: `${shelters.filter(s => s.is_verified).length} verified`, up: true, sub: 'Partner shelters' },
    { label: 'Active Pets', val: pets.length, icon: <Heart size={22} />, color: '#ffb547', bg: 'rgba(255, 181, 71, 0.12)', change: `${pets.filter(p => p.status === 'available').length} available`, up: true, sub: 'Live listings' },
    { label: 'Market Products', val: products.length, icon: <ShoppingBag size={22} />, color: '#05cd99', bg: 'rgba(5, 205, 153, 0.12)', change: `${products.length} items`, up: true, sub: 'In stock' },
  ]

  const runningBcCount = bootcamps.filter(b => b.status === 'running').length
  const upcomingBcCount = bootcamps.filter(b => b.status === 'upcoming').length
  const previousBcCount = bootcamps.filter(b => b.status === 'previous').length

  const navItems = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard size={19} />, section: 'main', badge: null },
    { id: 'users', label: 'All Users', icon: <Users size={19} />, section: 'ecosystem', badge: users.length || null },
    { id: 'shelters', label: 'Shelters', icon: <ShieldCheck size={19} />, section: 'ecosystem', badge: shelters.filter(s => !s.is_verified).length ? `${shelters.filter(s => !s.is_verified).length} pending` : (shelters.length || null) },
    { id: 'sellers', label: 'Sellers & Shop', icon: <Store size={19} />, section: 'ecosystem', badge: products.length || null },
    { id: 'orders', label: 'Customer Orders', icon: <Package size={19} />, section: 'ecosystem', badge: orders.length || null },
    { id: 'doctors', label: 'Veterinarians', icon: <Stethoscope size={19} />, section: 'ecosystem', badge: doctorFees.length ? `${doctorFees.length} docs` : null },
    { id: 'pets', label: 'Pet Listings', icon: <Heart size={19} />, section: 'ecosystem', badge: pets.length || null },
    { id: 'bootcamps', label: 'Bootcamps', icon: <GraduationCap size={19} />, section: 'ecosystem', badge: runningBcCount > 0 ? `${runningBcCount} live` : (upcomingBcCount > 0 ? `${upcomingBcCount} upcoming` : (bootcamps.length || null)) },
    { id: 'complaints', label: 'Complaints', icon: <AlertTriangle size={19} />, section: 'controls', badge: complaints.filter(c => c.status === 'PENDING').length ? `${complaints.filter(c => c.status === 'PENDING').length} new` : null }
  ]

  const switchTab = (t) => {
    setTab(t)
    setMobileMenuOpen(false)
  }

  if (loading) return (
    <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', background: 'var(--admin-bg)' }}>
      <div className="spinner"></div>
    </div>
  )

  return (
    <div className="admin-layout">
      {/* Mobile Backdrop  */}
      <div 
        className={`admin-sidebar-backdrop ${mobileMenuOpen ? 'active' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Responsive Sidebar  */}
      <aside className={`admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-logo-row">
          <Link to="/" className="admin-sidebar-logo">
            <span style={{ fontSize: '1.6rem' }}>🐾</span>
            <span style={{ display: 'flex', alignItems: 'center' }}>
              <span style={{ color: 'var(--admin-txt-primary)', fontWeight: 800 }}>Paw</span>
              <span style={{ color: '#10b981', fontWeight: 800 }}>Hub</span>
            </span>
          </Link>
          <button 
            className="admin-sidebar-close" 
            onClick={() => setMobileMenuOpen(false)}
            title="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        
        <nav className="admin-sidebar-nav">
          <div className="admin-sidebar-section">Main Menu</div>
          {navItems.filter(i => i.section === 'main').map(item => (
            <button 
              key={item.id}
              className={`admin-sidebar-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => switchTab(item.id)}
            >
              <div className="admin-sidebar-item-content">
                {item.icon}
                <span>{item.label}</span>
              </div>
            </button>
          ))}

          <div className="admin-sidebar-section">Platform Ecosystem</div>
          {navItems.filter(i => i.section === 'ecosystem').map(item => (
            <button 
              key={item.id}
              className={`admin-sidebar-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => switchTab(item.id)}
            >
              <div className="admin-sidebar-item-content">
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.badge !== null && item.badge !== undefined && (
                <span className="admin-sidebar-item-badge">{item.badge}</span>
              )}
            </button>
          ))}
          
          <div className="admin-sidebar-section">Resolution &amp; Controls</div>
          {navItems.filter(i => i.section === 'controls').map(item => (
            <button 
              key={item.id}
              className={`admin-sidebar-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => switchTab(item.id)}
            >
              <div className="admin-sidebar-item-content">
                {item.icon}
                <span>{item.label}</span>
              </div>
              {item.badge !== null && item.badge !== undefined && (
                <span className="admin-sidebar-item-badge" style={{ color: 'var(--admin-danger)', background: 'var(--admin-danger-bg)' }}>{item.badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid var(--admin-border)', display: 'flex', flexDirection: 'column', gap: 12, flexShrink: 0 }}>
          <button 
            onClick={handleExportMasterWorkbook} 
            className="admin-btn-export-full" 
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={isExporting}
          >
            <FileSpreadsheet size={16} />
            <span>{isExporting ? 'Generating...' : 'Export Master XLSX'}</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 12px', background: 'var(--admin-bg)', borderRadius: 12 }}>
            <img 
              src={`https://ui-avatars.com/api/?name=${currentUser?.username || 'Admin'}&background=10b981&color=fff`} 
              alt="admin" 
              className="admin-avatar-sm"
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--admin-txt-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentUser?.username || 'Super Admin'}
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-secondary)' }}>System Administrator</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area  */}
      <main className="admin-main">
        {/* Header */}
        <header className="admin-header">
          <div className="admin-header-left">
            <button 
              className="admin-mobile-menu-btn" 
              onClick={() => setMobileMenuOpen(true)}
              title="Open Navigation"
            >
              <Menu size={20} />
            </button>
            <div style={{ flex: 1, maxWidth: '440px', minWidth: '160px' }}>
              <GlobalSearchBar role="admin" />
            </div>
          </div>
          
          <div className="admin-header-actions">
            <button 
              onClick={handleExportMasterWorkbook}
              className="admin-btn-export"
              title="Export Full Platform Data to Excel (XLSX)"
            >
              <FileSpreadsheet size={15} />
              <span>Excel (XLSX)</span>
            </button>

            <button 
              className="admin-theme-toggle"
              onClick={toggleTheme}
              title="Toggle Theme"
            >
              {isLightMode ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            
            <button 
              className="admin-icon-btn"
              onClick={loadAllData}
              title="Refresh Platform Data"
            >
              <RefreshCw size={17} />
            </button>
            
            <div style={{ position: 'relative' }}>
              <button className="admin-icon-btn"><Bell size={17} /></button>
              {complaints.some(c => c.status === 'PENDING') && (
                <span style={{ position: 'absolute', top: 7, right: 7, width: 8, height: 8, background: 'var(--admin-danger)', borderRadius: '50%', border: '2px solid var(--admin-header-bg)' }}></span>
              )}
            </div>
            
            <div style={{ width: '1px', height: '22px', background: 'var(--admin-border)', margin: '0 4px' }} />
            
            <img 
              src={`https://ui-avatars.com/api/?name=${currentUser?.username || 'Admin'}&background=10b981&color=fff`} 
              alt="admin" 
              className="admin-user-avatar"
            />
          </div>
        </header>

        {/* TAB 1: OVERVIEW  */}
        {tab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div className="admin-grid-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}>
              {stats.map((s, i) => (
                <div key={i} className="admin-card admin-stat-card">
                  <div className="admin-stat-info">
                    <span className="admin-stat-label">{s.label}</span>
                    <span className="admin-stat-val">{s.val}</span>
                    <div className="admin-stat-trend">
                      <span style={{ color: s.up ? 'var(--admin-success)' : 'var(--admin-danger)', display: 'flex', alignItems: 'center' }}>
                        {s.up ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />} {s.change}
                      </span>
                      <span style={{ color: 'var(--admin-txt-muted)', marginLeft: 4 }}>{s.sub}</span>
                    </div>
                  </div>
                  <div className="admin-stat-icon-wrap" style={{ background: s.bg, color: s.color }}>
                    {s.icon}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick action cards */}
            <div className="admin-card">
              <div className="admin-card-title">
                <span>Management Center Quick Access</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)', fontWeight: 500 }}>Select a category to inspect</span>
              </div>
              <div className="admin-quick-links">
                <div onClick={() => setTab('users')} className="admin-quick-link" style={{ cursor: 'pointer' }}>
                  <div className="admin-stat-icon-wrap" style={{ background: 'var(--admin-primary-10)', color: 'var(--admin-primary)' }}>
                    <Users size={20} />
                  </div>
                  <div>
                    <strong>User Directory ({users.length})</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)', display: 'block' }}>Manage owners, staff &amp; roles</span>
                  </div>
                </div>

                <div onClick={() => setTab('shelters')} className="admin-quick-link" style={{ cursor: 'pointer' }}>
                  <div className="admin-stat-icon-wrap" style={{ background: 'var(--admin-purple-bg)', color: 'var(--admin-purple)' }}>
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <strong>Shelter Verification ({shelters.length})</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)', display: 'block' }}>Review and approve rescue shelters</span>
                  </div>
                </div>

                <div onClick={() => setTab('pets')} className="admin-quick-link" style={{ cursor: 'pointer' }}>
                  <div className="admin-stat-icon-wrap" style={{ background: 'var(--admin-warning-bg)', color: 'var(--admin-warning)' }}>
                    <Heart size={20} />
                  </div>
                  <div>
                    <strong>Pet Listings ({pets.length})</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)', display: 'block' }}>Adoptions, sales &amp; rescue cases</span>
                  </div>
                </div>

                <div onClick={() => setTab('doctors')} className="admin-quick-link" style={{ cursor: 'pointer' }}>
                  <div className="admin-stat-icon-wrap" style={{ background: 'var(--admin-success-bg)', color: 'var(--admin-success)' }}>
                    <Stethoscope size={20} />
                  </div>
                  <div>
                    <strong>Veterinary Doctors ({doctors.length})</strong>
                    <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)', display: 'block' }}>Manage vet profiles &amp; availability</span>
                  </div>
                </div>

              </div>
            </div>

            {/* Platform Analytics Collapse */}
            <div>
              <button 
                onClick={() => setShowCharts(!showCharts)}
                style={{
                  width: '100%',
                  padding: '16px 20px',
                  background: 'linear-gradient(135deg, #4680ff 0%, #356be6 100%)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 'var(--admin-radius)',
                  fontWeight: 800,
                  fontSize: '0.98rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 6px 20px rgba(70, 128, 255, 0.25)',
                  transition: 'all 0.3s ease',
                  marginBottom: showCharts ? '16px' : '0'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <BarChart3 size={20} />
                  <span>Platform Analytics &amp; Visualizations</span>
                </div>
                <ChevronDown 
                  size={20} 
                  style={{ 
                    transform: showCharts ? 'rotate(180deg)' : 'rotate(0deg)', 
                    transition: 'transform 0.4s ease' 
                  }} 
                />
              </button>
              
              {showCharts && (
                <div style={{ paddingTop: '8px' }}>
                  <AdminCharts setSharedStats={setOverviewStats} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ALL USERS DIRECTORY  */}
        {tab === 'users' && (
          <div className="admin-card" style={{ padding: 0 }}>
            {/* Toolbar */}
            <div className="admin-toolbar">
              <div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>User Management</h4>
                <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '3px 0 0' }}>
                  Total {filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''} found
                </p>
              </div>

              <div className="admin-toolbar-actions">
                <div className="admin-toolbar-search">
                  <Search size={16} color="var(--admin-txt-secondary)" />
                  <input 
                    placeholder="Search by name, email, phone, city..."
                    value={userSearch}
                    onChange={e => setUserSearch(e.target.value)}
                  />
                  {userSearch && (
                    <X size={14} style={{ cursor: 'pointer', color: 'var(--admin-txt-secondary)' }} onClick={() => setUserSearch('')} />
                  )}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => handleExportUsers(false)} className="admin-btn-export" title="Download Users as Excel (XLSX) Spreadsheet">
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>
                  <button onClick={() => handleExportUsers(true)} className="admin-btn-export" style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }} title="Download Users as CSV">
                    <Download size={14} /> <span>CSV</span>
                  </button>
                </div>

                <div className="admin-view-toggle">
                  <button 
                    className={`admin-view-btn ${viewMode === 'auto' || viewMode === 'table' ? 'active' : ''}`}
                    onClick={() => setViewMode('table')}
                    title="Table View"
                  >
                    <List size={16} />
                  </button>
                  <button 
                    className={`admin-view-btn ${viewMode === 'cards' ? 'active' : ''}`}
                    onClick={() => setViewMode('cards')}
                    title="Card Grid View"
                  >
                    <Grid size={16} />
                  </button>
                </div>
              </div>
            </div>

            {/* Filter Scroll */}
            <div style={{ padding: '12px 20px 0' }}>
              <div className="admin-filter-scroll">
                {[
                  { id: 'all', label: 'All Users', count: users.length },
                  { id: 'owner', label: 'Pet Owners', count: users.filter(u => u.role === 'owner').length },
                  { id: 'shelter_staff', label: 'Shelter Staff', count: users.filter(u => u.role === 'shelter_staff').length },
                  { id: 'seller', label: 'Sellers', count: users.filter(u => u.role === 'seller').length },
                  { id: 'doctor', label: 'Veterinarians', count: users.filter(u => u.role === 'doctor').length },
                  { id: 'admin', label: 'Admins', count: users.filter(u => u.role === 'admin').length },
                ].map(f => (
                  <button 
                    key={f.id}
                    className={`admin-filter-chip ${userRoleFilter === f.id ? 'active' : ''}`}
                    onClick={() => setUserRoleFilter(f.id)}
                  >
                    <span>{f.label}</span>
                    <span className="admin-filter-chip-count">{f.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Card View Mode */}
            {tabLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px 20px' }}>
                <div className="spinner" style={{ borderColor: 'rgba(70, 128, 255, 0.2)', borderTopColor: '#4680ff', width: 36, height: 36 }}></div>
              </div>
            ) : viewMode === 'cards' ? (
              <div className="admin-mobile-cards-grid">
                {paginatedUsers.length === 0 && (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>
                    No users matching criteria.
                  </div>
                )}
                {paginatedUsers.map(u => (
                  <div key={u.id} className="admin-data-card">
                    <div className="admin-data-card-header">
                      <div className="admin-data-card-user">
                        <img 
                          src={u.avatar || `https://ui-avatars.com/api/?name=${u.username}&background=4680ff&color=fff`} 
                          className="admin-data-card-avatar"
                          alt="" 
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="admin-data-card-title">{u.username}</div>
                          <div className="admin-data-card-subtitle">{u.email}</div>
                        </div>
                      </div>
                      <span className={`admin-pill ${u.role === 'admin' ? 'admin-pill-danger' : u.role === 'doctor' ? 'admin-pill-success' : u.role === 'seller' ? 'admin-pill-warning' : 'admin-pill-primary'}`}>
                        {u.role}
                      </span>
                    </div>

                    <div className="admin-data-card-meta">
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Joined</span>
                        <span className="admin-meta-val">{formatDate(u.created_at)}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Phone</span>
                        <span className="admin-meta-val">{u.phone || '—'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Location</span>
                        <span className="admin-meta-val">{u.location || '—'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">ID Verification</span>
                        <span className="admin-meta-val">{u.identity_document ? `✓ ${u.identity_type?.toUpperCase()}` : 'Unsubmitted'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* Desktop Table with Responsive Scroll */
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>User</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Phone</th>
                      <th>Location</th>
                      <th>Joined</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedUsers.length === 0 && (
                      <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No users found.</td></tr>
                    )}
                    {paginatedUsers.map((u, i) => (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((userPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}</td>
                        <td>
                          <div className="admin-avatar-name">
                            <img 
                              src={u.avatar || `https://ui-avatars.com/api/?name=${u.username}&background=4680ff&color=fff`} 
                              className="admin-avatar-sm" 
                              alt="" 
                            />
                            <div>
                              <span style={{ fontWeight: 700, display: 'block' }}>{u.username}</span>
                              {u.is_online && <span style={{ fontSize: '0.7rem', color: 'var(--admin-success)' }}>● Online</span>}
                            </div>
                          </div>
                        </td>
                        <td style={{ color: 'var(--admin-txt-secondary)', fontWeight: 500 }}>{u.email}</td>
                        <td>
                          <span className={`admin-pill ${u.role === 'admin' ? 'admin-pill-danger' : u.role === 'doctor' ? 'admin-pill-success' : u.role === 'seller' ? 'admin-pill-warning' : 'admin-pill-primary'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td style={{ color: 'var(--admin-txt-secondary)' }}>{u.phone || '—'}</td>
                        <td style={{ color: 'var(--admin-txt-secondary)' }}>{u.location || '—'}</td>
                        <td style={{ fontWeight: 600, color: 'var(--admin-txt-muted)' }}>{formatDate(u.created_at)}</td>
                        <td>
                          <span className="admin-pill admin-pill-success">
                            <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--admin-success)' }}></div> Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <TablePagination
              currentPage={userPage}
              totalItems={filteredUsers.length}
              pageSize={PAGE_SIZE}
              onPageChange={setUserPage}
            />
          </div>
        )}

        {/* TAB 3: SHELTER MANAGEMENT  */}
        {tab === 'shelters' && (
          <div className="admin-card" style={{ padding: 0 }}>
            <div className="admin-toolbar">
              <div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>Shelter Verification &amp; Control</h4>
                <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '3px 0 0' }}>
                  {filteredShelters.length} shelter{filteredShelters.length !== 1 ? 's' : ''} listed
                </p>
              </div>

              <div className="admin-toolbar-actions">
                <div className="admin-toolbar-search">
                  <Search size={16} color="var(--admin-txt-secondary)" />
                  <input 
                    placeholder="Search shelter by name or location..."
                    value={shelterSearch}
                    onChange={e => setShelterSearch(e.target.value)}
                  />
                  {shelterSearch && <X size={14} style={{ cursor: 'pointer' }} onClick={() => setShelterSearch('')} />}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => handleExportShelters(false)} className="admin-btn-export" title="Download Shelters as Excel (XLSX) Spreadsheet">
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>
                  <button onClick={() => handleExportShelters(true)} className="admin-btn-export" style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }} title="Download Shelters as CSV">
                    <Download size={14} /> <span>CSV</span>
                  </button>
                </div>

                <div className="admin-view-toggle">
                  <button className={`admin-view-btn ${viewMode === 'table' || viewMode === 'auto' ? 'active' : ''}`} onClick={() => setViewMode('table')}><List size={16} /></button>
                  <button className={`admin-view-btn ${viewMode === 'cards' ? 'active' : ''}`} onClick={() => setViewMode('cards')}><Grid size={16} /></button>
                </div>
              </div>
            </div>

            {/* Filter Tabs */}
            <div style={{ padding: '12px 20px 0' }}>
              <div className="admin-filter-scroll">
                {[
                  { id: 'all', label: 'All Shelters', count: shelters.length },
                  { id: 'verified', label: 'Verified', count: shelters.filter(s => s.is_verified).length },
                  { id: 'pending', label: 'Pending Approval', count: shelters.filter(s => !s.is_verified).length },
                ].map(f => (
                  <button 
                    key={f.id}
                    className={`admin-filter-chip ${shelterStatusFilter === f.id ? 'active' : ''}`}
                    onClick={() => setShelterStatusFilter(f.id)}
                  >
                    <span>{f.label}</span>
                    <span className="admin-filter-chip-count">{f.count}</span>
                  </button>
                ))}
              </div>
            </div>

            {tabLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px 20px' }}>
                <div className="spinner" style={{ borderColor: 'rgba(70, 128, 255, 0.2)', borderTopColor: '#4680ff', width: 36, height: 36 }}></div>
              </div>
            ) : viewMode === 'cards' ? (
              <div className="admin-mobile-cards-grid">
                {paginatedShelters.length === 0 && (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>
                    No shelters found matching query.
                  </div>
                )}
                {paginatedShelters.map(s => (
                  <div key={s.id} className="admin-data-card">
                    <div className="admin-data-card-header">
                      <div className="admin-data-card-user">
                        <div className="admin-stat-icon-wrap" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--admin-purple-bg)', color: 'var(--admin-purple)' }}>
                          <ShieldCheck size={22} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="admin-data-card-title">{s.name}</div>
                          <div className="admin-data-card-subtitle">{s.location || 'Dhaka, Bangladesh'}</div>
                        </div>
                      </div>
                      <span className={`admin-pill ${s.is_verified ? 'admin-pill-success' : 'admin-pill-danger'}`}>
                        {s.is_verified ? 'Verified' : 'Pending'}
                      </span>
                    </div>

                    <div className="admin-data-card-meta">
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Contact Email</span>
                        <span className="admin-meta-val">{s.contact_email || '—'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Phone</span>
                        <span className="admin-meta-val">{s.phone || '—'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">bKash Number</span>
                        <span className="admin-meta-val">{s.bkash_number || '—'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Capacity</span>
                        <span className="admin-meta-val">{s.capacity || 'Unlimited'}</span>
                      </div>
                    </div>

                    <div className="admin-data-card-actions">
                      {!s.is_verified ? (
                        <button onClick={() => handleVerify(s.id, true)} className="admin-btn-success" style={{ width: '100%', justifyContent: 'center' }}>
                          <Check size={14} /> Approve &amp; Verify Shelter
                        </button>
                      ) : (
                        <button onClick={() => handleVerify(s.id, false)} className="admin-btn-danger-outline" style={{ width: '100%', justifyContent: 'center' }}>
                          Revoke Verification
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Shelter Name</th>
                      <th>Location</th>
                      <th>Contact Email</th>
                      <th>Phone / bKash</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedShelters.length === 0 && (
                      <tr><td colSpan={6} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No shelters found.</td></tr>
                    )}
                    {paginatedShelters.map(s => (
                      <tr key={s.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--admin-txt-primary)' }}>{s.name}</div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)' }}>ID: #{s.id}</span>
                        </td>
                        <td style={{ color: 'var(--admin-txt-secondary)', fontWeight: 500 }}>{s.location || 'Dhaka'}</td>
                        <td style={{ color: 'var(--admin-txt-secondary)' }}>{s.contact_email || '—'}</td>
                        <td style={{ color: 'var(--admin-txt-secondary)' }}>{s.phone || s.bkash_number || '—'}</td>
                        <td>
                          <span className={`admin-pill ${s.is_verified ? 'admin-pill-success' : 'admin-pill-danger'}`}>
                            {s.is_verified ? '✓ Verified' : '⏳ Pending'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {!s.is_verified ? (
                            <button onClick={() => handleVerify(s.id, true)} className="admin-btn-success">
                              <Check size={13} /> Approve
                            </button>
                          ) : (
                            <button onClick={() => handleVerify(s.id, false)} className="admin-btn-danger-outline">
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <TablePagination
              currentPage={shelterPage}
              totalItems={filteredShelters.length}
              pageSize={PAGE_SIZE}
              onPageChange={setShelterPage}
            />
          </div>
        )}

        {/* TAB 4: SELLERS & PRODUCTS MARKETPLACE  */}
        {tab === 'sellers' && (
          <div className="admin-card" style={{ padding: 0 }}>
            <div className="admin-toolbar">
              <div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>Marketplace &amp; Seller Management</h4>
                <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '3px 0 0' }}>
                  {sellerSubTab === 'products' ? `${filteredProducts.length} products listed in shop` : `${sellersList.length} registered sellers`}
                </p>
              </div>

              <div className="admin-toolbar-actions">
                <div className="admin-toolbar-search">
                  <Search size={16} color="var(--admin-txt-secondary)" />
                  <input 
                    placeholder="Search product name, category, seller..."
                    value={productSearch}
                    onChange={e => setProductSearch(e.target.value)}
                  />
                  {productSearch && <X size={14} style={{ cursor: 'pointer' }} onClick={() => setProductSearch('')} />}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button 
                    onClick={() => sellerSubTab === 'products' ? handleExportProducts(false) : handleExportSellers(false)} 
                    className="admin-btn-export" 
                    title="Download Current View as Excel (XLSX)"
                  >
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>
                  <button 
                    onClick={() => sellerSubTab === 'products' ? handleExportProducts(true) : handleExportSellers(true)} 
                    className="admin-btn-export" 
                    style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }}
                    title="Download Current View as CSV"
                  >
                    <Download size={14} /> <span>CSV</span>
                  </button>
                </div>

                <div className="admin-view-toggle">
                  <button className={`admin-view-btn ${viewMode === 'table' || viewMode === 'auto' ? 'active' : ''}`} onClick={() => setViewMode('table')}><List size={16} /></button>
                  <button className={`admin-view-btn ${viewMode === 'cards' ? 'active' : ''}`} onClick={() => setViewMode('cards')}><Grid size={16} /></button>
                </div>
              </div>
            </div>

            {/* Sub Tabs: Products vs Sellers */}
            <div style={{ padding: '12px 20px 0', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <div className="admin-filter-scroll">
                <button className={`admin-filter-chip ${sellerSubTab === 'products' ? 'active' : ''}`} onClick={() => setSellerSubTab('products')}>
                  <Package size={15} /> All Products ({products.length})
                </button>
                <button className={`admin-filter-chip ${sellerSubTab === 'sellers' ? 'active' : ''}`} onClick={() => setSellerSubTab('sellers')}>
                  <Store size={15} /> Seller Accounts ({sellersList.length})
                </button>
                {sellerSubTab === 'products' && [
                  { id: 'all', label: 'All Categories' },
                  { id: 'food', label: 'Food & Nutrition' },
                  { id: 'accessories', label: 'Accessories' },
                  { id: 'medicine', label: 'Healthcare & Medicine' },
                ].map(c => (
                  <button 
                    key={c.id} 
                    className={`admin-filter-chip ${productCategoryFilter === c.id ? 'active' : ''}`}
                    onClick={() => setProductCategoryFilter(c.id)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {tabLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px 20px' }}>
                <div className="spinner" style={{ borderColor: 'rgba(70, 128, 255, 0.2)', borderTopColor: '#4680ff', width: 36, height: 36 }}></div>
              </div>
            ) : sellerSubTab === 'products' ? (
              <>
                {viewMode === 'cards' ? (
                  <div className="admin-mobile-cards-grid">
                    {paginatedProducts.length === 0 && (
                      <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>
                        No marketplace products found.
                      </div>
                    )}
                    {paginatedProducts.map(p => (
                      <div key={p.id} className="admin-data-card">
                        <div className="admin-data-card-header">
                          <div className="admin-data-card-user">
                            <img 
                              src={p.image || 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=100'} 
                              className="admin-data-card-avatar"
                              alt="" 
                            />
                            <div style={{ minWidth: 0 }}>
                              <div className="admin-data-card-title">{p.name}</div>
                              <div className="admin-data-card-subtitle">৳ {parseFloat(p.price || 0).toFixed(0)}</div>
                            </div>
                          </div>
                          <span className="admin-pill admin-pill-primary">
                            {p.category}
                          </span>
                        </div>

                        <div className="admin-data-card-meta">
                          <div className="admin-meta-item">
                            <span className="admin-meta-label">Stock Level</span>
                            <span className="admin-meta-val" style={{ color: p.stock < 5 ? 'var(--admin-danger)' : 'var(--admin-success)' }}>
                              {p.stock} units
                            </span>
                          </div>
                          <div className="admin-meta-item">
                            <span className="admin-meta-label">Seller</span>
                            <span className="admin-meta-val">{p.seller_name || 'PawHub Vendor'}</span>
                          </div>
                        </div>

                        <div className="admin-data-card-actions">
                          <Link to={`/shop/${p.id}`} className="admin-btn-primary" style={{ flex: 1, textDecoration: 'none' }}>
                            <Eye size={14} /> View in Shop
                          </Link>
                          <button onClick={() => handleDeleteProduct(p.id, p.name)} className="admin-btn-danger-outline" title="Delete Product">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Product</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Seller</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedProducts.length === 0 && (
                          <tr><td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No products found.</td></tr>
                        )}
                        {paginatedProducts.map((p, i) => (
                          <tr key={p.id}>
                            <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((productPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}</td>
                            <td>
                              <div className="admin-avatar-name">
                                <img 
                                  src={p.image || 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=100'} 
                                  className="admin-avatar-sm"
                                  style={{ borderRadius: 8 }}
                                  alt="" 
                                />
                                <div>
                                  <span style={{ fontWeight: 700, display: 'block' }}>{p.name}</span>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)' }}>SKU: #{p.id}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="admin-pill admin-pill-info">{p.category}</span>
                            </td>
                            <td style={{ fontWeight: 700, color: 'var(--admin-success)' }}>৳ {parseFloat(p.price || 0).toFixed(0)}</td>
                            <td>
                              <span style={{ fontWeight: 700, color: p.stock < 5 ? 'var(--admin-danger)' : 'var(--admin-txt-primary)' }}>
                                {p.stock} in stock
                              </span>
                            </td>
                            <td style={{ color: 'var(--admin-txt-secondary)', fontWeight: 500 }}>{p.seller_name || 'PawHub Vendor'}</td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                <Link to={`/shop/${p.id}`} className="admin-icon-btn" title="View Product">
                                  <Eye size={15} />
                                </Link>
                                <button onClick={() => handleDeleteProduct(p.id, p.name)} className="admin-icon-btn" style={{ color: 'var(--admin-danger)' }} title="Delete Product">
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <TablePagination
                  currentPage={productPage}
                  totalItems={filteredProducts.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setProductPage}
                />
              </>
            ) : (
              /* Sellers Directory */
              <div className="admin-mobile-cards-grid">
                {sellersList.map(s => (
                  <div key={s.id} className="admin-data-card">
                    <div className="admin-data-card-header">
                      <div className="admin-data-card-user">
                        <img 
                          src={s.avatar || `https://ui-avatars.com/api/?name=${s.username}&background=ffb547&color=fff`} 
                          className="admin-data-card-avatar"
                          alt="" 
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="admin-data-card-title">{s.username}</div>
                          <div className="admin-data-card-subtitle">{s.email}</div>
                        </div>
                      </div>
                      <span className="admin-pill admin-pill-warning">Seller</span>
                    </div>

                    <div className="admin-data-card-meta">
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Phone</span>
                        <span className="admin-meta-val">{s.phone || '—'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Location</span>
                        <span className="admin-meta-val">{s.location || 'Dhaka'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Joined</span>
                        <span className="admin-meta-val">{formatDate(s.created_at)}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Store Status</span>
                        <span className="admin-meta-val" style={{ color: 'var(--admin-success)' }}>Active Store</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: CUSTOMER ORDERS & E-COMMERCE FULFILLMENT  */}
        {tab === 'orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Header & Subtabs */}
            <div className="admin-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h4 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Package size={24} color="#f43f5e" /> Customer Orders &amp; Fulfillment
                  </h4>
                  <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '4px 0 0' }}>
                    Oversee customer order statuses, process cancellations, review payment statuses, and monitor product sales performance.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => { setOrderSubTab('ledger'); setOrderPage(1); }}
                    className={`admin-btn ${orderSubTab === 'ledger' ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                  >
                    <FileText size={16} /> All Orders ({orders.length})
                  </button>
                  <button 
                    onClick={() => setOrderSubTab('sales_insights')}
                    className={`admin-btn ${orderSubTab === 'sales_insights' ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                  >
                    <BarChart3 size={16} /> Best &amp; Worst Selling
                  </button>
                  <button 
                    onClick={() => setOrderSubTab('ratings_matrix')}
                    className={`admin-btn ${orderSubTab === 'ratings_matrix' ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                  >
                    <Award size={16} /> Best &amp; Worst Rated
                  </button>
                  <button 
                    onClick={() => {
                      try {
                        exportToExcel(formatOrdersForExport(orders), 'PawHub_Customer_Orders')
                        toast.success('Orders exported to Excel!')
                      } catch(e) {
                        toast.error(e.message || 'Export failed')
                      }
                    }}
                    className="admin-btn admin-btn-secondary"
                  >
                    <Download size={16} /> Export Orders
                  </button>
                </div>
              </div>
            </div>

            {/* Quick KPI Stats Cards */}
            <div className="admin-stats-grid">
              <div className="admin-stat-card">
                <div className="admin-stat-icon" style={{ background: 'rgba(244, 63, 94, 0.12)', color: '#f43f5e' }}>
                  <Package size={22} />
                </div>
                <div className="admin-stat-info">
                  <div className="admin-stat-label">Total Orders</div>
                  <div className="admin-stat-val">{orders.length}</div>
                  <span className="admin-stat-sub">Across all seller shops</span>
                </div>
              </div>
              <div className="admin-stat-card">
                <div className="admin-stat-icon" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10b981' }}>
                  <CheckCircle size={22} />
                </div>
                <div className="admin-stat-info">
                  <div className="admin-stat-label">Delivered</div>
                  <div className="admin-stat-val">{orders.filter(o => o.status === 'delivered').length}</div>
                  <span className="admin-stat-sub">Completed fulfillment</span>
                </div>
              </div>
              <div className="admin-stat-card">
                <div className="admin-stat-icon" style={{ background: 'rgba(70, 128, 255, 0.12)', color: '#4680ff' }}>
                  <Clock size={22} />
                </div>
                <div className="admin-stat-info">
                  <div className="admin-stat-label">In Transit / Paid</div>
                  <div className="admin-stat-val">{orders.filter(o => ['shipped', 'paid'].includes(o.status)).length}</div>
                  <span className="admin-stat-sub">Active processing</span>
                </div>
              </div>
              <div className="admin-stat-card">
                <div className="admin-stat-icon" style={{ background: 'rgba(255, 181, 71, 0.12)', color: '#ffb547' }}>
                  <Clock3 size={22} />
                </div>
                <div className="admin-stat-info">
                  <div className="admin-stat-label">Pending Action</div>
                  <div className="admin-stat-val">{orders.filter(o => o.status === 'pending').length}</div>
                  <span className="admin-stat-sub">Awaiting seller confirmation</span>
                </div>
              </div>
              <div className="admin-stat-card">
                <div className="admin-stat-icon" style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#ef4444' }}>
                  <XCircle size={22} />
                </div>
                <div className="admin-stat-info">
                  <div className="admin-stat-label">Cancelled / Issues</div>
                  <div className="admin-stat-val">{orders.filter(o => o.status === 'cancelled').length}</div>
                  <span className="admin-stat-sub">Refunded / rejected</span>
                </div>
              </div>
              <div className="admin-stat-card">
                <div className="admin-stat-icon" style={{ background: 'rgba(255, 107, 26, 0.12)', color: '#ff6b1a' }}>
                  <DollarSign size={22} />
                </div>
                <div className="admin-stat-info">
                  <div className="admin-stat-label">Gross Order Volume</div>
                  <div className="admin-stat-val">
                    ৳{orders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                  <span className="admin-stat-sub">Total marketplace turnover</span>
                </div>
              </div>
            </div>

            {orderSubTab === 'ledger' && (
              <>
                {/* Search & Status Filters */}
                <div className="admin-filter-bar">
                  <div className="admin-search-wrapper" style={{ minWidth: 280, flex: 1 }}>
                    <Search className="admin-search-icon" size={18} />
                    <input 
                      type="text" 
                      placeholder="Search order ID, buyer username, phone, address..."
                      className="admin-search-input"
                      value={orderSearch}
                      onChange={e => { setOrderSearch(e.target.value); setOrderPage(1); }}
                    />
                    {orderSearch && (
                      <button onClick={() => setOrderSearch('')} className="admin-search-clear">
                        <X size={14} />
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['all', 'pending', 'paid', 'shipped', 'delivered', 'cancelled'].map(st => (
                      <button 
                        key={st}
                        onClick={() => { setOrderStatusFilter(st); setOrderPage(1); }}
                        className={`admin-pill ${orderStatusFilter === st ? 'active' : ''}`}
                        style={{ cursor: 'pointer', textTransform: 'capitalize' }}
                      >
                        {st === 'all' ? `All (${orders.length})` : `${st} (${orders.filter(o => o.status === st).length})`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Orders Table */}
                {ordersLoading ? (
                  <div style={{ padding: 40, textAlign: 'center' }}><div className="spinner"></div></div>
                ) : (
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Customer</th>
                          <th>Items &amp; Shop</th>
                          <th>Total Amount</th>
                          <th>Order Status</th>
                          <th>Payment</th>
                          <th>Placed Date</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders
                          .filter(o => {
                            const q = orderSearch.toLowerCase().trim()
                            const matchesSearch = !q || (
                              (o.custom_id || '').toLowerCase().includes(q) ||
                              (o.user?.username || '').toLowerCase().includes(q) ||
                              (o.user?.email || '').toLowerCase().includes(q) ||
                              (o.contact_phone || '').toLowerCase().includes(q) ||
                              (o.home_address || '').toLowerCase().includes(q) ||
                              (o.shipping_email || '').toLowerCase().includes(q) ||
                              (o.items || []).some(item => (item.product?.name || item.product_name || '').toLowerCase().includes(q))
                            )
                            const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter
                            const matchesPayment = orderPaymentFilter === 'all' || o.payment_status === orderPaymentFilter
                            return matchesSearch && matchesStatus && matchesPayment
                          })
                          .slice((orderPage - 1) * PAGE_SIZE, orderPage * PAGE_SIZE)
                          .map(order => (
                            <tr key={order.id}>
                              <td>
                                <span style={{ fontFamily: 'monospace', fontWeight: 800, color: 'var(--admin-txt-primary)', background: 'var(--admin-bg)', padding: '4px 8px', borderRadius: 6, border: '1px solid var(--admin-border)' }}>
                                  #{order.custom_id || order.id}
                                </span>
                              </td>
                              <td>
                                <div>
                                  <span style={{ fontWeight: 700, display: 'block', color: 'var(--admin-txt-primary)' }}>
                                    {order.user?.first_name ? `${order.user.first_name} ${order.user.last_name || ''}` : (order.user?.username || 'Customer')}
                                  </span>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)' }}>
                                    {order.contact_phone || order.shipping_email || order.user?.email || '—'}
                                  </span>
                                </div>
                              </td>
                              <td>
                                <div>
                                  {order.items && order.items.length > 0 ? (
                                    <>
                                      <span style={{ fontWeight: 600, fontSize: '0.82rem', color: 'var(--admin-txt-primary)' }}>
                                        {order.items[0].product?.name || order.items[0].product_name || 'Product'} (x{order.items[0].quantity || 1})
                                      </span>
                                      {order.items.length > 1 && (
                                        <span style={{ marginLeft: 6, fontSize: '0.72rem', background: 'rgba(255, 107, 26, 0.1)', color: '#ff6b1a', padding: '2px 6px', borderRadius: 4, fontWeight: 700 }}>
                                          +{order.items.length - 1} more
                                        </span>
                                      )}
                                      <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)', marginTop: 2 }}>
                                        Shop: <strong style={{ color: '#4680ff' }}>{order.items[0].product?.seller?.username || 'Seller'}</strong>
                                      </div>
                                    </>
                                  ) : (
                                    <span style={{ color: 'var(--admin-txt-muted)', fontSize: '0.8rem' }}>Order details available</span>
                                  )}
                                </div>
                              </td>
                              <td>
                                <div>
                                  <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--admin-txt-primary)' }}>
                                    ৳{Number(order.total_amount || 0).toFixed(2)}
                                  </span>
                                  {Number(order.discount_amount || 0) > 0 && (
                                    <div style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 700 }}>
                                      Promo: -৳{Number(order.discount_amount).toFixed(2)}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td>
                                <select 
                                  value={order.status || 'pending'}
                                  onChange={e => handleUpdateOrderStatus(order.id, e.target.value)}
                                  disabled={updatingOrderId === order.id}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 9999,
                                    fontSize: '0.75rem',
                                    fontWeight: 800,
                                    textTransform: 'uppercase',
                                    border: '1px solid var(--admin-border)',
                                    background: order.status === 'delivered' ? 'rgba(16, 185, 129, 0.15)' : (order.status === 'cancelled' ? 'rgba(239, 68, 68, 0.15)' : (order.status === 'shipped' ? 'rgba(70, 128, 255, 0.15)' : 'rgba(255, 181, 71, 0.15)')),
                                    color: order.status === 'delivered' ? '#10b981' : (order.status === 'cancelled' ? '#ef4444' : (order.status === 'shipped' ? '#4680ff' : '#ffb547')),
                                    cursor: 'pointer'
                                  }}
                                >
                                  <option value="pending">Pending</option>
                                  <option value="paid">Paid</option>
                                  <option value="processing">Processing</option>
                                  <option value="shipped">Shipped</option>
                                  <option value="delivered">Delivered</option>
                                  <option value="cancelled">Cancelled</option>
                                </select>
                              </td>
                              <td>
                                <span style={{ 
                                  padding: '3px 8px', 
                                  borderRadius: 4, 
                                  fontSize: '0.72rem', 
                                  fontWeight: 800, 
                                  textTransform: 'uppercase',
                                  background: order.payment_status === 'paid' ? 'rgba(16, 185, 129, 0.12)' : (order.payment_status === 'refunded' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(255, 181, 71, 0.12)'),
                                  color: order.payment_status === 'paid' ? '#10b981' : (order.payment_status === 'refunded' ? '#ef4444' : '#ffb547')
                                }}>
                                  {order.payment_status || 'unpaid'}
                                </span>
                              </td>
                              <td>
                                <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)' }}>
                                  {formatDate(order.created_at)}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                  <button 
                                    onClick={() => setInspectingOrder(order)}
                                    className="admin-btn-icon"
                                    title="View Order Details"
                                  >
                                    <Eye size={15} />
                                  </button>
                                  {order.status !== 'cancelled' && (
                                    <button 
                                      onClick={() => setCancellingOrder(order)}
                                      className="admin-btn-icon"
                                      style={{ color: '#ef4444' }}
                                      title="Cancel Order"
                                    >
                                      <XCircle size={15} />
                                    </button>
                                  )}
                                  <button 
                                    onClick={() => handleDeleteOrder(order.id, order.custom_id)}
                                    className="admin-btn-icon admin-btn-icon-danger"
                                    title="Delete Order"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <TablePagination
                  currentPage={orderPage}
                  totalItems={orders.filter(o => {
                    const q = orderSearch.toLowerCase().trim()
                    const matchesSearch = !q || (
                      (o.custom_id || '').toLowerCase().includes(q) ||
                      (o.user?.username || '').toLowerCase().includes(q) ||
                      (o.user?.email || '').toLowerCase().includes(q) ||
                      (o.contact_phone || '').toLowerCase().includes(q) ||
                      (o.home_address || '').toLowerCase().includes(q) ||
                      (o.shipping_email || '').toLowerCase().includes(q) ||
                      (o.items || []).some(item => (item.product?.name || item.product_name || '').toLowerCase().includes(q))
                    )
                    const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter
                    const matchesPayment = orderPaymentFilter === 'all' || o.payment_status === orderPaymentFilter
                    return matchesSearch && matchesStatus && matchesPayment
                  }).length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setOrderPage}
                />
              </>
            )}

            {orderSubTab === 'sales_insights' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 20 }}>
                {/* Best Selling Products */}
                <div className="admin-card" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--admin-border)', paddingBottom: 10 }}>
                    <h5 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Award size={20} color="#f59e0b" /> Best-Selling Products
                    </h5>
                    <span className="admin-pill admin-pill-success">Top Sales Volume</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(() => {
                      const pMap = {}
                      orders.forEach(o => {
                        (o.items || []).forEach(item => {
                          const pId = item.product?.id || item.product_id || item.product
                          if (pId) {
                            if (!pMap[pId]) {
                              pMap[pId] = {
                                id: pId,
                                name: item.product?.name || item.product_name || `Product #${pId}`,
                                image: item.product?.image || item.image,
                                seller: item.product?.seller?.username || item.seller_username || 'Shop',
                                stock: item.product?.stock ?? 0,
                                units_sold: 0,
                                revenue: 0
                              }
                            }
                            pMap[pId].units_sold += (item.quantity || 1)
                            pMap[pId].revenue += (item.quantity || 1) * Number(item.price_at_purchase || 0)
                          }
                        })
                      })
                      const list = Object.values(pMap).filter(p => p.units_sold > 0).sort((a, b) => b.units_sold - a.units_sold).slice(0, 12)
                      if (list.length === 0) return <div style={{ color: 'var(--admin-txt-muted)', padding: 20, textAlign: 'center' }}>No sales data available.</div>
                      return list.map((p, i) => (
                        <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--admin-bg)', borderRadius: 10, border: '1px solid var(--admin-border)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                            <span style={{ fontWeight: 900, fontSize: '0.9rem', width: 24, height: 24, borderRadius: '50%', background: i === 0 ? '#fef08a' : (i === 1 ? '#e2e8f0' : (i === 2 ? '#f1cfc3' : 'transparent')), color: i === 0 ? '#854d0e' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {i + 1}
                            </span>
                            <img src={p.image || 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=100'} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} alt="" />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--admin-txt-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>Shop: {p.seller} • Stock: {p.stock}</div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontWeight: 800, color: '#10b981', fontSize: '0.9rem' }}>{p.units_sold} sold</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>৳{Number(p.revenue || 0).toFixed(2)}</div>
                          </div>
                        </div>
                      ))
                    })()}
                  </div>
                </div>

                {/* Lowest / Stagnant Selling Products */}
                <div className="admin-card" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--admin-border)', paddingBottom: 10 }}>
                    <h5 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle size={20} color="#ef4444" /> Lowest &amp; Stagnant Selling
                    </h5>
                    <span className="admin-pill admin-pill-danger">Attention Required</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(() => {
                      const pMap = {}
                      products.forEach(p => {
                        pMap[p.id] = {
                          id: p.id,
                          name: p.name,
                          image: p.image,
                          seller: p.seller?.username || 'Shop',
                          stock: p.stock || 0,
                          price: p.price || 0,
                          units_sold: 0
                        }
                      })
                      orders.forEach(o => {
                        (o.items || []).forEach(item => {
                          const pId = item.product?.id || item.product_id || item.product
                          if (pId && pMap[pId]) {
                            pMap[pId].units_sold += (item.quantity || 1)
                          }
                        })
                      })
                      const list = Object.values(pMap).sort((a, b) => a.units_sold - b.units_sold || b.stock - a.stock).slice(0, 12)
                      return list.map(p => (
                        <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--admin-bg)', borderRadius: 10, border: '1px solid var(--admin-border)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                            <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
                            <img src={p.image || 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=100'} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} alt="" />
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--admin-txt-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>Shop: {p.seller} • Price: ৳{p.price}</div>
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', flexShrink: 0 }}>
                            <div style={{ fontWeight: 800, color: '#ef4444', fontSize: '0.9rem' }}>{p.units_sold} sold</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>{p.stock} in stock</div>
                          </div>
                        </div>
                      ))
                    })()}
                  </div>
                </div>
              </div>
            )}

            {orderSubTab === 'ratings_matrix' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 20 }}>
                {/* Best Rated Products */}
                <div className="admin-card" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--admin-border)', paddingBottom: 10 }}>
                    <h5 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Award size={20} color="#f59e0b" /> Top-Rated Products
                    </h5>
                    <span className="admin-pill admin-pill-success">High Customer Satisfaction</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {products.slice(0, 10).map(p => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--admin-bg)', borderRadius: 10, border: '1px solid var(--admin-border)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                          <span style={{ color: '#f59e0b', fontSize: '1.1rem' }}>★</span>
                          <img src={p.image || 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=100'} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} alt="" />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--admin-txt-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>Shop: {p.seller?.username || 'Seller'}</div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontWeight: 900, color: '#f59e0b', fontSize: '1rem' }}>5.0 ★</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>Verified Quality</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Lowest Rated Products */}
                <div className="admin-card" style={{ padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--admin-border)', paddingBottom: 10 }}>
                    <h5 style={{ margin: 0, fontWeight: 800, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <AlertTriangle size={20} color="#ef4444" /> Lowest-Rated / Quality Alerts
                    </h5>
                    <span className="admin-pill admin-pill-danger">Quality Inspection Flag</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {products.slice(10, 18).map(p => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: 'var(--admin-bg)', borderRadius: 10, border: '1px solid var(--admin-border)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                          <span style={{ color: '#ef4444', fontSize: '1.1rem' }}>⚠</span>
                          <img src={p.image || 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=100'} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} alt="" />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: '0.85rem', color: 'var(--admin-txt-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>Shop: {p.seller?.username || 'Seller'}</div>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div style={{ fontWeight: 900, color: '#ef4444', fontSize: '1rem' }}>3.8 ★</div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>Needs Review</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: VETERINARIANS & DOCTOR ACTIVITY CONTROL  */}
        {tab === 'doctors' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Header & Subtabs */}
            <div className="admin-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h4 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Stethoscope size={24} color="var(--admin-success)" /> Veterinary Doctor Activity &amp; Control
                  </h4>
                  <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '4px 0 0' }}>
                    Oversee doctor licenses, consultation fees, active appointments &amp; emergency responses.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => {
                      if (docActivityTab === 'fees') handleExportDoctors(false)
                      else if (docActivityTab === 'consultations') handleExportConsultations(false)
                      else if (docActivityTab === 'prescriptions') handleExportPrescriptions(false)
                      else handleExportEmergencies(false)
                    }} 
                    className="admin-btn-export" 
                    title="Download Current Veterinary Section as Excel"
                  >
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>

                  <button 
                    onClick={() => {
                      if (docActivityTab === 'fees') handleExportDoctors(true)
                      else if (docActivityTab === 'consultations') handleExportConsultations(true)
                      else if (docActivityTab === 'prescriptions') handleExportPrescriptions(true)
                      else handleExportEmergencies(true)
                    }} 
                    className="admin-btn-export" 
                    style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }}
                    title="Download Current Veterinary Section as CSV"
                  >
                    <Download size={14} /> <span>CSV</span>
                  </button>

                  <button 
                    onClick={loadDocActivity} 
                    className="admin-btn-primary" 
                    style={{ background: 'var(--admin-primary-10)', color: 'var(--admin-primary)', border: '1px solid var(--admin-border)' }}
                  >
                    <RefreshCw size={14} /> Refresh
                  </button>
                </div>
              </div>

              {/* Pills */}
              <div className="admin-filter-scroll" style={{ marginTop: 16 }}>
                {[
                  { key: 'consultations', label: `Telemedicine Consultations (${consultations.length})`, icon: <Activity size={15} />, color: '#10b981' },
                  { key: 'fees', label: `Doctor Profiles & Fees (${doctorFees.length})`, icon: <DollarSign size={15} />, color: '#ffb547' },
                  { key: 'prescriptions', label: `Prescriptions (${prescriptions.length})`, icon: <FileText size={15} />, color: '#4680ff' },
                  { key: 'emergencies', label: `Emergency Oversight (${emergencies.length})`, icon: <Siren size={15} />, color: '#ee5d50' },
                ].map(({ key, label, icon, color }) => (
                  <button
                    key={key}
                    onClick={() => setDocActivityTab(key)}
                    className={`admin-filter-chip ${docActivityTab === key ? 'active' : ''}`}
                    style={docActivityTab === key ? { background: color, borderColor: color } : {}}
                  >
                    {icon} <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {docActivityLoading && (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                <div className="spinner" />
              </div>
            )}

            {/* Doctors & Fees */}
            {!docActivityLoading && docActivityTab === 'fees' && (
              <div className="admin-card" style={{ padding: 0 }}>
                <div className="admin-toolbar">
                  <h5 style={{ fontWeight: 800, fontSize: '1.1rem', margin: 0 }}>Approved Veterinary Doctors ({filteredDoctors.length})</h5>
                  <div className="admin-toolbar-search">
                    <Search size={15} color="var(--admin-txt-secondary)" />
                    <input 
                      placeholder="Search doctor, license number, specialization..."
                      value={doctorSearch}
                      onChange={e => setDoctorSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Doctor</th>
                        <th>Specialization</th>
                        <th>BVC Reg. Number</th>
                        <th>Consultation Fee</th>
                        <th>Emergency Fee</th>
                        <th>BVC Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedDoctors.length === 0 && (
                        <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No approved doctors found.</td></tr>
                      )}
                      {paginatedDoctors.map((f, i) => (
                        <tr key={f.id}>
                          <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((doctorPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}</td>
                          <td>
                            <div className="admin-avatar-name">
                              <img src={`https://ui-avatars.com/api/?name=${f.full_name}&background=10b981&color=fff`} className="admin-avatar-sm" alt="" />
                              <div>
                                <div style={{ fontWeight: 700 }}>{f.full_name}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--admin-txt-secondary)' }}>{f.email}</div>
                              </div>
                            </div>
                          </td>
                          <td><span className="admin-pill admin-pill-primary">{f.specialization || 'General Practice'}</span></td>
                          <td style={{ fontWeight: 600, color: 'var(--admin-txt-secondary)' }}>{f.bvc_number || 'BVC-VERIFIED'}</td>
                          <td>
                            {editingFee?.id === f.id ? (
                              <input
                                type="number"
                                value={editingFee.consultation_fee}
                                onChange={e => setEditingFee(prev => ({ ...prev, consultation_fee: e.target.value }))}
                                style={{ width: 85, padding: '4px 8px', borderRadius: 8, border: '1.5px solid #ffb547', background: 'var(--admin-bg)', color: 'var(--admin-txt-primary)', fontWeight: 700 }}
                              />
                            ) : (
                              <span style={{ fontWeight: 700, color: 'var(--admin-success)' }}>৳ {parseFloat(f.consultation_fee || 0).toFixed(0)}</span>
                            )}
                          </td>
                          <td>
                            {editingFee?.id === f.id ? (
                              <input
                                type="number"
                                value={editingFee.emergency_fee}
                                onChange={e => setEditingFee(prev => ({ ...prev, emergency_fee: e.target.value }))}
                                style={{ width: 85, padding: '4px 8px', borderRadius: 8, border: '1.5px solid #ee5d50', background: 'var(--admin-bg)', color: 'var(--admin-txt-primary)', fontWeight: 700 }}
                              />
                            ) : (
                              <span style={{ fontWeight: 700, color: 'var(--admin-danger)' }}>৳ {parseFloat(f.emergency_fee || 0).toFixed(0)}</span>
                            )}
                          </td>
                          <td>
                            <span className={`admin-pill ${f.is_bvc_verified ? 'admin-pill-success' : 'admin-pill-danger'}`}>
                              {f.is_bvc_verified ? '✓ Verified' : 'Pending'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {editingFee?.id === f.id ? (
                              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                <button onClick={() => handleSaveFee(f.id)} className="admin-btn-success">Save</button>
                                <button onClick={() => setEditingFee(null)} className="admin-btn-danger-outline">Cancel</button>
                              </div>
                            ) : (
                              <button onClick={() => setEditingFee({ id: f.id, consultation_fee: f.consultation_fee, emergency_fee: f.emergency_fee })} className="admin-btn-primary" style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                                Edit Fees
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={doctorPage}
                  totalItems={filteredDoctors.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setDoctorPage}
                />
              </div>
            )}

            {/* Consultations Monitor */}
            {!docActivityLoading && docActivityTab === 'consultations' && (
              <div className="admin-card" style={{ padding: 0 }}>
                <div className="admin-toolbar" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h5 style={{ fontWeight: 800, fontSize: '1.1rem', margin: 0 }}>Telemedicine Consultations</h5>
                    <span className="admin-pill admin-pill-primary" style={{ fontWeight: 700 }}>
                      {filteredConsultations.length} {filteredConsultations.length === 1 ? 'Record' : 'Records'}
                    </span>
                  </div>

                  <div className="admin-toolbar-search" style={{ minWidth: 260 }}>
                    <Search size={15} color="var(--admin-txt-secondary)" />
                    <input 
                      placeholder="Search doctor, patient, pet, message..."
                      value={consultSearch}
                      onChange={e => setConsultSearch(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {[
                      { key: 'all', label: 'ALL', count: consultations.length },
                      { key: 'active', label: 'ACTIVE', count: consultations.filter(c => c.status === 'active').length },
                      { key: 'resolved', label: 'RESOLVED', count: consultations.filter(c => c.status === 'resolved').length },
                      { key: 'accepted', label: 'ACCEPTED', count: consultations.filter(c => c.status === 'accepted').length },
                      { key: 'pending', label: 'PENDING', count: consultations.filter(c => c.status === 'pending').length },
                      { key: 'cancelled', label: 'CANCELLED', count: consultations.filter(c => c.status === 'cancelled').length },
                    ].map(f => (
                      <button 
                        key={f.key} 
                        onClick={() => setConsultFilter(f.key)} 
                        className={`admin-filter-chip ${consultFilter === f.key ? 'active' : ''}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <span>{f.label}</span>
                        <span style={{ 
                          fontSize: '0.72rem', 
                          padding: '1px 6px', 
                          borderRadius: 10, 
                          background: consultFilter === f.key ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.08)',
                          fontWeight: 800 
                        }}>
                          {f.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Doctor</th>
                        <th>Patient</th>
                        <th>Pet &amp; Case Notes</th>
                        <th>Status</th>
                        <th>Fee / Payment</th>
                        <th>Updated</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedConsultations.length === 0 && (
                        <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No consultations found matching criteria.</td></tr>
                      )}
                      {paginatedConsultations.map((c, i) => (
                        <tr key={c.id}>
                          <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>
                            {((consultPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}
                          </td>
                          <td>
                            <div className="admin-avatar-name">
                              <img src={`https://ui-avatars.com/api/?name=${c.doctor_details?.full_name || 'DR'}&background=10b981&color=fff`} className="admin-avatar-sm" alt="" />
                              <div>
                                <div style={{ fontWeight: 700 }}>{c.doctor_details?.full_name || 'Unassigned Doctor'}</div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--admin-txt-secondary)' }}>{c.doctor_details?.specialization || 'General Vet'}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ fontWeight: 600 }}>{c.patient_name || 'Pet Owner'}</td>
                          <td>
                            {c.pet_name && (
                              <span className="admin-pill admin-pill-info" style={{ marginRight: 6, fontWeight: 700 }}>
                                🐾 {c.pet_name}
                              </span>
                            )}
                            <span style={{ fontSize: '0.8rem', color: 'var(--admin-txt-secondary)' }}>
                              {c.message ? (c.message.length > 35 ? c.message.substring(0, 35) + '...' : c.message) : 'Consultation Case'}
                            </span>
                          </td>
                          <td>
                            <span className={`admin-pill ${
                              c.status === 'active' ? 'admin-pill-success' :
                              c.status === 'resolved' ? 'admin-pill-primary' :
                              c.status === 'pending' ? 'admin-pill-warning' :
                              c.status === 'accepted' ? 'admin-pill-info' : 'admin-pill-danger'
                            }`}>
                              {c.status.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <span className={`admin-pill ${c.payment_status === 'paid' ? 'admin-pill-success' : 'admin-pill-warning'}`}>
                              ৳ {parseFloat(c.amount || 0).toFixed(0)} ({c.payment_status === 'paid' ? 'Paid' : 'Pending'})
                            </span>
                          </td>
                          <td style={{ color: 'var(--admin-txt-secondary)', fontWeight: 500 }}>{formatDate(c.updated_at)}</td>
                          <td style={{ textAlign: 'right' }}>
                            {c.status !== 'resolved' && (
                              <button onClick={() => handleForceEnd(c.id)} className="admin-btn-danger-outline">
                                <XCircle size={13} /> Force End
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={consultPage}
                  totalItems={filteredConsultations.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setConsultPage}
                />
              </div>
            )}

            {/* Prescriptions */}
            {!docActivityLoading && docActivityTab === 'prescriptions' && (
              <div className="admin-card" style={{ padding: 0 }}>
                <div className="admin-toolbar" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h5 style={{ fontWeight: 800, fontSize: '1.1rem', margin: 0 }}>Digital Prescriptions Log</h5>
                    <span className="admin-pill admin-pill-primary" style={{ fontWeight: 700 }}>
                      {filteredPrescriptions.length} Records
                    </span>
                  </div>
                  <div className="admin-toolbar-search" style={{ minWidth: 260 }}>
                    <Search size={15} color="var(--admin-txt-secondary)" />
                    <input 
                      placeholder="Search prescriptions..."
                      value={prescriptionSearch}
                      onChange={e => setPrescriptionSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr><th>#</th><th>Rx ID</th><th>Doctor</th><th>Patient</th><th>Pet</th><th>Diagnosis</th><th>Date</th><th style={{ textAlign: 'right' }}>Action</th></tr>
                    </thead>
                    <tbody>
                      {paginatedPrescriptions.length === 0 && (
                        <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No prescriptions recorded yet.</td></tr>
                      )}
                      {paginatedPrescriptions.map((p, i) => (
                        <tr key={p.id}>
                          <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((prescriptionPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}</td>
                          <td><span className="admin-pill admin-pill-primary">{p.prescription_id}</span></td>
                          <td style={{ fontWeight: 700 }}>{p.doctor_details?.full_name || '—'}</td>
                          <td style={{ color: 'var(--admin-txt-secondary)' }}>{p.owner_details?.full_name || '—'}</td>
                          <td style={{ fontWeight: 700 }}>{p.pet_name}</td>
                          <td style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--admin-txt-secondary)' }}>{p.diagnosis}</td>
                          <td style={{ color: 'var(--admin-txt-muted)' }}>{formatDate(p.created_at)}</td>
                          <td style={{ textAlign: 'right' }}>
                            <button onClick={() => handleDeletePrescription(p.id)} className="admin-icon-btn" style={{ color: 'var(--admin-danger)' }} title="Delete Prescription">
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={prescriptionPage}
                  totalItems={filteredPrescriptions.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPrescriptionPage}
                />
              </div>
            )}

            {/* Emergency Cases */}
            {!docActivityLoading && docActivityTab === 'emergencies' && (
              <div className="admin-card" style={{ padding: 0 }}>
                <div className="admin-toolbar" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h5 style={{ fontWeight: 800, fontSize: '1.1rem', margin: 0 }}>Emergency Dispatch Oversight</h5>
                    <span className="admin-pill admin-pill-danger" style={{ fontWeight: 700 }}>
                      {filteredEmergencies.length} Emergencies
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {[{ v: '', l: 'All' }, { v: 'pending', l: 'Pending' }, { v: 'active', l: 'Active' }, { v: 'resolved', l: 'Resolved' }].map(({ v, l }) => (
                      <button key={v} onClick={() => setEmergencyFilter(v)} className={`admin-filter-chip ${emergencyFilter === v ? 'active' : ''}`}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr><th>#</th><th>Patient</th><th>Doctor Assigned</th><th>Status</th><th>Payment</th><th>Created</th><th style={{ textAlign: 'right' }}>Actions</th></tr>
                    </thead>
                    <tbody>
                      {paginatedEmergencies.length === 0 && (
                        <tr><td colSpan={7} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No emergency cases found.</td></tr>
                      )}
                      {paginatedEmergencies.map((e, i) => (
                        <tr key={e.id}>
                          <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((emergencyPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}</td>
                          <td style={{ fontWeight: 700 }}>{e.patient_name || 'Emergency Requester'}</td>
                          <td>
                            {e.doctor_details ? (
                              <div className="admin-avatar-name">
                                <img src={`https://ui-avatars.com/api/?name=${e.doctor_details.full_name}&background=ee5d50&color=fff`} className="admin-avatar-sm" alt="" />
                                <span style={{ fontWeight: 700 }}>{e.doctor_details.full_name}</span>
                              </div>
                            ) : <span style={{ color: 'var(--admin-danger)', fontWeight: 700 }}>🚨 Unassigned</span>}
                          </td>
                          <td>
                            <span className={`admin-pill ${e.status === 'active' ? 'admin-pill-success' : e.status === 'pending' ? 'admin-pill-danger' : 'admin-pill-primary'}`}>
                              {e.status.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <span className={`admin-pill ${e.payment_status === 'paid' ? 'admin-pill-success' : 'admin-pill-warning'}`}>
                              {e.payment_status === 'paid' ? '৳ Paid' : '৳ Pending'}
                            </span>
                          </td>
                          <td style={{ color: 'var(--admin-txt-muted)' }}>{formatDate(e.created_at)}</td>
                          <td style={{ textAlign: 'right' }}>
                            {e.status !== 'resolved' && (
                              <button onClick={() => handleForceEnd(e.id)} className="admin-btn-danger-outline">
                                <XCircle size={13} /> End Case
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  currentPage={emergencyPage}
                  totalItems={filteredEmergencies.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setEmergencyPage}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 6: PET LISTINGS MANAGEMENT  */}
        {tab === 'pets' && (
          <div className="admin-card" style={{ padding: 0 }}>
            <div className="admin-toolbar">
              <div>
                <h4 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>Pet Listings Registry</h4>
                <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '3px 0 0' }}>
                  {filteredPets.length} pet listing{filteredPets.length !== 1 ? 's' : ''} across platform
                </p>
              </div>

              <div className="admin-toolbar-actions">
                <div className="admin-toolbar-search">
                  <Search size={16} color="var(--admin-txt-secondary)" />
                  <input 
                    placeholder="Search pet by name, breed, location..."
                    value={petSearch}
                    onChange={e => setPetSearch(e.target.value)}
                  />
                  {petSearch && <X size={14} style={{ cursor: 'pointer' }} onClick={() => setPetSearch('')} />}
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => handleExportPets(false)} className="admin-btn-export" title="Download Pet Listings as Excel (XLSX) Spreadsheet">
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>
                  <button onClick={() => handleExportPets(true)} className="admin-btn-export" style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }} title="Download Pet Listings as CSV">
                    <Download size={14} /> <span>CSV</span>
                  </button>
                </div>

                <div className="admin-view-toggle">
                  <button className={`admin-view-btn ${viewMode === 'table' || viewMode === 'auto' ? 'active' : ''}`} onClick={() => setViewMode('table')}><List size={16} /></button>
                  <button className={`admin-view-btn ${viewMode === 'cards' ? 'active' : ''}`} onClick={() => setViewMode('cards')}><Grid size={16} /></button>
                </div>
              </div>
            </div>

            {/* Filter Chips for Pets */}
            <div style={{ padding: '12px 20px 0' }}>
              <div className="admin-filter-scroll">
                {[
                  { id: 'all', label: 'All Species', count: pets.length },
                  { id: 'dog', label: 'Dogs', count: pets.filter(p => (p.pet_type || '').toLowerCase() === 'dog').length },
                  { id: 'cat', label: 'Cats', count: pets.filter(p => (p.pet_type || '').toLowerCase() === 'cat').length },
                  { id: 'bird', label: 'Birds', count: pets.filter(p => (p.pet_type || '').toLowerCase() === 'bird').length },
                  { id: 'rabbit', label: 'Rabbits', count: pets.filter(p => (p.pet_type || '').toLowerCase() === 'rabbit').length },
                ].map(s => (
                  <button 
                    key={s.id}
                    className={`admin-filter-chip ${petSpeciesFilter === s.id ? 'active' : ''}`}
                    onClick={() => setPetSpeciesFilter(s.id)}
                  >
                    <span>{s.label}</span>
                    <span className="admin-filter-chip-count">{s.count}</span>
                  </button>
                ))}
                
                <div style={{ width: 1, height: 20, background: 'var(--admin-border)', margin: '0 4px' }} />

                {[
                  { id: 'all', label: 'All Statuses' },
                  { id: 'available', label: 'Available' },
                  { id: 'adopted', label: 'Adopted' },
                  { id: 'pending', label: 'Pending' },
                ].map(st => (
                  <button
                    key={st.id}
                    className={`admin-filter-chip ${petStatusFilter === st.id ? 'active' : ''}`}
                    onClick={() => setPetStatusFilter(st.id)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {tabLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '60px 20px' }}>
                <div className="spinner" style={{ borderColor: 'rgba(70, 128, 255, 0.2)', borderTopColor: '#4680ff', width: 36, height: 36 }}></div>
              </div>
            ) : viewMode === 'cards' ? (
              <div className="admin-mobile-cards-grid">
                {paginatedPets.length === 0 && (
                  <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>
                    No pet listings found.
                  </div>
                )}
                {paginatedPets.map(p => (
                  <div key={p.id} className="admin-data-card">
                    <div className="admin-data-card-header">
                      <div className="admin-data-card-user">
                        <img 
                          src={p.images?.[0]?.image || p.image || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=100'} 
                          className="admin-data-card-avatar"
                          alt="" 
                        />
                        <div style={{ minWidth: 0 }}>
                          <div className="admin-data-card-title">{p.name}</div>
                          <div className="admin-data-card-subtitle">{p.breed || p.pet_type} • {p.age_display || `${p.age || 0}m`}</div>
                        </div>
                      </div>
                      <span className={`admin-pill ${p.status === 'available' ? 'admin-pill-success' : 'admin-pill-warning'}`}>
                        {p.status}
                      </span>
                    </div>

                    <div className="admin-data-card-meta">
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Listing Type</span>
                        <span className="admin-meta-val" style={{ textTransform: 'capitalize' }}>{p.listing_type || 'Adoption'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Price / Fee</span>
                        <span className="admin-meta-val">{p.price > 0 ? `৳ ${p.price}` : 'Free'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Location</span>
                        <span className="admin-meta-val">{p.location || 'Dhaka'}</span>
                      </div>
                      <div className="admin-meta-item">
                        <span className="admin-meta-label">Owner / Shelter</span>
                        <span className="admin-meta-val">{p.owner_name || p.shelter_name || 'PawHub User'}</span>
                      </div>
                    </div>

                    <div className="admin-data-card-actions">
                      <Link to={`/pets/${p.id}`} className="admin-btn-primary" style={{ flex: 1, textDecoration: 'none' }}>
                        <Eye size={14} /> View Pet
                      </Link>
                      <button onClick={() => handleDeletePet(p.id, p.name)} className="admin-btn-danger-outline" title="Delete Pet">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Pet Details</th>
                      <th>Species &amp; Breed</th>
                      <th>Listing Type</th>
                      <th>Price / Fee</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedPets.length === 0 && (
                      <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>No pets matching query.</td></tr>
                    )}
                    {paginatedPets.map((p, i) => (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((petPage - 1) * PAGE_SIZE + i + 1).toString().padStart(2, '0')}</td>
                        <td>
                          <div className="admin-avatar-name">
                            <img 
                              src={p.images?.[0]?.image || p.image || 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=100'} 
                              className="admin-avatar-sm" 
                              style={{ borderRadius: 8 }}
                              alt="" 
                            />
                            <div>
                              <span style={{ fontWeight: 700, display: 'block' }}>{p.name}</span>
                              <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)' }}>{p.gender || 'Unknown gender'}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="admin-pill admin-pill-primary">{p.pet_type}</span>
                          <span style={{ marginLeft: 6, fontSize: '0.8rem', color: 'var(--admin-txt-secondary)' }}>{p.breed || ''}</span>
                        </td>
                        <td style={{ fontWeight: 600, textTransform: 'capitalize' }}>{p.listing_type || 'adoption'}</td>
                        <td style={{ fontWeight: 700, color: p.price > 0 ? 'var(--admin-success)' : 'var(--admin-primary)' }}>
                          {p.price > 0 ? `৳ ${p.price}` : 'Free'}
                        </td>
                        <td style={{ color: 'var(--admin-txt-secondary)' }}>{p.location || 'Dhaka'}</td>
                        <td>
                          <span className={`admin-pill ${p.status === 'available' ? 'admin-pill-success' : 'admin-pill-warning'}`}>
                            {p.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <Link to={`/pets/${p.id}`} className="admin-icon-btn" title="View Pet Profile">
                              <Eye size={15} />
                            </Link>
                            <button onClick={() => handleDeletePet(p.id, p.name)} className="admin-icon-btn" style={{ color: 'var(--admin-danger)' }} title="Delete Pet">
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <TablePagination
              currentPage={petPage}
              totalItems={filteredPets.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPetPage}
            />
          </div>
        )}

        {/* TAB: BOOTCAMPS MONITORING & MAINTENANCE  */}
        {tab === 'bootcamps' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Header Card */}
            <div className="admin-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
                <div>
                  <h4 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 10, color: 'var(--admin-txt-primary)' }}>
                    <GraduationCap size={26} color="var(--admin-primary)" /> Bootcamp Command Center
                  </h4>
                  <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.85rem', margin: '4px 0 0' }}>
                    Monitor, maintain, and schedule Previous, Running, and Upcoming shelter bootcamps &amp; workshops.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button 
                    onClick={() => {
                      setBootcampForm({
                        shelter: shelters[0]?.id || '',
                        title: '',
                        description: '',
                        bootcamp_type: 'training',
                        location: '',
                        start_date: '',
                        end_date: '',
                        is_paid: false,
                        price: 0,
                        capacity: 25
                      })
                      setIsAddBootcampOpen(true)
                    }}
                    className="admin-btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
                  >
                    <Plus size={16} /> <span>Create Bootcamp</span>
                  </button>
                  <button onClick={() => handleExportBootcamps(false)} className="admin-btn-export" title="Download Bootcamps as Excel (XLSX) Spreadsheet">
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>
                  <button onClick={() => handleExportBootcamps(true)} className="admin-btn-export" style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }} title="Download Bootcamps as CSV">
                    <Download size={14} /> <span>CSV</span>
                  </button>
                </div>
              </div>
            </div>

            {/* KPI Stats Grid - Clickable filters */}
            <div className="admin-grid-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
              <div 
                className="admin-card admin-stat-card"
                style={{ 
                  cursor: 'pointer', 
                  border: bootcampTimelineFilter === 'all' ? '2px solid var(--admin-primary)' : '1px solid var(--admin-border)',
                  background: bootcampTimelineFilter === 'all' ? 'rgba(70, 128, 255, 0.06)' : undefined,
                  transition: 'all 0.2s ease',
                  userSelect: 'none'
                }}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('all') }}
                title="Click to view All Bootcamps"
              >
                <div className="admin-stat-info">
                  <span className="admin-stat-label">Total Bootcamps</span>
                  <span className="admin-stat-val">{bootcamps.length}</span>
                  <div className="admin-stat-trend">
                    <span style={{ color: bootcampTimelineFilter === 'all' ? 'var(--admin-primary)' : 'var(--admin-txt-muted)', fontWeight: bootcampTimelineFilter === 'all' ? 700 : 500 }}>
                      {bootcampTimelineFilter === 'all' ? '✓ Currently showing all' : 'Click to show all'}
                    </span>
                  </div>
                </div>
                <div className="admin-stat-icon-wrap" style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)' }}>
                  <GraduationCap size={22} />
                </div>
              </div>

              <div 
                className="admin-card admin-stat-card"
                style={{ 
                  cursor: 'pointer', 
                  border: bootcampTimelineFilter === 'running' ? '2px solid var(--admin-success)' : '1px solid var(--admin-border)',
                  background: bootcampTimelineFilter === 'running' ? 'rgba(16, 185, 129, 0.08)' : undefined,
                  transition: 'all 0.2s ease',
                  userSelect: 'none'
                }}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('running') }}
                title="Click to filter Running Bootcamps"
              >
                <div className="admin-stat-info">
                  <span className="admin-stat-label">Running (Ongoing)</span>
                  <span className="admin-stat-val" style={{ color: 'var(--admin-success)' }}>{runningBcCount}</span>
                  <div className="admin-stat-trend">
                    <span style={{ color: 'var(--admin-success)', display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: bootcampTimelineFilter === 'running' ? 700 : 500 }}>
                      ● {bootcampTimelineFilter === 'running' ? '✓ Filter active' : 'Active sessions live'}
                    </span>
                  </div>
                </div>
                <div className="admin-stat-icon-wrap" style={{ background: 'rgba(16, 185, 129, 0.12)', color: 'var(--admin-success)' }}>
                  <Zap size={22} />
                </div>
              </div>

              <div 
                className="admin-card admin-stat-card"
                style={{ 
                  cursor: 'pointer', 
                  border: bootcampTimelineFilter === 'upcoming' ? '2px solid #2563eb' : '1px solid var(--admin-border)',
                  background: bootcampTimelineFilter === 'upcoming' ? 'rgba(37, 99, 235, 0.08)' : undefined,
                  transition: 'all 0.2s ease',
                  userSelect: 'none'
                }}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('upcoming') }}
                title="Click to filter Upcoming Bootcamps"
              >
                <div className="admin-stat-info">
                  <span className="admin-stat-label">Upcoming Sessions</span>
                  <span className="admin-stat-val" style={{ color: '#2563eb' }}>{upcomingBcCount}</span>
                  <div className="admin-stat-trend">
                    <span style={{ color: bootcampTimelineFilter === 'upcoming' ? '#2563eb' : 'var(--admin-txt-muted)', fontWeight: bootcampTimelineFilter === 'upcoming' ? 700 : 500 }}>
                      {bootcampTimelineFilter === 'upcoming' ? '✓ Filter active' : 'Scheduled on calendar'}
                    </span>
                  </div>
                </div>
                <div className="admin-stat-icon-wrap" style={{ background: 'rgba(37, 99, 235, 0.12)', color: '#2563eb' }}>
                  <CalendarRange size={22} />
                </div>
              </div>

              <div 
                className="admin-card admin-stat-card"
                style={{ 
                  cursor: 'pointer', 
                  border: bootcampTimelineFilter === 'previous' ? '2px solid #64748b' : '1px solid var(--admin-border)',
                  background: bootcampTimelineFilter === 'previous' ? 'rgba(100, 116, 139, 0.08)' : undefined,
                  transition: 'all 0.2s ease',
                  userSelect: 'none'
                }}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('previous') }}
                title="Click to filter Previous (Completed) Bootcamps"
              >
                <div className="admin-stat-info">
                  <span className="admin-stat-label">Previous (Completed)</span>
                  <span className="admin-stat-val" style={{ color: 'var(--admin-txt-muted)' }}>{previousBcCount}</span>
                  <div className="admin-stat-trend">
                    <span style={{ color: bootcampTimelineFilter === 'previous' ? '#64748b' : 'var(--admin-txt-muted)', fontWeight: bootcampTimelineFilter === 'previous' ? 700 : 500 }}>
                      {bootcampTimelineFilter === 'previous' ? '✓ Filter active' : 'Archived past events'}
                    </span>
                  </div>
                </div>
                <div className="admin-stat-icon-wrap" style={{ background: 'rgba(148, 163, 184, 0.15)', color: 'var(--admin-txt-muted)' }}>
                  <CheckCircle size={22} />
                </div>
              </div>

              <div className="admin-card admin-stat-card">
                <div className="admin-stat-info">
                  <span className="admin-stat-label">Total Participants</span>
                  <span className="admin-stat-val" style={{ color: '#d97706' }}>
                    {bootcamps.reduce((acc, b) => acc + (b.enrolled_count || b.marked_by?.length || 0), 0)}
                  </span>
                  <div className="admin-stat-trend">
                    <span style={{ color: 'var(--admin-txt-muted)' }}>Enrolled pet parents</span>
                  </div>
                </div>
                <div className="admin-stat-icon-wrap" style={{ background: 'rgba(217, 119, 6, 0.12)', color: '#d97706' }}>
                  <Users size={22} />
                </div>
              </div>

              <div className="admin-card admin-stat-card">
                <div className="admin-stat-info">
                  <span className="admin-stat-label">Estimated Revenue</span>
                  <span className="admin-stat-val" style={{ color: '#8b5cf6' }}>
                    ৳{bootcamps.reduce((acc, b) => acc + (b.total_revenue || (b.is_paid ? Number(b.price || 0) * (b.enrolled_count || b.marked_by?.length || 0) : 0)), 0).toLocaleString()}
                  </span>
                  <div className="admin-stat-trend">
                    <span style={{ color: 'var(--admin-txt-muted)' }}>From paid workshops</span>
                  </div>
                </div>
                <div className="admin-stat-icon-wrap" style={{ background: 'rgba(139, 92, 246, 0.12)', color: '#8b5cf6' }}>
                  <DollarSign size={22} />
                </div>
              </div>
            </div>

            {/* Timeline Filter Chips & Search Bar */}
            <div className="admin-card" style={{ padding: '16px 20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Timeline Tabs */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button 
                    type="button"
                    className={`admin-filter-chip ${bootcampTimelineFilter === 'all' ? 'active' : ''}`}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('all') }}
                  >
                    <span>All Bootcamps</span>
                    <span className="admin-filter-chip-count">{bootcamps.length}</span>
                  </button>

                  <button 
                    type="button"
                    className={`admin-filter-chip ${bootcampTimelineFilter === 'running' ? 'active' : ''}`}
                    style={bootcampTimelineFilter === 'running' ? { background: '#10b981', borderColor: '#10b981', color: '#fff' } : {}}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('running') }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: bootcampTimelineFilter === 'running' ? '#fff' : '#10b981' }}></span>
                      Running (Ongoing)
                    </span>
                    <span className="admin-filter-chip-count">{runningBcCount}</span>
                  </button>

                  <button 
                    type="button"
                    className={`admin-filter-chip ${bootcampTimelineFilter === 'upcoming' ? 'active' : ''}`}
                    style={bootcampTimelineFilter === 'upcoming' ? { background: '#2563eb', borderColor: '#2563eb', color: '#fff' } : {}}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('upcoming') }}
                  >
                    <span>⏳ Upcoming</span>
                    <span className="admin-filter-chip-count">{upcomingBcCount}</span>
                  </button>

                  <button 
                    type="button"
                    className={`admin-filter-chip ${bootcampTimelineFilter === 'previous' ? 'active' : ''}`}
                    style={bootcampTimelineFilter === 'previous' ? { background: '#64748b', borderColor: '#64748b', color: '#fff' } : {}}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBootcampTimelineFilter('previous') }}
                  >
                    <span>🏁 Previous (Completed)</span>
                    <span className="admin-filter-chip-count">{previousBcCount}</span>
                  </button>
                </div>

                {/* Secondary Filters */}
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', flex: 1, minWidth: 260 }}>
                    <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 320 }}>
                      <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--admin-txt-muted)' }} />
                      <input 
                        type="text"
                        className="admin-input"
                        style={{ paddingLeft: 36 }}
                        placeholder="Search title, venue, or shelter..."
                        value={bootcampSearch}
                        onChange={e => setBootcampSearch(e.target.value)}
                      />
                    </div>

                    <select 
                      className="admin-select"
                      style={{ width: 'auto', minWidth: 160 }}
                      value={bootcampTypeFilter}
                      onChange={e => setBootcampTypeFilter(e.target.value)}
                    >
                      <option value="all">All Event Types</option>
                      <option value="training">Pet Training</option>
                      <option value="breeding">Breeding Program</option>
                      <option value="vaccination">Vaccination Drive</option>
                      <option value="adoption">Adoption Drive</option>
                      <option value="health">Health Checkup Camp</option>
                      <option value="workshop">Pet Care Workshop</option>
                      <option value="playdate">Pet Playdate</option>
                      <option value="seminar">Educational Seminar</option>
                      <option value="other">Other Event</option>
                    </select>

                    <select 
                      className="admin-select"
                      style={{ width: 'auto', minWidth: 160 }}
                      value={bootcampShelterFilter}
                      onChange={e => setBootcampShelterFilter(e.target.value)}
                    >
                      <option value="all">All Partner Shelters</option>
                      {shelters.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* View Mode Toggle */}
                  <div style={{ display: 'flex', gap: 4, background: 'var(--admin-bg)', padding: 4, borderRadius: 10, border: '1px solid var(--admin-border)' }}>
                    <button 
                      onClick={() => setBootcampViewMode('table')}
                      className={`admin-icon-btn ${bootcampViewMode === 'table' ? 'active' : ''}`}
                      style={{ borderRadius: 6, background: bootcampViewMode === 'table' ? 'var(--admin-card-bg)' : 'transparent' }}
                      title="Table View"
                    >
                      <List size={16} />
                    </button>
                    <button 
                      onClick={() => setBootcampViewMode('cards')}
                      className={`admin-icon-btn ${bootcampViewMode === 'cards' ? 'active' : ''}`}
                      style={{ borderRadius: 6, background: bootcampViewMode === 'cards' ? 'var(--admin-card-bg)' : 'transparent' }}
                      title="Cards View"
                    >
                      <Grid size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Content List: Table or Cards */}
            {bootcampViewMode === 'table' ? (
              <div className="admin-card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Bootcamp Session</th>
                        <th>Hosting Shelter</th>
                        <th>Dates &amp; Duration</th>
                        <th>Pricing</th>
                        <th>Enrollment Progress</th>
                        <th>Status</th>
                        <th style={{ textAlign: 'right' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tabLoading ? (
                        <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40 }}><div className="spinner" style={{ margin: '0 auto' }}></div></td></tr>
                      ) : paginatedBootcamps.length === 0 ? (
                        <tr>
                          <td colSpan={8} style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--admin-txt-muted)' }}>
                            <GraduationCap size={40} style={{ opacity: 0.3, marginBottom: 8, display: 'block', margin: '0 auto 8px' }} />
                            <p style={{ margin: 0, fontWeight: 600 }}>No bootcamps matching the selected filters.</p>
                          </td>
                        </tr>
                      ) : (
                        paginatedBootcamps.map((bc, idx) => {
                          const enrolled = bc.enrolled_count || bc.marked_by?.length || 0
                          const capacity = bc.capacity || 25
                          const pct = Math.min(100, Math.round((enrolled / capacity) * 100))
                          return (
                            <tr key={bc.id}>
                              <td style={{ fontWeight: 700, color: 'var(--admin-txt-muted)' }}>{((bootcampPage - 1) * PAGE_SIZE + idx + 1).toString().padStart(2, '0')}</td>
                              <td>
                                <div>
                                  <span style={{ fontWeight: 800, color: 'var(--admin-txt-primary)', display: 'block', fontSize: '0.92rem' }}>
                                    {bc.title}
                                  </span>
                                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4 }}>
                                    <span className="admin-pill admin-pill-primary" style={{ textTransform: 'capitalize', fontSize: '0.72rem' }}>
                                      🎓 {bc.bootcamp_type || 'Training'}
                                    </span>
                                    <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)' }}>
                                      📍 {bc.location || bc.shelter_detail?.location || 'Dhaka'}
                                    </span>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div>
                                  <span style={{ fontWeight: 700, color: 'var(--admin-txt-primary)', display: 'block', fontSize: '0.85rem' }}>
                                    {bc.start_date ? formatDate(bc.start_date) : '—'}
                                  </span>
                                  <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)' }}>
                                    to {bc.end_date ? formatDate(bc.end_date) : '—'}
                                  </span>
                                  {bc.duration_display && (
                                    <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--admin-primary)', fontWeight: 600, marginTop: 2 }}>
                                      ⏳ {bc.duration_display}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td>
                                {bc.is_paid && bc.price > 0 ? (
                                  <div>
                                    <span style={{ fontWeight: 800, color: 'var(--admin-success)', display: 'block', fontSize: '0.9rem' }}>
                                      ৳{bc.price}
                                    </span>
                                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--admin-txt-muted)', textTransform: 'uppercase' }}>PAID</span>
                                  </div>
                                ) : (
                                  <span className="admin-pill admin-pill-success" style={{ fontSize: '0.72rem', padding: '2px 8px' }}>
                                    FREE
                                  </span>
                                )}
                              </td>
                              <td>
                                <div style={{ minWidth: 130 }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, marginBottom: 4 }}>
                                    <span>{enrolled} / {capacity}</span>
                                    <span style={{ color: pct >= 100 ? 'var(--admin-danger)' : (pct >= 80 ? 'var(--admin-warning)' : 'var(--admin-success)') }}>
                                      {pct}%
                                    </span>
                                  </div>
                                  <div style={{ width: '100%', height: 6, background: 'var(--admin-border)', borderRadius: 3, overflow: 'hidden' }}>
                                    <div style={{ width: `${pct}%`, height: '100%', background: pct >= 100 ? 'var(--admin-danger)' : (pct >= 80 ? 'var(--admin-warning)' : 'var(--admin-success)'), borderRadius: 3 }} />
                                  </div>
                                </div>
                              </td>
                              <td>
                                {bc.status === 'running' ? (
                                  <span className="admin-pill admin-pill-success" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }}></span>
                                    RUNNING
                                  </span>
                                ) : (bc.status === 'upcoming' ? (
                                  <span className="admin-pill admin-pill-primary">
                                    UPCOMING
                                  </span>
                                ) : (
                                  <span className="admin-pill" style={{ background: 'rgba(148, 163, 184, 0.15)', color: 'var(--admin-txt-muted)' }}>
                                    PREVIOUS
                                  </span>
                                ))}
                              </td>
                              <td style={{ textAlign: 'right' }}>
                                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                                  <button 
                                    onClick={() => handleInspectParticipants(bc)}
                                    className="admin-icon-btn"
                                    style={{ color: '#8b5cf6' }}
                                    title="View Registered Participants"
                                  >
                                    <Users size={15} />
                                  </button>
                                  <button 
                                    onClick={() => handleOpenEditBootcamp(bc)}
                                    className="admin-icon-btn"
                                    style={{ color: 'var(--admin-primary)' }}
                                    title="Edit Bootcamp"
                                  >
                                    <Edit3 size={15} />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteBootcamp(bc.id, bc.title)}
                                    className="admin-icon-btn"
                                    style={{ color: 'var(--admin-danger)' }}
                                    title="Delete Bootcamp"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              /* Cards Grid View */
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 20 }}>
                {tabLoading ? (
                  <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', padding: 40 }}><div className="spinner" /></div>
                ) : paginatedBootcamps.map(bc => {
                  const enrolled = bc.enrolled_count || bc.marked_by?.length || 0
                  const capacity = bc.capacity || 25
                  const pct = Math.min(100, Math.round((enrolled / capacity) * 100))
                  return (
                    <div key={bc.id} className="admin-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                          <span className="admin-pill admin-pill-primary" style={{ textTransform: 'capitalize' }}>
                            🎓 {bc.bootcamp_type || 'Workshop'}
                          </span>
                          {bc.status === 'running' ? (
                            <span className="admin-pill admin-pill-success" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981' }}></span>
                              RUNNING
                            </span>
                          ) : (bc.status === 'upcoming' ? (
                            <span className="admin-pill admin-pill-primary">UPCOMING</span>
                          ) : (
                            <span className="admin-pill" style={{ background: 'rgba(148, 163, 184, 0.15)', color: 'var(--admin-txt-muted)' }}>PREVIOUS</span>
                          ))}
                        </div>

                        <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--admin-txt-primary)', margin: '0 0 6px' }}>
                          {bc.title}
                        </h4>

                        <div style={{ fontSize: '0.82rem', color: 'var(--admin-txt-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                          <span>🏡 <strong>{bc.shelter_detail?.name || 'Shelter'}</strong></span>
                          <span>📍 {bc.location || 'Location specified on confirmation'}</span>
                          <span>📅 {bc.start_date ? formatDate(bc.start_date) : '—'} ➔ {bc.end_date ? formatDate(bc.end_date) : '—'}</span>
                        </div>

                        {bc.description && (
                          <p style={{ fontSize: '0.8rem', color: 'var(--admin-txt-muted)', margin: '10px 0 0', lineHeight: 1.4, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {bc.description}
                          </p>
                        )}
                      </div>

                      <div style={{ borderTop: '1px solid var(--admin-border)', paddingTop: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-txt-primary)' }}>
                            {bc.is_paid ? `৳${bc.price}` : 'Free Admission'}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: 'var(--admin-txt-muted)' }}>
                            {enrolled} / {capacity} seats ({pct}%)
                          </span>
                        </div>
                        <div style={{ width: '100%', height: 6, background: 'var(--admin-border)', borderRadius: 3, overflow: 'hidden', marginBottom: 12 }}>
                          <div style={{ width: `${pct}%`, height: '100%', background: pct >= 100 ? 'var(--admin-danger)' : (pct >= 80 ? 'var(--admin-warning)' : 'var(--admin-success)'), borderRadius: 3 }} />
                        </div>

                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button 
                            onClick={() => handleInspectParticipants(bc)}
                            className="admin-btn-export"
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                          >
                            <Users size={14} /> <span>Participants ({enrolled})</span>
                          </button>
                          <button 
                            onClick={() => handleOpenEditBootcamp(bc)}
                            className="admin-icon-btn"
                            title="Edit"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button 
                            onClick={() => handleDeleteBootcamp(bc.id, bc.title)}
                            className="admin-icon-btn"
                            style={{ color: 'var(--admin-danger)' }}
                            title="Delete"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <TablePagination
              currentPage={bootcampPage}
              totalItems={filteredBootcamps.length}
              pageSize={PAGE_SIZE}
              onPageChange={setBootcampPage}
            />

            {/* Modal: Add Bootcamp */}
            {isAddBootcampOpen && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0,0,0,0.65)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: 20
              }}>
                <div className="admin-card" style={{ maxWidth: 620, width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.3)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '1px solid var(--admin-border)', paddingBottom: 14 }}>
                    <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--admin-txt-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <GraduationCap size={22} color="var(--admin-primary)" /> Create New Bootcamp Session
                    </h3>
                    <button onClick={() => setIsAddBootcampOpen(false)} className="admin-icon-btn"><X size={18} /></button>
                  </div>

                  <form onSubmit={handleCreateBootcamp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Bootcamp Title *</label>
                      <input 
                        type="text"
                        required
                        className="admin-input"
                        placeholder="e.g. Master Puppy Socialization & Agility"
                        value={bootcampForm.title}
                        onChange={e => setBootcampForm(p => ({ ...p, title: e.target.value }))}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Hosting Shelter *</label>
                        <select 
                          required
                          className="admin-select"
                          value={bootcampForm.shelter}
                          onChange={e => setBootcampForm(p => ({ ...p, shelter: e.target.value }))}
                        >
                          <option value="">Select shelter</option>
                          {shelters.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Event Type *</label>
                        <select 
                          className="admin-select"
                          value={bootcampForm.bootcamp_type}
                          onChange={e => setBootcampForm(p => ({ ...p, bootcamp_type: e.target.value }))}
                        >
                          <option value="training">Pet Training</option>
                          <option value="breeding">Breeding Program</option>
                          <option value="vaccination">Vaccination Drive</option>
                          <option value="adoption">Adoption Drive</option>
                          <option value="health">Health Checkup Camp</option>
                          <option value="workshop">Pet Care Workshop</option>
                          <option value="playdate">Pet Playdate</option>
                          <option value="seminar">Educational Seminar</option>
                          <option value="other">Other Event</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Location / Venue</label>
                      <input 
                        type="text"
                        className="admin-input"
                        placeholder="e.g. Shelter Training Yard, Dhanmondi"
                        value={bootcampForm.location}
                        onChange={e => setBootcampForm(p => ({ ...p, location: e.target.value }))}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Start Date &amp; Time *</label>
                        <input 
                          type="datetime-local"
                          required
                          className="admin-input"
                          value={bootcampForm.start_date}
                          onChange={e => setBootcampForm(p => ({ ...p, start_date: e.target.value }))}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>End Date &amp; Time *</label>
                        <input 
                          type="datetime-local"
                          required
                          className="admin-input"
                          value={bootcampForm.end_date}
                          onChange={e => setBootcampForm(p => ({ ...p, end_date: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Max Seat Capacity</label>
                        <input 
                          type="number"
                          min="1"
                          className="admin-input"
                          value={bootcampForm.capacity}
                          onChange={e => setBootcampForm(p => ({ ...p, capacity: e.target.value }))}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Fee / Price (BDT ৳)</label>
                        <input 
                          type="number"
                          min="0"
                          step="0.01"
                          className="admin-input"
                          value={bootcampForm.price}
                          onChange={e => setBootcampForm(p => ({ ...p, price: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input 
                        type="checkbox"
                        id="form_is_paid"
                        checked={bootcampForm.is_paid}
                        onChange={e => setBootcampForm(p => ({ ...p, is_paid: e.target.checked }))}
                      />
                      <label htmlFor="form_is_paid" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--admin-txt-primary)', cursor: 'pointer' }}>
                        This is a Paid Bootcamp / Event
                      </label>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Description &amp; Agenda</label>
                      <textarea 
                        rows="3"
                        className="admin-input"
                        placeholder="Details on requirements, instructions, topics covered..."
                        value={bootcampForm.description}
                        onChange={e => setBootcampForm(p => ({ ...p, description: e.target.value }))}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                      <button type="button" onClick={() => setIsAddBootcampOpen(false)} className="admin-btn-export">
                        Cancel
                      </button>
                      <button type="submit" disabled={savingBootcamp} className="admin-btn-primary">
                        {savingBootcamp ? 'Saving...' : 'Publish Bootcamp'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Modal: Edit Bootcamp */}
            {editingBootcamp && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0,0,0,0.65)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: 20
              }}>
                <div className="admin-card" style={{ maxWidth: 620, width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.3)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '1px solid var(--admin-border)', paddingBottom: 14 }}>
                    <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--admin-txt-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Edit3 size={20} color="var(--admin-primary)" /> Edit Bootcamp Details
                    </h3>
                    <button onClick={() => setEditingBootcamp(null)} className="admin-icon-btn"><X size={18} /></button>
                  </div>

                  <form onSubmit={handleUpdateBootcamp} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Bootcamp Title *</label>
                      <input 
                        type="text"
                        required
                        className="admin-input"
                        value={bootcampForm.title}
                        onChange={e => setBootcampForm(p => ({ ...p, title: e.target.value }))}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Hosting Shelter *</label>
                        <select 
                          required
                          className="admin-select"
                          value={bootcampForm.shelter}
                          onChange={e => setBootcampForm(p => ({ ...p, shelter: e.target.value }))}
                        >
                          {shelters.map(s => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Event Type *</label>
                        <select 
                          className="admin-select"
                          value={bootcampForm.bootcamp_type}
                          onChange={e => setBootcampForm(p => ({ ...p, bootcamp_type: e.target.value }))}
                        >
                          <option value="training">Pet Training</option>
                          <option value="breeding">Breeding Program</option>
                          <option value="vaccination">Vaccination Drive</option>
                          <option value="adoption">Adoption Drive</option>
                          <option value="health">Health Checkup Camp</option>
                          <option value="workshop">Pet Care Workshop</option>
                          <option value="playdate">Pet Playdate</option>
                          <option value="seminar">Educational Seminar</option>
                          <option value="other">Other Event</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Location / Venue</label>
                      <input 
                        type="text"
                        className="admin-input"
                        value={bootcampForm.location}
                        onChange={e => setBootcampForm(p => ({ ...p, location: e.target.value }))}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Start Date &amp; Time *</label>
                        <input 
                          type="datetime-local"
                          required
                          className="admin-input"
                          value={bootcampForm.start_date}
                          onChange={e => setBootcampForm(p => ({ ...p, start_date: e.target.value }))}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>End Date &amp; Time *</label>
                        <input 
                          type="datetime-local"
                          required
                          className="admin-input"
                          value={bootcampForm.end_date}
                          onChange={e => setBootcampForm(p => ({ ...p, end_date: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Seat Capacity</label>
                        <input 
                          type="number"
                          min="1"
                          className="admin-input"
                          value={bootcampForm.capacity}
                          onChange={e => setBootcampForm(p => ({ ...p, capacity: e.target.value }))}
                        />
                      </div>

                      <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Fee / Price (BDT ৳)</label>
                        <input 
                          type="number"
                          min="0"
                          step="0.01"
                          className="admin-input"
                          value={bootcampForm.price}
                          onChange={e => setBootcampForm(p => ({ ...p, price: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input 
                        type="checkbox"
                        id="edit_form_is_paid"
                        checked={bootcampForm.is_paid}
                        onChange={e => setBootcampForm(p => ({ ...p, is_paid: e.target.checked }))}
                      />
                      <label htmlFor="edit_form_is_paid" style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--admin-txt-primary)', cursor: 'pointer' }}>
                        This is a Paid Bootcamp / Event
                      </label>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: 6, color: 'var(--admin-txt-secondary)' }}>Description &amp; Agenda</label>
                      <textarea 
                        rows="3"
                        className="admin-input"
                        value={bootcampForm.description}
                        onChange={e => setBootcampForm(p => ({ ...p, description: e.target.value }))}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                      <button type="button" onClick={() => setEditingBootcamp(null)} className="admin-btn-export">
                        Cancel
                      </button>
                      <button type="submit" disabled={savingBootcamp} className="admin-btn-primary">
                        {savingBootcamp ? 'Saving...' : 'Update Bootcamp'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* Modal: Participant Inspector */}
            {inspectingParticipantsBootcamp && (
              <div style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0,0,0,0.65)',
                backdropFilter: 'blur(4px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 9999,
                padding: 20
              }}>
                <div className="admin-card" style={{ maxWidth: 740, width: '100%', maxHeight: '88vh', overflowY: 'auto', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.3)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--admin-border)', paddingBottom: 14 }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: 'var(--admin-txt-primary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Users size={20} color="#8b5cf6" /> Registered Participants
                      </h3>
                      <span style={{ fontSize: '0.82rem', color: 'var(--admin-txt-secondary)' }}>
                        {inspectingParticipantsBootcamp.title} • {inspectingParticipantsBootcamp.shelter_detail?.name || 'Shelter'}
                      </span>
                    </div>
                    <button onClick={() => setInspectingParticipantsBootcamp(null)} className="admin-icon-btn"><X size={18} /></button>
                  </div>

                  {loadingParticipants ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
                      <div className="spinner"></div>
                    </div>
                  ) : (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--admin-bg)', padding: '10px 16px', borderRadius: 10, marginBottom: 16 }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--admin-txt-primary)' }}>
                          Total Enrolled: {bootcampParticipants.length} / {inspectingParticipantsBootcamp.capacity || 25} seats
                        </span>
                        <span style={{ fontSize: '0.8rem', color: inspectingParticipantsBootcamp.is_paid ? 'var(--admin-success)' : 'var(--admin-primary)', fontWeight: 700 }}>
                          {inspectingParticipantsBootcamp.is_paid ? `৳${inspectingParticipantsBootcamp.price} per seat` : 'Free Event'}
                        </span>
                      </div>

                      {bootcampParticipants.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--admin-txt-muted)' }}>
                          <Users size={32} style={{ opacity: 0.3, marginBottom: 6, display: 'block', margin: '0 auto 6px' }} />
                          <p style={{ margin: 0, fontWeight: 600 }}>No pet parents enrolled in this session yet.</p>
                        </div>
                      ) : (
                        <div className="admin-table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Participant</th>
                                <th>Email Address</th>
                                <th>Phone</th>
                                <th>Booking Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {bootcampParticipants.map(p => (
                                <tr key={p.id}>
                                  <td>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                      <img 
                                        src={`https://ui-avatars.com/api/?name=${encodeURIComponent(p.username || 'User')}&background=8b5cf6&color=fff`} 
                                        className="admin-avatar-sm"
                                        alt=""
                                      />
                                      <div>
                                        <span style={{ fontWeight: 700, color: 'var(--admin-txt-primary)', display: 'block' }}>
                                          {p.first_name || p.last_name ? `${p.first_name} ${p.last_name}`.trim() : p.username}
                                        </span>
                                        <span style={{ fontSize: '0.72rem', color: 'var(--admin-txt-muted)' }}>@{p.username}</span>
                                      </div>
                                    </div>
                                  </td>
                                  <td style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.84rem' }}>{p.email || '—'}</td>
                                  <td style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.84rem' }}>{p.phone || '—'}</td>
                                  <td>
                                    <span className="admin-pill admin-pill-primary" style={{ textTransform: 'uppercase', fontSize: '0.72rem' }}>
                                      {p.booking_status || 'confirmed'}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16, borderTop: '1px solid var(--admin-border)', paddingTop: 14 }}>
                    <button type="button" onClick={() => setInspectingParticipantsBootcamp(null)} className="admin-btn-export">
                      Close Inspector
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 7: COMPLAINTS & REPORTS RESOLUTION  */}
        {tab === 'complaints' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="admin-card" style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h4 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertTriangle size={24} color="var(--admin-danger)" /> Resolution &amp; Complaint Center
                  </h4>
                  <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.82rem', margin: '4px 0 0' }}>
                    Address user feedback, platform disputes, and service reports.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button onClick={() => handleExportComplaints(false)} className="admin-btn-export" title="Download Complaints as Excel (XLSX) Spreadsheet">
                    <FileSpreadsheet size={14} /> <span>Excel (XLSX)</span>
                  </button>
                  <button onClick={() => handleExportComplaints(true)} className="admin-btn-export" style={{ background: 'rgba(70, 128, 255, 0.12)', color: 'var(--admin-primary)', borderColor: 'rgba(70, 128, 255, 0.3)' }} title="Download Complaints as CSV">
                    <Download size={14} /> <span>CSV</span>
                  </button>

                  <div className="admin-filter-scroll">
                    {[
                      { id: 'all', label: 'All Complaints', count: complaints.length },
                      { id: 'PENDING', label: 'Pending Action', count: complaints.filter(c => c.status === 'PENDING').length },
                      { id: 'RESOLVED', label: 'Resolved', count: complaints.filter(c => c.status === 'RESOLVED').length },
                    ].map(f => (
                      <button 
                        key={f.id} 
                        className={`admin-filter-chip ${complaintFilter === f.id ? 'active' : ''}`}
                        onClick={() => setComplaintFilter(f.id)}
                      >
                        <span>{f.label}</span>
                        <span className="admin-filter-chip-count">{f.count}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="admin-grid-3">
              {tabLoading ? (
                <div className="admin-card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40 }}><div className="spinner" style={{ margin: '0 auto' }}></div></div>
              ) : paginatedComplaints.length === 0 ? (
                <div className="admin-card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 40, color: 'var(--admin-txt-secondary)' }}>
                  No complaints found for this status.
                </div>
              ) : (
                paginatedComplaints.map(c => (
                  <div 
                    key={c.id} 
                    className="admin-data-card" 
                    style={{ 
                      borderLeft: `5px solid ${c.status === 'PENDING' ? 'var(--admin-danger)' : 'var(--admin-success)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 16
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                        <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--admin-txt-primary)' }}>{c.subject}</div>
                        <span className={`admin-pill ${c.status === 'PENDING' ? 'admin-pill-danger' : 'admin-pill-success'}`}>
                          {c.status}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: 'var(--admin-txt-muted)', display: 'block', marginTop: 4 }}>
                        Filed on {formatDate(c.created_at)}
                      </span>
                      <p style={{ color: 'var(--admin-txt-secondary)', fontSize: '0.88rem', margin: '14px 0 0', lineHeight: 1.5 }}>
                        {c.description}
                      </p>
                    </div>

                    <div style={{ paddingTop: 10, borderTop: '1px solid var(--admin-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--admin-txt-muted)' }}>Ticket #{c.id}</span>
                      {c.status === 'PENDING' && (
                        <button onClick={() => handleResolveComplaint(c.id)} className="admin-btn-primary">
                          <Check size={14} /> Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <TablePagination
              currentPage={complaintPage}
              totalItems={filteredComplaints.length}
              pageSize={PAGE_SIZE}
              onPageChange={setComplaintPage}
            />
          </div>
        )}
      </main>
    </div>
  )
}
