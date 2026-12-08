package com.medisync.service;

import com.medisync.dto.StockoutPredictionDTO;
import com.medisync.entity.Hospital;
import com.medisync.entity.Medicine;
import com.medisync.enums.RiskLevel;
import com.medisync.intelligence.*;
import com.medisync.repository.*;
import com.medisync.util.DataValidationUtils;
import com.medisync.util.DateUtils;
import com.medisync.util.QuantityCalculator;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.*;

@Service
@RequiredArgsConstructor
public class StockoutPredictionService {
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final InventoryBatchRepository batches;
    private final DemandForecastService demand;
    private final ScenarioSimulationService scenario;
    private final RiskScoreService risk;
    private final ExplanationService explain;

    /** @param hospitalIds restrict to these facilities; null means all. */
    public List<StockoutPredictionDTO> predictAll(double demandMultiplier, Collection<String> hospitalIds) {
        List<Medicine> meds = medicines.findAll();
        List<StockoutPredictionDTO> out = new ArrayList<>();
        for (Hospital h : hospitals.findAll()) {
            if (!h.isActive()) continue;
            if (hospitalIds != null && !hospitalIds.contains(h.getId())) continue;
            for (Medicine m : meds) predict(h, m, demandMultiplier).ifPresent(out::add);
        }
        out.sort(Comparator.comparing(StockoutPredictionDTO::riskLevel)
                .thenComparing(p -> p.daysOfCover() == null ? Double.MAX_VALUE : p.daysOfCover()));
        return out;
    }

    public Optional<StockoutPredictionDTO> predict(Hospital h, Medicine m, double demandMultiplier) {
        int usable = usableQuantity(h.getId(), m.getId());
        double avg = scenario.apply(demand.averageDailyConsumption(h.getId(), m.getId()), demandMultiplier);
        if (usable == 0 && avg == 0) return Optional.empty();
        Double cover = QuantityCalculator.daysOfCover(usable, avg);
        RiskLevel level = risk.classify(cover, m.getSupplierLeadTimeDays(), m.getSafetyStockDays());
        String reason = explain.stockout(m.getName(), usable, avg, cover, m.getSupplierLeadTimeDays(), m.getSafetyStockDays(), level);
        return Optional.of(new StockoutPredictionDTO(h.getId(), h.getName(), m.getId(), m.getName(), usable,
                QuantityCalculator.round1(avg), cover == null ? null : QuantityCalculator.round1(cover),
                m.getSupplierLeadTimeDays(), m.getSafetyStockDays(), level, reason));
    }

    public int usableQuantity(String hospitalId, String medicineId) {
        var today = DateUtils.today();
        return batches.findByHospitalIdAndMedicineId(hospitalId, medicineId).stream()
                .filter(b -> DataValidationUtils.isUsable(b, today)).mapToInt(b -> b.getQuantity()).sum();
    }
}
