package com.medisync.service;

import com.medisync.entity.Medicine;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.repository.MedicineRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MedicineServiceTest {

    @Mock
    private MedicineRepository medicines;

    @InjectMocks
    private MedicineService medicineService;

    @Test
    void listShouldReturnAllMedicines() {
        List<Medicine> expected = List.of(
                Medicine.builder().id("1").name("Paracetamol").build(),
                Medicine.builder().id("2").name("Amoxicillin").build()
        );

        when(medicines.findAll()).thenReturn(expected);

        List<Medicine> result = medicineService.list();

        assertEquals(2, result.size());
        assertEquals(expected, result);
        verify(medicines).findAll();
    }

    @Test
    void listShouldReturnEmptyListWhenNoMedicinesExist() {
        when(medicines.findAll()).thenReturn(List.of());

        List<Medicine> result = medicineService.list();

        assertNotNull(result);
        assertTrue(result.isEmpty());
        verify(medicines).findAll();
    }

    @Test
    void createShouldSaveValidMedicine() {
        Medicine medicine = Medicine.builder()
                .id("old-id")
                .name("Paracetamol")
                .genericName("Acetaminophen")
                .strength("500mg")
                .dosageForm("Tablet")
                .unit("Strip")
                .category("Analgesic")
                .supplierLeadTimeDays(5)
                .safetyStockDays(4)
                .targetStockDays(30)
                .build();

        when(medicines.save(any(Medicine.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Medicine result = medicineService.create(medicine);

        assertEquals("Paracetamol", result.getName());
        assertEquals("Acetaminophen", result.getGenericName());
        assertNull(result.getId());

        assertEquals(5, result.getSupplierLeadTimeDays());
        assertEquals(4, result.getSafetyStockDays());
        assertEquals(30, result.getTargetStockDays());

        verify(medicines).save(medicine);
    }

    @Test
    void createShouldRejectNullMedicineName() {
        Medicine medicine = Medicine.builder()
                .name(null)
                .build();

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> medicineService.create(medicine)
        );

        verify(medicines, never()).save(any());
    }

    @Test
    void createShouldRejectBlankMedicineName() {
        Medicine medicine = Medicine.builder()
                .name("   ")
                .build();

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> medicineService.create(medicine)
        );

        verify(medicines, never()).save(any());
    }

    @Test
    void createShouldApplyAllDefaultPlanningValues() {
        Medicine medicine = Medicine.builder()
                .name("Ibuprofen")
                .supplierLeadTimeDays(0)
                .safetyStockDays(0)
                .targetStockDays(0)
                .build();

        when(medicines.save(any(Medicine.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Medicine result = medicineService.create(medicine);

        assertEquals(7, result.getSupplierLeadTimeDays());
        assertEquals(3, result.getSafetyStockDays());
        assertEquals(21, result.getTargetStockDays());

        verify(medicines).save(medicine);
    }

    @Test
    void createShouldApplyDefaultsForNegativePlanningValues() {
        Medicine medicine = Medicine.builder()
                .name("Azithromycin")
                .supplierLeadTimeDays(-5)
                .safetyStockDays(-2)
                .targetStockDays(-10)
                .build();

        when(medicines.save(any(Medicine.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Medicine result = medicineService.create(medicine);

        assertEquals(7, result.getSupplierLeadTimeDays());
        assertEquals(3, result.getSafetyStockDays());
        assertEquals(21, result.getTargetStockDays());
    }

    @Test
    void createShouldPreservePositivePlanningValues() {
        Medicine medicine = Medicine.builder()
                .name("Cetirizine")
                .supplierLeadTimeDays(10)
                .safetyStockDays(6)
                .targetStockDays(45)
                .build();

        when(medicines.save(any(Medicine.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Medicine result = medicineService.create(medicine);

        assertEquals(10, result.getSupplierLeadTimeDays());
        assertEquals(6, result.getSafetyStockDays());
        assertEquals(45, result.getTargetStockDays());
    }
}