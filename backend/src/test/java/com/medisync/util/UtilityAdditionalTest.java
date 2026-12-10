package com.medisync.util;

import com.medisync.entity.InventoryBatch;
import com.medisync.enums.BatchStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class UtilityAdditionalTest {

    @Test
    void distanceBetweenSameCoordinatesIsZero() {
        assertEquals(0.0,
                GeoUtils.distanceKm(26.4499, 80.3319, 26.4499, 80.3319),
                0.001);
    }

    @Test
    void distanceIsPositive() {
        assertTrue(GeoUtils.distanceKm(26.4499, 80.3319, 26.5393, 80.4878) > 0);
    }

    @Test
    void daysOfCoverCalculation() {
        assertEquals(10.0, QuantityCalculator.daysOfCover(100, 10), 0.001);
    }

    @Test
    void daysOfCoverReturnsNullForZeroDemand() {
        assertNull(QuantityCalculator.daysOfCover(100, 0));
    }

    @Test
    void daysOfCoverReturnsNullForNegativeDemand() {
        assertNull(QuantityCalculator.daysOfCover(100, -5));
    }

    @Test
    void roundOneDecimal() {
        assertEquals(12.3, QuantityCalculator.round1(12.34), 0.001);
    }

    @Test
    void roundOneDecimalRoundsUp() {
        assertEquals(12.4, QuantityCalculator.round1(12.36), 0.001);
    }

    @Test
    void todayReturnsCurrentDate() {
        assertEquals(LocalDate.now(), DateUtils.today());
    }

    @Test
    void daysUntilFutureDate() {
        assertEquals(5, DateUtils.daysUntil(LocalDate.now().plusDays(5)));
    }

    @Test
    void daysUntilPastDate() {
        assertEquals(-5, DateUtils.daysUntil(LocalDate.now().minusDays(5)));
    }

    @Test
    void usableBatchIsValid() {
        InventoryBatch batch = mock(InventoryBatch.class);

        when(batch.getStatus()).thenReturn(BatchStatus.AVAILABLE);
        when(batch.getQuantity()).thenReturn(100);
        when(batch.getExpiryDate()).thenReturn(LocalDate.now().plusDays(10));

        assertTrue(DataValidationUtils.isUsable(batch, LocalDate.now()));
    }

    @Test
    void recalledBatchIsNotUsable() {
        InventoryBatch batch = mock(InventoryBatch.class);

        when(batch.getStatus()).thenReturn(BatchStatus.RECALLED);

        assertFalse(DataValidationUtils.isUsable(batch, LocalDate.now()));
    }

    @Test
    void zeroQuantityBatchIsNotUsable() {
        InventoryBatch batch = mock(InventoryBatch.class);

        when(batch.getStatus()).thenReturn(BatchStatus.AVAILABLE);
        when(batch.getQuantity()).thenReturn(0);

        assertFalse(DataValidationUtils.isUsable(batch, LocalDate.now()));
    }

    @Test
    void expiredBatchIsNotUsable() {
        InventoryBatch batch = mock(InventoryBatch.class);

        when(batch.getStatus()).thenReturn(BatchStatus.AVAILABLE);
        when(batch.getQuantity()).thenReturn(100);
        when(batch.getExpiryDate()).thenReturn(LocalDate.now().minusDays(1));

        assertFalse(DataValidationUtils.isUsable(batch, LocalDate.now()));
    }
}