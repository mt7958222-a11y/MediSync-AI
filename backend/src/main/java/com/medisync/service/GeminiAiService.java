package com.medisync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.medisync.entity.InventoryBatch;
import com.medisync.entity.Medicine;
import com.medisync.repository.InventoryBatchRepository;
import com.medisync.repository.MedicineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class GeminiAiService {

    private final InventoryBatchRepository inventoryRepository;
    private final MedicineRepository medicineRepository;
    private final RestClient.Builder restClientBuilder;
    private final ObjectMapper objectMapper;
    private final MlForecastService mlForecastService;

    @Value("${gemini.api-key:}")
    private String apiKey;

    @Value("${gemini.model:gemini-2.5-flash}")
    private String model;

    public Map<String, Object> generateInsights(
            String hospitalId,
            String medicineId
    ) {

        Map<String, Object> result = new LinkedHashMap<>();

        if (apiKey == null || apiKey.isBlank()) {
            result.put("status", "ERROR");
            result.put("message", "Gemini API key is not configured.");
            return result;
        }

        Medicine medicine = medicineRepository.findById(medicineId)
                .orElse(null);

        if (medicine == null) {
            result.put("status", "ERROR");
            result.put("message", "Medicine not found.");
            return result;
        }

        // INVENTORY DATA
        List<InventoryBatch> batches =
                inventoryRepository.findByHospitalIdAndMedicineId(
                        hospitalId,
                        medicineId
                );

        LocalDate today = LocalDate.now();

        int availableStock = 0;
        int expiredStock = 0;
        int expiringSoonStock = 0;

        for (InventoryBatch batch : batches) {

            if (batch.getStatus() == null ||
                    !"AVAILABLE".equals(batch.getStatus().name()) ||
                    batch.getExpiryDate() == null) {
                continue;
            }

            if (batch.getExpiryDate().isBefore(today)) {
                expiredStock += batch.getQuantity();
            } else {
                availableStock += batch.getQuantity();

                if (!batch.getExpiryDate().isAfter(today.plusDays(30))) {
                    expiringSoonStock += batch.getQuantity();
                }
            }
        }

        Map<String, Object> inventoryData = new LinkedHashMap<>();

        inventoryData.put("medicine", medicine.getName());
        inventoryData.put("genericName", medicine.getGenericName());
        inventoryData.put("hospitalId", hospitalId);
        inventoryData.put("availableStock", availableStock);
        inventoryData.put("expiredStock", expiredStock);
        inventoryData.put("expiringWithin30Days", expiringSoonStock);
        inventoryData.put("supplierLeadTimeDays",
                medicine.getSupplierLeadTimeDays());
        inventoryData.put("safetyStockDays",
                medicine.getSafetyStockDays());
        inventoryData.put("targetStockDays",
                medicine.getTargetStockDays());

        // ACTUAL RANDOM FOREST FORECAST
        Map<String, Object> forecastData = new LinkedHashMap<>();

        try {

            Map<?, ?> forecast =
                    mlForecastService.forecastFromDatabase(
                            hospitalId,
                            medicineId,
                            7
                    );

            forecastData.putAll(
                    (Map<String, Object>) forecast
            );

        } catch (Exception exception) {

            forecastData.put("status", "ERROR");
            forecastData.put(
                    "message",
                    "Random Forest forecast service is unavailable."
            );
        }

        // GEMINI PROMPT
        String prompt = """
                You are MediSync AI, an intelligent hospital medicine
                inventory and supply analysis assistant.

                Analyze the following real inventory and machine learning data.

                INVENTORY DATA:
                %s

                RANDOM FOREST FORECAST DATA:
                %s

                Provide these sections:

                1. Current Inventory Situation
                2. Random Forest Demand Forecast Analysis
                3. Potential Stock Shortage Risks
                4. Expiry Risk Analysis
                5. Smart Stock Management Suggestions
                6. Procurement Recommendations

                IMPORTANT RULES:

                - Use only the supplied inventory and forecast data.
                - The Random Forest model is responsible for numerical forecasts.
                - Explain forecast predictions without changing their values.
                - If forecast status is INSUFFICIENT_DATA, clearly explain that
                  actual historical records are insufficient.
                - If forecast status is ERROR, clearly mention that forecasting
                  is unavailable.
                - Never invent consumption figures or predictions.
                - Never invent supplier names or medicine prices.
                - Consider supplier lead time and safety stock when discussing
                  procurement.
                - Do not make clinical or patient-treatment recommendations.
                - All recommendations require human review.
                - Clearly distinguish actual inventory from predicted demand.
                - Keep the analysis structured and concise.
                """.formatted(inventoryData, forecastData);

        // GEMINI REQUEST
        RestClient client = restClientBuilder
                .baseUrl("https://generativelanguage.googleapis.com")
                .build();

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of(
                                "parts", List.of(
                                        Map.of("text", prompt)
                                )
                        )
                ),
                "generationConfig", Map.of(
                        "temperature", 0.3
                )
        );

        // RETRY REQUEST
        for (int attempt = 1; attempt <= 3; attempt++) {

            try {

                String response = client.post()
                        .uri(uriBuilder -> uriBuilder
                                .path("/v1beta/models/{model}:generateContent")
                                .queryParam("key", apiKey)
                                .build(model)
                        )
                        .body(requestBody)
                        .retrieve()
                        .body(String.class);

                if (response == null || response.isBlank()) {
                    result.put("status", "ERROR");
                    result.put("message", "Gemini returned an empty response.");
                    return result;
                }

                JsonNode root = objectMapper.readTree(response);

                String insights = root
                        .path("candidates")
                        .path(0)
                        .path("content")
                        .path("parts")
                        .path(0)
                        .path("text")
                        .asText("");

                if (insights.isBlank()) {
                    result.put("status", "ERROR");
                    result.put("message", "Gemini returned an empty response.");
                    return result;
                }

                result.put("status", "SUCCESS");
                result.put("provider", "Google Gemini");
                result.put("model", model);
                result.put("inventoryData", inventoryData);
                result.put("forecastData", forecastData);
                result.put("insights", insights);

                return result;

            } catch (RestClientResponseException exception) {

                int status = exception.getStatusCode().value();

                System.out.println("Gemini HTTP Status: " + status);
                System.out.println(
                        "Gemini Error: " +
                        exception.getResponseBodyAsString()
                );

                boolean retryable =
                        status == 429 ||
                        status == 500 ||
                        status == 502 ||
                        status == 503 ||
                        status == 504;

                if (!retryable || attempt == 3) {
                    result.put("status", "ERROR");
                    result.put(
                            "message",
                            "Gemini API request failed with HTTP " + status
                    );
                    return result;
                }

                try {
                    Thread.sleep(attempt * 1000L);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    result.put("status", "ERROR");
                    result.put("message", "Gemini request interrupted.");
                    return result;
                }

            } catch (Exception exception) {

                result.put("status", "ERROR");
                result.put(
                        "message",
                        "Unable to generate Gemini AI insights."
                );
                return result;
            }
        }

        result.put("status", "ERROR");
        result.put("message", "Gemini service temporarily unavailable.");

        return result;
    }
}