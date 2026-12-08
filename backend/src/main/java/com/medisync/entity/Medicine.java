package com.medisync.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("medicines")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Medicine {
    @Id private String id;
    private String name;
    private String genericName;
    private String strength;
    private String dosageForm;
    private String unit;
    private String category;
    // Planning parameters (MVP defaults; configure with domain experts)
    private int supplierLeadTimeDays;
    private int safetyStockDays;
    private int targetStockDays;
}
