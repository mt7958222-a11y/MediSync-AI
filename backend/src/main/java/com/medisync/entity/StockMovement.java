package com.medisync.entity;

import com.medisync.enums.StockMovementType;
import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;

/** Audit trail entry for every inventory change. */
@Document("stock_movements")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class StockMovement {
    @Id private String id;
    private String hospitalId;
    private String medicineId;
    private String batchId;
    private StockMovementType type;
    private int quantity;        // signed change
    private String reference;    // e.g. proposal id
    private String performedBy;
    private Instant createdAt;
}
