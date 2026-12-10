package com.medisync.service;
import static org.mockito.Mockito.lenient;
import com.medisync.dto.ExpiryAlertDTO;
import com.medisync.entity.Hospital;
import com.medisync.entity.InventoryBatch;
import com.medisync.entity.Medicine;
import com.medisync.enums.BatchStatus;
import com.medisync.intelligence.DemandForecastService;
import com.medisync.intelligence.ExplanationService;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.InventoryBatchRepository;
import com.medisync.repository.MedicineRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExpiryAnalysisServiceTest {

    @Mock
    private HospitalRepository hospitals;

    @Mock
    private MedicineRepository medicines;

    @Mock
    private InventoryBatchRepository batches;

    @Mock
    private DemandForecastService demand;

    @Mock
    private ExplanationService explain;

    @InjectMocks
    private ExpiryAnalysisService expiryAnalysisService;

    private Hospital hospital;
    private Medicine medicine;

    private static final String HOSPITAL_ID = "hospital-123";
    private static final String MEDICINE_ID = "medicine-123";

    @BeforeEach
    void setUp() {
        hospital = Hospital.builder()
                .id(HOSPITAL_ID)
                .name("City Hospital")
                .active(true)
                .build();

        medicine = Medicine.builder()
                .id(MEDICINE_ID)
                .name("Paracetamol")
                .build();

        when(hospitals.findAll()).thenReturn(List.of(hospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));
        lenient().when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of());
    }

    private InventoryBatch createBatch(
            String id,
            String batchNumber,
            int quantity,
            LocalDate expiryDate,
            BatchStatus status
    ) {
        return InventoryBatch.builder()
                .id(id)
                .hospitalId(HOSPITAL_ID)
                .medicineId(MEDICINE_ID)
                .batchNumber(batchNumber)
                .quantity(quantity)
                .expiryDate(expiryDate)
                .status(status)
                .build();
    }

    @Test
    void alertsShouldReturnEmptyListWhenNoBatchesExist() {
        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertNotNull(result);
        assertTrue(result.isEmpty());
    }

    @Test
    void alertsShouldFlagAlreadyExpiredBatch() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().minusDays(5),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(explain.expired("Paracetamol", "B001"))
                .thenReturn("Batch has expired");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(1, result.size());
        assertTrue(result.get(0).expired());
        assertEquals("B001", result.get(0).batchNumber());
        assertEquals(100, result.get(0).quantity());
        assertEquals(-5, result.get(0).daysToExpiry());

        verify(explain).expired("Paracetamol", "B001");
    }

    @Test
    void alertsShouldFlagBatchWhenDemandExceedsExpiryTime() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().plusDays(5),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(10.0);

        when(explain.expiry(eq("Paracetamol"), eq("B001"),
                eq(5L), anyDouble()))
                .thenReturn("Insufficient time to consume stock");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(1, result.size());
        assertFalse(result.get(0).expired());
        assertEquals(10.0, result.get(0).daysToConsume());
    }

    @Test
    void alertsShouldNotFlagBatchWhenStockCanBeConsumedBeforeExpiry() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                20,
                LocalDate.now().plusDays(30),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(10.0);

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertTrue(result.isEmpty());
        verify(explain, never()).expiry(
                anyString(), anyString(), anyLong(), any()
        );
    }

    @Test
    void alertsShouldFlagBatchWithin60DaysWhenThereIsNoDemand() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().plusDays(30),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(0.0);

        when(explain.expiry("Paracetamol", "B001", 30, null))
                .thenReturn("No demand recorded");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(1, result.size());
        assertNull(result.get(0).daysToConsume());
        assertFalse(result.get(0).expired());
    }

    @Test
    void alertsShouldNotFlagBatchBeyond60DaysWhenThereIsNoDemand() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().plusDays(90),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(0.0);

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertTrue(result.isEmpty());
    }

    @Test
    void alertsShouldIgnoreInactiveHospitals() {
        hospital.setActive(false);

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertTrue(result.isEmpty());

        verify(batches, never()).findByHospitalId(anyString());
    }

    @Test
    void alertsShouldFilterHospitalsUsingProvidedIds() {
        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(Set.of("another-hospital"));

        assertTrue(result.isEmpty());

        verify(batches, never()).findByHospitalId(HOSPITAL_ID);
    }

    @Test
    void alertsShouldIgnoreUnavailableBatches() {
        InventoryBatch recalled = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().minusDays(5),
                BatchStatus.RECALLED
        );

        InventoryBatch damaged = createBatch(
                "batch-2",
                "B002",
                100,
                LocalDate.now().minusDays(5),
                BatchStatus.DAMAGED
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(recalled, damaged));

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertTrue(result.isEmpty());
    }

    @Test
    void alertsShouldIgnoreZeroAndNegativeQuantityBatches() {
        InventoryBatch zero = createBatch(
                "batch-1", "B001", 0,
                LocalDate.now().minusDays(5),
                BatchStatus.AVAILABLE
        );

        InventoryBatch negative = createBatch(
                "batch-2", "B002", -10,
                LocalDate.now().minusDays(5),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(zero, negative));

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertTrue(result.isEmpty());
    }

    @Test
    void alertsShouldIgnoreBatchesWithUnknownMedicine() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().minusDays(5),
                BatchStatus.AVAILABLE
        );

        when(medicines.findAll()).thenReturn(List.of());

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertTrue(result.isEmpty());

        verify(demand, never())
                .averageDailyConsumption(anyString(), anyString());
    }

    @Test
    void alertsShouldSortResultsByDaysToExpiryAscending() {
        InventoryBatch later = createBatch(
                "batch-2",
                "B002",
                100,
                LocalDate.now().plusDays(20),
                BatchStatus.AVAILABLE
        );

        InventoryBatch earlier = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().minusDays(5),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(later, earlier));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(0.0);

        when(explain.expired("Paracetamol", "B001"))
                .thenReturn("Expired");

        when(explain.expiry("Paracetamol", "B002", 20, null))
                .thenReturn("No demand");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(2, result.size());
        assertEquals("B001", result.get(0).batchNumber());
        assertEquals("B002", result.get(1).batchNumber());
    }

    @Test
    void alertsShouldUseCumulativeQuantityForFefoCalculation() {
        InventoryBatch first = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().plusDays(5),
                BatchStatus.AVAILABLE
        );

        InventoryBatch second = createBatch(
                "batch-2",
                "B002",
                100,
                LocalDate.now().plusDays(15),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(second, first));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(10.0);

        when(explain.expiry(
                eq("Paracetamol"),
                eq("B001"),
                eq(5L),
                anyDouble()
        )).thenReturn("First batch warning");

        when(explain.expiry(
                eq("Paracetamol"),
                eq("B002"),
                eq(15L),
                anyDouble()
        )).thenReturn("Second batch warning");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(2, result.size());

        assertEquals(10.0, result.get(0).daysToConsume());
        assertEquals(20.0, result.get(1).daysToConsume());
    }

    @Test
    void alertsShouldRoundDaysToConsumeToOneDecimalPlace() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                10,
                LocalDate.now().plusDays(2),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(demand.averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID))
                .thenReturn(3.0);

        when(explain.expiry(
                eq("Paracetamol"),
                eq("B001"),
                eq(2L),
                anyDouble()
        )).thenReturn("Warning");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(1, result.size());
        assertEquals(3.3, result.get(0).daysToConsume());
    }

    @Test
    void alertsShouldIncludeExpiredBatchEvenWhenDemandIsZero() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                50,
                LocalDate.now().minusDays(10),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(explain.expired("Paracetamol", "B001"))
                .thenReturn("Expired batch");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        assertEquals(1, result.size());
        assertTrue(result.get(0).expired());

        verify(demand, times(1))
                .averageDailyConsumption(HOSPITAL_ID, MEDICINE_ID);
    }

    @Test
    void alertsShouldIncludeHospitalAndMedicineDetails() {
        InventoryBatch batch = createBatch(
                "batch-1",
                "B001",
                100,
                LocalDate.now().minusDays(2),
                BatchStatus.AVAILABLE
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(List.of(batch));

        when(explain.expired("Paracetamol", "B001"))
                .thenReturn("Expired");

        List<ExpiryAlertDTO> result =
                expiryAnalysisService.alerts(null);

        ExpiryAlertDTO alert = result.get(0);

        assertEquals(HOSPITAL_ID, alert.hospitalId());
        assertEquals("City Hospital", alert.hospitalName());
        assertEquals(MEDICINE_ID, alert.medicineId());
        assertEquals("Paracetamol", alert.medicineName());
        assertEquals("batch-1", alert.batchId());
    }
}