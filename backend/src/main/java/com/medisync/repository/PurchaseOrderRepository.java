package com.medisync.repository;

import com.medisync.entity.PurchaseOrder;
import com.medisync.enums.PurchaseOrderStatus;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface PurchaseOrderRepository
        extends MongoRepository<PurchaseOrder, String> {

    List<PurchaseOrder> findByHospitalIdOrderByCreatedAtDesc(String hospitalId);

    List<PurchaseOrder> findAllByOrderByCreatedAtDesc();

    List<PurchaseOrder> findByHospitalIdAndStatus(
            String hospitalId,
            PurchaseOrderStatus status
    );
    List<PurchaseOrder> findByHospitalIdAndMedicineIdAndStatus(
        String hospitalId,
        String medicineId,
        PurchaseOrderStatus status
);
    List<PurchaseOrder> findByStatus(PurchaseOrderStatus status);
}
