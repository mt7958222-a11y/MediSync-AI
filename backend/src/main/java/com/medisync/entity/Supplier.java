package com.medisync.entity;

import lombok.Data;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.LocalDateTime;

@Data
@Document(collection = "suppliers")
public class Supplier {

    @Id
    private String id;

    private String name;
    private String contactPerson;
    private String email;
    private String phone;
    private String address;
    private String gstNumber;

    private boolean active = true;

    private LocalDateTime createdAt = LocalDateTime.now();
}