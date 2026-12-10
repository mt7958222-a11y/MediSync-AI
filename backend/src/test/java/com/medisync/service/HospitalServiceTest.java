package com.medisync.service;

import com.medisync.entity.Hospital;
import com.medisync.exception.InvalidInventoryOperationException;
import com.medisync.repository.HospitalRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HospitalServiceTest {

    @Mock
    private HospitalRepository hospitals;

    @Mock
    private AccessService access;

    @InjectMocks
    private HospitalService hospitalService;

    private Hospital validHospital() {
        return Hospital.builder()
                .id("old-id")
                .name("  City Hospital  ")
                .facilityCode("  CITY-001  ")
                .address("  Main Road, Prayagraj  ")
                .latitude(25.4358)
                .longitude(81.8463)
                .active(false)
                .simulated(false)
                .build();
    }

    @Test
    void listVisibleShouldReturnAllHospitalsForAdmin() {
        List<Hospital> expected = List.of(
                Hospital.builder().id("1").name("Hospital A").build(),
                Hospital.builder().id("2").name("Hospital B").build()
        );

        when(access.visibleHospitalIds()).thenReturn(null);
        when(hospitals.findAll()).thenReturn(expected);

        List<Hospital> result = hospitalService.listVisible();

        assertEquals(expected, result);
        assertEquals(2, result.size());

        verify(access).visibleHospitalIds();
        verify(hospitals).findAll();
        verify(hospitals, never()).findAllById(anySet());
    }

    @Test
    void listVisibleShouldReturnOnlyVisibleHospitals() {
        Set<String> visibleIds = Set.of("hospital-1", "hospital-2");

        List<Hospital> expected = List.of(
                Hospital.builder().id("hospital-1").build(),
                Hospital.builder().id("hospital-2").build()
        );

        when(access.visibleHospitalIds()).thenReturn(visibleIds);
        when(hospitals.findAllById(visibleIds)).thenReturn(expected);

        List<Hospital> result = hospitalService.listVisible();

        assertEquals(expected, result);
        verify(hospitals).findAllById(visibleIds);
        verify(hospitals, never()).findAll();
    }

    @Test
    void listVisibleShouldReturnEmptyListWhenNoHospitalsAreVisible() {
        Set<String> visibleIds = Set.of();

        when(access.visibleHospitalIds()).thenReturn(visibleIds);
        when(hospitals.findAllById(visibleIds)).thenReturn(List.of());

        List<Hospital> result = hospitalService.listVisible();

        assertNotNull(result);
        assertTrue(result.isEmpty());
        verify(hospitals).findAllById(visibleIds);
    }

    @Test
    void createShouldSaveValidHospital() {
        Hospital hospital = validHospital();

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(false);

        when(hospitals.save(any(Hospital.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Hospital result = hospitalService.create(hospital);

        assertNull(result.getId());
        assertEquals("City Hospital", result.getName());
        assertEquals("CITY-001", result.getFacilityCode());
        assertEquals("Main Road, Prayagraj", result.getAddress());
        assertTrue(result.isActive());

        verify(hospitals).existsByFacilityCodeIgnoreCase("CITY-001");
        verify(hospitals).save(hospital);
    }

    @Test
    void createShouldRejectNullName() {
        Hospital hospital = validHospital();
        hospital.setName(null);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectBlankName() {
        Hospital hospital = validHospital();
        hospital.setName("   ");

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectNullFacilityCode() {
        Hospital hospital = validHospital();
        hospital.setFacilityCode(null);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectBlankFacilityCode() {
        Hospital hospital = validHospital();
        hospital.setFacilityCode("   ");

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectNullAddress() {
        Hospital hospital = validHospital();
        hospital.setAddress(null);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectBlankAddress() {
        Hospital hospital = validHospital();
        hospital.setAddress("   ");

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectDuplicateFacilityCode() {
        Hospital hospital = validHospital();

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(true);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectLatitudeBelowMinimum() {
        Hospital hospital = validHospital();
        hospital.setLatitude(-90.01);

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(false);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectLatitudeAboveMaximum() {
        Hospital hospital = validHospital();
        hospital.setLatitude(90.01);

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(false);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectLongitudeBelowMinimum() {
        Hospital hospital = validHospital();
        hospital.setLongitude(-180.01);

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(false);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldRejectLongitudeAboveMaximum() {
        Hospital hospital = validHospital();
        hospital.setLongitude(180.01);

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(false);

        assertThrows(
                InvalidInventoryOperationException.class,
                () -> hospitalService.create(hospital)
        );

        verify(hospitals, never()).save(any());
    }

    @Test
    void createShouldAcceptBoundaryCoordinates() {
        Hospital hospital = validHospital();
        hospital.setLatitude(90);
        hospital.setLongitude(-180);

        when(hospitals.existsByFacilityCodeIgnoreCase("CITY-001"))
                .thenReturn(false);

        when(hospitals.save(any(Hospital.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        Hospital result = hospitalService.create(hospital);

        assertEquals(90, result.getLatitude());
        assertEquals(-180, result.getLongitude());
        assertTrue(result.isActive());

        verify(hospitals).save(hospital);
    }
}