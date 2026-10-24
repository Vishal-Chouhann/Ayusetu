export type UserRole = 'PATIENT' | 'HOSPITAL_ADMIN' | 'CLINICIAN' | 'SYSTEM_ADMIN';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone_number?: string;
  role: UserRole;
  status: string;
  profile?: any;
}

export interface PatientProfile {
  id: number;
  patient_health_id: string;
  full_name: string;
  email: string;
  phone_number?: string;
  date_of_birth: string;
  gender: string;
  blood_group?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relation?: string;
  emergency_sharing_policy: 'HOSPITAL_ONLY' | 'ALL_RECORDS_ON_EMERGENCY' | 'RESTRICTED';
  card_security_token?: string;
  created_at: string;
}

export interface MedicalRecord {
  id: number;
  patient_id: number;
  patient_health_id?: string;
  source_type: 'HOSPITAL' | 'PATIENT';
  hospital_id?: number;
  hospital_name?: string;
  clinician_id?: number;
  clinician_name?: string;
  record_type: string;
  title: string;
  description?: string;
  record_date: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  file_hash: string;
  is_amendment: boolean;
  amends_record_id?: number;
  amendment_reason?: string;
  created_at: string;
}

export interface MedicalFact {
  id: number;
  patient_id: number;
  record_id?: number;
  category: 'DIAGNOSIS' | 'MEDICATION' | 'ALLERGY' | 'TEST_RESULT' | 'VITAL';
  name: string;
  detail?: string;
  value?: string;
  unit?: string;
  status: string;
  provenance: 'VERIFIED' | 'PATIENT_ENTERED' | 'UNVERIFIED_AI_EXTRACTED';
  verified_by_clinician_id?: number;
  verified_by_name?: string;
  verified_at?: string;
  created_at: string;
}

export interface AccessGrant {
  id: number;
  patient_id: number;
  hospital_id?: number;
  hospital_name?: string;
  clinician_id?: number;
  clinician_name?: string;
  record_id?: number;
  record_title?: string;
  grant_type: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  granted_at: string;
  expires_at: string;
  notes?: string;
}

export interface EmergencySession {
  id: number;
  session_token: string;
  clinician_id: number;
  clinician_name: string;
  hospital_id: number;
  hospital_name: string;
  patient_id: number;
  patient_health_id: string;
  patient_name: string;
  reason: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED' | 'EXTENDED';
  started_at: string;
  expires_at: string;
  review_target_deadline: string;
  extension_count: number;
  records_accessed_count: number;
  review_status: 'PENDING_REVIEW' | 'AUDITED_LEGITIMATE' | 'FLAGGED_SUSPICIOUS';
  review_notes?: string;
  patient_notified: boolean;
}

export interface AuditLog {
  id: number;
  event_type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'AUDIT';
  user_id?: number;
  user_email?: string;
  user_role?: string;
  patient_id?: number;
  hospital_id?: number;
  record_id?: number;
  emergency_session_id?: number;
  action_details: string;
  success: boolean;
  created_at: string;
}

export interface Hospital {
  id: number;
  name: string;
  nin: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  official_email: string;
  official_phone: string;
  verification_status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  verified_at?: string;
  rejection_reason?: string;
  created_at: string;
}

export interface Clinician {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  hospital_id: number;
  hospital_name: string;
  license_number: string;
  specialization: string;
  department: string;
  is_active: boolean;
  created_at: string;
}
