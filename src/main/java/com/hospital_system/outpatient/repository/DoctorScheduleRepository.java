package com.hospital_system.outpatient.repository;

import com.hospital_system.outpatient.entity.DoctorSchedule;
import com.hospital_system.outpatient.entity.ScheduleDay;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DoctorScheduleRepository extends JpaRepository<DoctorSchedule, Integer> {

  List<DoctorSchedule> findByDoctorId(Integer doctorId);

  List<DoctorSchedule> findByDoctorIdAndScheduleDay(Integer doctorId, ScheduleDay scheduleDay);
}
