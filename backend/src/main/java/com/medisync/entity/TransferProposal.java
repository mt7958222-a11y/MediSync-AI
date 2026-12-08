package com.medisync.entity;

import com.medisync.enums.ProposalStatus;
import lombok.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;

@Document("transfer_proposals")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class TransferProposal {
    @Id private String id;
    private String sourceHospitalId;
    private String destinationHospitalId;
    private String medicineId;
    private String batchId;
    private int quantity;
    private ProposalStatus status;
    private String reason;
    private String createdBy;
    private String decidedBy;
    private Instant createdAt;
    private Instant decidedAt;
}
