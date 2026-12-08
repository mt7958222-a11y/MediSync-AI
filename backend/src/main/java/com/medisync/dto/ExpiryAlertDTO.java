package com.medisync.dto;

import java.time.LocalDate;

public record ExpiryAlertDTO(
        String hospitalId, String hospitalName, String medicineId, String medicineName,
        String batchId, String batchNumber, int quantity, LocalDate expiryDate,
        long daysToExpiry, Double daysToConsume, boolean expired, String reason) {}
