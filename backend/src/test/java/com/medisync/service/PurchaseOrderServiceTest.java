package com.medisync.service;

import com.medisync.dto.CreatePurchaseOrderRequest;
import com.medisync.dto.ReceivePurchaseOrderRequest;
import com.medisync.entity.*;
import com.medisync.enums.*;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.*;
import com.medisync.security.AuthUser;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import org.springframework.security.access.AccessDeniedException;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PurchaseOrderServiceTest {

    @Mock PurchaseOrderRepository orders;
    @Mock HospitalRepository hospitals;
    @Mock MedicineRepository medicines;
    @Mock InventoryBatchRepository batches;
    @Mock StockMovementRepository movements;
    @Mock AccessService access;

    @InjectMocks
    PurchaseOrderService service;

    private AuthUser admin;
    private AuthUser manager;
    private AuthUser pharmacist;

    @BeforeEach
    void setup() {
        admin = new AuthUser("1", "admin@test.com", UserRole.ADMIN, null);
        manager = new AuthUser("2", "manager@test.com", UserRole.FACILITY_MANAGER, "h1");
        pharmacist = new AuthUser("3", "pharmacist@test.com", UserRole.PHARMACIST, "h1");
    }

    private CreatePurchaseOrderRequest createRequest() {
        return new CreatePurchaseOrderRequest(
                "h1", "m1", 50, "  ABC Supplier  ", "REF-1", "Low stock"
        );
    }

    private Hospital activeHospital() {
        return Hospital.builder()
                .id("h1")
                .active(true)
                .build();
    }

    private PurchaseOrder pendingOrder() {
        return PurchaseOrder.builder()
                .id("po1")
                .hospitalId("h1")
                .medicineId("m1")
                .quantity(50)
                .supplierName("ABC Supplier")
                .status(PurchaseOrderStatus.PENDING_APPROVAL)
                .build();
    }

    private PurchaseOrder approvedOrder() {
        PurchaseOrder order = pendingOrder();
        order.setStatus(PurchaseOrderStatus.APPROVED);
        return order;
    }

    private InventoryBatch availableBatch() {
        return InventoryBatch.builder()
                .id("b1")
                .hospitalId("h1")
                .medicineId("m1")
                .batchNumber("BATCH-1")
                .quantity(20)
                .expiryDate(LocalDate.now().plusYears(1))
                .status(BatchStatus.AVAILABLE)
                .build();
    }

    // ================= CREATE TESTS =================

    @Test
    void createSuccessfully() {
        when(access.current()).thenReturn(manager);
        when(hospitals.findById("h1")).thenReturn(Optional.of(activeHospital()));
        when(medicines.findById("m1")).thenReturn(Optional.of(
                Medicine.builder().id("m1").build()
        ));
        when(orders.save(any(PurchaseOrder.class)))
                .thenAnswer(i -> i.getArgument(0));

        PurchaseOrder result = service.create(createRequest());

        assertNotNull(result);
        assertEquals("h1", result.getHospitalId());
        assertEquals("m1", result.getMedicineId());
        assertEquals(50, result.getQuantity());
        assertEquals("ABC Supplier", result.getSupplierName());
        assertEquals("REF-1", result.getSupplierReference());
        assertEquals(PurchaseOrderStatus.PENDING_APPROVAL, result.getStatus());
        assertEquals("manager@test.com", result.getCreatedBy());

        verify(access).assertHospitalAccess("h1");
        verify(orders).save(any(PurchaseOrder.class));
    }

    @Test
    void createRejectsPharmacist() {
        when(access.current()).thenReturn(pharmacist);

        assertThrows(AccessDeniedException.class,
                () -> service.create(createRequest()));

        verifyNoInteractions(hospitals, medicines, orders);
    }

    @Test
    void createRejectsHospitalAccessFailure() {
        when(access.current()).thenReturn(manager);
        doThrow(new AccessDeniedException("Denied"))
                .when(access).assertHospitalAccess("h1");

        assertThrows(AccessDeniedException.class,
                () -> service.create(createRequest()));

        verifyNoInteractions(hospitals, medicines, orders);
    }

    @Test
    void createRejectsMissingHospital() {
        when(access.current()).thenReturn(admin);
        when(hospitals.findById("h1")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.create(createRequest()));
    }

    @Test
    void createRejectsInactiveHospital() {
        when(access.current()).thenReturn(admin);

        Hospital hospital = Hospital.builder()
                .id("h1")
                .active(false)
                .build();

        when(hospitals.findById("h1")).thenReturn(Optional.of(hospital));

        assertThrows(IllegalArgumentException.class,
                () -> service.create(createRequest()));

        verifyNoInteractions(medicines);
    }

    @Test
    void createRejectsMissingMedicine() {
        when(access.current()).thenReturn(admin);
        when(hospitals.findById("h1")).thenReturn(Optional.of(activeHospital()));
        when(medicines.findById("m1")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.create(createRequest()));
    }

    // ================= LIST TESTS =================

    @Test
    void listReturnsAllOrdersForAdmin() {
        when(access.current()).thenReturn(admin);

        List<PurchaseOrder> expected = List.of(pendingOrder());

        when(orders.findAllByOrderByCreatedAtDesc()).thenReturn(expected);

        assertEquals(expected, service.list());

        verify(orders).findAllByOrderByCreatedAtDesc();
        verify(orders, never()).findByHospitalIdOrderByCreatedAtDesc(any());
    }

    @Test
    void listReturnsHospitalOrdersForManager() {
        when(access.current()).thenReturn(manager);

        List<PurchaseOrder> expected = List.of(pendingOrder());

        when(orders.findByHospitalIdOrderByCreatedAtDesc("h1"))
                .thenReturn(expected);

        assertEquals(expected, service.list());

        verify(orders).findByHospitalIdOrderByCreatedAtDesc("h1");
    }

    @Test
    void listReturnsEmptyWhenHospitalIdIsNull() {
        AuthUser user = new AuthUser(
                "4", "user@test.com", UserRole.FACILITY_MANAGER, null
        );

        when(access.current()).thenReturn(user);

        assertTrue(service.list().isEmpty());

        verifyNoInteractions(orders);
    }

    // ================= APPROVE TESTS =================

    @Test
    void approveSuccessfully() {
        when(access.current()).thenReturn(admin);

        PurchaseOrder order = pendingOrder();

        when(orders.findById("po1")).thenReturn(Optional.of(order));
        when(orders.save(any(PurchaseOrder.class)))
                .thenAnswer(i -> i.getArgument(0));

        PurchaseOrder result = service.approve("po1");

        assertEquals(PurchaseOrderStatus.APPROVED, result.getStatus());
        assertEquals("admin@test.com", result.getDecidedBy());
        assertNotNull(result.getDecidedAt());

        verify(orders).save(order);
    }

    @Test
    void approveRejectsNonAdmin() {
        when(access.current()).thenReturn(manager);

        assertThrows(AccessDeniedException.class,
                () -> service.approve("po1"));

        verify(orders, never()).findById(any());
    }

    @Test
    void approveRejectsMissingOrder() {
        when(access.current()).thenReturn(admin);
        when(orders.findById("po1")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.approve("po1"));
    }

    @Test
    void approveRejectsAlreadyProcessedOrder() {
        when(access.current()).thenReturn(admin);

        PurchaseOrder order = approvedOrder();

        when(orders.findById("po1")).thenReturn(Optional.of(order));

        assertThrows(IllegalStateException.class,
                () -> service.approve("po1"));

        verify(orders, never()).save(any());
    }

    // ================= REJECT TESTS =================

    @Test
    void rejectSuccessfully() {
        when(access.current()).thenReturn(admin);

        PurchaseOrder order = pendingOrder();

        when(orders.findById("po1")).thenReturn(Optional.of(order));
        when(orders.save(any(PurchaseOrder.class)))
                .thenAnswer(i -> i.getArgument(0));

        PurchaseOrder result = service.reject("po1");

        assertEquals(PurchaseOrderStatus.REJECTED, result.getStatus());
        assertEquals("admin@test.com", result.getDecidedBy());
        assertNotNull(result.getDecidedAt());
    }

    @Test
    void rejectRejectsNonAdmin() {
        when(access.current()).thenReturn(manager);

        assertThrows(AccessDeniedException.class,
                () -> service.reject("po1"));
    }

    @Test
    void rejectRejectsMissingOrder() {
        when(access.current()).thenReturn(admin);
        when(orders.findById("po1")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.reject("po1"));
    }

    // ================= RECEIVE TESTS =================

    private ReceivePurchaseOrderRequest receiveRequest() {
        return new ReceivePurchaseOrderRequest(
                "BATCH-NEW",
                LocalDate.now().plusYears(1)
        );
    }

    private void prepareReceive(PurchaseOrder order) {
        when(access.current()).thenReturn(manager);
        when(orders.findById("po1")).thenReturn(Optional.of(order));
        when(orders.save(any(PurchaseOrder.class)))
                .thenAnswer(i -> i.getArgument(0));
    }

    @Test
    void receiveRejectsPharmacist() {
        when(access.current()).thenReturn(pharmacist);

        assertThrows(AccessDeniedException.class,
                () -> service.receive("po1", receiveRequest()));

        verifyNoInteractions(orders, batches, movements);
    }

    @Test
    void receiveRejectsMissingOrder() {
        when(access.current()).thenReturn(manager);
        when(orders.findById("po1")).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> service.receive("po1", receiveRequest()));
    }

    @Test
    void receiveRejectsHospitalAccessFailure() {
        when(access.current()).thenReturn(manager);
        when(orders.findById("po1"))
                .thenReturn(Optional.of(approvedOrder()));

        doThrow(new AccessDeniedException("Denied"))
                .when(access).assertHospitalAccess("h1");

        assertThrows(AccessDeniedException.class,
                () -> service.receive("po1", receiveRequest()));

        verifyNoInteractions(batches, movements);
    }

    @Test
    void receiveRejectsPendingOrder() {
        when(access.current()).thenReturn(manager);
        when(orders.findById("po1"))
                .thenReturn(Optional.of(pendingOrder()));

        assertThrows(IllegalStateException.class,
                () -> service.receive("po1", receiveRequest()));

        verifyNoInteractions(batches, movements);
    }

    @Test
    void receiveRejectsRejectedOrder() {
        PurchaseOrder order = pendingOrder();
        order.setStatus(PurchaseOrderStatus.REJECTED);

        prepareReceive(order);

        assertThrows(IllegalStateException.class,
                () -> service.receive("po1", receiveRequest()));
    }

    @Test
    void receiveRejectsExpiredDate() {
        prepareReceive(approvedOrder());

        ReceivePurchaseOrderRequest request =
                new ReceivePurchaseOrderRequest(
                        "BATCH-1", LocalDate.now()
                );

        assertThrows(IllegalArgumentException.class,
                () -> service.receive("po1", request));

        verifyNoInteractions(batches, movements);
    }

    @Test
    void receiveCreatesNewBatchSuccessfully() {
        PurchaseOrder order = approvedOrder();
        prepareReceive(order);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "h1", "m1", "BATCH-NEW"
        )).thenReturn(Optional.empty());

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(invocation -> {
                    InventoryBatch batch = invocation.getArgument(0);
                    batch.setId("new-batch-id");
                    return batch;
                });

        when(movements.save(any(StockMovement.class)))
                .thenAnswer(i -> i.getArgument(0));

        PurchaseOrder result = service.receive("po1", receiveRequest());

        assertEquals(PurchaseOrderStatus.RECEIVED, result.getStatus());
        assertEquals("manager@test.com", result.getReceivedBy());
        assertEquals("BATCH-NEW", result.getBatchNumber());
        assertEquals("new-batch-id", result.getReceivedBatchId());
        assertNotNull(result.getReceivedAt());

        verify(batches).save(any(InventoryBatch.class));
        verify(movements).save(any(StockMovement.class));
        verify(orders).save(order);
    }

    @Test
    void receiveUpdatesExistingBatchSuccessfully() {
        PurchaseOrder order = approvedOrder();
        prepareReceive(order);

        InventoryBatch batch = availableBatch();

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "h1", "m1", "BATCH-NEW"
        )).thenReturn(Optional.of(batch));

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(i -> i.getArgument(0));

        when(movements.save(any(StockMovement.class)))
                .thenAnswer(i -> i.getArgument(0));

        PurchaseOrder result = service.receive("po1", receiveRequest());

        assertEquals(70, batch.getQuantity());
        assertEquals(PurchaseOrderStatus.RECEIVED, result.getStatus());
        assertEquals("b1", result.getReceivedBatchId());
    }

    @Test
    void receiveRejectsDifferentExpiryForExistingStockedBatch() {
        PurchaseOrder order = approvedOrder();
        prepareReceive(order);

        InventoryBatch batch = availableBatch();

        batch.setExpiryDate(LocalDate.now().plusMonths(6));
        batch.setQuantity(20);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "h1", "m1", "BATCH-NEW"
        )).thenReturn(Optional.of(batch));

        assertThrows(IllegalArgumentException.class,
                () -> service.receive("po1", receiveRequest()));

        verify(batches, never()).save(any());
        verifyNoInteractions(movements);
    }

    @Test
    void receiveAllowsExpiryChangeForEmptyExistingBatch() {
        PurchaseOrder order = approvedOrder();
        prepareReceive(order);

        InventoryBatch batch = availableBatch();
        batch.setQuantity(0);
        batch.setExpiryDate(LocalDate.now().plusMonths(6));

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "h1", "m1", "BATCH-NEW"
        )).thenReturn(Optional.of(batch));

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(i -> i.getArgument(0));

        when(movements.save(any(StockMovement.class)))
                .thenAnswer(i -> i.getArgument(0));

        PurchaseOrder result = service.receive("po1", receiveRequest());

        assertEquals(50, batch.getQuantity());
        assertEquals(LocalDate.now().plusYears(1), batch.getExpiryDate());
        assertEquals(PurchaseOrderStatus.RECEIVED, result.getStatus());
    }

    @Test
    void receiveRejectsUnavailableBatch() {
        PurchaseOrder order = approvedOrder();
        prepareReceive(order);

        InventoryBatch batch = availableBatch();
        batch.setStatus(null);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "h1", "m1", "BATCH-NEW"
        )).thenReturn(Optional.of(batch));

        assertThrows(IllegalStateException.class,
                () -> service.receive("po1", receiveRequest()));

        verify(batches, never()).save(any());
        verifyNoInteractions(movements);
    }

    @Test
    void receiveRejectsBatchWithUnavailableStatus() {
        PurchaseOrder order = approvedOrder();
        prepareReceive(order);

        InventoryBatch batch = availableBatch();
        batch.setStatus(BatchStatus.DAMAGED);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "h1", "m1", "BATCH-NEW"
        )).thenReturn(Optional.of(batch));

        assertThrows(IllegalStateException.class,
                () -> service.receive("po1", receiveRequest()));
    }
}