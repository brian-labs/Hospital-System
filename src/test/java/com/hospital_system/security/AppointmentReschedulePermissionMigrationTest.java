package com.hospital_system.security;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
class AppointmentReschedulePermissionMigrationTest {

  @Autowired JdbcTemplate jdbcTemplate;

  @Test
  void appointmentReschedulePermission_isAssignedOnlyToAdminAndReceptionist() {

    var roles =
        jdbcTemplate.queryForList(
            """
            SELECT r.RoleName
            FROM RolesPermission rp
            JOIN Roles r ON r.RolesId = rp.RolesId
            JOIN Permissions p ON p.Permissionid = rp.Permissionsid
            WHERE p.PermissionCode = ?
            """,
            String.class,
            "APPOINTMENT_RESCHEDULE");

    assertEquals(Set.of("ADMIN", "RECEPTIONIST"), Set.copyOf(roles));

    assertEquals(2, roles.size());
  }
}
