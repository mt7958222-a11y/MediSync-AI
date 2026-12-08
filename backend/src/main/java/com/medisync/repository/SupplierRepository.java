package com.medisync.repository;

import com.medisync.entity.Supplier;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface SupplierRepository extends MongoRepository<Supplier, String> {

    List<Supplier> findByActiveTrue();

    Optional<Supplier> findByEmail(String email);

    boolean existsByEmail(String email);
}