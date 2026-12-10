package com.medisync.intelligence;

import com.medisync.entity.Medicine;
import com.medisync.enums.RiskLevel;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class IntelligenceAdditionalTest {

    private final ExplanationService explanation = new ExplanationService();
    private final ScenarioSimulationService simulation = new ScenarioSimulationService();
    private final SafetyStockService safety = new SafetyStockService();

    @Test
    void stockoutExplanationWithNullCover() {
        String result = explanation.stockout(
                "Paracetamol", 100, 0, null, 5, 3, RiskLevel.LOW);

        assertTrue(result.contains("No recent consumption"));
        assertTrue(result.contains("Paracetamol"));
    }

    @Test
    void stockoutExplanationWithCover() {
        String result = explanation.stockout(
                "Paracetamol", 100, 10, 10.0, 5, 3, RiskLevel.HIGH);

        assertTrue(result.contains("10.0 days of cover"));
        assertTrue(result.contains("HIGH"));
    }

    @Test
    void expiredExplanation() {
        String result = explanation.expired("Paracetamol", "B001");

        assertTrue(result.contains("B001"));
        assertTrue(result.contains("Paracetamol"));
        assertTrue(result.contains("past its expiry date"));
    }

    @Test
    void expiryExplanationWithoutDemand() {
        String result = explanation.expiry("Paracetamol", "B001", 10, null);

        assertTrue(result.contains("no recent demand"));
    }

    @Test
    void expiryExplanationWithDemand() {
        String result = explanation.expiry("Paracetamol", "B001", 10, 20.0);

        assertTrue(result.contains("20 days"));
        assertTrue(result.contains("B001"));
    }

    @Test
    void transferExplanation() {
        String result = explanation.transfer(
                "Paracetamol", "Hospital A", "Hospital B",
                50, 100, 1, 30);

        assertTrue(result.contains("Hospital A"));
        assertTrue(result.contains("Hospital B"));
        assertTrue(result.contains("50 units"));
        assertTrue(result.contains("authorised approval"));
    }

    @Test
    void procurementExplanation() {
        String result = explanation.procurement(
                "Paracetamol", 100, 40, 60);

        assertTrue(result.contains("100 units"));
        assertTrue(result.contains("60 units"));
    }

    @Test
    void scenarioSimulationWorks() {
        assertEquals(15.0, simulation.apply(10, 1.5), 0.001);
    }

    @Test
    void scenarioSimulationWithOneMultiplier() {
        assertEquals(10.0, simulation.apply(10, 1), 0.001);
    }

    @Test
    void scenarioSimulationRejectsZero() {
        assertThrows(IllegalArgumentException.class,
                () -> simulation.apply(10, 0));
    }

    @Test
    void scenarioSimulationRejectsNegative() {
        assertThrows(IllegalArgumentException.class,
                () -> simulation.apply(10, -1));
    }

    @Test
    void scenarioSimulationRejectsMultiplierAboveTen() {
        assertThrows(IllegalArgumentException.class,
                () -> simulation.apply(10, 11));
    }

    @Test
    void scenarioSimulationAcceptsTen() {
        assertEquals(100.0, simulation.apply(10, 10), 0.001);
    }

    @Test
    void safetyStockCalculation() {
        Medicine medicine = mock(Medicine.class);
        when(medicine.getSafetyStockDays()).thenReturn(5);

        assertEquals(50.0, safety.safetyStock(10, medicine), 0.001);
    }

    @Test
    void safetyStockWithZeroDemand() {
        Medicine medicine = mock(Medicine.class);
        when(medicine.getSafetyStockDays()).thenReturn(5);

        assertEquals(0.0, safety.safetyStock(0, medicine), 0.001);
    }
}