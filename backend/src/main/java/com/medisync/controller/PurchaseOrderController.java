package com.medisync.controller;

import com.medisync.dto.CreatePurchaseOrderRequest;
import com.medisync.dto.ReceivePurchaseOrderRequest;
import com.medisync.entity.PurchaseOrder;
import com.medisync.service.PurchaseOrderService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/procurement/orders")
@RequiredArgsConstructor
public class PurchaseOrderController {

    private final PurchaseOrderService service;

    @PostMapping
    public PurchaseOrder create(
            @Valid @RequestBody CreatePurchaseOrderRequest request) {
        return service.create(request);
    }

    @GetMapping
    public List<PurchaseOrder> list() {
        return service.list();
    }

    @PatchMapping("/{id}/approve")
    public PurchaseOrder approve(@PathVariable String id) {
        return service.approve(id);
    }

    @PatchMapping("/{id}/reject")
    public PurchaseOrder reject(@PathVariable String id) {
        return service.reject(id);
    }

    @PostMapping("/{id}/receive")
    public PurchaseOrder receive(
            @PathVariable String id,
            @Valid @RequestBody ReceivePurchaseOrderRequest request) {
        return service.receive(id, request);
    }
}