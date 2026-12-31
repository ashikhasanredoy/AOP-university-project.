import { useState, useEffect, useRef } from 'react'
import { Plus, Edit2, Trash2, X, FileImage, Image as ImageIcon } from 'lucide-react'
import { getHealthBlogs, createHealthBlog, updateHealthBlog, deleteHealthBlog } from '../../../api/healthBlogApi'
import useAuthStore from '../../../store/authStore'
import { errorMessage, formatDate } from '../../../utils/helpers'
import ConfirmModal from '../../../components/ui/ConfirmModal'
import toast from 'react-hot-toast'

export default function ManageBlogs() {
  const { user } = useAuthStore()
  const [blogs, setBlogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  
  const [formData, setFormData] = useState({ id: null, slug: null, title: '', excerpt: '', content: '' })
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmState, setConfirmState] = useState({ isOpen: false })
  const fileInputRef = useRef(null)

  useEffect(() => {
    fetchMyBlogs()
  }, [])

  const fetchMyBlogs = async () => {
    try {
      setLoading(true)
      const { data } = await getHealthBlogs()
      // Filter out only my blogs (API could technically do this, but public API returns all, we filter)
      const list = data.results || data || []
      const myBlogs = list.filter(b => b.author === user?.id)
      setBlogs(myBlogs)
    } catch (err) {
      toast.error('Failed to load blogs')
    } finally {
      setLoading(false)
    }
  }

  const handleOpenModal = (blog = null) => {
    if (blog) {
      setFormData({
        id: blog.id,
        slug: blog.slug,
        title: blog.title,
        excerpt: blog.excerpt,
        content: blog.content
      })
      setImagePreview(blog.featured_image || '')
      setSelectedImage(null)
    } else {
      setFormData({ id: null, slug: null, title: '', excerpt: '', content: '' })
      setImagePreview('')
      setSelectedImage(null)
    }
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
  }

  const handleImageChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setSelectedImage(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    const payload = new FormData()
    payload.append('title', formData.title)
    payload.append('excerpt', formData.excerpt)
    payload.append('content', formData.content)
    if (selectedImage) {
      payload.append('featured_image', selectedImage)
    }

    try {
      if (formData.slug) {
        await updateHealthBlog(formData.slug, payload)
        toast.success("Blog updated successfully!")
      } else {
        await createHealthBlog(payload)
        toast.success("Blog published successfully!")
      }
      handleCloseModal()
      fetchMyBlogs()
    } catch (err) {
      toast.error(errorMessage(err) || "An error occurred while saving the blog")
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = (slug) => {
    setConfirmState({
      isOpen: true,
      title: 'Delete Blog Post',
      message: 'Are you sure you want to delete this blog post? This cannot be undone.',
      confirmText: 'Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState({ isOpen: false })
        try {
          await deleteHealthBlog(slug)
          toast.success("Blog deleted successfully")
          fetchMyBlogs()
        } catch (err) {
          toast.error(errorMessage(err))
        }
      }
    })
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, margin: 0 }}>My Health Blogs</h2>
        <button className="btn btn-primary" onClick={() => handleOpenModal()}>
          <Plus size={16} /> Publish New Blog
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px' }}><span className="spinner spinner-sm"></span></div>
      ) : blogs.length === 0 ? (
        <div className="card" style={{ padding: '60px', textAlign: 'center', background: '#f8fafc' }}>
          <div style={{ background: '#e0f2fe', width: 64, height: 64, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: '#0369a1' }}>
            <FileImage size={32} />
          </div>
          <h3 style={{ marginBottom: 8 }}>No Published Blogs Yet</h3>
          <p style={{ color: 'var(--gray-500)', marginBottom: 20 }}>Share your veterinary expertise with Pet Owners!</p>
          <button className="btn btn-primary" onClick={() => handleOpenModal()}>Start Writing</button>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <table className="table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Title & Excerpt</th>
                <th>Published On</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {blogs.map(blog => (
                <tr key={blog.id}>
                  <td style={{ width: 100 }}>
                    <div style={{ width: 80, height: 60, borderRadius: 8, background: '#f1f5f9', overflow: 'hidden' }}>
                      {blog.featured_image ? (
                        <img src={blog.featured_image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1' }}><ImageIcon size={20} /></div>
                      )}
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--gray-800)', marginBottom: 4 }}>{blog.title}</div>
                    <div style={{ fontSize: '.85rem', color: 'var(--gray-500)', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {blog.excerpt || blog.content}
                    </div>
                  </td>
                  <td>{formatDate(blog.created_at)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-ghost" style={{ padding: '8px', color: '#0d9488' }} onClick={() => handleOpenModal(blog)} title="Edit">
                        <Edit2 size={16} />
                      </button>
                      <button className="btn btn-ghost" style={{ padding: '8px', color: '#ef4444' }} onClick={() => handleDelete(blog.slug)} title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Blog Modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
          padding: 20
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 800, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #f1f5f9' }}>
              <h3 style={{ margin: 0 }}>{formData.id ? 'Edit Blog Post' : 'Publish New Blog'}</h3>
              <button onClick={handleCloseModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gray-400)' }}><X size={20} /></button>
            </div>
            
            <div style={{ padding: 24, overflowY: 'auto' }}>
              <form id="blogForm" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                
                {/* Image Upload Area */}
                <div>
                  <label className="form-label">Featured Image (Optional)</label>
                  <div 
                    style={{ 
                      width: '100%', height: 200, borderRadius: 12, border: '2px dashed #cbd5e1',
                      background: '#f8fafc', position: 'relative', overflow: 'hidden',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
                    }}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {imagePreview ? (
                      <img src={imagePreview} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ textAlign: 'center', color: 'var(--gray-400)' }}>
                        <ImageIcon size={32} style={{ margin: '0 auto 8px' }} />
                        <div>Click to upload an image</div>
                      </div>
                    )}
                    <input 
                      type="file" ref={fileInputRef} hidden accept="image/*" 
                      onChange={handleImageChange} 
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Blog Title</label>
                  <input type="text" className="form-input" required 
                    value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})}
                    placeholder="E.g. 10 ways to keep your cat hydrated"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Short Excerpt</label>
                  <textarea className="form-input" rows="2" 
                    value={formData.excerpt} onChange={e => setFormData({...formData, excerpt: e.target.value})}
                    placeholder="A brief summary that appears on the card..."
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Main Content</label>
                  <textarea className="form-input" rows="10" required
                    value={formData.content} onChange={e => setFormData({...formData, content: e.target.value})}
                    placeholder="Write your article here..."
                    style={{ resize: 'vertical' }}
                  />
                </div>

              </form>
            </div>

            <div style={{ padding: '20px 24px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button type="button" className="btn btn-ghost" onClick={handleCloseModal}>Cancel</button>
              <button type="submit" form="blogForm" className="btn btn-primary" disabled={submitting}>
                {submitting ? <span className="spinner spinner-sm"></span> : (formData.id ? 'Save Changes' : 'Publish Blog')}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmState.isOpen}
        onCancel={() => setConfirmState({ isOpen: false })}
        onConfirm={confirmState.onConfirm}
        title={confirmState.title}
        message={confirmState.message}
        confirmText={confirmState.confirmText}
        variant={confirmState.variant}
      />

    </div>
  )
}
