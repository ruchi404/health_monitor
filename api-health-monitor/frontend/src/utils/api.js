import axios from 'axios'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export const api = axios.create({ baseURL: BASE })

export const fetchOverview     = ()             => api.get('/api/v1/dashboard/overview').then(r => r.data)
export const fetchEndpoints    = ()             => api.get('/api/v1/endpoints/').then(r => r.data)
export const fetchMetrics      = (eid)          => api.get('/api/v1/metrics/', { params: { endpoint_id: eid, limit: 100 } }).then(r => r.data)
export const fetchMetricsSummary = ()           => api.get('/api/v1/metrics/summary').then(r => r.data)
export const fetchAnomalies    = ()             => api.get('/api/v1/metrics/anomalies').then(r => r.data)
export const fetchAlerts       = (resolved)     => api.get('/api/v1/alerts/', { params: { resolved } }).then(r => r.data)
export const resolveAlert      = (id)           => api.patch(`/api/v1/alerts/${id}/resolve`).then(r => r.data)
export const resolveAllAlerts  = ()             => api.patch('/api/v1/alerts/resolve-all').then(r => r.data)
export const createEndpoint    = (data)         => api.post('/api/v1/endpoints/', data).then(r => r.data)
export const deleteEndpoint    = (id)           => api.delete(`/api/v1/endpoints/${id}`).then(r => r.data)
export const toggleEndpoint    = (id, active)   => api.patch(`/api/v1/endpoints/${id}`, { is_active: active }).then(r => r.data)

export const WS_URL = BASE.replace('http', 'ws') + '/ws/metrics'
