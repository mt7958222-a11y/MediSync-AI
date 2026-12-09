package com.medisync.entity;

import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document("hospitals")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Hospital {

    @Id
    private String id;

    private String name;

    private String facilityCode;

    private String address;

    private double latitude;

    private double longitude;

    private boolean active;

    private Boolean simulated;
}