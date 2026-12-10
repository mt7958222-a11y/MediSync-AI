package com.medisync.service;

import com.medisync.dto.ProcurementRecommendationDTO;
import com.medisync.entity.Hospital;
import com.medisync.entity.Medicine;
import com.medisync.entity.PurchaseOrder;
import com.medisync.enums.PurchaseOrderStatus;
import com.medisync.intelligence.DemandForecastService;
import com.medisync.intelligence.ExplanationService;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.MedicineRepository;
import com.medisync.repository.PurchaseOrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProcurementServiceTest {

    @Mock
    private HospitalRepository hospitals;

    @Mock
    private MedicineRepository medicines;

    @Mock
    private PurchaseOrderRepository purchaseOrders;

    @Mock
    private DemandForecastService demand;

    @Mock
    private StockoutPredictionService stockout;

    @Mock
    private ExplanationService explain;

    @InjectMocks
    private ProcurementService procurementService;

    private Hospital activeHospital;
    private Medicine medicine;

    @BeforeEach
    void setUp() {
        activeHospital = Hospital.builder()
                .id("hospital-1")
                .name("City Hospital")
                .active(true)
                .build();

        medicine = Medicine.builder()
                .id("medicine-1")
                .name("Paracetamol")
                .targetStockDays(10)
                .build();
    }

    @Test
    void recommendReturnsEmptyWhenNoHospitalsExist() {
        when(hospitals.findAll()).thenReturn(List.of());
        when(medicines.findAll()).thenReturn(List.of(medicine));

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertTrue(result.isEmpty());
        verify(hospitals).findAll();
    }

    @Test
    void recommendSkipsInactiveHospitals() {
        Hospital inactive = Hospital.builder()
                .id("hospital-2")
                .name("Inactive Hospital")
                .active(false)
                .build();

        when(hospitals.findAll()).thenReturn(List.of(inactive));
        when(medicines.findAll()).thenReturn(List.of(medicine));

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertTrue(result.isEmpty());
        verifyNoInteractions(demand, stockout, purchaseOrders, explain);
    }

    @Test
    void recommendFiltersHospitalsByProvidedIds() {
        Hospital anotherHospital = Hospital.builder()
                .id("hospital-2")
                .name("Another Hospital")
                .active(true)
                .build();

        when(hospitals.findAll())
                .thenReturn(List.of(activeHospital, anotherHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(1.0);
        when(stockout.usableQuantity(
                "hospital-1", "medicine-1")).thenReturn(0);
        when(purchaseOrders.findByHospitalIdAndMedicineIdAndStatus(
                "hospital-1", "medicine-1", PurchaseOrderStatus.APPROVED))
                .thenReturn(List.of());
        when(explain.procurement("Paracetamol", 10, 0, 10))
                .thenReturn("Restock required");

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(List.of("hospital-1"));

        assertEquals(1, result.size());
        assertEquals("hospital-1", result.get(0).hospitalId());

        verify(demand).averageDailyConsumption(
                "hospital-1", "medicine-1");
        verify(demand, never()).averageDailyConsumption(
                "hospital-2", "medicine-1");
    }

    @Test
    void recommendSkipsMedicineWhenAverageConsumptionIsZero() {
        when(hospitals.findAll()).thenReturn(List.of(activeHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(0.0);

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertTrue(result.isEmpty());
        verifyNoInteractions(stockout, purchaseOrders, explain);
    }

    @Test
    void recommendSkipsMedicineWhenAverageConsumptionIsNegative() {
        when(hospitals.findAll()).thenReturn(List.of(activeHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));
        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(-2.0);

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertTrue(result.isEmpty());
        verifyNoInteractions(stockout, purchaseOrders, explain);
    }

    @Test
    void recommendCalculatesTargetAndDeductsUsableAndIncomingStock() {
        when(hospitals.findAll()).thenReturn(List.of(activeHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(2.5);
        when(stockout.usableQuantity(
                "hospital-1", "medicine-1")).thenReturn(8);

        PurchaseOrder approvedOrder = PurchaseOrder.builder()
                .quantity(5)
                .status(PurchaseOrderStatus.APPROVED)
                .build();

        when(purchaseOrders.findByHospitalIdAndMedicineIdAndStatus(
                "hospital-1", "medicine-1", PurchaseOrderStatus.APPROVED))
                .thenReturn(List.of(approvedOrder));

        when(explain.procurement("Paracetamol", 25, 8, 12))
                .thenReturn("Additional stock required");

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertEquals(1, result.size());

        ProcurementRecommendationDTO recommendation = result.get(0);

        assertEquals("hospital-1", recommendation.hospitalId());
        assertEquals("City Hospital", recommendation.hospitalName());
        assertEquals("medicine-1", recommendation.medicineId());
        assertEquals("Paracetamol", recommendation.medicineName());
        assertEquals(25, recommendation.targetStock());
        assertEquals(8, recommendation.usableStock());
        assertEquals(12, recommendation.recommendedQuantity());
        assertEquals("Additional stock required", recommendation.reason());
    }

    @Test
void recommendReturnsEmptyWhenExistingStockAndIncomingStockMeetTarget() {
    when(hospitals.findAll()).thenReturn(List.of(activeHospital));
    when(medicines.findAll()).thenReturn(List.of(medicine));

    when(demand.averageDailyConsumption(
            "hospital-1", "medicine-1")).thenReturn(2.0);

    when(stockout.usableQuantity(
            "hospital-1", "medicine-1")).thenReturn(20);

    when(purchaseOrders.findByHospitalIdAndMedicineIdAndStatus(
            "hospital-1", "medicine-1", PurchaseOrderStatus.APPROVED))
            .thenReturn(List.of());

    List<ProcurementRecommendationDTO> result =
            procurementService.recommend(null);

    assertTrue(result.isEmpty());
    verify(explain, never()).procurement(
            anyString(), anyInt(), anyInt(), anyInt());
}

    @Test
    void recommendReturnsEmptyWhenIncomingStockExceedsRequirement() {
        when(hospitals.findAll()).thenReturn(List.of(activeHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(1.0);
        when(stockout.usableQuantity(
                "hospital-1", "medicine-1")).thenReturn(0);

        PurchaseOrder approvedOrder = PurchaseOrder.builder()
                .quantity(20)
                .status(PurchaseOrderStatus.APPROVED)
                .build();

        when(purchaseOrders.findByHospitalIdAndMedicineIdAndStatus(
                "hospital-1", "medicine-1", PurchaseOrderStatus.APPROVED))
                .thenReturn(List.of(approvedOrder));

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertTrue(result.isEmpty());
    }

    @Test
    void recommendSortsResultsByRecommendedQuantityDescending() {
        Medicine medicine2 = Medicine.builder()
                .id("medicine-2")
                .name("Amoxicillin")
                .targetStockDays(10)
                .build();

        when(hospitals.findAll()).thenReturn(List.of(activeHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine, medicine2));

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(1.0);
        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-2")).thenReturn(3.0);

        when(stockout.usableQuantity(
                "hospital-1", "medicine-1")).thenReturn(0);
        when(stockout.usableQuantity(
                "hospital-1", "medicine-2")).thenReturn(0);

        when(purchaseOrders.findByHospitalIdAndMedicineIdAndStatus(
                anyString(), anyString(), eq(PurchaseOrderStatus.APPROVED)))
                .thenReturn(List.of());

        when(explain.procurement("Paracetamol", 10, 0, 10))
                .thenReturn("Paracetamol restock");
        when(explain.procurement("Amoxicillin", 30, 0, 30))
                .thenReturn("Amoxicillin restock");

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertEquals(2, result.size());
        assertEquals("medicine-2", result.get(0).medicineId());
        assertEquals(30, result.get(0).recommendedQuantity());
        assertEquals("medicine-1", result.get(1).medicineId());
        assertEquals(10, result.get(1).recommendedQuantity());
    }

    @Test
    void recommendHandlesMultipleApprovedPurchaseOrders() {
        when(hospitals.findAll()).thenReturn(List.of(activeHospital));
        when(medicines.findAll()).thenReturn(List.of(medicine));

        when(demand.averageDailyConsumption(
                "hospital-1", "medicine-1")).thenReturn(3.0);
        when(stockout.usableQuantity(
                "hospital-1", "medicine-1")).thenReturn(5);

        PurchaseOrder order1 = PurchaseOrder.builder()
                .quantity(7)
                .status(PurchaseOrderStatus.APPROVED)
                .build();

        PurchaseOrder order2 = PurchaseOrder.builder()
                .quantity(8)
                .status(PurchaseOrderStatus.APPROVED)
                .build();

        when(purchaseOrders.findByHospitalIdAndMedicineIdAndStatus(
                "hospital-1", "medicine-1", PurchaseOrderStatus.APPROVED))
                .thenReturn(List.of(order1, order2));

        when(explain.procurement("Paracetamol", 30, 5, 10))
                .thenReturn("Restock required");

        List<ProcurementRecommendationDTO> result =
                procurementService.recommend(null);

        assertEquals(1, result.size());
        assertEquals(10, result.get(0).recommendedQuantity());
    }
}