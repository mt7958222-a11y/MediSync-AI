package com.medisync.service;

import com.medisync.dto.SupplierPerformanceResponse;
import com.medisync.entity.PurchaseOrder;
import com.medisync.enums.PurchaseOrderStatus;
import com.medisync.repository.PurchaseOrderRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SupplierPerformanceServiceTest {

    @Mock
    private PurchaseOrderRepository purchaseOrderRepository;

    @InjectMocks
    private SupplierPerformanceService supplierPerformanceService;

    private PurchaseOrder createOrder(
            String supplier,
            int quantity,
            String status
    ) {
        return PurchaseOrder.builder()
                .supplierName(supplier)
                .quantity(quantity)
                .status(PurchaseOrderStatus.valueOf(status))
                .build();
    }

    @Test
    void getSupplierPerformanceReturnsEmptyWhenNoOrdersExist() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of());

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        assertNotNull(result);
        assertTrue(result.isEmpty());

        verify(purchaseOrderRepository).findAll();
    }

    @Test
    void getSupplierPerformanceIgnoresNullAndBlankSupplierNames() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of(
                createOrder(null, 10, "APPROVED"),
                createOrder("", 20, "RECEIVED"),
                createOrder("   ", 30, "PENDING_APPROVAL")
        ));

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        assertTrue(result.isEmpty());
    }

    @Test
    void getSupplierPerformanceCountsAllOrderStatusesCorrectly() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of(
                createOrder("Supplier A", 10, "PENDING_APPROVAL"),
                createOrder("Supplier A", 20, "APPROVED"),
                createOrder("Supplier A", 30, "RECEIVED"),
                createOrder("Supplier A", 40, "REJECTED"),
                createOrder("Supplier A", 50, "CANCELLED")
        ));

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        assertEquals(1, result.size());

        SupplierPerformanceResponse response = result.get(0);

        assertEquals("Supplier A", response.supplierName());
        assertEquals(5, response.totalOrders());
        assertEquals(1, response.pendingOrders());
        assertEquals(1, response.approvedOrders());
        assertEquals(1, response.receivedOrders());
        assertEquals(1, response.rejectedOrders());
        assertEquals(1, response.cancelledOrders());
    }

    @Test
    void getSupplierPerformanceCalculatesTotalOrderedQuantity() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of(
                createOrder("Supplier A", 10, "APPROVED"),
                createOrder("Supplier A", 20, "RECEIVED"),
                createOrder("Supplier A", 30, "REJECTED")
        ));

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        SupplierPerformanceResponse response = result.get(0);

        assertEquals(60, response.totalQuantityOrdered());
    }

    @Test
    void getSupplierPerformanceCalculatesOnlyReceivedQuantity() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of(
                createOrder("Supplier A", 10, "PENDING_APPROVAL"),
                createOrder("Supplier A", 20, "APPROVED"),
                createOrder("Supplier A", 30, "RECEIVED"),
                createOrder("Supplier A", 40, "RECEIVED"),
                createOrder("Supplier A", 50, "REJECTED"),
                createOrder("Supplier A", 60, "CANCELLED")
        ));

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        SupplierPerformanceResponse response = result.get(0);

        assertEquals(210, response.totalQuantityOrdered());
        assertEquals(70, response.totalQuantityReceived());
    }

    @Test
    void getSupplierPerformanceGroupsOrdersBySupplier() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of(
                createOrder("Supplier A", 10, "APPROVED"),
                createOrder("Supplier A", 20, "RECEIVED"),
                createOrder("Supplier B", 30, "PENDING_APPROVAL"),
                createOrder("Supplier B", 40, "REJECTED"),
                createOrder("Supplier C", 50, "CANCELLED")
        ));

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        assertEquals(3, result.size());

        Map<String, SupplierPerformanceResponse> suppliers =
                result.stream().collect(Collectors.toMap(
                        SupplierPerformanceResponse::supplierName,
                        Function.identity()
                ));

        assertEquals(2, suppliers.get("Supplier A").totalOrders());
        assertEquals(30, suppliers.get("Supplier A").totalQuantityOrdered());
        assertEquals(20, suppliers.get("Supplier A").totalQuantityReceived());

        assertEquals(2, suppliers.get("Supplier B").totalOrders());
        assertEquals(70, suppliers.get("Supplier B").totalQuantityOrdered());
        assertEquals(0, suppliers.get("Supplier B").totalQuantityReceived());

        assertEquals(1, suppliers.get("Supplier C").totalOrders());
        assertEquals(50, suppliers.get("Supplier C").totalQuantityOrdered());
        assertEquals(0, suppliers.get("Supplier C").totalQuantityReceived());
    }

    @Test
    void getSupplierPerformanceHandlesMultipleOrdersWithSameStatus() {
        when(purchaseOrderRepository.findAll()).thenReturn(List.of(
                createOrder("Supplier A", 5, "APPROVED"),
                createOrder("Supplier A", 10, "APPROVED"),
                createOrder("Supplier A", 15, "RECEIVED"),
                createOrder("Supplier A", 20, "RECEIVED")
        ));

        List<SupplierPerformanceResponse> result =
                supplierPerformanceService.getSupplierPerformance();

        SupplierPerformanceResponse response = result.get(0);

        assertEquals(4, response.totalOrders());
        assertEquals(2, response.approvedOrders());
        assertEquals(2, response.receivedOrders());
        assertEquals(50, response.totalQuantityOrdered());
        assertEquals(35, response.totalQuantityReceived());
    }
}