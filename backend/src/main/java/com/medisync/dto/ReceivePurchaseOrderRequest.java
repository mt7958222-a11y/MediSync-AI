package com.medisync.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record ReceivePurchaseOrderRequest(
        @NotBlank String batchNumber,
        @NotNull @Future LocalDate expiryDate
) {}