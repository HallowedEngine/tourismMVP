const API_BASE_URL = '/api'

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<{ data: T }> {
  const { params, ...fetchOptions } = options

  // Build URL with query params
  let url = `${API_BASE_URL}${endpoint}`
  if (params) {
    const searchParams = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        searchParams.append(key, String(value))
      }
    })
    const queryString = searchParams.toString()
    if (queryString) {
      url += `?${queryString}`
    }
  }

  // Add auth token
  const token = localStorage.getItem('token')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || 'Request failed')
  }

  const data = await response.json()
  return { data }
}

export const api = {
  get: <T>(endpoint: string, params?: Record<string, string | number | boolean | undefined>) =>
    request<T>(endpoint, { method: 'GET', params }),

  post: <T>(endpoint: string, body?: unknown) =>
    request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(endpoint: string, body?: unknown) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(endpoint: string) =>
    request<T>(endpoint, { method: 'DELETE' }),

  upload: async <T>(endpoint: string, file: File, fieldName = 'file'): Promise<{ data: T }> => {
    const formData = new FormData()
    formData.append(fieldName, file)

    const token = localStorage.getItem('token')
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    })

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Upload failed' }))
      throw new Error(error.error || 'Upload failed')
    }

    const data = await response.json()
    return { data }
  },
}

// Dashboard API
export const dashboardApi = {
  getSummary: (period: string) => api.get<any>('/dashboard/summary', { period }),
  getOccupancy: (startDate: string, endDate: string) =>
    api.get<any>('/dashboard/occupancy', { startDate, endDate }),
  getChannels: (startDate?: string, endDate?: string) =>
    api.get<any>('/dashboard/channels', { startDate, endDate }),
  getKPIs: () => api.get<any>('/dashboard/kpis'),
  compareLastYear: (startDate: string, endDate: string) =>
    api.get<any>('/dashboard/compare-last-year', { startDate, endDate }),
}

// Reservations API
export const reservationsApi = {
  list: (params?: Record<string, any>) => api.get<any>('/reservations', params),
  get: (id: string) => api.get<any>(`/reservations/${id}`),
  create: (data: any) => api.post<any>('/reservations', data),
  updateStatus: (id: string, status: string) =>
    api.patch<any>(`/reservations/${id}/status`, { status }),
}

// Guests API
export const guestsApi = {
  list: (params?: Record<string, any>) => api.get<any>('/guests', params),
  get: (id: string) => api.get<any>(`/guests/${id}`),
  getOtaSegment: () => api.get<any>('/guests/segments/ota-last-24m'),
  getSegmentStats: () => api.get<any>('/guests/stats/segments'),
}

// Campaigns API
export const campaignsApi = {
  list: () => api.get<any>('/campaigns'),
  get: (id: string) => api.get<any>(`/campaigns/${id}`),
  create: (data: any) => api.post<any>('/campaigns', data),
  update: (id: string, data: any) => api.patch<any>(`/campaigns/${id}`, data),
  send: (id: string) => api.post<any>(`/campaigns/${id}/send`),
  getTemplates: () => api.get<any>('/campaigns/templates/defaults'),
  getMetrics: (id: string) => api.get<any>(`/campaigns/${id}/metrics`),
}

// Pricing API
export const pricingApi = {
  getSuggestions: (startDate?: string, endDate?: string, status?: string) =>
    api.get<any>('/pricing/suggestions', { startDate, endDate, status }),
  generate: (startDate?: string, endDate?: string) =>
    api.post<any>('/pricing/generate', { startDate, endDate }),
  accept: (id: string) => api.post<any>(`/pricing/suggestions/${id}/accept`),
  reject: (id: string) => api.post<any>(`/pricing/suggestions/${id}/reject`),
  bulkAccept: (ids: string[]) => api.post<any>('/pricing/suggestions/bulk-accept', { ids }),
  getCalendar: (startDate?: string, endDate?: string) =>
    api.get<any>('/pricing/calendar', { startDate, endDate }),
  getRules: () => api.get<any>('/pricing/rules'),
  getStats: () => api.get<any>('/pricing/stats'),
}

// Hotel API
export const hotelApi = {
  getCurrent: () => api.get<any>('/hotels/current'),
  update: (data: any) => api.patch<any>('/hotels/current', data),
  getRoomTypes: () => api.get<any>('/hotels/room-types'),
  createRoomType: (data: any) => api.post<any>('/hotels/room-types', data),
  getSpecialDates: (startDate?: string, endDate?: string) =>
    api.get<any>('/hotels/special-dates', { startDate, endDate }),
  createSpecialDate: (data: any) => api.post<any>('/hotels/special-dates', data),
  deleteSpecialDate: (id: string) => api.delete<any>(`/hotels/special-dates/${id}`),
}

// Import API
export const importApi = {
  uploadReservations: (file: File) => api.upload<any>('/import/reservations', file),
  getTemplate: () => `${API_BASE_URL}/import/template`,
}
