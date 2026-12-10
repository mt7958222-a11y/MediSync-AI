package com.medisync.intelligence;

import com.medisync.dto.StockoutPredictionDTO;
import com.medisync.dto.TransferRecommendationDTO;
import com.medisync.entity.Hospital;
import com.medisync.entity.InventoryBatch;
import com.medisync.entity.Medicine;
import com.medisync.enums.RiskLevel;
import com.medisync.repository.*;
import com.medisync.service.StockoutPredictionService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TransferMatchingServiceTest {

    @Mock HospitalRepository hospitals;
    @Mock MedicineRepository medicines;
    @Mock InventoryBatchRepository batches;
    @Mock DemandForecastService demand;
    @Mock SafetyStockService safety;
    @Mock StockoutPredictionService stockout;
    @Mock ExplanationService explain;

    @InjectMocks
    TransferMatchingService service;

    private Hospital destination;
    private Hospital source;
    private Medicine medicine;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(service, "minRemainingShelfDays", 14);
        ReflectionTestUtils.setField(service, "kmPerDay", 300.0);

        destination = Hospital.builder()
                .id("hospital-1")
                .name("Destination Hospital")
                .latitude(25.0)
                .longitude(82.0)
                .active(true)
                .build();

        source = Hospital.builder()
                .id("hospital-2")
                .name("Source Hospital")
                .latitude(25.1)
                .longitude(82.1)
                .active(true)
                .build();

        medicine = Medicine.builder()
                .id("medicine-1")
                .name("Paracetamol")
                .supplierLeadTimeDays(5)
                .safetyStockDays(2)
                .build();
    }

    @Test
    void minRemainingShelfDaysReturnsConfiguredValue() {
        assertEquals(14, service.minRemainingShelfDays());
    }

    @Test
    void transitDaysCalculatesMinimumOneDay() {
        assertEquals(1, service.transitDays(0));
        assertEquals(1, service.transitDays(100));
    }

    @Test
    void transitDaysRoundsUp() {
        assertEquals(2, service.transitDays(301));
        assertEquals(3, service.transitDays(601));
    }

    @Test
    void surplusCalculatesAvailableUnitsAfterRequirements() {
        when(stockout.usableQuantity("hospital-2", "medicine-1"))
                .thenReturn(50);
        when(demand.averageDailyConsumption("hospital-2", "medicine-1"))
                .thenReturn(2.0);
        when(safety.safetyStock(2.0, medicine))
                .thenReturn(5.0);

        int result = service.surplus("hospital-2", medicine);

        assertEquals(35, result);
    }

    @Test
    void surplusCanBeNegative() {
        when(stockout.usableQuantity("hospital-2", "medicine-1"))
                .thenReturn(5);
        when(demand.averageDailyConsumption("hospital-2", "medicine-1"))
                .thenReturn(3.0);
        when(safety.safetyStock(3.0, medicine))
                .thenReturn(5.0);

        assertEquals(-15, service.surplus("hospital-2", medicine));
    }

    @Test
    void recommendReturnsEmptyWhenNoPredictionsExist() {
        when(medicines.findAll()).thenReturn(List.of());
        when(hospitals.findAll()).thenReturn(List.of());
        when(stockout.predictAll(1.0, null)).thenReturn(List.of());

        assertTrue(service.recommend().isEmpty());
    }

    @Test
    void recommendSkipsLowRiskPredictions() {
        StockoutPredictionDTO prediction = new StockoutPredictionDTO(
                "hospital-1", "Destination Hospital",
                "medicine-1", "Paracetamol",
                0, 2.0, 0.0, 5, 2,
                RiskLevel.LOW, "Low risk"
        );

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(destination));
        when(stockout.predictAll(1.0, null)).thenReturn(List.of(prediction));

        assertTrue(service.recommend().isEmpty());
    }

    @Test
    void recommendSkipsPredictionWhenMedicineDoesNotExist() {
        StockoutPredictionDTO prediction = new StockoutPredictionDTO(
                "hospital-1", "Destination Hospital",
                "unknown-medicine", "Unknown",
                0, 2.0, 0.0, 5, 2,
                RiskLevel.HIGH, "High risk"
        );

        when(medicines.findAll()).thenReturn(List.of());
        when(hospitals.findAll()).thenReturn(List.of(destination));
        when(stockout.predictAll(1.0, null)).thenReturn(List.of(prediction));

        assertTrue(service.recommend().isEmpty());
    }

    @Test
    void recommendSkipsInactiveDestinationHospital() {
        Hospital inactive = Hospital.builder()
                .id("hospital-1")
                .name("Inactive Hospital")
                .active(false)
                .build();

        StockoutPredictionDTO prediction = new StockoutPredictionDTO(
                "hospital-1", "Inactive Hospital",
                "medicine-1", "Paracetamol",
                0, 2.0, 0.0, 5, 2,
                RiskLevel.CRITICAL, "Critical risk"
        );

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(inactive));
        when(stockout.predictAll(1.0, null)).thenReturn(List.of(prediction));

        assertTrue(service.recommend().isEmpty());
    }

    @Test
    void recommendSkipsWhenDestinationDoesNotNeedStock() {
        StockoutPredictionDTO prediction = new StockoutPredictionDTO(
                "hospital-1", "Destination Hospital",
                "medicine-1", "Paracetamol",
                100, 2.0, 50.0, 5, 2,
                RiskLevel.HIGH, "High risk"
        );

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(destination));
        when(stockout.predictAll(1.0, null)).thenReturn(List.of(prediction));
        when(demand.averageDailyConsumption("hospital-1", "medicine-1"))
                .thenReturn(2.0);

        assertTrue(service.recommend().isEmpty());
    }

    @Test
    void recommendCreatesTransferFromNearbySurplusHospital() {
        StockoutPredictionDTO prediction = new StockoutPredictionDTO(
                "hospital-1", "Destination Hospital",
                "medicine-1", "Paracetamol",
                0, 2.0, 0.0, 5, 2,
                RiskLevel.CRITICAL, "Critical risk"
        );

        InventoryBatch batch = InventoryBatch.builder()
                .id("batch-1")
                .hospitalId("hospital-2")
                .medicineId("medicine-1")
                .batchNumber("BATCH-001")
                .quantity(20)
                .expiryDate(LocalDate.now().plusDays(100))
                .build();

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(destination, source));
        when(stockout.predictAll(1.0, null)).thenReturn(List.of(prediction));

        when(demand.averageDailyConsumption("hospital-1", "medicine-1"))
                .thenReturn(2.0);
        when(demand.averageDailyConsumption("hospital-2", "medicine-1"))
                .thenReturn(0.0);

        when(stockout.usableQuantity("hospital-2", "medicine-1"))
                .thenReturn(30);
        when(safety.safetyStock(0.0, medicine))
                .thenReturn(0.0);

        when(batches.findByHospitalIdAndMedicineId("hospital-2", "medicine-1"))
                .thenReturn(List.of(batch));

        when(explain.transfer(
                eq("Paracetamol"),
                eq("Source Hospital"),
                eq("Destination Hospital"),
                anyInt(),
                anyDouble(),
                anyInt(),
                anyLong()
        )).thenReturn("Transfer recommended");

        List<TransferRecommendationDTO> result = service.recommend();

        assertFalse(result.isEmpty());
        assertEquals(1, result.size());
        assertEquals("hospital-2", result.get(0).sourceHospitalId());
        assertEquals("hospital-1", result.get(0).destinationHospitalId());
        assertEquals("medicine-1", result.get(0).medicineId());
        assertEquals(14, result.get(0).quantity());
        assertEquals("BATCH-001", result.get(0).batchNumber());
    }
}