package com.medisync.dto;

public record ProcurementRecommendationDTO(
        String hospitalId, String hospitalName, String medicineId, String medicineName,
        int targetStock, int usableStock, int recommendedQuantity, String reason) {}
