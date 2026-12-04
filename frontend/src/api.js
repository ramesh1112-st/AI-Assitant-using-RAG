import axios from 'axios'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000' })
export const getDocuments = async () => (await api.get('/documents')).data
export const uploadDocument = async file => {
  const body = new FormData()
  body.append('file', file)
  return (await api.post('/documents/upload', body)).data
}
export const deleteDocument = async id => api.delete(`/documents/${id}`)
export const askQuestion = async (question, document_ids) => (await api.post('/chat', { question, document_ids })).data
