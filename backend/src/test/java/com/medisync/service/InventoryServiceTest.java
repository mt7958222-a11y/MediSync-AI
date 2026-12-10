package com.medisync.service;

import com.medisync.dto.InventoryUpdateRequest;
import com.medisync.entity.Hospital;
import com.medisync.entity.InventoryBatch;
import com.medisync.entity.Medicine;
import com.medisync.entity.StockMovement;
import com.medisync.enums.BatchStatus;
import com.medisync.enums.StockMovementType;
import com.medisync.enums.UserRole;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.exception.ResourceNotFoundException;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.InventoryBatchRepository;
import com.medisync.repository.MedicineRepository;
import com.medisync.repository.StockMovementRepository;
import com.medisync.security.AuthUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryServiceTest {

    private static final String HOSPITAL_ID = "hospital-1";
    private static final String MEDICINE_ID = "medicine-1";
    private static final String BATCH_ID = "batch-1";
    private static final String BATCH_NUMBER = "BATCH-001";

    @Mock
    private InventoryBatchRepository batches;

    @Mock
    private StockMovementRepository movements;

    @Mock
    private HospitalRepository hospitals;

    @Mock
    private MedicineRepository medicines;

    @Mock
    private AccessService access;

    @InjectMocks
    private InventoryService inventoryService;

    @BeforeEach
void setUp() {
    lenient().when(hospitals.findById(HOSPITAL_ID))
            .thenReturn(Optional.of(mock(Hospital.class)));

    lenient().when(medicines.findById(MEDICINE_ID))
            .thenReturn(Optional.of(mock(Medicine.class)));
}

    private InventoryUpdateRequest validRequest(int quantity) {
        return new InventoryUpdateRequest(
                HOSPITAL_ID,
                MEDICINE_ID,
                BATCH_NUMBER,
                quantity,
                LocalDate.now().plusDays(30)
        );
    }

    private void mockCurrentUser() {
        when(access.current()).thenReturn(
                new AuthUser("user-1", "admin@medisync.com",
                        UserRole.ADMIN, null)
        );
    }

    @Test
    void getInventoryShouldReturnHospitalInventory() {
        List<InventoryBatch> expected = List.of(
                InventoryBatch.builder()
                        .id(BATCH_ID)
                        .hospitalId(HOSPITAL_ID)
                        .medicineId(MEDICINE_ID)
                        .quantity(100)
                        .build()
        );

        when(batches.findByHospitalId(HOSPITAL_ID))
                .thenReturn(expected);

        List<InventoryBatch> result =
                inventoryService.getInventory(HOSPITAL_ID);

        assertEquals(expected, result);
        verify(access).assertHospitalAccess(HOSPITAL_ID);
        verify(batches).findByHospitalId(HOSPITAL_ID);
    }

    @Test
    void getInventoryShouldPropagateAccessDeniedException() {
        doThrow(new AccessDeniedException("Access denied"))
                .when(access).assertHospitalAccess(HOSPITAL_ID);

        assertThrows(
                AccessDeniedException.class,
                () -> inventoryService.getInventory(HOSPITAL_ID)
        );

        verifyNoInteractions(batches);
    }

    @Test
    void upsertBatchShouldCreateNewBatchAndReceivedMovement() {
        InventoryUpdateRequest request = validRequest(100);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                HOSPITAL_ID, MEDICINE_ID, BATCH_NUMBER
        )).thenReturn(Optional.empty());

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(invocation -> {
                    InventoryBatch batch = invocation.getArgument(0);
                    batch.setId(BATCH_ID);
                    return batch;
                });

        mockCurrentUser();

        InventoryBatch result = inventoryService.upsertBatch(request);

        assertNotNull(result);
        assertEquals(HOSPITAL_ID, result.getHospitalId());
        assertEquals(MEDICINE_ID, result.getMedicineId());
        assertEquals(BATCH_NUMBER, result.getBatchNumber());
        assertEquals(100, result.getQuantity());
        assertEquals(BatchStatus.AVAILABLE, result.getStatus());
        assertNotNull(result.getUpdatedAt());

        ArgumentCaptor<StockMovement> captor =
                ArgumentCaptor.forClass(StockMovement.class);

        verify(movements).save(captor.capture());

        StockMovement movement = captor.getValue();

        assertEquals(HOSPITAL_ID, movement.getHospitalId());
        assertEquals(MEDICINE_ID, movement.getMedicineId());
        assertEquals(BATCH_ID, movement.getBatchId());
        assertEquals(StockMovementType.RECEIVED, movement.getType());
        assertEquals(100, movement.getQuantity());
        assertEquals("admin@medisync.com", movement.getPerformedBy());
        assertNotNull(movement.getCreatedAt());
    }

    @Test
    void upsertBatchShouldAdjustExistingBatchQuantity() {
        InventoryBatch existing = InventoryBatch.builder()
                .id(BATCH_ID)
                .hospitalId(HOSPITAL_ID)
                .medicineId(MEDICINE_ID)
                .batchNumber(BATCH_NUMBER)
                .quantity(50)
                .expiryDate(LocalDate.now().plusDays(30))
                .status(BatchStatus.AVAILABLE)
                .build();

        InventoryUpdateRequest request = validRequest(80);

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                HOSPITAL_ID, MEDICINE_ID, BATCH_NUMBER
        )).thenReturn(Optional.of(existing));

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        mockCurrentUser();

        InventoryBatch result = inventoryService.upsertBatch(request);

        assertEquals(80, result.getQuantity());

        ArgumentCaptor<StockMovement> captor =
                ArgumentCaptor.forClass(StockMovement.class);

        verify(movements).save(captor.capture());

        StockMovement movement = captor.getValue();

        assertEquals(StockMovementType.ADJUSTMENT, movement.getType());
        assertEquals(30, movement.getQuantity());
        assertEquals(BATCH_ID, movement.getBatchId());
    }

    @Test
    void upsertBatchShouldNotCreateMovementWhenQuantityIsUnchanged() {
        InventoryBatch existing = InventoryBatch.builder()
                .id(BATCH_ID)
                .hospitalId(HOSPITAL_ID)
                .medicineId(MEDICINE_ID)
                .batchNumber(BATCH_NUMBER)
                .quantity(50)
                .expiryDate(LocalDate.now().plusDays(30))
                .build();

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                HOSPITAL_ID, MEDICINE_ID, BATCH_NUMBER
        )).thenReturn(Optional.of(existing));

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        InventoryBatch result =
                inventoryService.upsertBatch(validRequest(50));

        assertEquals(50, result.getQuantity());

        verify(batches).save(existing);
        verify(movements, never()).save(any(StockMovement.class));
        verify(access, never()).current();
    }

    @Test
    void upsertBatchShouldRejectPastExpiryDate() {
        InventoryUpdateRequest request = new InventoryUpdateRequest(
                HOSPITAL_ID,
                MEDICINE_ID,
                BATCH_NUMBER,
                100,
                LocalDate.now().minusDays(1)
        );

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> inventoryService.upsertBatch(request)
        );

        verify(batches, never()).save(any());
        verify(movements, never()).save(any());
    }

    @Test
    void upsertBatchShouldRejectChangedExpiryDate() {
        InventoryBatch existing = InventoryBatch.builder()
                .id(BATCH_ID)
                .hospitalId(HOSPITAL_ID)
                .medicineId(MEDICINE_ID)
                .batchNumber(BATCH_NUMBER)
                .quantity(50)
                .expiryDate(LocalDate.now().plusDays(60))
                .build();

        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                HOSPITAL_ID, MEDICINE_ID, BATCH_NUMBER
        )).thenReturn(Optional.of(existing));

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> inventoryService.upsertBatch(validRequest(100))
        );

        verify(batches, never()).save(any());
        verify(movements, never()).save(any());
    }

    @Test
    void upsertBatchShouldThrowWhenHospitalDoesNotExist() {
        when(hospitals.findById(HOSPITAL_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> inventoryService.upsertBatch(validRequest(100))
        );

        verify(medicines, never()).findById(any());
        verify(batches, never()).save(any());
    }

    @Test
    void upsertBatchShouldThrowWhenMedicineDoesNotExist() {
        when(medicines.findById(MEDICINE_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> inventoryService.upsertBatch(validRequest(100))
        );

        verify(batches, never()).save(any());
    }

    @Test
    void upsertBatchShouldRejectUnauthorizedHospitalAccess() {
        doThrow(new AccessDeniedException("Access denied"))
                .when(access).assertHospitalAccess(HOSPITAL_ID);

        assertThrows(
                AccessDeniedException.class,
                () -> inventoryService.upsertBatch(validRequest(100))
        );

        verifyNoInteractions(hospitals, medicines, batches, movements);
    }

    @Test
    void upsertBatchShouldAllowZeroQuantityForNewBatch() {
        when(batches.findByHospitalIdAndMedicineIdAndBatchNumber(
                HOSPITAL_ID, MEDICINE_ID, BATCH_NUMBER
        )).thenReturn(Optional.empty());

        when(batches.save(any(InventoryBatch.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        InventoryBatch result =
                inventoryService.upsertBatch(validRequest(0));

        assertEquals(0, result.getQuantity());
        assertEquals(BatchStatus.AVAILABLE, result.getStatus());

        verify(movements, never()).save(any(StockMovement.class));
        verify(access, never()).current();
    }
}