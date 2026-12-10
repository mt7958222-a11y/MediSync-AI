package com.medisync.service;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import com.medisync.dto.CreateProposalRequest;
import com.medisync.dto.TransferRecommendationDTO;
import com.medisync.entity.*;
import com.medisync.enums.*;
import com.medisync.exception.*;
import com.medisync.intelligence.TransferMatchingService;
import com.medisync.repository.*;
import com.medisync.security.AuthUser;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class RedistributionServiceTest {
    @Mock TransferMatchingService matching;
    @Mock TransferProposalRepository proposals;
    @Mock InventoryBatchRepository batches;
    @Mock StockMovementRepository movements;
    @Mock HospitalRepository hospitals;
    @Mock MedicineRepository medicines;
    @Mock AccessService access;

    @InjectMocks RedistributionService service;

    private AuthUser admin() {
        return new AuthUser("u1", "admin@test.com", UserRole.ADMIN, null);
    }

    private AuthUser manager(String hospitalId) {
        return new AuthUser("u2", "manager@test.com", UserRole.FACILITY_MANAGER, hospitalId);
    }

    private Hospital hospital(String id) {
        return Hospital.builder()
                .id(id).name(id)
                .latitude(26.4).longitude(80.3)
                .active(true).build();
    }

    private Medicine medicine() {
        return Medicine.builder()
                .id("med1").name("Paracetamol")
                .build();
    }

    private InventoryBatch batch() {
        return InventoryBatch.builder()
                .id("batch1")
                .hospitalId("src")
                .medicineId("med1")
                .batchNumber("B001")
                .quantity(100)
                .expiryDate(LocalDate.now().plusDays(60))
                .status(BatchStatus.AVAILABLE)
                .build();
    }

    private CreateProposalRequest request() {
        return new CreateProposalRequest(
                "src", "dst", "med1", "batch1", 20, "Emergency transfer"
        );
    }

    private TransferProposal proposal() {
        return TransferProposal.builder()
                .id("p1")
                .sourceHospitalId("src")
                .destinationHospitalId("dst")
                .medicineId("med1")
                .batchId("batch1")
                .quantity(20)
                .status(ProposalStatus.PROPOSED)
                .build();
    }

    private void prepareCreate() {
        when(access.current()).thenReturn(admin());
        when(hospitals.findById("src")).thenReturn(Optional.of(hospital("src")));
        when(hospitals.findById("dst")).thenReturn(Optional.of(hospital("dst")));
        when(medicines.findById("med1")).thenReturn(Optional.of(medicine()));
        when(batches.findById("batch1")).thenReturn(Optional.of(batch()));
        when(matching.transitDays(anyDouble())).thenReturn(1);
        when(matching.minRemainingShelfDays()).thenReturn(14);
        when(matching.surplus(eq("src"), any(Medicine.class))).thenReturn(100);
        when(proposals.save(any(TransferProposal.class)))
                .thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void recommendationsReturnsAllWhenVisibilityIsNull() {
        List<TransferRecommendationDTO> list = List.of(
                mock(TransferRecommendationDTO.class)
        );

        when(matching.recommend()).thenReturn(list);
        when(access.visibleHospitalIds()).thenReturn(null);

        assertEquals(list, service.recommendations());
    }

    @Test
    void recommendationsFiltersByVisibleHospitals() {
        TransferRecommendationDTO visible = new TransferRecommendationDTO(
                "h1", "Hospital 1", "h2", "Hospital 2",
                "m1", "Medicine", "b1", "B1", 10, 5, "reason"
        );

        TransferRecommendationDTO hidden = new TransferRecommendationDTO(
                "h3", "Hospital 3", "h4", "Hospital 4",
                "m1", "Medicine", "b2", "B2", 10, 5, "reason"
        );

        when(matching.recommend()).thenReturn(List.of(visible, hidden));
        when(access.visibleHospitalIds()).thenReturn(Set.of("h1"));

        assertEquals(List.of(visible), service.recommendations());
    }

    @Test
    void listProposalsReturnsAllForNullVisibility() {
        List<TransferProposal> list = List.of(proposal());

        when(access.visibleHospitalIds()).thenReturn(null);
        when(proposals.findAllByOrderByCreatedAtDesc()).thenReturn(list);

        assertEquals(list, service.listProposals());
    }

    @Test
    void listProposalsFiltersByVisibleHospitals() {
        TransferProposal p = proposal();

        when(access.visibleHospitalIds()).thenReturn(Set.of("src"));
        when(proposals
                .findBySourceHospitalIdOrDestinationHospitalIdOrderByCreatedAtDesc(
                        "src", "src"))
                .thenReturn(List.of(p));

        assertEquals(List.of(p), service.listProposals());
    }

    @Test
    void createProposalSuccessfully() {
        prepareCreate();

        TransferProposal result = service.createProposal(request());

        assertNotNull(result);
        assertEquals("src", result.getSourceHospitalId());
        assertEquals("dst", result.getDestinationHospitalId());
        assertEquals(20, result.getQuantity());
        assertEquals(ProposalStatus.PROPOSED, result.getStatus());
        assertEquals("admin@test.com", result.getCreatedBy());

        verify(proposals).save(any(TransferProposal.class));
    }

    @Test
    void createProposalDeniesUnrelatedFacilityManager() {
        when(access.current()).thenReturn(manager("other"));

        assertThrows(
                AccessDeniedException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalRejectsSameSourceAndDestination() {
        when(access.current()).thenReturn(admin());

        CreateProposalRequest r = new CreateProposalRequest(
                "src", "src", "med1", "batch1", 10, null
        );

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> service.createProposal(r)
        );
    }

    @Test
    void createProposalRejectsMissingSourceHospital() {
        when(access.current()).thenReturn(admin());
        when(hospitals.findById("src")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalRejectsMissingDestinationHospital() {
        when(access.current()).thenReturn(admin());
        when(hospitals.findById("src")).thenReturn(Optional.of(hospital("src")));
        when(hospitals.findById("dst")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalRejectsMissingMedicine() {
        when(access.current()).thenReturn(admin());
        when(hospitals.findById("src")).thenReturn(Optional.of(hospital("src")));
        when(hospitals.findById("dst")).thenReturn(Optional.of(hospital("dst")));
        when(medicines.findById("med1")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalRejectsMissingBatch() {
        when(access.current()).thenReturn(admin());
        when(hospitals.findById("src")).thenReturn(Optional.of(hospital("src")));
        when(hospitals.findById("dst")).thenReturn(Optional.of(hospital("dst")));
        when(medicines.findById("med1")).thenReturn(Optional.of(medicine()));
        when(batches.findById("batch1")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalRejectsQuantityAboveBatchStock() {
        prepareCreate();

        CreateProposalRequest r = new CreateProposalRequest(
                "src", "dst", "med1", "batch1", 200, null
        );

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> service.createProposal(r)
        );
    }

    @Test
    void createProposalRejectsInsufficientSurplus() {
        prepareCreate();
        when(matching.surplus(eq("src"), any(Medicine.class))).thenReturn(10);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalRejectsInsufficientShelfLife() {
        prepareCreate();

        InventoryBatch b = batch();
        b.setExpiryDate(LocalDate.now().plusDays(5));
        when(batches.findById("batch1")).thenReturn(Optional.of(b));

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> service.createProposal(request())
        );
    }

    @Test
    void createProposalAllowsManagerOfInvolvedFacility() {
        when(access.current()).thenReturn(manager("src"));
        when(hospitals.findById("src")).thenReturn(Optional.of(hospital("src")));
        when(hospitals.findById("dst")).thenReturn(Optional.of(hospital("dst")));
        when(medicines.findById("med1")).thenReturn(Optional.of(medicine()));
        when(batches.findById("batch1")).thenReturn(Optional.of(batch()));
        when(matching.transitDays(anyDouble())).thenReturn(1);
        when(matching.minRemainingShelfDays()).thenReturn(14);
        when(matching.surplus(eq("src"), any(Medicine.class))).thenReturn(100);
        when(proposals.save(any(TransferProposal.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        assertDoesNotThrow(() -> service.createProposal(request()));
    }

    @Test
    void decideRejectsInvalidDecision() {
        assertThrows(
                IllegalArgumentException.class,
                () -> service.decide("p1", ProposalStatus.PROPOSED)
        );
    }

    @Test
    void decideRejectsMissingProposal() {
        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.decide("p1", ProposalStatus.APPROVED)
        );
    }

    @Test
    void decideRejectsUnauthorizedUser() {
        when(access.current()).thenReturn(manager("other"));
        when(proposals.findById("p1")).thenReturn(Optional.of(proposal()));

        assertThrows(
                AccessDeniedException.class,
                () -> service.decide("p1", ProposalStatus.REJECTED)
        );
    }

    @Test
    void decideRejectsAlreadyDecidedProposal() {
        TransferProposal p = proposal();
        p.setStatus(ProposalStatus.APPROVED);

        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.of(p));

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> service.decide("p1", ProposalStatus.REJECTED)
        );
    }

    @Test
    void decideRejectsProposalSuccessfully() {
        TransferProposal p = proposal();

        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.of(p));
        when(proposals.save(any(TransferProposal.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        TransferProposal result = service.decide("p1", ProposalStatus.REJECTED);

        assertEquals(ProposalStatus.REJECTED, result.getStatus());
        assertEquals("admin@test.com", result.getDecidedBy());

        verify(movements, never()).save(any(StockMovement.class));
    }

    @Test
    void decideApprovesTransferAndMovesStock() {
        TransferProposal p = proposal();
        InventoryBatch src = batch();

        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.of(p));
        when(batches.findById("batch1")).thenReturn(Optional.of(src));
        when(medicines.findById("med1")).thenReturn(Optional.of(medicine()));
        when(matching.surplus(eq("src"), any(Medicine.class))).thenReturn(100);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                "dst", "med1", "B001"
        )).thenReturn(Optional.empty());

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        when(proposals.save(any(TransferProposal.class)))
                .thenAnswer(inv -> inv.getArgument(0));

        TransferProposal result = service.decide("p1", ProposalStatus.APPROVED);

        assertEquals(ProposalStatus.APPROVED, result.getStatus());
        assertEquals(80, src.getQuantity());

        verify(batches, times(2)).save(any(InventoryBatch.class));
        verify(movements, times(2)).save(any(StockMovement.class));
        verify(proposals).save(p);
    }

    @Test
    void decideRejectsApprovalWhenBatchMissing() {
        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.of(proposal()));
        when(batches.findById("batch1")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.decide("p1", ProposalStatus.APPROVED)
        );
    }

    @Test
    void decideRejectsApprovalWhenMedicineMissing() {
        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.of(proposal()));
        when(batches.findById("batch1")).thenReturn(Optional.of(batch()));
        when(medicines.findById("med1")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.decide("p1", ProposalStatus.APPROVED)
        );
    }

    @Test
    void decideRejectsApprovalWhenSurplusIsNoLongerAvailable() {
        when(access.current()).thenReturn(admin());
        when(proposals.findById("p1")).thenReturn(Optional.of(proposal()));
        when(batches.findById("batch1")).thenReturn(Optional.of(batch()));
        when(medicines.findById("med1")).thenReturn(Optional.of(medicine()));
        when(matching.surplus(eq("src"), any(Medicine.class))).thenReturn(5);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> service.decide("p1", ProposalStatus.APPROVED)
        );
    }
}