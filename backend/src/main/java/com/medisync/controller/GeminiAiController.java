package com.medisync.controller;

import com.medisync.service.AccessService;
import com.medisync.service.GeminiAiService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class GeminiAiController {

    private final GeminiAiService geminiAiService;
    private final AccessService access;

    @GetMapping("/insights")
    public Map<String, Object> getInsights(
            @RequestParam String hospitalId,
            @RequestParam String medicineId
    ) {

        access.assertHospitalAccess(hospitalId);

        return geminiAiService.generateInsights(
                hospitalId,
                medicineId
        );
    }
}