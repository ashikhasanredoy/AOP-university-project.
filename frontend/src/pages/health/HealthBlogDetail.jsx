import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ArrowLeft, UserCircle2, MessageSquare, Send } from 'lucide-react'
import { getHealthBlogBySlug, getHealthBlogComments, addHealthBlogComment } from '../../api/healthBlogApi'
import { formatDate } from '../../utils/helpers'
import useAuthStore from '../../store/authStore'
import toast from 'react-hot-toast'

const CommentItem = ({ comment }) => {
  const [imgError, setImgError] = useState(false);
  return (
    <div style={{ display: 'flex', gap: 16 }}>
      <Link 
        to={`/users/${comment.user}`}
        style={{ 
          flexShrink: 0, 
          width: 40, height: 40, 
          borderRadius: '50%', 
          overflow: 'hidden',
          background: 'rgba(128,128,128,0.1)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'opacity 0.2s'
        }}
        onMouseOver={e => e.currentTarget.style.opacity = '0.8'}
        onMouseOut={e => e.currentTarget.style.opacity = '1'}
      >
        {comment.user_avatar && !imgError ? (
          <img 
            src={comment.user_avatar} 
            alt={comment.user_name} 
            style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
            onError={() => setImgError(true)}
          />
        ) : (
          <UserCircle2 size={24} color="var(--gray-400)" />
        )}
      </Link>
      <Link to={`/users/${comment.user}`} style={{ flex: 1, textDecoration: 'none' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span style={{ fontWeight: 700, color: 'var(--gray-100)', fontSize: '.95rem' }}>{comment.user_name}</span>
          <span style={{ color: 'var(--gray-500)', fontSize: '.75rem' }}>{formatDate(comment.created_at)}</span>
        </div>
        <div style={{ color: 'var(--gray-300)', fontSize: '.95rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
          {comment.content}
        </div>
      </Link>
    </div>
  );
};

export default function HealthBlogDetail() {
  const { slug } = useParams()
  const { isAuthenticated } = useAuthStore()
  const [blog, setBlog] = useState(null)
  const [loading, setLoading] = useState(true)
  const [comments, setComments] = useState([])
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchBlog()
    fetchComments()
  }, [slug])

  const fetchBlog = async () => {
    try {
      const { data } = await getHealthBlogBySlug(slug)
      setBlog(data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchComments = async () => {
    try {
      const { data } = await getHealthBlogComments(slug)
      setComments(data)
    } catch (err) {
      console.error('Error fetching comments:', err)
    }
  }

  const handleCommentSubmit = async (e) => {
    e.preventDefault()
    if (!newComment.trim()) return
    
    setSubmitting(true)
    try {
      const { data } = await addHealthBlogComment(slug, newComment)
      setComments([data, ...comments])
      setNewComment('')
      toast.success('Comment posted!')
    } catch (err) {
      toast.error('Failed to post comment')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div style={{ padding: '80px', textAlign: 'center' }}><span className="spinner spinner-lg"></span></div>
  if (!blog) return <div style={{ padding: '80px', textAlign: 'center', color: 'var(--gray-500)' }}><h3>Blog not found</h3> <Link to="/health-blogs">Go back</Link></div>

  return (
    <div className="page-wrapper" style={{ padding: '0 0 60px' }}>
      {/* Hero Section */}
      <div style={{ 
        width: '100%', height: 400, backgroundColor: 'var(--gray-900)',
        backgroundImage: blog.featured_image ? `url(${blog.featured_image})` : 'none',
        backgroundSize: 'cover', backgroundPosition: 'center',
        position: 'relative'
      }}>
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.1), rgba(0,0,0,0.6))'
        }}></div>
      </div>

      <div className="container" style={{ maxWidth: 800, marginTop: -80, position: 'relative', zIndex: 10 }}>
        <div style={{ background: 'var(--gray-800)', borderRadius: 24, padding: '40px 60px', boxShadow: 'var(--shadow-lg)', marginBottom: 40 }}>
          <div style={{ marginBottom: 24 }}>
            <Link to="/health-blogs" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--gray-400)', textDecoration: 'none', fontSize: '.9rem', fontWeight: 600 }}>
              <ArrowLeft size={16} /> BACK TO BLOGS
            </Link>
          </div>

          <span style={{ fontSize: '.95rem', color: '#e11d48', fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase' }}>
            {formatDate(blog.created_at)}
          </span>
          
          <h1 style={{ 
            fontFamily: 'var(--font-display)', fontSize: '2.5rem', 
            fontWeight: 800, color: 'var(--gray-50)', 
            marginTop: 12, marginBottom: 24, lineHeight: 1.3 
          }}>
            {blog.title}
          </h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 40, paddingBottom: 24, borderBottom: '1px solid rgba(128,128,128,0.1)' }}>
            {blog.author_avatar ? (
              <img src={blog.author_avatar} alt="Author" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' }} />
            ) : (
              <UserCircle2 size={48} color="var(--gray-400)" strokeWidth={1} />
            )}
            <div>
              <div style={{ fontWeight: 700, color: 'var(--gray-100)', fontSize: '1.05rem' }}>Dr. {blog.author_name}</div>
              <div style={{ color: 'var(--gray-500)', fontSize: '.9rem' }}>{blog.author_specialization}</div>
            </div>
          </div>

          <div
            className="blog-content"
            style={{ 
              fontSize: '1.15rem', color: 'var(--gray-200)', lineHeight: 1.8, 
              whiteSpace: 'pre-wrap', fontFamily: 'var(--font-body)',
              marginBottom: 40
            }}
          >
            {blog.content}
          </div>

          {/* ── Comments System ── */}
          <div style={{ borderTop: '1px solid rgba(128,128,128,0.1)', paddingTop: 40 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
              <MessageSquare size={22} color="var(--orange-500)" />
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>
                Comments ({comments.length})
              </h2>
            </div>

            {/* Post Comment */}
            <div style={{ marginBottom: 40 }}>
              {isAuthenticated ? (
                <form onSubmit={handleCommentSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <textarea 
                    className="form-textarea"
                    placeholder="Join the conversation..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    required
                    style={{ minHeight: 100, borderRadius: 16, padding: 16 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button 
                      type="submit" 
                      className="btn btn-primary" 
                      disabled={submitting || !newComment.trim()}
                      style={{ borderRadius: 'var(--radius-full)', padding: '10px 24px' }}
                    >
                      {submitting ? 'Posting...' : <><Send size={16} style={{ marginRight: 8 }} /> Post Comment</>}
                    </button>
                  </div>
                </form>
              ) : (
                <div style={{ background: 'rgba(128,128,128,0.05)', borderRadius: 16, padding: '24px', textAlign: 'center', border: '1px dashed rgba(128,128,128,0.2)' }}>
                  <p style={{ color: 'var(--gray-400)', margin: 0 }}>
                    Please <Link to="/login" style={{ color: 'var(--orange-500)', fontWeight: 600 }}>login</Link> to leave a comment.
                  </p>
                </div>
              )}
            </div>

            {/* Comments List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {comments.length === 0 ? (
                <div style={{ textAlign: 'center', color: 'var(--gray-500)', padding: '20px 0' }}>
                  No comments yet. Be the first to share your thoughts!
                </div>
              ) : (
                comments.map(comment => (
                  <CommentItem key={comment.id} comment={comment} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
