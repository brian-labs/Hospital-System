package com.hospital_system.finance.service;

import com.hospital_system.common.exception.ConflictException;
import com.hospital_system.common.exception.NotFoundException;
import com.hospital_system.finance.dto.CreateServiceRequest;
import com.hospital_system.finance.dto.ServiceResponse;
import com.hospital_system.finance.dto.UpdateServiceRequest;
import com.hospital_system.finance.entity.BillableService;
import com.hospital_system.finance.repository.BillableServiceRepository;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ServiceCatalogService {

  private final BillableServiceRepository serviceRepository;

  public ServiceCatalogService(BillableServiceRepository serviceRepository) {
    this.serviceRepository = serviceRepository;
  }

  @Transactional
  public ServiceResponse create(CreateServiceRequest request) {
    String name = request.serviceName().trim();
    if (serviceRepository.existsByServiceNameIgnoreCase(name)) {
      throw new ConflictException("A service named '" + name + "' already exists");
    }
    BillableService saved =
        serviceRepository.save(
            new BillableService(name, request.category().trim(), request.unitPrice()));
    return ServiceResponse.from(saved);
  }

  @Transactional(readOnly = true)
  public List<ServiceResponse> list() {
    return serviceRepository.findAll(Sort.by("category", "serviceName")).stream()
        .map(ServiceResponse::from)
        .toList();
  }

  @Transactional
  public ServiceResponse update(Integer id, UpdateServiceRequest request) {
    BillableService service =
        serviceRepository.findById(id).orElseThrow(() -> new NotFoundException("Service", id));
    service.update(request.category().trim(), request.unitPrice());
    return ServiceResponse.from(service);
  }
}
