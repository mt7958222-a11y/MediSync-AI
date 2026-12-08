package com.medisync.service;

import com.medisync.dto.CreateSupplierRequest;
import com.medisync.entity.Supplier;
import com.medisync.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SupplierService {

    private final SupplierRepository supplierRepository;

    public Supplier createSupplier(CreateSupplierRequest request) {

        if (request.email() != null && !request.email().isBlank()
                && supplierRepository.existsByEmail(request.email())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Supplier with this email already exists"
            );
        }

        Supplier supplier = new Supplier();

        supplier.setName(request.name());
        supplier.setContactPerson(request.contactPerson());
        supplier.setEmail(request.email());
        supplier.setPhone(request.phone());
        supplier.setAddress(request.address());
        supplier.setGstNumber(request.gstNumber());
        supplier.setActive(true);

        return supplierRepository.save(supplier);
    }

    public List<Supplier> getActiveSuppliers() {
        return supplierRepository.findByActiveTrue();
    }
}