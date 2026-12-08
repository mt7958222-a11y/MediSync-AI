package com.medisync.repository;

import com.medisync.entity.StockMovement;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface StockMovementRepository extends MongoRepository<StockMovement, String> {

    List<StockMovement> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);

    List<StockMovement> findByHospitalIdAndMedicineIdOrderByCreatedAtDesc(
            String hospitalId,
            String medicineId
    );
}