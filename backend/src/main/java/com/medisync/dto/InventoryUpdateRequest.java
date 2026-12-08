package com.medisync.dto;

import jakarta.validation.constraints.*;
import java.time.LocalDate;

public record InventoryUpdateRequest(
        @NotBlank String hospitalId,
        @NotBlank String medicineId,
        @NotBlank String batchNumber,
        @Min(0) int quantity,
        @NotNull LocalDate expiryDate) {}
