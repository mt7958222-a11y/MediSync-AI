package com.medisync.controller;

import com.medisync.dto.ExpiryAlertDTO;
import com.medisync.dto.StockoutPredictionDTO;
import com.medisync.service.AccessService;
import com.medisync.service.ExpiryAnalysisService;
import com.medisync.service.StockoutPredictionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/predictions")
@RequiredArgsConstructor
public class PredictionController {
    private final StockoutPredictionService stockout;
    private final ExpiryAnalysisService expiry;
    private final AccessService access;

    /** demandMultiplier enables what-if simulation (1.0 = current demand, 1.5 = +50%). */
    @GetMapping("/stockout")
    public List<StockoutPredictionDTO> stockout(@RequestParam(required = false) String hospitalId,
                                                @RequestParam(defaultValue = "1.0") double demandMultiplier) {
        return stockout.predictAll(demandMultiplier, access.scope(hospitalId));
    }

    @GetMapping("/expiry")
    public List<ExpiryAlertDTO> expiry(@RequestParam(required = false) String hospitalId) {
        return expiry.alerts(access.scope(hospitalId));
    }
}
