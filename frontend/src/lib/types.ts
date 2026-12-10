export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

export type ApiError = {
  timestamp: string;
  status: number;
  code: string;
  message: string;
  path: string;
  details?: string[];
};

export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type LoginResponse = {
  token: string;
  userId: number;
  userName: string;
  permissions: string[];
};

export type Gender = "MALE" | "FEMALE" | "OTHER";

export type Patient = {
  patientId: number;
  mrn: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: Gender;
  phone: string;
  emergencyContact: string;
  nationalId: string;
  insuranceId: number | null;
};

export type RegisterPatientRequest = {
  fullName: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  emergencyContact: string;
  nationalId: string;
};
