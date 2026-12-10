package com.medisync.service;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import com.medisync.dto.StockoutPredictionDTO;
import com.medisync.entity.Hospital;
import com.medisync.entity.Medicine;
import com.medisync.enums.RiskLevel;
import com.medisync.intelligence.DemandForecastService;
import com.medisync.intelligence.ScenarioSimulationService;
import com.medisync.intelligence.RiskScoreService;
import com.medisync.intelligence.ExplanationService;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.MedicineRepository;
import com.medisync.repository.InventoryBatchRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class StockoutPredictionServiceTest {
    @Mock
    private HospitalRepository hospitals;

    @Mock
    private MedicineRepository medicines;

    @Mock
    private InventoryBatchRepository batches;

    @Mock
    private DemandForecastService demand;

    @Mock
    private ScenarioSimulationService scenario;

    @Mock
    private RiskScoreService risk;

    @Mock
    private ExplanationService explain;

    @InjectMocks
    private StockoutPredictionService service;

    private Hospital hospital;
    private Medicine medicine;

    @BeforeEach
    void setUp() {
        hospital = mock(Hospital.class);
        medicine = mock(Medicine.class);

        when(hospital.getId()).thenReturn("hospital-1");
        when(hospital.getName()).thenReturn("City Hospital");
        when(hospital.isActive()).thenReturn(true);

        when(medicine.getId()).thenReturn("medicine-1");
        when(medicine.getName()).thenReturn("Paracetamol");
        when(medicine.getSupplierLeadTimeDays()).thenReturn(7);
        when(medicine.getSafetyStockDays()).thenReturn(5);
    }

    @Test
    void predictReturnsEmptyWhenStockAndDemandAreZero() {

        when(batches.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1"))
                .thenReturn(0.0);

        when(scenario.apply(0.0, 1.0)).thenReturn(0.0);

        Optional<StockoutPredictionDTO> result =
                service.predict(hospital, medicine, 1.0);

        assertTrue(result.isEmpty());

        verify(risk, never()).classify(
                anyDouble(), anyInt(), anyInt());

        verify(explain, never()).stockout(
                anyString(), anyInt(), anyDouble(),
                anyDouble(), anyInt(), anyInt(), any());
    }

    @Test
    void predictReturnsPredictionWhenDemandIsPositive() {

        when(batches.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1"))
                .thenReturn(5.0);

        when(scenario.apply(5.0, 1.0)).thenReturn(5.0);

        when(risk.classify(0.0, 7, 5))
                .thenReturn(RiskLevel.HIGH);

        when(explain.stockout(
                eq("Paracetamol"),
                eq(0),
                eq(5.0),
                eq(0.0),
                eq(7),
                eq(5),
                eq(RiskLevel.HIGH)))
                .thenReturn("Critical stockout risk");

        Optional<StockoutPredictionDTO> result =
                service.predict(hospital, medicine, 1.0);

        assertTrue(result.isPresent());

        StockoutPredictionDTO prediction = result.get();

        assertEquals("hospital-1", prediction.hospitalId());
        assertEquals("City Hospital", prediction.hospitalName());
        assertEquals("medicine-1", prediction.medicineId());
        assertEquals("Paracetamol", prediction.medicineName());
        assertEquals(0, prediction.usableQuantity());
        assertEquals(RiskLevel.HIGH, prediction.riskLevel());
        assertEquals("Critical stockout risk", prediction.reason());

        verify(risk).classify(0.0, 7, 5);
        verify(explain).stockout(
                "Paracetamol", 0, 5.0, 0.0,
                7, 5, RiskLevel.HIGH);
    }

    @Test
    void predictAppliesDemandMultiplier() {

        when(batches.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1"))
                .thenReturn(10.0);

        when(scenario.apply(10.0, 2.0)).thenReturn(20.0);

        when(risk.classify(0.0, 7, 5))
                .thenReturn(RiskLevel.HIGH);

        when(explain.stockout(
                anyString(), anyInt(), anyDouble(),
                anyDouble(), anyInt(), anyInt(), any()))
                .thenReturn("High risk");

        Optional<StockoutPredictionDTO> result =
                service.predict(hospital, medicine, 2.0);

        assertTrue(result.isPresent());

        verify(scenario).apply(10.0, 2.0);
    }

    @Test
    void predictAllReturnsEmptyWhenNoHospitalsExist() {

        when(medicines.findAll()).thenReturn(List.of());
        when(hospitals.findAll()).thenReturn(List.of());

        List<StockoutPredictionDTO> result =
                service.predictAll(1.0, null);

        assertTrue(result.isEmpty());
    }

    @Test
    void predictAllSkipsInactiveHospitals() {

        Hospital inactiveHospital = mock(Hospital.class);

        when(inactiveHospital.isActive()).thenReturn(false);

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(inactiveHospital));

        List<StockoutPredictionDTO> result =
                service.predictAll(1.0, null);

        assertTrue(result.isEmpty());

        verifyNoInteractions(demand);
        verifyNoInteractions(batches);
    }

    @Test
    void predictAllSkipsHospitalsNotInFilter() {

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(hospital));

        List<StockoutPredictionDTO> result =
                service.predictAll(
                        1.0,
                        List.of("another-hospital"));

        assertTrue(result.isEmpty());

        verifyNoInteractions(demand);
    }

    @Test
    void predictAllIncludesActiveMatchingHospital() {

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(hospital));

        when(batches.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1"))
                .thenReturn(5.0);

        when(scenario.apply(5.0, 1.0)).thenReturn(5.0);

        when(risk.classify(0.0, 7, 5))
                .thenReturn(RiskLevel.HIGH);

        when(explain.stockout(
                anyString(), anyInt(), anyDouble(),
                anyDouble(), anyInt(), anyInt(), any()))
                .thenReturn("High risk");

        List<StockoutPredictionDTO> result =
                service.predictAll(
                        1.0,
                        List.of("hospital-1"));

        assertEquals(1, result.size());
        assertEquals("hospital-1", result.get(0).hospitalId());
    }

    @Test
    void usableQuantityReturnsZeroWhenNoBatchesExist() {

        when(batches.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        int result = service.usableQuantity(
                "hospital-1", "medicine-1");

        assertEquals(0, result);
    }

    @Test
    void predictAllWorksWithNullHospitalFilter() {

        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(hospitals.findAll()).thenReturn(List.of(hospital));

        when(batches.findByHospitalIdAndMedicineId(
                "hospital-1", "medicine-1"))
                .thenReturn(List.of());

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1"))
                .thenReturn(0.0);

        when(scenario.apply(0.0, 1.0)).thenReturn(0.0);

        List<StockoutPredictionDTO> result =
                service.predictAll(1.0, null);

        assertTrue(result.isEmpty());

        verify(hospitals).findAll();
        verify(medicines).findAll();
    }
}