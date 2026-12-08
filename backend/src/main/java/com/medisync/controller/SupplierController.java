package com.medisync.controller;

import com.medisync.dto.CreateSupplierRequest;
import com.medisync.entity.Supplier;
import com.medisync.service.SupplierService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
@RequiredArgsConstructor
public class SupplierController {

    private final SupplierService supplierService;

    @GetMapping
    public List<Supplier> getSuppliers() {
        return supplierService.getActiveSuppliers();
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Supplier createSupplier(
            @Valid @RequestBody CreateSupplierRequest request
    ) {
        return supplierService.createSupplier(request);
    }
}