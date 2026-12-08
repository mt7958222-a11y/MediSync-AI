package com.medisync.util;

import com.medisync.entity.InventoryBatch;
import com.medisync.enums.BatchStatus;
import java.time.LocalDate;

public final class DataValidationUtils {
    private DataValidationUtils() {}

    /** A batch is usable only if available (not recalled/damaged), in stock and not expired. */
    public static boolean isUsable(InventoryBatch b, LocalDate today) {
        return b.getStatus() == BatchStatus.AVAILABLE && b.getQuantity() > 0 && !b.getExpiryDate().isBefore(today);
    }
}
