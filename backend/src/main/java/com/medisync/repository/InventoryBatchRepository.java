package com.medisync.repository;

import com.medisync.entity.InventoryBatch;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;
import java.util.Optional;

public interface InventoryBatchRepository extends MongoRepository<InventoryBatch, String> {
    List<InventoryBatch> findByHospitalId(String hospitalId);
    List<InventoryBatch> findByHospitalIdAndMedicineId(String hospitalId, String medicineId);
    Optional<InventoryBatch> findByHospitalIdAndMedicineIdAndBatchNumber(String hospitalId, String medicineId, String batchNumber);
}
