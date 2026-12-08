package com.medisync.controller;

import com.medisync.entity.Medicine;
import com.medisync.service.MedicineService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/medicines")
@RequiredArgsConstructor
public class MedicineController {
    private final MedicineService service;

    @GetMapping
    public List<Medicine> list() { return service.list(); }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Medicine create(@RequestBody Medicine m) { return service.create(m); }
}
