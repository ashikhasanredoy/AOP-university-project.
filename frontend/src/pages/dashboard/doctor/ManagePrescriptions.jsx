import { useState, useEffect } from 'react'
import { FileText, Plus, Search, Trash2, Download, Eye, Clock, User, MessageSquare } from 'lucide-react'
import api from '../../../api/axiosInstance'
import toast from 'react-hot-toast'
import PrescriptionModal from '../../../components/modals/PrescriptionModal'

export default function ManagePrescriptions() {
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedPrescription, setSelectedPrescription] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')

  const fetchPrescriptions = async () => {
    try {
      const { data } = await api.get('/api/vet/prescriptions/')
      setPrescriptions(data.results || data || [])
    } catch (err) {
      toast.error('Failed to load prescriptions.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPrescriptions()
  }, [])

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this prescription?')) return
    try {
      await api.delete(`/api/vet/prescriptions/${id}/`)
      setPrescriptions(prescriptions.filter(p => p.id !== id))
      toast.success('Prescription deleted.')
    } catch (err) {
      toast.error('Failed to delete prescription.')
    }
  }

  const filtered = prescriptions.filter(p => 
    p.pet_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.prescription_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.owner_details?.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div style={{ marginBottom: 40 }}>
      {/* Header & Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem', fontWeight: 900, color: 'var(--gray-100)', margin: 0 }}>
            📄 Medical Prescriptions
          </h2>
          <p style={{ color: 'var(--gray-500)', fontSize: '.9rem', marginTop: 4 }}>
            Manage and issue professional digital prescriptions to your patients.
          </p>
        </div>
        <button 
          onClick={() => {
            setSelectedPrescription(null)
            setIsModalOpen(true)
          }}
          className="btn btn-primary" 
          style={{ background: '#10b981', borderColor: '#10b981', gap: 10, padding: '12px 24px', borderRadius: '14px' }}
        >
          <Plus size={20} /> Issue New Prescription
        </button>
      </div>

      {/* Filter Bar */}
      <div style={{ 
        background: 'var(--card-bg)', padding: '12px 20px', borderRadius: '16px', 
        border: '1px solid var(--border-color)', marginBottom: 24,
        display: 'flex', alignItems: 'center', gap: 12
      }}>
        <Search size={18} color="var(--gray-500)" />
        <input 
          type="text" 
          placeholder="Search by ID, Pet Name or Owner..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
          style={{ 
            background: 'none', border: 'none', color: 'var(--gray-100)', 
            width: '100%', outline: 'none', fontSize: '.9rem'
          }}
        />
      </div>

      {/* Grid List */}
      <div className="grid-2" style={{ gap: 20 }}>
        {loading ? (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px 0' }}>
            <div className="spinner" style={{ margin: '0 auto 16px' }} />
            <p style={{ color: 'var(--gray-500)' }}>Syncing prescriptions...</p>
          </div>
        ) : filtered.length > 0 ? (
          filtered.map(p => (
            <div 
              key={p.id}
              className="card"
              style={{ 
                padding: '24px', position: 'relative', overflow: 'hidden',
                transition: 'all 0.3s ease', border: '1px solid var(--border-color)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div style={{ 
                  background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', 
                  fontSize: '.65rem', fontWeight: 800, padding: '4px 10px', borderRadius: '6px'
                }}>
                  {p.prescription_id}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button 
                    onClick={() => {
                      setSelectedPrescription(p)
                      setIsModalOpen(true)
                    }}
                    style={{ background: 'none', border: 'none', color: 'var(--gray-400)', cursor: 'pointer', padding: 4 }}
                  >
                    <Eye size={16} />
                  </button>
                  <button 
                    onClick={() => handleDelete(p.id)}
                    style={{ background: 'none', border: 'none', color: '#ef444466', cursor: 'pointer', padding: 4 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 20 }}>
                <div style={{ 
                  width: 50, height: 50, borderRadius: '12px', background: 'rgba(16,185,129,0.05)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981'
                }}>
                  <FileText size={24} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, color: 'var(--gray-100)', fontSize: '1.05rem' }}>{p.pet_name}</div>
                  <div style={{ fontSize: '.75rem', color: 'var(--gray-500)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <User size={12} /> {p.owner_details?.full_name}
                  </div>
                </div>
              </div>

              <div style={{ 
                background: 'rgba(255,255,255,0.02)', borderRadius: '10px', padding: '12px', 
                marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <div style={{ fontSize: '.75rem', color: 'var(--gray-400)' }}>
                  <MessageSquare size={12} style={{ marginRight: 6 }} /> 
                  <span style={{ fontWeight: 600 }}>{p.medicines?.length || 0} Medicines</span>
                </div>
                <div style={{ fontSize: '.75rem', color: 'var(--gray-500)' }}>
                  <Clock size={12} style={{ marginRight: 6 }} />
                  {new Date(p.created_at).toLocaleDateString()}
                </div>
              </div>

              <button 
                onClick={() => {
                    // This will be handled inside PrescriptionModal via a "Download" helper
                    toast.success('Opening viewer...')
                    setSelectedPrescription(p)
                    setIsModalOpen(true)
                }}
                className="btn btn-sm" 
                style={{ width: '100%', justifyContent: 'center', background: 'var(--gray-800)', gap: 8 }}
              >
                <Download size={14} /> Download PDF
              </button>
            </div>
          ))
        ) : (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px 0', background: 'rgba(255,255,255,0.01)', borderRadius: '20px', border: '1px dashed var(--border-color)' }}>
             <FileText size={40} color="var(--gray-700)" style={{ marginBottom: 16 }} />
             <p style={{ color: 'var(--gray-500)', fontWeight: 600 }}>No prescriptions found.</p>
             <button 
               onClick={() => setIsModalOpen(true)}
               style={{ background: 'none', border: 'none', color: '#10b981', fontWeight: 700, cursor: 'pointer', marginTop: 8 }}
             >
                + Issue your first prescription
             </button>
          </div>
        )}
      </div>

      <PrescriptionModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        prescriptionData={selectedPrescription}
        onSuccess={fetchPrescriptions}
      />
    </div>
  )
}
