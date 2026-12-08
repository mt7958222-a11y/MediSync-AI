package com.medisync.service;

import com.medisync.dto.CreateProposalRequest;
import com.medisync.dto.TransferRecommendationDTO;
import com.medisync.entity.*;
import com.medisync.enums.*;
import com.medisync.exception.*;
import com.medisync.intelligence.TransferMatchingService;
import com.medisync.repository.*;
import com.medisync.security.AuthUser;
import com.medisync.util.DataValidationUtils;
import com.medisync.util.DateUtils;
import com.medisync.util.GeoUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class RedistributionService {
    private final TransferMatchingService matching;
    private final TransferProposalRepository proposals;
    private final InventoryBatchRepository batches;
    private final StockMovementRepository movements;
    private final HospitalRepository hospitals;
    private final MedicineRepository medicines;
    private final AccessService access;

    public List<TransferRecommendationDTO> recommendations() {
        List<TransferRecommendationDTO> all = matching.recommend();
        Set<String> visible = access.visibleHospitalIds();
        if (visible == null) return all;
        return all.stream().filter(r -> visible.contains(r.sourceHospitalId()) || visible.contains(r.destinationHospitalId())).toList();
    }

    public List<TransferProposal> listProposals() {
        Set<String> visible = access.visibleHospitalIds();
        if (visible == null) return proposals.findAllByOrderByCreatedAtDesc();
        return visible.stream().flatMap(id -> proposals.findBySourceHospitalIdOrDestinationHospitalIdOrderByCreatedAtDesc(id, id).stream())
                .distinct().toList();
    }

    public TransferProposal createProposal(CreateProposalRequest r) {
        AuthUser user = access.current();
        if (user.role() != UserRole.ADMIN
                && !Objects.equals(user.hospitalId(), r.sourceHospitalId()) && !Objects.equals(user.hospitalId(), r.destinationHospitalId())) {
            throw new AccessDeniedException("You can only propose transfers involving your own facility");
        }
        if (r.sourceHospitalId().equals(r.destinationHospitalId())) throw new InvalidInventoryOperationException("Source and destination must differ");
        Hospital src = hospitals.findById(r.sourceHospitalId()).orElseThrow(() -> new ResourceNotFoundException("Source facility not found"));
        Hospital dst = hospitals.findById(r.destinationHospitalId()).orElseThrow(() -> new ResourceNotFoundException("Destination facility not found"));
        Medicine med = medicines.findById(r.medicineId()).orElseThrow(() -> new ResourceNotFoundException("Medicine not found"));
        InventoryBatch batch = batches.findById(r.batchId()).orElseThrow(() -> new ResourceNotFoundException("Batch not found"));
        validateBatch(batch, src.getId(), med.getId(), r.quantity());

        double km = GeoUtils.distanceKm(src.getLatitude(), src.getLongitude(), dst.getLatitude(), dst.getLongitude());
        long daysToExpiry = DateUtils.daysUntil(batch.getExpiryDate());
        if (daysToExpiry < matching.transitDays(km) + matching.minRemainingShelfDays()) {
            throw new InvalidInventoryOperationException("Batch would not keep enough shelf life after transit");
        }
        if (r.quantity() > matching.surplus(src.getId(), med)) {
            throw new InvalidInventoryOperationException("Quantity exceeds the source facility's surplus above forecast demand and safety stock");
        }
        return proposals.save(TransferProposal.builder().sourceHospitalId(src.getId()).destinationHospitalId(dst.getId())
                .medicineId(med.getId()).batchId(batch.getId()).quantity(r.quantity()).status(ProposalStatus.PROPOSED)
                .reason(r.reason()).createdBy(user.email()).createdAt(Instant.now()).build());
    }

    /** Approve (moves stock, with audit entries) or reject a proposal. Only an admin or the source facility's manager may decide. */
    public TransferProposal decide(String id, ProposalStatus decision) {
        if (decision != ProposalStatus.APPROVED && decision != ProposalStatus.REJECTED) {
            throw new IllegalArgumentException("Decision must be APPROVED or REJECTED");
        }
        AuthUser user = access.current();
        TransferProposal p = proposals.findById(id).orElseThrow(() -> new ResourceNotFoundException("Proposal not found"));
        boolean allowed = user.role() == UserRole.ADMIN
                || (user.role() == UserRole.FACILITY_MANAGER && Objects.equals(user.hospitalId(), p.getSourceHospitalId()));
        if (!allowed) throw new AccessDeniedException("Only an admin or the source facility's manager can decide this proposal");
        if (p.getStatus() != ProposalStatus.PROPOSED) throw new InvalidInventoryOperationException("Proposal has already been decided");

        if (decision == ProposalStatus.APPROVED) {
            InventoryBatch src = batches.findById(p.getBatchId()).orElseThrow(() -> new ResourceNotFoundException("Batch not found"));
            Medicine med = medicines.findById(p.getMedicineId()).orElseThrow(() -> new ResourceNotFoundException("Medicine not found"));
            validateBatch(src, p.getSourceHospitalId(), p.getMedicineId(), p.getQuantity());
            if (p.getQuantity() > matching.surplus(p.getSourceHospitalId(), med)) {
                throw new InvalidInventoryOperationException("Source facility no longer has this surplus above its minimum stock");
            }
            src.setQuantity(src.getQuantity() - p.getQuantity());
            src.setUpdatedAt(Instant.now());
            batches.save(src);

            InventoryBatch dst = batches.findByHospitalIdAndMedicineIdAndBatchNumber(p.getDestinationHospitalId(), p.getMedicineId(), src.getBatchNumber())
                    .orElseGet(() -> InventoryBatch.builder().hospitalId(p.getDestinationHospitalId()).medicineId(p.getMedicineId())
                            .batchNumber(src.getBatchNumber()).expiryDate(src.getExpiryDate()).quantity(0).status(BatchStatus.AVAILABLE).build());
            dst.setQuantity(dst.getQuantity() + p.getQuantity());
            dst.setUpdatedAt(Instant.now());
            dst = batches.save(dst);

            movements.save(StockMovement.builder().hospitalId(p.getSourceHospitalId()).medicineId(p.getMedicineId()).batchId(src.getId())
                    .type(StockMovementType.TRANSFER_OUT).quantity(-p.getQuantity()).reference(p.getId()).performedBy(user.email()).createdAt(Instant.now()).build());
            movements.save(StockMovement.builder().hospitalId(p.getDestinationHospitalId()).medicineId(p.getMedicineId()).batchId(dst.getId())
                    .type(StockMovementType.TRANSFER_IN).quantity(p.getQuantity()).reference(p.getId()).performedBy(user.email()).createdAt(Instant.now()).build());
        }
        p.setStatus(decision);
        p.setDecidedBy(user.email());
        p.setDecidedAt(Instant.now());
        return proposals.save(p);
    }

    private void validateBatch(InventoryBatch b, String hospitalId, String medicineId, int qty) {
        if (!b.getHospitalId().equals(hospitalId) || !b.getMedicineId().equals(medicineId)) {
            throw new InvalidInventoryOperationException("Batch does not belong to the source facility and medicine");
        }
        if (!DataValidationUtils.isUsable(b, DateUtils.today())) {
            throw new InvalidInventoryOperationException("Batch is expired, recalled, damaged or out of stock");
        }
        if (qty > b.getQuantity()) throw new InvalidInventoryOperationException("Quantity exceeds batch stock");
    }
}
