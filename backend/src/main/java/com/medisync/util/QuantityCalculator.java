package com.medisync.util;

public final class QuantityCalculator {
    private QuantityCalculator() {}

    /** Days of cover, or null when there is no measurable demand. */
    public static Double daysOfCover(int usableQuantity, double avgDaily) {
        if (avgDaily <= 0) return null;
        return usableQuantity / avgDaily;
    }

    public static double round1(double v) { return Math.round(v * 10.0) / 10.0; }
}
