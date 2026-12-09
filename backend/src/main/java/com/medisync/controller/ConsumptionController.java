package com.medisync.controller;

import com.medisync.entity.ConsumptionRecord;
import com.medisync.entity.Hospital;
import com.medisync.repository.ConsumptionRecordRepository;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.MedicineRepository;
import com.medisync.service.AccessService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/consumption")
@RequiredArgsConstructor
public class ConsumptionController {

    private final ConsumptionRecordRepository records;
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final AccessService access;

    @GetMapping
    public List<ConsumptionRecord> list(
            @RequestParam(required = false) String hospitalId) {

        var visible = access.scope(hospitalId);

        if (visible == null) {
            return records.findAll();
        }

        return records.findAll().stream()
                .filter(r -> visible.contains(r.getHospitalId()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ConsumptionRecord create(@RequestBody ConsumptionRecord record) {

        if (record.getHospitalId() == null
                || record.getHospitalId().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Hospital is required");
        }

        access.assertHospitalAccess(record.getHospitalId());

        Hospital hospital = hospitals.findById(record.getHospitalId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Hospital not found"));

        if (hospital.getSimulated() == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Hospital data classification is not configured");
        }

        if (record.getMedicineId() == null
                || record.getMedicineId().isBlank()
                || !medicines.existsById(record.getMedicineId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Medicine not found");
        }

        if (record.getDate() == null
                || record.getDate().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid consumption date");
        }

        if (record.getQuantityUsed() <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Consumption quantity must be positive");
        }

        // Never trust the simulated value supplied by the frontend.
        record.setId(null);
        record.setSimulated(hospital.getSimulated());

        return records.save(record);
    }
}