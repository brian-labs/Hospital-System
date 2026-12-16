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

export type ScheduleStatus = "AVAILABLE" | "UNAVAILABLE" | "ON_LEAVE";

export type Schedule = {
  scheduleId: number;
  doctorId: number;
  scheduleDay: ScheduleDay;
  startTime: string;
  endTime: string;
  status: ScheduleStatus;
};

export type ScheduleRequest = {
  scheduleDay: ScheduleDay;
  /** HH:mm */
  startTime: string;
  /** HH:mm */
  endTime: string;
};

export type CreateDoctorRequest = {
  staffId: number;
  speciality: string;
  consultationFee: number;
};

export type UpdateDoctorRequest = {
  speciality: string;
  consultationFee: number;
};
export type AppointmentState = "BOOKED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED" | "NO_SHOW"  | "RESCHEDULE_REQUIRED";

export type Appointment = {
  appointmentId: number;
  patientId: number;
  doctorId: number;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentState;
  invoiceId: number | null;
  invoiceStatus: InvoiceState | null;
  rescheduledToAppointmentId: number | null;
  rescheduledByStaffId: number | null;
  rescheduledAt: string | null;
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

export type InvoiceState = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "CANCELLED";

export type InvoiceItem = {
  invoiceItemId: number;
  serviceId: number | null;
  description: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type Invoice = {
  invoiceId: number;
  patientId: number;
  patientName: string | null;
  patientMrn: string | null;
  appointmentId: number | null;
  invoiceDate: string;
  items: InvoiceItem[];
  totalAmount: number;
  discountAmount: number;
  taxAmount: number;
  netAmount: number;
  status: InvoiceState;
};

export type InvoiceSummary = {
  invoiceId: number;
  patientId: number;
  patientName: string | null;
  patientMrn: string | null;
  invoiceDate: string;
  netAmount: number;
  status: InvoiceState;
};

export type Payment = {
  paymentId: number;
  invoiceId: number;
  paymentDate: string;
  amountPaid: number;
  paymentMethod: string;
  transactionReference: string | null;
  invoiceStatus: InvoiceState;
  balance: number;
};

export type InvoiceStatement = {
  invoiceId: number;
  patientId: number;
  netAmount: number;
  amountPaid: number;
  balance: number;
  status: InvoiceState;
  payments: Payment[];
};

export type PaymentMethod = {
  paymentMethodId: number;
  methodName: string;
};

export type StaffStatus = "ACTIVE" | "INACTIVE" | "TERMINATED" | "SUSPENDED";

export type StaffMember = {
  staffId: number;
  userId: number | null;
  employeeId: string;
  firstName: string;
  lastName: string;
  employeeType: string;
  employmentType: string;
  jobTitle: string;
  departmentId: number;
  departmentName: string;
  hireDate: string;
  status: StaffStatus;
  /** null for users without STAFF_SALARY_READ */
  salary: number | null;
};

export type CreateStaffRequest = {
  employeeId: string;
  firstName: string;
  lastName: string;
  employeeTypeId: number;
  employmentTypeId: number;
  jobTitle: string;
  departmentId: number;
  hireDate: string;
  salary: number;
};

export type Lookup = { id: number; name: string };

export type Department = {
  departmentId: number;
  departmentName: string;
  headOfDepartment: number | null;
};

export type CatalogService = {
  serviceId: number;
  serviceName: string;
  category: string;
  unitPrice: number;
};

export type CreateServiceRequest = {
  serviceName: string;
  category: string;
  unitPrice: number;
};

export type UpdateServiceRequest = {
  category: string;
  unitPrice: number;
};


export type StaffRole = {
  staffRoleId: number;
  staffId: number;
  roleId: number;
  roleName: string;
  departmentId: number | null;
  validFrom: string;
  validTo: string | null;
  assignedBy: number | null;
};

export type UserAccount = {
  userId: number;
  userName: string;
  userEmail: string;
  active: boolean;
  createdAt: string;
};

export type CreateUserRequest = {
  userName: string;
  userEmail: string;
  password: string;
};

export type Role = {
  roleId: number;
  roleName: string;
  roleDescription: string | null;
  /** permission codes, for example INVOICE_READ */
  permissions: string[];
};

export type CreateRoleRequest = {
  roleName: string;
  roleDescription: string;
};

export type Permission = {
  permissionId: number;
  permissionCode: string;
  permissionDescription: string | null;
};

export type DepartmentRequest = {
  departmentName: string;
};


/** A date (all day, or a time window) the doctor cannot see patients. */
export type DoctorUnavailability = {
  id: number;
  doctorId: number;
  unavailableDate: string;
  /** both null = the whole day */
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
};

export type CreateUnavailabilityRequest = {
  unavailableDate: string;
  startTime: string | null;
  endTime: string | null;
  reason: string | null;
};

export type RescheduleRequest = {
  doctorId: number;
  appointmentDate: string;
  appointmentTime: string;
};

export type RescheduleResult = {
  originalAppointmentId: number;
  replacementAppointmentId: number;
  replacementAppointment: Appointment;
};
