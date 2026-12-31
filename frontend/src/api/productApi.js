import api from './axiosInstance'

export const fetchProducts = (params) => api.get('/api/products/', { params })
export const fetchProduct = (id) => api.get(`/api/products/${id}/`)
export const fetchProductById = (id) => api.get(`/api/products/${id}/`)
export const createProduct = (data) => api.post('/api/products/', data, {
    headers: { 'Content-Type': 'multipart/form-data' }
})
export const updateProduct = (id, data) => api.put(`/api/products/${id}/`, data, {
    headers: { 'Content-Type': 'multipart/form-data' }
})
export const deleteProduct = (id) => api.delete(`/api/products/${id}/`)
export const getMyOrders = (params) => api.get('/api/products/orders/my/', { params })
export const getSellerOrders = (params) => api.get('/api/products/seller-orders/', { params })

// ── Seller Analytics (delivered/completed only) 
export const getSellerAnalyticsSummary   = ()      => api.get('/api/products/seller/analytics/summary/')
export const getSellerRevenueTrend       = (range) => api.get('/api/products/seller/analytics/revenue-trend/', { params: { range } })
export const getSellerBestProducts       = ()      => api.get('/api/products/seller/analytics/best-products/')
export const getSellerLowProducts        = ()      => api.get('/api/products/seller/analytics/low-products/')

// ── Admin Order Management 
export const getAdminOrders              = (params) => api.get('/api/products/admin/orders/', { params })
export const updateAdminOrderStatus      = (id, data) => api.patch(`/api/products/orders/${id}/status/`, data)
export const deleteAdminOrder            = (id) => api.delete(`/api/products/orders/${id}/delete/`)
