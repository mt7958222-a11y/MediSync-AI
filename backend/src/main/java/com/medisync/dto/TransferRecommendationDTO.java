package com.medisync.dto;

public record TransferRecommendationDTO(
        String sourceHospitalId, String sourceHospitalName,
        String destinationHospitalId, String destinationHospitalName,
        String medicineId, String medicineName, String batchId, String batchNumber,
        int quantity, double distanceKm, String reason) {}
