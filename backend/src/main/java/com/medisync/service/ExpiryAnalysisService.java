package com.medisync.service;

import com.medisync.dto.ExpiryAlertDTO;
import com.medisync.entity.*;
import com.medisync.enums.BatchStatus;
import com.medisync.intelligence.*;
import com.medisync.repository.*;
import com.medisync.util.DateUtils;
import com.medisync.util.QuantityCalculator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ExpiryAnalysisService {
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final InventoryBatchRepository batches;
    private final DemandForecastService demand;
    private final ExplanationService explain;

    private static final long NO_DEMAND_WARNING_DAYS = 60;

    /**
     * Batches are consumed first-expiry-first-out. A batch is flagged when the cumulative stock ahead of
     * (and including) it cannot be used before it expires at the current demand, or when it is already expired.
     */
    public List<ExpiryAlertDTO> alerts(Collection<String> hospitalIds) {
        Map<String, Medicine> med = medicines.findAll().stream().collect(Collectors.toMap(Medicine::getId, m -> m));
        List<ExpiryAlertDTO> out = new ArrayList<>();
        for (Hospital h : hospitals.findAll()) {
            if (!h.isActive()) continue;
            if (hospitalIds != null && !hospitalIds.contains(h.getId())) continue;
            Map<String, List<InventoryBatch>> byMedicine = batches.findByHospitalId(h.getId()).stream()
                    .filter(b -> b.getStatus() == BatchStatus.AVAILABLE && b.getQuantity() > 0)
                    .collect(Collectors.groupingBy(InventoryBatch::getMedicineId));
            byMedicine.forEach((medicineId, list) -> {
                Medicine m = med.get(medicineId);
                if (m == null) return;
                double avg = demand.averageDailyConsumption(h.getId(), medicineId);
                list.sort(Comparator.comparing(InventoryBatch::getExpiryDate));
                int cumulative = 0;
                for (InventoryBatch b : list) {
                    long daysToExpiry = DateUtils.daysUntil(b.getExpiryDate());
                    if (daysToExpiry < 0) {
                        out.add(new ExpiryAlertDTO(h.getId(), h.getName(), medicineId, m.getName(), b.getId(), b.getBatchNumber(),
                                b.getQuantity(), b.getExpiryDate(), daysToExpiry, null, true, explain.expired(m.getName(), b.getBatchNumber())));
                        continue;
                    }
                    cumulative += b.getQuantity();
                    Double daysToConsume = avg > 0 ? cumulative / avg : null;
                    boolean flag = daysToConsume != null ? daysToConsume > daysToExpiry : daysToExpiry <= NO_DEMAND_WARNING_DAYS;
                    if (flag) {
                        Double rounded = daysToConsume == null ? null : QuantityCalculator.round1(daysToConsume);
                        out.add(new ExpiryAlertDTO(h.getId(), h.getName(), medicineId, m.getName(), b.getId(), b.getBatchNumber(),
                                b.getQuantity(), b.getExpiryDate(), daysToExpiry, rounded, false,
                                explain.expiry(m.getName(), b.getBatchNumber(), daysToExpiry, daysToConsume)));
                    }
                }
            });
        }
        out.sort(Comparator.comparingLong(ExpiryAlertDTO::daysToExpiry));
        return out;
    }
}
