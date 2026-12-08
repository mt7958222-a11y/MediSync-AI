package com.medisync.dto;

public record SupplierPerformanceResponse(
        String supplierName,
        long totalOrders,
        long pendingOrders,
        long approvedOrders,
        long receivedOrders,
        long rejectedOrders,
        long cancelledOrders,
        long totalQuantityOrdered,
        long totalQuantityReceived
) {}