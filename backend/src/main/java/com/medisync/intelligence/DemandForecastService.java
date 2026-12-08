package com.medisync.intelligence;

import com.medisync.entity.ConsumptionRecord;
import com.medisync.repository.ConsumptionRecordRepository;
import com.medisync.util.DateUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import java.util.List;

/** Baseline demand estimate: average daily consumption over a trailing window. */
@Service
@RequiredArgsConstructor
public class DemandForecastService {
    private final ConsumptionRecordRepository records;

    @Value("${medisync.forecast-window-days:30}")
    private int windowDays;

    public double averageDailyConsumption(String hospitalId, String medicineId) {
        var from = DateUtils.today().minusDays(windowDays);
        return average(records.findByHospitalIdAndMedicineIdAndDateGreaterThanEqual(hospitalId, medicineId, from), windowDays);
    }

    public static double average(List<ConsumptionRecord> list, int windowDays) {
        if (windowDays <= 0) return 0;
        long total = list.stream().mapToLong(ConsumptionRecord::getQuantityUsed).sum();
        return (double) total / windowDays;
    }
}
