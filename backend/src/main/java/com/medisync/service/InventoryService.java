package com.medisync.service;

import com.medisync.dto.InventoryUpdateRequest;
import com.medisync.entity.InventoryBatch;
import com.medisync.entity.StockMovement;
import com.medisync.enums.BatchStatus;
import com.medisync.enums.StockMovementType;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.*;
import com.medisync.util.DateUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class InventoryService {
    private final InventoryBatchRepository batches;
    private final StockMovementRepository movements;
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final AccessService access;

    public List<InventoryBatch> getInventory(String hospitalId) {
        access.assertHospitalAccess(hospitalId);
        return batches.findByHospitalId(hospitalId);
    }

    /** Creates a batch (RECEIVED) or adjusts an existing batch's quantity (ADJUSTMENT), with an audit entry. */
    public InventoryBatch upsertBatch(InventoryUpdateRequest r) {
        access.assertHospitalAccess(r.hospitalId());
        hospitals.findById(r.hospitalId()).orElseThrow(() -> new ResourceNotFoundException("Facility not found"));
        medicines.findById(r.medicineId()).orElseThrow(() -> new ResourceNotFoundException("Medicine not found"));
        if (r.expiryDate().isBefore(DateUtils.today())) {
            throw new InvalidInventoryOperationException("Expiry date is in the past; expired stock cannot be added");
        }

        Optional<InventoryBatch> existing = batches.findByHospitalIdAndMedicineIdAndBatchNumber(r.hospitalId(), r.medicineId(), r.batchNumber());
        InventoryBatch b;
        int delta;
        StockMovementType type;
        if (existing.isPresent()) {
            b = existing.get();
            if (!b.getExpiryDate().equals(r.expiryDate())) {
                throw new InvalidInventoryOperationException("A batch number must keep its original expiry date");
            }
            delta = r.quantity() - b.getQuantity();
            b.setQuantity(r.quantity());
            type = StockMovementType.ADJUSTMENT;
        } else {
            b = InventoryBatch.builder().hospitalId(r.hospitalId()).medicineId(r.medicineId())
                    .batchNumber(r.batchNumber()).quantity(r.quantity()).expiryDate(r.expiryDate())
                    .status(BatchStatus.AVAILABLE).build();
            delta = r.quantity();
            type = StockMovementType.RECEIVED;
        }
        b.setUpdatedAt(Instant.now());
        b = batches.save(b);
        if (delta != 0) {
            movements.save(StockMovement.builder().hospitalId(b.getHospitalId()).medicineId(b.getMedicineId()).batchId(b.getId())
                    .type(type).quantity(delta).performedBy(access.current().email()).createdAt(Instant.now()).build());
        }
        return b;
    }
}
