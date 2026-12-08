package com.medisync.config;

import com.medisync.entity.*;
import com.medisync.enums.BatchStatus;
import com.medisync.enums.UserRole;
import com.medisync.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Loads a reproducible, SIMULATED data set (3 facilities, 4 medicines, 30 days of consumption)
 * designed so the demo shows a stockout, an expiry alert and a transfer match. Runs only on an empty database.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final InventoryBatchRepository batches;
    private final ConsumptionRecordRepository consumption;
    private final UserRepository users;
    private final PasswordEncoder encoder;

    @Value("${medisync.seed:true}") private boolean seed;

    @Override
    public void run(String... args) {
        if (!seed || hospitals.count() > 0) return;
        LocalDate today = LocalDate.now();

        Hospital kanpur = hospitals.save(Hospital.builder().name("District Hospital Kanpur (simulated)").facilityCode("SIM-KNP-01")
                .address("Kanpur, Uttar Pradesh").latitude(26.4499).longitude(80.3319).active(true).build());
        Hospital unnao = hospitals.save(Hospital.builder().name("Community Health Centre Unnao (simulated)").facilityCode("SIM-UNN-02")
                .address("Unnao, Uttar Pradesh").latitude(26.5393).longitude(80.4878).active(true).build());
        Hospital bithoor = hospitals.save(Hospital.builder().name("Primary Health Centre Bithoor (simulated)").facilityCode("SIM-BTH-03")
                .address("Bithoor, Uttar Pradesh").latitude(26.6140).longitude(80.2740).active(true).build());

        Medicine para = med("Paracetamol", "Paracetamol", "500 mg", "Tablet", "tablet", "Analgesic", 5, 3, 21);
        Medicine amox = med("Amoxicillin", "Amoxicillin", "500 mg", "Capsule", "capsule", "Antibiotic", 7, 4, 21);
        Medicine ors = med("ORS", "Oral rehydration salts", "21 g", "Sachet", "sachet", "Rehydration", 4, 3, 14);
        Medicine insulin = med("Insulin Regular", "Insulin human", "40 IU/ml", "Vial", "vial", "Antidiabetic", 10, 5, 21);

        // Average daily use (units/day): Kanpur, Unnao, Bithoor
        use(kanpur, para, 60); use(kanpur, amox, 30); use(kanpur, ors, 40); use(kanpur, insulin, 8);
        use(unnao, para, 25);  use(unnao, amox, 15);  use(unnao, ors, 20);  use(unnao, insulin, 4);
        use(bithoor, para, 10); use(bithoor, amox, 5); use(bithoor, ors, 8); use(bithoor, insulin, 2);

        // Kanpur: paracetamol almost out (CRITICAL stockout)
        batch(kanpur, para, "SIM-P-101", 150, today.plusDays(300));
        batch(kanpur, amox, "SIM-A-101", 700, today.plusDays(200));
        batch(kanpur, ors, "SIM-O-101", 900, today.plusDays(150));
        batch(kanpur, insulin, "SIM-I-101", 120, today.plusDays(120));
        // Unnao: large paracetamol surplus; insulin nearly out
        batch(unnao, para, "SIM-P-201", 2500, today.plusDays(240));
        batch(unnao, amox, "SIM-A-201", 400, today.plusDays(180));
        batch(unnao, ors, "SIM-O-201", 300, today.plusDays(150));
        batch(unnao, insulin, "SIM-I-201", 20, today.plusDays(100));
        // Bithoor: slow-moving amoxicillin batch nearing expiry; spare insulin
        batch(bithoor, para, "SIM-P-301", 400, today.plusDays(200));
        batch(bithoor, amox, "SIM-A-301", 250, today.plusDays(25));
        batch(bithoor, amox, "SIM-A-302", 100, today.plusDays(200));
        batch(bithoor, ors, "SIM-O-301", 120, today.plusDays(120));
        batch(bithoor, insulin, "SIM-I-301", 90, today.plusDays(90));

        users.save(User.builder().name("Demo Admin").email("admin@medisync.local").passwordHash(encoder.encode("Admin@123"))
                .role(UserRole.ADMIN).createdAt(Instant.now()).build());
        users.save(User.builder().name("Kanpur Manager").email("manager.kanpur@medisync.local").passwordHash(encoder.encode("Manager@123"))
                .role(UserRole.FACILITY_MANAGER).hospitalId(kanpur.getId()).createdAt(Instant.now()).build());
        users.save(User.builder().name("Unnao Manager").email("manager.unnao@medisync.local").passwordHash(encoder.encode("Manager@123"))
                .role(UserRole.FACILITY_MANAGER).hospitalId(unnao.getId()).createdAt(Instant.now()).build());

        log.warn("Loaded SIMULATED demo data. Demo logins: admin@medisync.local / Admin@123, manager.kanpur@medisync.local / Manager@123. Disable with MEDISYNC_SEED=false.");
    }

    private Medicine med(String name, String generic, String strength, String form, String unit, String cat, int lead, int safety, int target) {
        return medicines.save(Medicine.builder().name(name).genericName(generic).strength(strength).dosageForm(form).unit(unit)
                .category(cat).supplierLeadTimeDays(lead).safetyStockDays(safety).targetStockDays(target).build());
    }

    private void batch(Hospital h, Medicine m, String number, int qty, LocalDate expiry) {
        batches.save(InventoryBatch.builder().hospitalId(h.getId()).medicineId(m.getId()).batchNumber(number)
                .quantity(qty).expiryDate(expiry).status(BatchStatus.AVAILABLE).updatedAt(Instant.now()).build());
    }

    private void use(Hospital h, Medicine m, int base) {
        Random rnd = new Random((h.getFacilityCode() + m.getName()).hashCode());
        List<ConsumptionRecord> rows = new ArrayList<>();
        for (int d = 1; d <= 30; d++) {
            int qty = (int) Math.round(base * (0.8 + 0.4 * rnd.nextDouble()));
            rows.add(ConsumptionRecord.builder().hospitalId(h.getId()).medicineId(m.getId())
                    .date(LocalDate.now().minusDays(d)).quantityUsed(qty).simulated(true).build());
        }
        consumption.saveAll(rows);
    }
}
