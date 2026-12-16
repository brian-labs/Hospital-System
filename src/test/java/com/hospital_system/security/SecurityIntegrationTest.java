package com.hospital_system.security;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.hospital_system.outpatient.dto.AppointmentRescheduleHistoryResponse;
import com.hospital_system.outpatient.dto.RescheduleAppointmentRequest;
import com.hospital_system.outpatient.service.AppointmentService;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityIntegrationTest {

  @Autowired MockMvc mockMvc;
  @Autowired JwtService jwtService;

  @MockitoBean AppointmentService appointmentService;

  private String bearer(List<String> permissions) {
    return "Bearer " + jwtService.generateToken(1, 1, "tester", permissions);
  }

  @Test
  void health_isOpen() throws Exception {
    mockMvc.perform(get("/api/health")).andExpect(status().isOk());
  }

  @Test
  void noToken_isUnauthorized() throws Exception {
    mockMvc.perform(get("/api/users")).andExpect(status().isUnauthorized());
  }

  @Test
  void tokenWithoutPermission_isForbidden() throws Exception {
    mockMvc
        .perform(get("/api/users").header("Authorization", bearer(List.of())))
        .andExpect(status().isForbidden());
  }

  @Test
  void tokenWithPermission_isAllowed() throws Exception {
    mockMvc
        .perform(get("/api/users").header("Authorization", bearer(List.of("USER_READ"))))
        .andExpect(status().isOk());
  }

  @Test
  void rescheduleWithoutToken_isUnauthorized() throws Exception {
    mockMvc
        .perform(
            post("/api/appointments/1/reschedule")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {
                      "doctorId": 2,
                      "appointmentDate": "2027-01-04",
                      "appointmentTime": "09:00:00"
                    }
                    """))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void rescheduleWithoutPermission_isForbidden() throws Exception {
    mockMvc
        .perform(
            post("/api/appointments/1/reschedule")
                .header("Authorization", bearer(List.of()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {
                      "doctorId": 2,
                      "appointmentDate": "2027-01-04",
                      "appointmentTime": "09:00:00"
                    }
                    """))
        .andExpect(status().isForbidden());
  }

  @Test
  void rescheduleWithAppointmentWritePermission_isForbidden() throws Exception {
    mockMvc
        .perform(
            post("/api/appointments/1/reschedule")
                .header("Authorization", bearer(List.of("APPOINTMENT_WRITE")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {
                      "doctorId": 2,
                      "appointmentDate": "2027-01-04",
                      "appointmentTime": "09:00:00"
                    }
                    """))
        .andExpect(status().isForbidden());
  }

  @Test
  void rescheduleWithReschedulePermission_isAllowed() throws Exception {
    when(appointmentService.reschedule(
            eq(1), any(Integer.class), any(RescheduleAppointmentRequest.class)))
        .thenReturn(null);

    mockMvc
        .perform(
            post("/api/appointments/1/reschedule")
                .header("Authorization", bearer(List.of("APPOINTMENT_RESCHEDULE")))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {
                      "doctorId": 2,
                      "appointmentDate": "2027-01-04",
                      "appointmentTime": "09:00:00"
                    }
                    """))
        .andExpect(status().isOk());
  }

  @Test
  void rescheduleHistoryWithoutToken_isUnauthorized() throws Exception {
    mockMvc
        .perform(get("/api/appointments/reschedule-history"))
        .andExpect(status().isUnauthorized());
  }

  @Test
  void rescheduleHistoryWithoutPermission_isForbidden() throws Exception {
    mockMvc
        .perform(
            get("/api/appointments/reschedule-history")
                .header("Authorization", bearer(List.of("APPOINTMENT_READ"))))
        .andExpect(status().isForbidden());
  }

  @Test
  void rescheduleHistoryWithPermission_isAllowed() throws Exception {
    when(appointmentService.listRescheduleHistory(any(Pageable.class)))
        .thenReturn(Page.<AppointmentRescheduleHistoryResponse>empty());

    mockMvc
        .perform(
            get("/api/appointments/reschedule-history")
                .header("Authorization", bearer(List.of("APPOINTMENT_RESCHEDULE"))))
        .andExpect(status().isOk());
  }
}
