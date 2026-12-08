package com.medisync.dto;

import com.medisync.enums.RiskLevel;

public record StockoutPredictionDTO(
        String hospitalId, String hospitalName, String medicineId, String medicineName,
        int usableQuantity, double avgDailyConsumption, Double daysOfCover,
        int leadTimeDays, int safetyDays, RiskLevel riskLevel, String reason) {}
