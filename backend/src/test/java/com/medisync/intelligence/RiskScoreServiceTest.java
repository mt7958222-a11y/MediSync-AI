package com.medisync.intelligence;

import com.medisync.enums.RiskLevel;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;

class RiskScoreServiceTest {
    private final RiskScoreService risk = new RiskScoreService();

    @Test void coverShorterThanLeadTimeIsCritical() { assertEquals(RiskLevel.CRITICAL, risk.classify(2.5, 5, 3)); }
    @Test void coverWithinLeadPlusSafetyIsHigh()    { assertEquals(RiskLevel.HIGH, risk.classify(6.0, 5, 3)); }
    @Test void coverNearThresholdIsMedium()         { assertEquals(RiskLevel.MEDIUM, risk.classify(10.0, 5, 3)); }
    @Test void comfortableCoverIsLow()              { assertEquals(RiskLevel.LOW, risk.classify(30.0, 5, 3)); }
    @Test void noDemandIsLow()                      { assertEquals(RiskLevel.LOW, risk.classify(null, 5, 3)); }
}
