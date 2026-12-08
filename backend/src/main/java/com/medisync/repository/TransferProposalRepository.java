package com.medisync.repository;

import com.medisync.entity.TransferProposal;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface TransferProposalRepository extends MongoRepository<TransferProposal, String> {
    List<TransferProposal> findBySourceHospitalIdOrDestinationHospitalIdOrderByCreatedAtDesc(String sourceHospitalId, String destinationHospitalId);
    List<TransferProposal> findAllByOrderByCreatedAtDesc();
}
