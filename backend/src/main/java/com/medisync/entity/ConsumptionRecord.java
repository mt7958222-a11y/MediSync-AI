package com.medisync.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.LocalDate;

@Document("consumption_records")
@CompoundIndex(name = "hospital_medicine_date", def = "{'hospitalId':1,'medicineId':1,'date':-1}")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ConsumptionRecord {
    @Id private String id;
    private String hospitalId;
    private String medicineId;
    private LocalDate date;
    private int quantityUsed;
    private boolean simulated;
}
