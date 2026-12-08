package com.medisync.intelligence;

import com.medisync.enums.RiskLevel;
import org.springframework.stereotype.Service;
import java.util.Locale;

/**
 * Deterministic, template-based explanations of calculated results.
 * An optional LLM (Spring AI / Gemini) could rephrase these strings later;
 * it must never change the numbers or approval rules.
 */
@Service
public class ExplanationService {

    public String stockout(String medicine, int usable, double avgDaily, Double cover, int lead, int safety, RiskLevel level) {
        if (cover == null) {
            return String.format(Locale.ROOT, "No recent consumption recorded for %s; %d usable units on hand, so stock cover cannot be estimated.", medicine, usable);
        }
        return String.format(Locale.ROOT,
                "%d usable units of %s at about %.1f per day gives %.1f days of cover. Supplier lead time is %d days plus %d safety days (%d needed), so risk is %s.",
                usable, medicine, avgDaily, cover, lead, safety, lead + safety, level);
    }

    public String expired(String medicine, String batch) {
        return String.format("Batch %s of %s is past its expiry date and must not be used or transferred.", batch, medicine);
    }

    public String expiry(String medicine, String batch, long daysToExpiry, Double daysToConsume) {
        if (daysToConsume == null) {
            return String.format(Locale.ROOT, "Batch %s of %s expires in %d days and there is no recent demand to consume it.", batch, medicine, daysToExpiry);
        }
        return String.format(Locale.ROOT,
                "Batch %s of %s expires in %d days, but at current demand (first-expiry-first-out) it would take about %.0f days to use it.",
                batch, medicine, daysToExpiry, daysToConsume);
    }

    public String transfer(String medicine, String source, String destination, int qty, double km, int transitDays, long daysToExpiry) {
        return String.format(Locale.ROOT,
                "%s has stock above its forecast demand and safety stock. Moving %d units of %s to %s (%.0f km, ~%d day transit) leaves %d days of shelf life on arrival. Proposal only: requires authorised approval.",
                source, qty, medicine, destination, km, transitDays, daysToExpiry - transitDays);
    }

    public String procurement(String medicine, int target, int usable, int qty) {
        return String.format("Target stock for %s is %d units; %d usable on hand and none confirmed incoming, so about %d units should be ordered.", medicine, target, usable, qty);
    }
}
