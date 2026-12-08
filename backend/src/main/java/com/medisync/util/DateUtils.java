package com.medisync.util;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

public final class DateUtils {
    private DateUtils() {}
    public static LocalDate today() { return LocalDate.now(); }
    public static long daysUntil(LocalDate date) { return ChronoUnit.DAYS.between(today(), date); }
}
