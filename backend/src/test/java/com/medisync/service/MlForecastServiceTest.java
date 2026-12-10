package com.medisync.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class MlForecastServiceTest {

    private MlForecastService mlForecastService;
    private MockRestServiceServer mockServer;

    private static final String ML_SERVICE_URL = "http://localhost:8000";

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();

        mockServer = MockRestServiceServer.bindTo(builder).build();

        mlForecastService = new MlForecastService(builder);

        ReflectionTestUtils.setField(
                mlForecastService,
                "mlServiceUrl",
                ML_SERVICE_URL
        );
    }

    @Test
    void forecastFromDatabaseShouldReturnForecastData() {
        String responseJson = """
                {
                    "forecast": [100, 120, 140],
                    "medicine_id": "medicine-123",
                    "forecast_days": 30
                }
                """;

        mockServer.expect(requestTo(
                        ML_SERVICE_URL
                                + "/forecast-from-db"
                                + "?hospital_id=hospital-123"
                                + "&medicine_id=medicine-123"
                                + "&forecast_days=30"
                ))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        responseJson,
                        MediaType.APPLICATION_JSON
                ));

        Map<?, ?> result = mlForecastService.forecastFromDatabase(
                "hospital-123",
                "medicine-123",
                30
        );

        assertNotNull(result);
        assertTrue(result.containsKey("forecast"));
        assertEquals("medicine-123", result.get("medicine_id"));
        assertEquals(30, result.get("forecast_days"));

        mockServer.verify();
    }

    @Test
    void forecastFromDatabaseShouldThrowExceptionWhenMlServiceReturnsError() {
        mockServer.expect(requestTo(
                        ML_SERVICE_URL
                                + "/forecast-from-db"
                                + "?hospital_id=hospital-123"
                                + "&medicine_id=medicine-123"
                                + "&forecast_days=30"
                ))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withServerError());

        RuntimeException exception = assertThrows(
                RuntimeException.class,
                () -> mlForecastService.forecastFromDatabase(
                        "hospital-123",
                        "medicine-123",
                        30
                )
        );

        assertTrue(
                exception.getMessage().contains("ML service returned HTTP 500")
        );

        mockServer.verify();
    }

    @Test
    void getActualDataSummaryShouldReturnSummaryData() {
        String responseJson = """
                {
                    "total_records": 500,
                    "total_medicines": 25,
                    "total_hospitals": 10
                }
                """;

        mockServer.expect(requestTo(
                        ML_SERVICE_URL + "/actual-data-summary"
                ))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        responseJson,
                        MediaType.APPLICATION_JSON
                ));

        Map<?, ?> result = mlForecastService.getActualDataSummary();

        assertNotNull(result);
        assertEquals(500, result.get("total_records"));
        assertEquals(25, result.get("total_medicines"));
        assertEquals(10, result.get("total_hospitals"));

        mockServer.verify();
    }

    @Test
    void evaluateModelShouldReturnEvaluationResults() {
        String responseJson = """
                {
                    "mae": 5.2,
                    "rmse": 7.8,
                    "accuracy": 94.5
                }
                """;

        mockServer.expect(requestTo(
                        ML_SERVICE_URL
                                + "/evaluation-from-db"
                                + "?hospital_id=hospital-123"
                                + "&medicine_id=medicine-123"
                ))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(
                        responseJson,
                        MediaType.APPLICATION_JSON
                ));

        Map<?, ?> result = mlForecastService.evaluateModel(
                "hospital-123",
                "medicine-123"
        );

        assertNotNull(result);
        assertEquals(5.2, ((Number) result.get("mae")).doubleValue());
        assertEquals(7.8, ((Number) result.get("rmse")).doubleValue());
        assertEquals(94.5, ((Number) result.get("accuracy")).doubleValue());

        mockServer.verify();
    }
}