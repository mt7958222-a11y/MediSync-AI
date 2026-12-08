package com.medisync.service;

import com.medisync.entity.Hospital;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.repository.HospitalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class HospitalService {

    private final HospitalRepository hospitals;
    private final AccessService access;

    public List<Hospital> listVisible() {
        Set<String> visible = access.visibleHospitalIds();

        if (visible == null) {
            return hospitals.findAll();
        }

        return hospitals.findAllById(visible);
    }

    public Hospital create(Hospital h) {

        if (h.getName() == null || h.getName().isBlank()) {
            throw new InvalidInventoryOperationException(
                    "Facility name is required"
            );
        }

        if (h.getFacilityCode() == null || h.getFacilityCode().isBlank()) {
            throw new InvalidInventoryOperationException(
                    "Facility code is required"
            );
        }

        if (h.getAddress() == null || h.getAddress().isBlank()) {
            throw new InvalidInventoryOperationException(
                    "Facility address is required"
            );
        }

        h.setName(h.getName().trim());
        h.setFacilityCode(h.getFacilityCode().trim());
        h.setAddress(h.getAddress().trim());

        if (hospitals.existsByFacilityCodeIgnoreCase(h.getFacilityCode())) {
            throw new InvalidInventoryOperationException(
                    "Facility code already exists"
            );
        }

        if (h.getLatitude() < -90 || h.getLatitude() > 90) {
            throw new InvalidInventoryOperationException(
                    "Invalid latitude"
            );
        }

        if (h.getLongitude() < -180 || h.getLongitude() > 180) {
            throw new InvalidInventoryOperationException(
                    "Invalid longitude"
            );
        }

        h.setId(null);
        h.setActive(true);

        return hospitals.save(h);
    }
}