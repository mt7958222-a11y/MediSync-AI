package com.medisync.controller;

import com.medisync.entity.StockMovement;
import com.medisync.repository.StockMovementRepository;
import com.medisync.service.AccessService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stock-movements")
@RequiredArgsConstructor
public class StockMovementController {

    private final StockMovementRepository repository;
    private final AccessService accessService;

    @GetMapping("/{hospitalId}")
    public List<StockMovement> getMovements(
            @PathVariable String hospitalId,
            @RequestParam(required = false) String medicineId
    ) {
        accessService.assertHospitalAccess(hospitalId);

        if (medicineId != null && !medicineId.isBlank()) {
            return repository.findByHospitalIdAndMedicineIdOrderByCreatedAtDesc(
                    hospitalId, medicineId
            );
        }

        return repository.findByHospitalIdOrderByCreatedAtDesc(hospitalId);
    }
}