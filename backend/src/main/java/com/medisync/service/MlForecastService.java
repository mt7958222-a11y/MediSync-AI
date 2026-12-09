package com.medisync.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class MlForecastService {

    @Value("${ml.service.url:http://127.0.0.1:8000}")
    private String mlServiceUrl;

    private final RestClient.Builder restClientBuilder;

    public Map<?, ?> forecastFromDatabase(
            String hospitalId,
            String medicineId,
            int forecastDays
    ) {
        RestClient client = restClientBuilder
                .baseUrl(mlServiceUrl)
                .build();

        return client.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/forecast-from-db")
                        .queryParam("hospital_id", hospitalId)
                        .queryParam("medicine_id", medicineId)
                        .queryParam("forecast_days", forecastDays)
                        .build())
                .retrieve()
                .onStatus(
                        HttpStatusCode::isError,
                        (request, response) -> {
                            throw new RuntimeException(
                                    "ML service returned HTTP "
                                            + response.getStatusCode()
                            );
                        }
                )
                .body(Map.class);
    }

    public Map<?, ?> getActualDataSummary() {

        RestClient client = restClientBuilder
                .baseUrl(mlServiceUrl)
                .build();

        return client.get()
                .uri("/actual-data-summary")
                .retrieve()
                .body(Map.class);
    }

    // ML Model Evaluation
    public Map<?, ?> evaluateModel(
            String hospitalId,
            String medicineId
    ) {

        RestClient client = restClientBuilder
                .baseUrl(mlServiceUrl)
                .build();

        return client.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/evaluation-from-db")
                        .queryParam("hospital_id", hospitalId)
                        .queryParam("medicine_id", medicineId)
                        .build())
                .retrieve()
                .body(Map.class);
    }
}