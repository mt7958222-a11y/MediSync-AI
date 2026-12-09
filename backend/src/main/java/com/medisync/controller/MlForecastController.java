package com.medisync.controller;

import com.medisync.service.AccessService;
import com.medisync.service.MlForecastService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Set;
import java.util.List;
import java.util.LinkedHashMap;

@RestController
@RequestMapping("/api/ml")
@RequiredArgsConstructor
public class MlForecastController {

    private final MlForecastService mlForecastService;
    private final AccessService access;

    // AI Medicine Demand Forecast
    @GetMapping("/forecast")
    public Map<?, ?> forecast(
            @RequestParam String medicineId,
            @RequestParam(required = false) String hospitalId,
            @RequestParam(defaultValue = "7") int forecastDays
    ) {
        if (forecastDays < 1 || forecastDays > 30) {
            throw new IllegalArgumentException(
                    "Forecast days must be between 1 and 30"
            );
        }

        Set<String> hospitalIds = access.scope(hospitalId);

        if (hospitalIds == null || hospitalIds.isEmpty()
                || hospitalIds.size() != 1) {
            throw new IllegalArgumentException(
                    "A single hospitalId is required for forecasting"
            );
        }

        String scopedHospitalId = hospitalIds.iterator().next();

        return mlForecastService.forecastFromDatabase(
                scopedHospitalId,
                medicineId,
                forecastDays
        );
    }

    // Actual MongoDB Consumption Data
    @GetMapping("/actual-data-summary")
    public Map<?, ?> actualDataSummary() {

        Set<String> allowedHospitalIds = access.scope(null);

        Map<?, ?> summary = mlForecastService.getActualDataSummary();

        Object recordsObject = summary.get("records");

        if (!(recordsObject instanceof List<?> records)) {
            throw new IllegalStateException(
                    "Invalid historical data response from ML service"
            );
        }

        List<?> filteredRecords = records.stream()
                .filter(record -> {
                    if (!(record instanceof Map<?, ?> recordMap)) {
                        return false;
                    }

                    String recordHospitalId =
                            String.valueOf(recordMap.get("hospitalId"));

                    return allowedHospitalIds == null
                            || allowedHospitalIds.contains(recordHospitalId);
                })
                .toList();

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("status", "SUCCESS");
        response.put("dataType", "ACTUAL");
        response.put("dailyRecords", filteredRecords.size());
        response.put("records", filteredRecords);

        return response;
    }

    // ML Model Evaluation
    @GetMapping("/evaluation")
    public Map<?, ?> evaluateModel(
            @RequestParam String medicineId,
            @RequestParam(required = false) String hospitalId
    ) {

        Set<String> hospitalIds = access.scope(hospitalId);

        if (hospitalIds == null || hospitalIds.isEmpty()
                || hospitalIds.size() != 1) {
            throw new IllegalArgumentException(
                    "A single hospitalId is required for model evaluation"
            );
        }

        String scopedHospitalId = hospitalIds.iterator().next();

        return mlForecastService.evaluateModel(
                scopedHospitalId,
                medicineId
        );
    }
}