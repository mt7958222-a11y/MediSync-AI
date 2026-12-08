package com.medisync.intelligence;

import org.springframework.stereotype.Service;

/** What-if support: scale forecast demand (e.g. 1.5 = +50% demand surge). */
@Service
public class ScenarioSimulationService {
    public double apply(double avgDaily, double multiplier) {
        if (multiplier <= 0 || multiplier > 10) throw new IllegalArgumentException("demandMultiplier must be between 0 and 10");
        return avgDaily * multiplier;
    }
}
