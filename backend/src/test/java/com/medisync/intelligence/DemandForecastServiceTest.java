package com.medisync.intelligence;

import com.medisync.entity.ConsumptionRecord;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.assertEquals;

class DemandForecastServiceTest {
    @Test
    void averagesOverTheWindow() {
        var rows = List.of(ConsumptionRecord.builder().quantityUsed(30).build(), ConsumptionRecord.builder().quantityUsed(60).build());
        assertEquals(3.0, DemandForecastService.average(rows, 30), 0.0001);
    }

    @Test
    void emptyHistoryGivesZero() { assertEquals(0.0, DemandForecastService.average(List.of(), 30)); }
}
