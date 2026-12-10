package com.medisync.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.medisync.entity.InventoryBatch;
import com.medisync.entity.Medicine;
import com.medisync.enums.BatchStatus;
import com.medisync.repository.InventoryBatchRepository;
import com.medisync.repository.MedicineRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withBadRequest;

@ExtendWith(MockitoExtension.class)
class GeminiAiServiceTest {

    @Mock
    private InventoryBatchRepository inventoryRepository;

    @Mock
    private MedicineRepository medicineRepository;

    @Mock
    private MlForecastService mlForecastService;

    private GeminiAiService service;

    private Medicine medicine;

    private RestClient.Builder builder;

    private MockRestServiceServer server;

    @BeforeEach
    void setUp() {
        builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();

        service = new GeminiAiService(
                inventoryRepository,
                medicineRepository,
                builder,
                new ObjectMapper(),
                mlForecastService
        );

        ReflectionTestUtils.setField(service, "apiKey", "test-key");
        ReflectionTestUtils.setField(service, "model", "gemini-2.5-flash");

        medicine = Medicine.builder()
                .id("medicine-1")
                .name("Paracetamol")
                .genericName("Acetaminophen")
                .supplierLeadTimeDays(7)
                .safetyStockDays(5)
                .targetStockDays(30)
                .build();
    }

    @Test
    void generateInsightsReturnsErrorWhenApiKeyIsBlank() {
        ReflectionTestUtils.setField(service, "apiKey", " ");

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
        assertEquals(
                "Gemini API key is not configured.",
                result.get("message")
        );

        verifyNoInteractions(medicineRepository);
    }

    @Test
    void generateInsightsReturnsErrorWhenApiKeyIsNull() {
        ReflectionTestUtils.setField(service, "apiKey", null);

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
    }

    @Test
    void generateInsightsReturnsErrorWhenMedicineDoesNotExist() {
        when(medicineRepository.findById("medicine-1"))
                .thenReturn(Optional.empty());

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
        assertEquals("Medicine not found.", result.get("message"));

        verifyNoInteractions(inventoryRepository);
    }

    @Test
    void generateInsightsReturnsSuccessfulGeminiResponse() {
        when(medicineRepository.findById("medicine-1"))
                .thenReturn(Optional.of(medicine));

        when(inventoryRepository.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        doReturn(Map.of("status", "SUCCESS", "predictedDemand", 25))
        .when(mlForecastService)
        .forecastFromDatabase("hospital-1", "medicine-1", 7);

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withSuccess(
                """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          {
                            "text": "Inventory analysis completed successfully."
                          }
                        ]
                      }
                    }
                  ]
                }
                """,
                MediaType.APPLICATION_JSON
        ));

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("SUCCESS", result.get("status"));
        assertEquals("Google Gemini", result.get("provider"));
        assertEquals("gemini-2.5-flash", result.get("model"));
        assertEquals(
                "Inventory analysis completed successfully.",
                result.get("insights")
        );

        assertNotNull(result.get("inventoryData"));
        assertNotNull(result.get("forecastData"));

        server.verify();
    }

    @Test
    void generateInsightsCalculatesInventoryCorrectly() {
        when(medicineRepository.findById("medicine-1"))
                .thenReturn(Optional.of(medicine));

        LocalDate today = LocalDate.now();

        List<InventoryBatch> batches = List.of(
                InventoryBatch.builder()
                        .quantity(10)
                        .expiryDate(today.minusDays(1))
                        .status(BatchStatus.AVAILABLE)
                        .build(),

                InventoryBatch.builder()
                        .quantity(20)
                        .expiryDate(today.plusDays(10))
                        .status(BatchStatus.AVAILABLE)
                        .build(),

                InventoryBatch.builder()
                        .quantity(30)
                        .expiryDate(today.plusDays(60))
                        .status(BatchStatus.AVAILABLE)
                        .build(),

                InventoryBatch.builder()
                        .quantity(40)
                        .expiryDate(today.plusDays(5))
                        .status(BatchStatus.DAMAGED)
                        .build(),

                InventoryBatch.builder()
                        .quantity(50)
                        .expiryDate(today.plusDays(5))
                        .status(null)
                        .build(),

                InventoryBatch.builder()
                        .quantity(60)
                        .expiryDate(null)
                        .status(BatchStatus.AVAILABLE)
                        .build()
        );

        when(inventoryRepository.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(batches);

        doReturn(Map.of("status", "SUCCESS"))
        .when(mlForecastService)
        .forecastFromDatabase("hospital-1", "medicine-1", 7);

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withSuccess(
                """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          {"text": "Analysis completed"}
                        ]
                      }
                    }
                  ]
                }
                """,
                MediaType.APPLICATION_JSON
        ));

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("SUCCESS", result.get("status"));

        @SuppressWarnings("unchecked")
        Map<String, Object> inventory =
                (Map<String, Object>) result.get("inventoryData");

        assertEquals(50, inventory.get("availableStock"));
        assertEquals(10, inventory.get("expiredStock"));
        assertEquals(20, inventory.get("expiringWithin30Days"));

        assertEquals("Paracetamol", inventory.get("medicine"));
        assertEquals("Acetaminophen", inventory.get("genericName"));

        server.verify();
    }

    @Test
    void generateInsightsHandlesForecastException() {
        when(medicineRepository.findById("medicine-1"))
                .thenReturn(Optional.of(medicine));

        when(inventoryRepository.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        when(mlForecastService.forecastFromDatabase(
                "hospital-1", "medicine-1", 7))
                .thenThrow(new RuntimeException("Forecast unavailable"));

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withSuccess(
                """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          {"text": "Forecast fallback analysis"}
                        ]
                      }
                    }
                  ]
                }
                """,
                MediaType.APPLICATION_JSON
        ));

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("SUCCESS", result.get("status"));

        @SuppressWarnings("unchecked")
        Map<String, Object> forecast =
                (Map<String, Object>) result.get("forecastData");

        assertEquals("ERROR", forecast.get("status"));
        assertEquals(
                "Random Forest forecast service is unavailable.",
                forecast.get("message")
        );

        server.verify();
    }

    @Test
    void generateInsightsHandlesEmptyGeminiResponse() {
        prepareSuccessfulInventory();

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withSuccess("", MediaType.APPLICATION_JSON));

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
        assertEquals(
                "Gemini returned an empty response.",
                result.get("message")
        );

        server.verify();
    }

    @Test
    void generateInsightsHandlesMissingGeminiText() {
        prepareSuccessfulInventory();

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withSuccess(
                """
                {
                  "candidates": []
                }
                """,
                MediaType.APPLICATION_JSON
        ));

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
        assertEquals(
                "Gemini returned an empty response.",
                result.get("message")
        );

        server.verify();
    }

    @Test
    void generateInsightsHandlesInvalidJsonResponse() {
        prepareSuccessfulInventory();

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withSuccess(
                "invalid-json",
                MediaType.APPLICATION_JSON
        ));

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
        assertEquals(
                "Unable to generate Gemini AI insights.",
                result.get("message")
        );

        server.verify();
    }

    @Test
    void generateInsightsHandlesHttpBadRequest() {
        prepareSuccessfulInventory();

        server.expect(requestTo(
                org.hamcrest.Matchers.containsString(
                        "gemini-2.5-flash:generateContent"
                )
        )).andRespond(withBadRequest());

        Map<String, Object> result =
                service.generateInsights("hospital-1", "medicine-1");

        assertEquals("ERROR", result.get("status"));
        assertEquals(
                "Gemini API request failed with HTTP 400",
                result.get("message")
        );

        server.verify();
    }

    private void prepareSuccessfulInventory() {
        when(medicineRepository.findById("medicine-1"))
                .thenReturn(Optional.of(medicine));

        when(inventoryRepository.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

       doReturn(Map.of("status", "SUCCESS"))
        .when(mlForecastService)
        .forecastFromDatabase("hospital-1", "medicine-1", 7);
    }
}