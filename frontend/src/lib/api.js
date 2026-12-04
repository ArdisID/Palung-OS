import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

let authTokenGetter = () => null
let unauthorizedHandler = () => {}

export function configureApiAuth({ getToken, onUnauthorized }) {
  authTokenGetter = getToken
  unauthorizedHandler = onUnauthorized
}

api.interceptors.request.use((config) => {
  const token = authTokenGetter()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      unauthorizedHandler()
    }
    return Promise.reject(error)
  },
)

export default api
