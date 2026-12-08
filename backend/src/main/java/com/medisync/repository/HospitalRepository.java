package com.medisync.repository;

import com.medisync.entity.Hospital;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface HospitalRepository extends MongoRepository<Hospital, String> {

    boolean existsByFacilityCodeIgnoreCase(String facilityCode);

}