package com.medisync.controller;

import com.medisync.dto.SupplierPerformanceResponse;
import com.medisync.service.SupplierPerformanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers/performance")
@RequiredArgsConstructor
public class SupplierPerformanceController {

    private final SupplierPerformanceService performanceService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<SupplierPerformanceResponse> getSupplierPerformance() {
        return performanceService.getSupplierPerformance();
    }
}