package com.medisync.controller;

import com.medisync.entity.Hospital;
import com.medisync.service.HospitalService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/hospitals")
@RequiredArgsConstructor
public class HospitalController {
    private final HospitalService service;

    @GetMapping
    public List<Hospital> list() { return service.listVisible(); }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Hospital create(@RequestBody Hospital h) { return service.create(h); }
}
