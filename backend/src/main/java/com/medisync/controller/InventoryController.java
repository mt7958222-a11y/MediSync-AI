package com.medisync.controller;

import com.medisync.dto.InventoryUpdateRequest;
import com.medisync.entity.InventoryBatch;
import com.medisync.service.InventoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
public class InventoryController {
    private final InventoryService service;

    @PostMapping("/batches")
    public InventoryBatch upsert(@Valid @RequestBody InventoryUpdateRequest r) { return service.upsertBatch(r); }

    @GetMapping("/{hospitalId}")
    public List<InventoryBatch> inventory(@PathVariable String hospitalId) { return service.getInventory(hospitalId); }
}
