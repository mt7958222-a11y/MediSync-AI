package com.medisync.controller;

import com.medisync.dto.*;
import com.medisync.entity.TransferProposal;
import com.medisync.service.RedistributionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/redistribution")
@RequiredArgsConstructor
public class RedistributionController {
    private final RedistributionService service;

    @GetMapping("/recommendations")
    public List<TransferRecommendationDTO> recommendations() { return service.recommendations(); }

    @GetMapping("/proposals")
    public List<TransferProposal> proposals() { return service.listProposals(); }

    @PostMapping("/proposals")
    @ResponseStatus(HttpStatus.CREATED)
    public TransferProposal create(@Valid @RequestBody CreateProposalRequest r) { return service.createProposal(r); }

    @PatchMapping("/proposals/{id}")
    public TransferProposal decide(@PathVariable String id, @Valid @RequestBody ProposalDecisionRequest r) {
        return service.decide(id, r.status());
    }
}
