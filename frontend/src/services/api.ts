const configuredApiUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
export const API_BASE = configuredApiUrl ? `${configuredApiUrl}/api/v1` : '/api/v1';

export function getToken(): string | null {
  return localStorage.getItem('medivault_token');
}

export function setToken(token: string) {
  localStorage.setItem('medivault_token', token);
}

export function clearToken() {
  localStorage.removeItem('medivault_token');
  localStorage.removeItem('medivault_user');
}

export function getStoredUser() {
  const u = localStorage.getItem('medivault_user');
  return u ? JSON.parse(u) : null;
}

export function setStoredUser(user: any) {
  localStorage.setItem('medivault_user', JSON.stringify(user));
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers || {});

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // If not FormData, default content-type to application/json
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorPayload: unknown = null;
    const responseText = await response.text();
    try {
      errorPayload = responseText ? JSON.parse(responseText) : null;
    } catch {
      errorPayload = responseText;
    }
    throw new Error(formatApiError(errorPayload, response.status));
  }

  return response.json();
}

function formatApiError(payload: unknown, status: number): string {
  if (typeof payload === 'string') {
    return payload.trim() || `Request failed (${status}).`;
  }

  if (Array.isArray(payload)) {
    const messages = payload.flatMap((item) => {
      if (typeof item === 'string') return [item];
      if (!item || typeof item !== 'object') return [];

      const error = item as Record<string, unknown>;
      const location = Array.isArray(error.loc)
        ? error.loc.filter((part) => part !== 'body' && part !== 'query').join('.')
        : '';
      const message = typeof error.msg === 'string'
        ? error.msg
        : typeof error.message === 'string'
          ? error.message
          : '';

      return message ? [location ? `${location}: ${message}` : message] : [];
    });

    if (messages.length) return messages.join('; ');
  }

  if (payload && typeof payload === 'object') {
    const error = payload as Record<string, unknown>;
    for (const key of ['detail', 'message', 'error', 'msg']) {
      if (error[key] !== undefined && error[key] !== null) {
        const message = formatApiError(error[key], status);
        if (message) return message;
      }
    }
  }

  return `Request failed (${status}).`;
}

export const api = {
  // Auth
  login: (data: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
  registerPatient: (data: any) => request<any>('/auth/register/patient', { method: 'POST', body: JSON.stringify(data) }),
  registerHospital: (data: any) => request<any>('/auth/register/hospital', { method: 'POST', body: JSON.stringify(data) }),
  recoverPassword: (data: any) => request<any>('/auth/recover-account', { method: 'POST', body: JSON.stringify(data) }),
  getMe: () => request<any>('/auth/me'),

  // Records
  getPatientRecords: (source_type?: string) => {
    const q = source_type ? `?source_type=${source_type}` : '';
    return request<any>(`/records/patient/my-records${q}`);
  },
  patientUploadRecord: (formData: FormData) => request<any>('/records/patient/upload', { method: 'POST', body: formData }),
  clinicianUploadRecord: (formData: FormData) => request<any>('/records/clinician/upload', { method: 'POST', body: formData }),
  getHospitalPatientRecords: (patientHealthId: string, emergencyToken?: string) => {
    const q = emergencyToken ? `?emergency_token=${emergencyToken}` : '';
    return request<any>(`/records/hospital/patient-records/${patientHealthId}${q}`);
  },
  amendRecord: (data: any) => request<any>('/records/amend', { method: 'POST', body: JSON.stringify(data) }),
  getDownloadUrl: (recordId: number, emergencyToken?: string) => {
    const q = emergencyToken ? `?emergency_token=${encodeURIComponent(emergencyToken)}` : '';
    return `${API_BASE}/records/download/${recordId}${q}`;
  },

  // Emergency Break-Glass
  initiateEmergency: (data: { patient_health_id: string; reason: string }) =>
    request<any>('/emergency/initiate', { method: 'POST', body: JSON.stringify(data) }),
  extendEmergency: (sessionToken: string, data: { reauth_password: string; extension_reason: string }) =>
    request<any>(`/emergency/extend/${sessionToken}`, { method: 'POST', body: JSON.stringify(data) }),
  closeEmergency: (sessionToken: string) =>
    request<any>(`/emergency/close/${sessionToken}`, { method: 'POST' }),
  getEmergencyReviews: (status?: string) => {
    const q = status ? `?review_status=${status}` : '';
    return request<any>(`/emergency/review-list${q}`);
  },
  submitReview: (sessionId: number, data: { review_status: string; review_notes: string }) =>
    request<any>(`/emergency/review/${sessionId}`, { method: 'POST', body: JSON.stringify(data) }),

  // Patients
  getPatientProfile: () => request<any>('/patients/profile'),
  updatePatientProfile: (data: any) => request<any>('/patients/profile', { method: 'PUT', body: JSON.stringify(data) }),
  getEmergencyHistory: () => request<any>('/patients/emergency-history'),
  createGrant: (data: any) => request<any>('/patients/grants', { method: 'POST', body: JSON.stringify(data) }),
  getGrants: () => request<any>('/patients/grants'),
  revokeGrant: (grantId: number) => request<any>(`/patients/grants/${grantId}/revoke`, { method: 'POST' }),

  // Hospitals & Clinicians
  getMyHospital: () => request<any>('/hospitals/my-hospital'),
  getVerifiedHospitals: () => request<any>('/hospitals/public-list'),
  getClinicians: () => request<any>('/hospitals/clinicians'),
  createClinician: (data: any) => request<any>('/hospitals/clinicians', { method: 'POST', body: JSON.stringify(data) }),
  toggleClinicianStatus: (clinicianId: number) => request<any>(`/hospitals/clinicians/${clinicianId}/toggle-status`, { method: 'PATCH' }),
  searchPatient: (patientHealthId: string) => request<any>(`/hospitals/patient-search/${patientHealthId}`),

  // AI & Clinical Innovation
  getAISummary: (patientHealthId: string, emergencyToken?: string) => {
    const q = emergencyToken ? `?emergency_token=${emergencyToken}` : '';
    return request<any>(`/ai/summary/${patientHealthId}${q}`);
  },
  checkSafety: (patientHealthId: string, candidateMedication?: string) =>
    request<any>('/ai/safety-check', { method: 'POST', body: JSON.stringify({ patient_health_id: patientHealthId, candidate_medication: candidateMedication }) }),
  explainTerm: (term: string) => request<any>(`/ai/explain/${term}`),
  getAllExplanations: () => request<any>('/ai/explanations/all'),
  verifyFact: (factId: number, data: any) => request<any>(`/ai/facts/${factId}/verify`, { method: 'POST', body: JSON.stringify(data) }),

  // Admin
  getAdminHospitals: (status?: string) => {
    const q = status ? `?status_filter=${status}` : '';
    return request<any>(`/admin/hospitals${q}`);
  },
  verifyHospital: (hospitalId: number, action: 'APPROVE' | 'REJECT', rejectionReason?: string) =>
    request<any>('/admin/hospitals/verify', { method: 'POST', body: JSON.stringify({ hospital_id: hospitalId, action, rejection_reason: rejectionReason }) }),
  getAuditLogs: (limit = 100, severity?: string, eventType?: string) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (severity) params.set('severity', severity);
    if (eventType) params.set('event_type', eventType);
    return request<any>(`/admin/audit-logs?${params.toString()}`);
  },
  getSystemStats: () => request<any>('/admin/system-stats'),
};
