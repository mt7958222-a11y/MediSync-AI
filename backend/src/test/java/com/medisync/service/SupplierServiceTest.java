package com.medisync.service;

import com.medisync.dto.CreateSupplierRequest;
import com.medisync.entity.Supplier;
import com.medisync.repository.SupplierRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SupplierServiceTest {

    @Mock
    private SupplierRepository supplierRepository;

    @InjectMocks
    private SupplierService supplierService;

    @Test
    void createSupplierShouldSaveAllFieldsAndSetActiveTrue() {
        CreateSupplierRequest request = new CreateSupplierRequest(
                "ABC Pharma",
                "Rahul Sharma",
                "abc@pharma.com",
                "9876543210",
                "Delhi",
                "GST123456"
        );

        when(supplierRepository.existsByEmail("abc@pharma.com"))
                .thenReturn(false);

        when(supplierRepository.save(any(Supplier.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Supplier result = supplierService.createSupplier(request);

        assertEquals("ABC Pharma", result.getName());
        assertEquals("Rahul Sharma", result.getContactPerson());
        assertEquals("abc@pharma.com", result.getEmail());
        assertEquals("9876543210", result.getPhone());
        assertEquals("Delhi", result.getAddress());
        assertEquals("GST123456", result.getGstNumber());
        assertTrue(result.isActive());
        assertNotNull(result.getCreatedAt());

        verify(supplierRepository).existsByEmail("abc@pharma.com");
        verify(supplierRepository).save(any(Supplier.class));
    }

    @Test
    void createSupplierShouldThrowConflictWhenEmailAlreadyExists() {
        CreateSupplierRequest request = new CreateSupplierRequest(
                "ABC Pharma",
                "Rahul Sharma",
                "abc@pharma.com",
                "9876543210",
                "Delhi",
                "GST123456"
        );

        when(supplierRepository.existsByEmail("abc@pharma.com"))
                .thenReturn(true);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> supplierService.createSupplier(request)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertEquals(
                "Supplier with this email already exists",
                exception.getReason()
        );

        verify(supplierRepository, never()).save(any(Supplier.class));
    }

    @Test
    void createSupplierShouldAllowNullEmail() {
        CreateSupplierRequest request = new CreateSupplierRequest(
                "ABC Pharma",
                "Rahul Sharma",
                null,
                "9876543210",
                "Delhi",
                "GST123456"
        );

        when(supplierRepository.save(any(Supplier.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Supplier result = supplierService.createSupplier(request);

        assertEquals("ABC Pharma", result.getName());
        assertNull(result.getEmail());
        assertTrue(result.isActive());

        verify(supplierRepository, never()).existsByEmail(anyString());
        verify(supplierRepository).save(any(Supplier.class));
    }

    @Test
    void createSupplierShouldAllowBlankEmail() {
        CreateSupplierRequest request = new CreateSupplierRequest(
                "ABC Pharma",
                "Rahul Sharma",
                "   ",
                "9876543210",
                "Delhi",
                "GST123456"
        );

        when(supplierRepository.save(any(Supplier.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Supplier result = supplierService.createSupplier(request);

        assertEquals("ABC Pharma", result.getName());
        assertEquals("   ", result.getEmail());
        assertTrue(result.isActive());

        verify(supplierRepository, never()).existsByEmail(anyString());
        verify(supplierRepository).save(any(Supplier.class));
    }

    @Test
    void getActiveSuppliersShouldReturnSupplierList() {
        Supplier supplier1 = new Supplier();
        supplier1.setName("ABC Pharma");

        Supplier supplier2 = new Supplier();
        supplier2.setName("XYZ Medical");

        List<Supplier> suppliers = List.of(supplier1, supplier2);

        when(supplierRepository.findByActiveTrue())
                .thenReturn(suppliers);

        List<Supplier> result = supplierService.getActiveSuppliers();

        assertEquals(2, result.size());
        assertEquals("ABC Pharma", result.get(0).getName());
        assertEquals("XYZ Medical", result.get(1).getName());

        verify(supplierRepository).findByActiveTrue();
    }

    @Test
    void getActiveSuppliersShouldReturnEmptyListWhenNoActiveSuppliersExist() {
        when(supplierRepository.findByActiveTrue())
                .thenReturn(List.of());

        List<Supplier> result = supplierService.getActiveSuppliers();

        assertNotNull(result);
        assertTrue(result.isEmpty());

        verify(supplierRepository).findByActiveTrue();
    }
}