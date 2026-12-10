package com.medisync.controller;

import com.medisync.dto.*;
import com.medisync.entity.*;
import com.medisync.enums.UserRole;
import com.medisync.enums.ProposalStatus;
import com.medisync.repository.StockMovementRepository;
import com.medisync.security.AuthUser;
import com.medisync.service.*;
import com.medisync.intelligence.*;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ControllerUnitTest {

    @Test
    void healthReturnsUpStatus() {
        Map<String, String> result = new HealthController().health();
        assertEquals("UP", result.get("status"));
        assertEquals("medisync-ai", result.get("service"));
    }

    @Test
    void authLoginDelegatesToService() {
        AuthService service = mock(AuthService.class);
        LoginRequest request = mock(LoginRequest.class);
        LoginResponse response = mock(LoginResponse.class);
        when(service.login(request)).thenReturn(response);
        assertSame(response, new AuthController(service).login(request));
        verify(service).login(request);
    }

    @Test
    void authRegisterReturnsCreatedUserSummary() {
        AuthService service = mock(AuthService.class);
        RegisterRequest request = mock(RegisterRequest.class);
        User user = mock(User.class);
        when(service.register(request)).thenReturn(user);
        when(user.getId()).thenReturn("u1");
        when(user.getName()).thenReturn("Admin");
        when(user.getEmail()).thenReturn("admin@example.com");
        when(user.getRole()).thenReturn(UserRole.ADMIN);
        Map<String, Object> result = new AuthController(service).register(request);
        assertEquals("u1", result.get("id"));
        assertEquals("Admin", result.get("name"));
        assertEquals("admin@example.com", result.get("email"));
        assertEquals(UserRole.ADMIN, result.get("role"));
    }

    @Test
    void hospitalControllerDelegatesListAndCreate() {
        HospitalService service = mock(HospitalService.class);
        Hospital hospital = mock(Hospital.class);
        when(service.listVisible()).thenReturn(List.of(hospital));
        when(service.create(hospital)).thenReturn(hospital);
        HospitalController controller = new HospitalController(service);
        assertEquals(1, controller.list().size());
        assertSame(hospital, controller.create(hospital));
    }

    @Test
    void medicineControllerDelegatesListAndCreate() {
        MedicineService service = mock(MedicineService.class);
        Medicine medicine = mock(Medicine.class);
        when(service.list()).thenReturn(List.of(medicine));
        when(service.create(medicine)).thenReturn(medicine);
        MedicineController controller = new MedicineController(service);
        assertEquals(1, controller.list().size());
        assertSame(medicine, controller.create(medicine));
    }

    @Test
    void inventoryControllerDelegatesUpsertAndGet() {
        InventoryService service = mock(InventoryService.class);
        InventoryUpdateRequest request = mock(InventoryUpdateRequest.class);
        InventoryBatch batch = mock(InventoryBatch.class);
        when(service.upsertBatch(request)).thenReturn(batch);
        when(service.getInventory("h1")).thenReturn(List.of(batch));
        InventoryController controller = new InventoryController(service);
        assertSame(batch, controller.upsert(request));
        assertEquals(1, controller.inventory("h1").size());
    }

    @Test
    void mlForecastUsesScopedHospitalForForecastAndEvaluation() {
        MlForecastService ml = mock(MlForecastService.class);
        AccessService access = mock(AccessService.class);
        when(access.scope("h1")).thenReturn(Set.of("h1"));
        Map<String, Object> expected = Map.of("status", "ok");
        doReturn(expected).when(ml).forecastFromDatabase("h1", "m1", 7);
        doReturn(expected).when(ml).evaluateModel("h1", "m1");
        MlForecastController controller = new MlForecastController(ml, access);
        assertEquals(expected, controller.forecast("m1", "h1", 7));
        assertEquals(expected, controller.evaluateModel("m1", "h1"));
    }

    @Test
    void mlForecastRejectsInvalidDaysAndNonSingleHospitalScope() {
        MlForecastService ml = mock(MlForecastService.class);
        AccessService access = mock(AccessService.class);
        MlForecastController controller = new MlForecastController(ml, access);
        assertThrows(IllegalArgumentException.class,
                () -> controller.forecast("m1", "h1", 0));
        when(access.scope("h1")).thenReturn(Set.of("h1", "h2"));
        assertThrows(IllegalArgumentException.class,
                () -> controller.forecast("m1", "h1", 7));
        assertThrows(IllegalArgumentException.class,
                () -> controller.evaluateModel("m1", "h1"));
    }

    @Test
    void mlActualSummaryFiltersRecordsByAllowedHospital() {
        MlForecastService ml = mock(MlForecastService.class);
        AccessService access = mock(AccessService.class);
        when(access.scope(null)).thenReturn(Set.of("h1"));
        Map<String, Object> allowed = Map.of("hospitalId", "h1", "value", 1);
        Map<String, Object> denied = Map.of("hospitalId", "h2", "value", 2);
        doReturn(Map.of("records", List.of(allowed, denied, "bad")))
                .when(ml).getActualDataSummary();
        Map<?, ?> result = new MlForecastController(ml, access).actualDataSummary();
        assertEquals("SUCCESS", result.get("status"));
        assertEquals(1, result.get("dailyRecords"));
        assertEquals(List.of(allowed), result.get("records"));
    }

    @Test
    void mlActualSummaryRejectsMalformedResponse() {
        MlForecastService ml = mock(MlForecastService.class);
        AccessService access = mock(AccessService.class);
        when(access.scope(null)).thenReturn(null);
        doReturn(Map.of("unexpected", List.of()))
                .when(ml).getActualDataSummary();
        assertThrows(IllegalStateException.class,
                () -> new MlForecastController(ml, access).actualDataSummary());
    }

    @Test
    void predictionControllerDelegatesWithAccessScope() {
        StockoutPredictionService stockout = mock(StockoutPredictionService.class);
        ExpiryAnalysisService expiry = mock(ExpiryAnalysisService.class);
        AccessService access = mock(AccessService.class);
        when(access.scope("h1")).thenReturn(Set.of("h1"));
        when(stockout.predictAll(1.5, Set.of("h1"))).thenReturn(List.of());
        when(expiry.alerts(Set.of("h1"))).thenReturn(List.of());
        PredictionController controller = new PredictionController(stockout, expiry, access);
        assertTrue(controller.stockout("h1", 1.5).isEmpty());
        assertTrue(controller.expiry("h1").isEmpty());
    }

    @Test
    void procurementControllerDelegatesRecommendation() {
        ProcurementService service = mock(ProcurementService.class);
        AccessService access = mock(AccessService.class);
        when(access.scope("h1")).thenReturn(Set.of("h1"));
        when(service.recommend(Set.of("h1"))).thenReturn(List.of());
        assertTrue(new ProcurementController(service, access)
                .recommendations("h1").isEmpty());
    }

    @Test
    void redistributionControllerDelegatesAllOperations() {
        RedistributionService service = mock(RedistributionService.class);
        TransferRecommendationDTO recommendation = mock(TransferRecommendationDTO.class);
        TransferProposal proposal = mock(TransferProposal.class);
        CreateProposalRequest createRequest = mock(CreateProposalRequest.class);
        ProposalDecisionRequest decision = mock(ProposalDecisionRequest.class);
        when(service.recommendations()).thenReturn(List.of(recommendation));
        when(service.listProposals()).thenReturn(List.of(proposal));
        when(service.createProposal(createRequest)).thenReturn(proposal);
        when(decision.status()).thenReturn(ProposalStatus.APPROVED);
        when(service.decide("p1", ProposalStatus.APPROVED)).thenReturn(proposal);
        RedistributionController controller = new RedistributionController(service);
        assertEquals(1, controller.recommendations().size());
        assertEquals(1, controller.proposals().size());
        assertSame(proposal, controller.create(createRequest));
        assertSame(proposal, controller.decide("p1", decision));
    }

    @Test
    void purchaseOrderControllerDelegatesCrudActions() {
        PurchaseOrderService service = mock(PurchaseOrderService.class);
        CreatePurchaseOrderRequest create = mock(CreatePurchaseOrderRequest.class);
        ReceivePurchaseOrderRequest receive = mock(ReceivePurchaseOrderRequest.class);
        PurchaseOrder order = mock(PurchaseOrder.class);
        when(service.create(create)).thenReturn(order);
        when(service.list()).thenReturn(List.of(order));
        when(service.approve("po1")).thenReturn(order);
        when(service.reject("po1")).thenReturn(order);
        when(service.receive("po1", receive)).thenReturn(order);
        PurchaseOrderController controller = new PurchaseOrderController(service);
        assertSame(order, controller.create(create));
        assertEquals(1, controller.list().size());
        assertSame(order, controller.approve("po1"));
        assertSame(order, controller.reject("po1"));
        assertSame(order, controller.receive("po1", receive));
    }

    @Test
    void supplierControllerDelegatesListAndCreate() {
        SupplierService service = mock(SupplierService.class);
        Supplier supplier = mock(Supplier.class);
        CreateSupplierRequest request = mock(CreateSupplierRequest.class);
        when(service.getActiveSuppliers()).thenReturn(List.of(supplier));
        when(service.createSupplier(request)).thenReturn(supplier);
        SupplierController controller = new SupplierController(service);
        assertEquals(1, controller.getSuppliers().size());
        assertSame(supplier, controller.createSupplier(request));
    }

    @Test
    void supplierPerformanceControllerDelegates() {
        SupplierPerformanceService service = mock(SupplierPerformanceService.class);
        when(service.getSupplierPerformance()).thenReturn(List.of());
        assertTrue(new SupplierPerformanceController(service)
                .getSupplierPerformance().isEmpty());
    }

    @Test
    void stockMovementControllerChecksAccessAndFiltersByMedicine() {
        StockMovementRepository repository = mock(StockMovementRepository.class);
        AccessService access = mock(AccessService.class);
        StockMovement movement = mock(StockMovement.class);
        when(repository.findByHospitalIdAndMedicineIdOrderByCreatedAtDesc("h1", "m1"))
                .thenReturn(List.of(movement));
        when(repository.findByHospitalIdOrderByCreatedAtDesc("h1"))
                .thenReturn(List.of(movement));
        StockMovementController controller = new StockMovementController(repository, access);
        assertEquals(1, controller.getMovements("h1", "m1").size());
        assertEquals(1, controller.getMovements("h1", " ").size());
        verify(access, times(2)).assertHospitalAccess("h1");
    }

    @Test
    void geminiControllerChecksAccessAndDelegates() {
        GeminiAiService gemini = mock(GeminiAiService.class);
        AccessService access = mock(AccessService.class);
        Map<String, Object> expected = Map.of("insight", "ok");
        when(gemini.generateInsights("h1", "m1")).thenReturn(expected);
        assertEquals(expected, new GeminiAiController(gemini, access)
                .getInsights("h1", "m1"));
        verify(access).assertHospitalAccess("h1");
    }
}
