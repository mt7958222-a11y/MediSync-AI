package com.medisync.repository;

import com.medisync.entity.ConsumptionRecord;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.time.LocalDate;
import java.util.List;

public interface ConsumptionRecordRepository extends MongoRepository<ConsumptionRecord, String> {
    List<ConsumptionRecord> findByHospitalIdAndMedicineIdAndDateGreaterThanEqual(String hospitalId, String medicineId, LocalDate from);
}
