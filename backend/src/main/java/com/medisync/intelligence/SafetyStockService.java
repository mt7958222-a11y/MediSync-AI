package com.medisync.intelligence;

import com.medisync.entity.Medicine;
import org.springframework.stereotype.Service;

@Service
public class SafetyStockService {
    public double safetyStock(double avgDaily, Medicine medicine) {
        return avgDaily * medicine.getSafetyStockDays();
    }
}
