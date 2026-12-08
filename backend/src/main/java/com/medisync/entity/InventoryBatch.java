package com.medisync.entity;

import com.medisync.enums.BatchStatus;
import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;
import java.time.LocalDate;

@Document("inventory_batches")
@CompoundIndex(name = "hospital_medicine_batch", def = "{'hospitalId':1,'medicineId':1,'batchNumber':1}", unique = true)
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class InventoryBatch {
    @Id private String id;
    private String hospitalId;
    private String medicineId;
    private String batchNumber;
    private int quantity;
    private LocalDate expiryDate;
    @Builder.Default private BatchStatus status = BatchStatus.AVAILABLE;
    private Instant updatedAt;
}
