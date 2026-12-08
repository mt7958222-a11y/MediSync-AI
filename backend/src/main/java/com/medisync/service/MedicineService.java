package com.medisync.service;

import com.medisync.entity.Medicine;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.repository.MedicineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
@RequiredArgsConstructor
public class MedicineService {
    private final MedicineRepository medicines;

    public List<Medicine> list() { return medicines.findAll(); }

    public Medicine create(Medicine m) {
        if (m.getName() == null || m.getName().isBlank()) throw new InvalidInventoryOperationException("Medicine name is required");
        if (m.getSupplierLeadTimeDays() <= 0) m.setSupplierLeadTimeDays(7);
        if (m.getSafetyStockDays() <= 0) m.setSafetyStockDays(3);
        if (m.getTargetStockDays() <= 0) m.setTargetStockDays(21);
        m.setId(null);
        return medicines.save(m);
    }
}
