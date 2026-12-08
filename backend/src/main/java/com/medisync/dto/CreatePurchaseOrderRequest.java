package com.medisync.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

public record CreatePurchaseOrderRequest(
        @NotBlank String hospitalId,
        @NotBlank String medicineId,
        @Min(1) int quantity,
        @NotBlank String supplierName,
        String supplierReference,
        String reason
) {}