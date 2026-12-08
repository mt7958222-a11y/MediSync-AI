package com.medisync.controller;

import com.medisync.dto.ProcurementRecommendationDTO;
import com.medisync.service.AccessService;
import com.medisync.service.ProcurementService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/procurement")
@RequiredArgsConstructor
public class ProcurementController {
    private final ProcurementService service;
    private final AccessService access;

    @GetMapping("/recommendations")
    public List<ProcurementRecommendationDTO> recommendations(@RequestParam(required = false) String hospitalId) {
        return service.recommend(access.scope(hospitalId));
    }
}
