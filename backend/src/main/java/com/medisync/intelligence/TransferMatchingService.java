package com.medisync.intelligence;

import com.medisync.dto.StockoutPredictionDTO;
import com.medisync.dto.TransferRecommendationDTO;
import com.medisync.entity.*;
import com.medisync.enums.RiskLevel;
import com.medisync.repository.*;
import com.medisync.service.StockoutPredictionService;
import com.medisync.util.DataValidationUtils;
import com.medisync.util.DateUtils;
import com.medisync.util.GeoUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Matches facilities at CRITICAL/HIGH stockout risk with nearby facilities holding surplus.
 * Surplus = usable stock - (forecast demand over lead time + safety stock). Nearest source first, FEFO batches.
 * Output is a proposal only; nothing moves until authorised staff approve.
 */
@Service
@RequiredArgsConstructor
public class TransferMatchingService {
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final InventoryBatchRepository batches;
    private final DemandForecastService demand;
    private final SafetyStockService safety;
    private final StockoutPredictionService stockout;
    private final ExplanationService explain;

    @Value("${medisync.min-remaining-shelf-days:14}") private int minRemainingShelfDays;
    @Value("${medisync.transport-km-per-day:300}") private double kmPerDay;

    public int minRemainingShelfDays() { return minRemainingShelfDays; }

    public int transitDays(double km) { return (int) Math.max(1, Math.ceil(km / kmPerDay)); }

    /** Units a facility can give away without dropping below forecast lead-time demand plus safety stock. */
    public int surplus(String hospitalId, Medicine m) {
        int usable = stockout.usableQuantity(hospitalId, m.getId());
        double avg = demand.averageDailyConsumption(hospitalId, m.getId());
        double required = avg * m.getSupplierLeadTimeDays() + safety.safetyStock(avg, m);
        return (int) Math.floor(usable - required);
    }

    public List<TransferRecommendationDTO> recommend() {
        List<TransferRecommendationDTO> out = new ArrayList<>();
        Map<String, Medicine> med = medicines.findAll().stream().collect(Collectors.toMap(Medicine::getId, m -> m));
        List<Hospital> active = hospitals.findAll().stream().filter(Hospital::isActive).toList();
        Map<String, Integer> allocated = new HashMap<>();   // source|medicine -> units already promised
        LocalDate today = DateUtils.today();

        for (StockoutPredictionDTO p : stockout.predictAll(1.0, null)) {
            if (p.riskLevel() != RiskLevel.CRITICAL && p.riskLevel() != RiskLevel.HIGH) continue;
            Medicine m = med.get(p.medicineId());
            Hospital dest = active.stream().filter(h -> h.getId().equals(p.hospitalId())).findFirst().orElse(null);
            if (m == null || dest == null) continue;

            double avg = demand.averageDailyConsumption(dest.getId(), m.getId());
            int need = (int) Math.ceil(avg * (m.getSupplierLeadTimeDays() + m.getSafetyStockDays()) - p.usableQuantity());
            if (need <= 0) continue;

            List<Hospital> sources = active.stream().filter(h -> !h.getId().equals(dest.getId()))
                    .sorted(Comparator.comparingDouble(h -> GeoUtils.distanceKm(dest.getLatitude(), dest.getLongitude(), h.getLatitude(), h.getLongitude())))
                    .toList();

            for (Hospital src : sources) {
                if (need <= 0) break;
                String key = src.getId() + "|" + m.getId();
                int available = surplus(src.getId(), m) - allocated.getOrDefault(key, 0);
                if (available <= 0) continue;
                double km = GeoUtils.distanceKm(dest.getLatitude(), dest.getLongitude(), src.getLatitude(), src.getLongitude());
                int transit = transitDays(km);

                List<InventoryBatch> fefo = batches.findByHospitalIdAndMedicineId(src.getId(), m.getId()).stream()
                        .filter(b -> DataValidationUtils.isUsable(b, today))
                        .filter(b -> DateUtils.daysUntil(b.getExpiryDate()) >= transit + minRemainingShelfDays)
                        .sorted(Comparator.comparing(InventoryBatch::getExpiryDate)).toList();

                for (InventoryBatch b : fefo) {
                    if (need <= 0 || available <= 0) break;
                    int qty = Math.min(Math.min(need, available), b.getQuantity());
                    if (qty <= 0) continue;
                    long daysToExpiry = DateUtils.daysUntil(b.getExpiryDate());
                    out.add(new TransferRecommendationDTO(src.getId(), src.getName(), dest.getId(), dest.getName(), m.getId(), m.getName(),
                            b.getId(), b.getBatchNumber(), qty, Math.round(km * 10) / 10.0,
                            explain.transfer(m.getName(), src.getName(), dest.getName(), qty, km, transit, daysToExpiry)));
                    need -= qty;
                    available -= qty;
                    allocated.merge(key, qty, Integer::sum);
                }
            }
        }
        return out;
    }
}
