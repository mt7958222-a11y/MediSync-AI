package com.medisync.service;

import com.medisync.dto.ProcurementRecommendationDTO;
import com.medisync.entity.*;
import com.medisync.enums.PurchaseOrderStatus;
import com.medisync.intelligence.*;
import com.medisync.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
@RequiredArgsConstructor
public class ProcurementService {

    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final PurchaseOrderRepository purchaseOrders;
    private final DemandForecastService demand;
    private final StockoutPredictionService stockout;
    private final ExplanationService explain;

    public List<ProcurementRecommendationDTO> recommend(
            Collection<String> hospitalIds) {

        List<ProcurementRecommendationDTO> out = new ArrayList<>();
        List<Medicine> meds = medicines.findAll();

        for (Hospital h : hospitals.findAll()) {

            if (!h.isActive()) continue;

            if (hospitalIds != null && !hospitalIds.contains(h.getId())) {
                continue;
            }

            for (Medicine m : meds) {

                double avg = demand.averageDailyConsumption(
                        h.getId(), m.getId());

                if (avg <= 0) continue;

                int target = (int) Math.ceil(
                        avg * m.getTargetStockDays());

                int usable = stockout.usableQuantity(
                        h.getId(), m.getId());

                int incoming = purchaseOrders
                        .findByHospitalIdAndMedicineIdAndStatus(
                                h.getId(),
                                m.getId(),
                                PurchaseOrderStatus.APPROVED
                        )
                        .stream()
                        .mapToInt(PurchaseOrder::getQuantity)
                        .sum();

                int qty = Math.max(
                        0, target - usable - incoming);

                if (qty > 0) {
                    out.add(new ProcurementRecommendationDTO(
                            h.getId(),
                            h.getName(),
                            m.getId(),
                            m.getName(),
                            target,
                            usable,
                            qty,
                            explain.procurement(
                                    m.getName(),
                                    target,
                                    usable,
                                    qty)
                    ));
                }
            }
        }

        out.sort(
                Comparator.comparingInt(
                        ProcurementRecommendationDTO::recommendedQuantity
                ).reversed()
        );

        return out;
    }
}