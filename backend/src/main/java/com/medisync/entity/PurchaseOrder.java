package com.medisync.entity;

import com.medisync.enums.PurchaseOrderStatus;
import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;
import java.time.LocalDate;

@Document("purchase_orders")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseOrder {

    @Id
    private String id;

    private String hospitalId;
    private String medicineId;

    private int quantity;

    private String supplierName;
    private String supplierReference;

    private PurchaseOrderStatus status;

    private String reason;

    private String createdBy;
    private Instant createdAt;

    private String decidedBy;
    private Instant decidedAt;

    private String receivedBy;
    private Instant receivedAt;

    private String batchNumber;
    private LocalDate expiryDate;
    private String receivedBatchId;
}