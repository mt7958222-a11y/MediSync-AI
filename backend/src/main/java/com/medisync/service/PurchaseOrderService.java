package com.medisync.service;

import com.medisync.dto.CreatePurchaseOrderRequest;
import com.medisync.dto.ReceivePurchaseOrderRequest;
import com.medisync.entity.*;
import com.medisync.enums.*;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.*;
import com.medisync.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PurchaseOrderService {

    private final PurchaseOrderRepository orders;
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final InventoryBatchRepository batches;
    private final StockMovementRepository movements;
    private final AccessService access;

    public PurchaseOrder create(CreatePurchaseOrderRequest request) {

        AuthUser user = access.current();

        if (user.role() == UserRole.PHARMACIST) {
            throw new AccessDeniedException("You cannot create purchase orders");
        }

        access.assertHospitalAccess(request.hospitalId());

        Hospital hospital = hospitals.findById(request.hospitalId())
                .orElseThrow(() -> new ResourceNotFoundException("Hospital not found"));

        if (!hospital.isActive()) {
            throw new IllegalArgumentException("Hospital is not active");
        }

        medicines.findById(request.medicineId())
                .orElseThrow(() -> new ResourceNotFoundException("Medicine not found"));

        PurchaseOrder order = PurchaseOrder.builder()
                .hospitalId(request.hospitalId())
                .medicineId(request.medicineId())
                .quantity(request.quantity())
                .supplierName(request.supplierName().trim())
                .supplierReference(request.supplierReference())
                .reason(request.reason())
                .status(PurchaseOrderStatus.PENDING_APPROVAL)
                .createdBy(user.email())
                .createdAt(Instant.now())
                .build();

        return orders.save(order);
    }

    public List<PurchaseOrder> list() {

        AuthUser user = access.current();

        if (user.role() == UserRole.ADMIN) {
            return orders.findAllByOrderByCreatedAtDesc();
        }

        if (user.hospitalId() == null) {
            return List.of();
        }

        return orders.findByHospitalIdOrderByCreatedAtDesc(user.hospitalId());
    }

    public PurchaseOrder approve(String orderId) {
        return decide(orderId, PurchaseOrderStatus.APPROVED);
    }

    public PurchaseOrder reject(String orderId) {
        return decide(orderId, PurchaseOrderStatus.REJECTED);
    }

    private PurchaseOrder decide(String orderId, PurchaseOrderStatus decision) {

        AuthUser user = access.current();

        if (user.role() != UserRole.ADMIN) {
            throw new AccessDeniedException("Only administrators can approve or reject orders");
        }

        PurchaseOrder order = orders.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Purchase order not found"));

        if (order.getStatus() != PurchaseOrderStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Purchase order is not pending approval");
        }

        order.setStatus(decision);
        order.setDecidedBy(user.email());
        order.setDecidedAt(Instant.now());

        return orders.save(order);
    }

    public PurchaseOrder receive(
            String orderId,
            ReceivePurchaseOrderRequest request) {

        AuthUser user = access.current();

        if (user.role() == UserRole.PHARMACIST) {
            throw new AccessDeniedException("You cannot receive purchase orders");
        }

        PurchaseOrder order = orders.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Purchase order not found"));

        access.assertHospitalAccess(order.getHospitalId());

        if (order.getStatus() != PurchaseOrderStatus.APPROVED) {
            throw new IllegalStateException("Only approved orders can be received");
        }

        if (!request.expiryDate().isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Expiry date must be in the future");
        }

        InventoryBatch batch = batches
                .findByHospitalIdAndMedicineIdAndBatchNumber(
                        order.getHospitalId(),
                        order.getMedicineId(),
                        request.batchNumber()
                )
                .orElseGet(() -> InventoryBatch.builder()
                        .hospitalId(order.getHospitalId())
                        .medicineId(order.getMedicineId())
                        .batchNumber(request.batchNumber())
                        .quantity(0)
                        .expiryDate(request.expiryDate())
                        .status(BatchStatus.AVAILABLE)
                        .build());

        if (!request.expiryDate().equals(batch.getExpiryDate())
                && batch.getQuantity() > 0) {
            throw new IllegalArgumentException(
                    "Existing batch has a different expiry date"
            );
        }

        if (batch.getStatus() != BatchStatus.AVAILABLE) {
            throw new IllegalStateException("Batch is not available");
        }

        batch.setQuantity(batch.getQuantity() + order.getQuantity());
        batch.setExpiryDate(request.expiryDate());
        batch.setUpdatedAt(Instant.now());

        InventoryBatch savedBatch = batches.save(batch);

        StockMovement movement = StockMovement.builder()
                .hospitalId(order.getHospitalId())
                .medicineId(order.getMedicineId())
                .batchId(savedBatch.getId())
                .type(StockMovementType.RECEIVED)
                .quantity(order.getQuantity())
                .reference(order.getId())
                .performedBy(user.email())
                .createdAt(Instant.now())
                .build();

        movements.save(movement);

        order.setStatus(PurchaseOrderStatus.RECEIVED);
        order.setReceivedBy(user.email());
        order.setReceivedAt(Instant.now());
        order.setBatchNumber(savedBatch.getBatchNumber());
        order.setExpiryDate(savedBatch.getExpiryDate());
        order.setReceivedBatchId(savedBatch.getId());

        return orders.save(order);
    }
}