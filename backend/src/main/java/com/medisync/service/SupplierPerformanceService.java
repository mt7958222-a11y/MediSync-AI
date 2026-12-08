package com.medisync.service;

import com.medisync.dto.SupplierPerformanceResponse;
import com.medisync.entity.PurchaseOrder;
import com.medisync.repository.PurchaseOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SupplierPerformanceService {

    private final PurchaseOrderRepository purchaseOrderRepository;

    public List<SupplierPerformanceResponse> getSupplierPerformance() {

        List<PurchaseOrder> orders = purchaseOrderRepository.findAll();

        Map<String, List<PurchaseOrder>> groupedOrders = orders.stream()
                .filter(order -> order.getSupplierName() != null
                        && !order.getSupplierName().isBlank())
                .collect(Collectors.groupingBy(PurchaseOrder::getSupplierName));

        return groupedOrders.entrySet().stream()
                .map(entry -> {

                    List<PurchaseOrder> supplierOrders = entry.getValue();

                    long pending = count(supplierOrders, "PENDING_APPROVAL");
                    long approved = count(supplierOrders, "APPROVED");
                    long received = count(supplierOrders, "RECEIVED");
                    long rejected = count(supplierOrders, "REJECTED");
                    long cancelled = count(supplierOrders, "CANCELLED");

                    long totalOrdered = supplierOrders.stream()
                            .mapToLong(PurchaseOrder::getQuantity)
                            .sum();

                    long totalReceived = supplierOrders.stream()
                            .filter(order -> "RECEIVED".equals(order.getStatus().name()))
                            .mapToLong(PurchaseOrder::getQuantity)
                            .sum();

                    return new SupplierPerformanceResponse(
                            entry.getKey(),
                            supplierOrders.size(),
                            pending,
                            approved,
                            received,
                            rejected,
                            cancelled,
                            totalOrdered,
                            totalReceived
                    );
                })
                .toList();
    }

    private long count(List<PurchaseOrder> orders, String status) {
        return orders.stream()
                .filter(order -> status.equals(order.getStatus().name()))
                .count();
    }
}