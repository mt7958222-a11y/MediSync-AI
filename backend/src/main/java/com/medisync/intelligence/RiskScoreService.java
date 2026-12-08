package com.medisync.intelligence;

import com.medisync.enums.RiskLevel;
import org.springframework.stereotype.Service;

@Service
public class RiskScoreService {
    /**
     * CRITICAL: cover shorter than supplier lead time (cannot be restocked in time)
     * HIGH:     cover shorter than lead time + safety buffer
     * MEDIUM:   within 1.5x of lead time + safety buffer
     * LOW:      otherwise (or no measurable demand)
     */
    public RiskLevel classify(Double daysOfCover, int leadTimeDays, int safetyDays) {
        if (daysOfCover == null) return RiskLevel.LOW;
        double required = leadTimeDays + safetyDays;
        if (daysOfCover < leadTimeDays) return RiskLevel.CRITICAL;
        if (daysOfCover < required) return RiskLevel.HIGH;
        if (daysOfCover < required * 1.5) return RiskLevel.MEDIUM;
        return RiskLevel.LOW;
    }
}
