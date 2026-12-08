package com.hospital_system.finance.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.finance.dto.CreateServiceRequest;
import com.hospital_system.finance.dto.ServiceResponse;
import com.hospital_system.finance.entity.BillableService;
import com.hospital_system.finance.repository.BillableServiceRepository;
import java.math.BigDecimal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ServiceCatalogServiceTest {

  @Mock BillableServiceRepository serviceRepository;

  private ServiceCatalogService service;

  @BeforeEach
  void setUp() {
    service = new ServiceCatalogService(serviceRepository);
  }

  @Test
  void create_duplicateName_throwsConflict() {
    when(serviceRepository.existsByServiceNameIgnoreCase("Chest X-Ray")).thenReturn(true);

    assertThatThrownBy(() ->
            service.create(
                new CreateServiceRequest(" Chest X-Ray ", "Radiology", new BigDecimal("1500"))))
        .isInstanceOf(ConflictException.class);

    verify(serviceRepository, never()).save(any(BillableService.class));
  }

  @Test
  void create_validRequest_savesWithTrimmedText() {
    when(serviceRepository.save(any(BillableService.class))).thenAnswer(inv -> inv.getArgument(0));

    ServiceResponse response =
        service.create(
            new CreateServiceRequest(" Dressing ", " Procedure ", new BigDecimal("300")));

    assertThat(response.serviceName()).isEqualTo("Dressing");
    assertThat(response.category()).isEqualTo("Procedure");
  }
}
