package com.medisync.dto;

import jakarta.validation.constraints.*;

public record CreateProposalRequest(
        @NotBlank String sourceHospitalId,
        @NotBlank String destinationHospitalId,
        @NotBlank String medicineId,
        @NotBlank String batchId,
        @Min(1) int quantity,
        String reason) {}
