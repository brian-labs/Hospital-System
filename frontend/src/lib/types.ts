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


export type Doctor = {
  doctorId: number;
  staffId: number;
  employeeId: string;
  fullName: string;
  speciality: string;
  consultationFee: number;
  staffStatus: string;
};

export type ScheduleDay =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export type Schedule = {
  scheduleId: number;
  doctorId: number;
  scheduleDay: ScheduleDay;
  startTime: string;
  endTime: string;
  status: "AVAILABLE" | "UNAVAILABLE" | "ON_LEAVE";
};

export type AppointmentState = "BOOKED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export type Appointment = {
  appointmentId: number;
  patientId: number;
  doctorId: number;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentState;
};

export type BookAppointmentRequest = {
  patientId: number;
  doctorId: number;
  appointmentDate: string;
  appointmentTime: string;
};

export type VisitNote = {
  visitNoteId: number;
  appointmentId: number;
  patientId: number;
  doctorId: number;
  /** ISO instant, e.g. 2026-12-11T08:30:00Z */
  visitDate: string;
  chiefComplaint: string;
  symptoms: string;
  diagnosis: string;
  treatmentPlan: string | null;
};

export type CreateVisitNoteRequest = {
  chiefComplaint: string;
  symptoms: string;
  diagnosis: string;
  treatmentPlan: string | null;
};
