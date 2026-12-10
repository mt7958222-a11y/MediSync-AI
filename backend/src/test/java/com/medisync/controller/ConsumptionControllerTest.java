package com.medisync.controller;

import com.medisync.entity.ConsumptionRecord;
import com.medisync.entity.Hospital;
import com.medisync.repository.ConsumptionRecordRepository;
import com.medisync.repository.HospitalRepository;
import com.medisync.repository.MedicineRepository;
import com.medisync.service.AccessService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ConsumptionControllerTest {

    private final ConsumptionRecordRepository records =
            mock(ConsumptionRecordRepository.class);
    private final HospitalRepository hospitals =
            mock(HospitalRepository.class);
    private final MedicineRepository medicines =
            mock(MedicineRepository.class);
    private final AccessService access =
            mock(AccessService.class);

    private final ConsumptionController controller =
            new ConsumptionController(records, hospitals, medicines, access);

    private ConsumptionRecord validRecord() {
        ConsumptionRecord record = mock(ConsumptionRecord.class);

        when(record.getHospitalId()).thenReturn("h1");
        when(record.getMedicineId()).thenReturn("m1");
        when(record.getDate()).thenReturn(LocalDate.now());
        when(record.getQuantityUsed()).thenReturn(5);

        return record;
    }

    private Hospital validHospital() {
        return Hospital.builder().simulated(false).build();
    }

    private void prepareValidCreation() {
        when(hospitals.findById("h1"))
                .thenReturn(Optional.of(validHospital()));
        when(medicines.existsById("m1")).thenReturn(true);
    }

    @Test
    void listReturnsAllRecordsWhenScopeIsNull() {
        ConsumptionRecord r1 = mock(ConsumptionRecord.class);
        ConsumptionRecord r2 = mock(ConsumptionRecord.class);

        when(access.scope(null)).thenReturn(null);
        when(records.findAll()).thenReturn(List.of(r1, r2));

        assertEquals(2, controller.list(null).size());
        verify(records).findAll();
    }

    @Test
    void listFiltersRecordsByVisibleHospitals() {
        ConsumptionRecord r1 = mock(ConsumptionRecord.class);
        ConsumptionRecord r2 = mock(ConsumptionRecord.class);
        ConsumptionRecord r3 = mock(ConsumptionRecord.class);

        when(r1.getHospitalId()).thenReturn("h1");
        when(r2.getHospitalId()).thenReturn("h2");
        when(r3.getHospitalId()).thenReturn("h3");

        when(access.scope("h1")).thenReturn(Set.of("h1", "h3"));
        when(records.findAll()).thenReturn(List.of(r1, r2, r3));

        List<ConsumptionRecord> result = controller.list("h1");

        assertEquals(2, result.size());
        assertTrue(result.contains(r1));
        assertTrue(result.contains(r3));
        assertFalse(result.contains(r2));
    }

    @Test
    void createRejectsNullHospitalId() {
        ConsumptionRecord record = validRecord();
        when(record.getHospitalId()).thenReturn(null);

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void createRejectsBlankHospitalId() {
        ConsumptionRecord record = validRecord();
        when(record.getHospitalId()).thenReturn(" ");

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void createRejectsUnknownHospital() {
        ConsumptionRecord record = validRecord();

        when(hospitals.findById("h1")).thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verify(access).assertHospitalAccess("h1");
    }

    @Test
    void createRejectsHospitalWithoutClassification() {
        ConsumptionRecord record = validRecord();
        Hospital hospital = Hospital.builder().simulated(null).build();
        when(hospitals.findById("h1"))
                .thenReturn(Optional.of(hospital));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.CONFLICT, ex.getStatusCode());
    }

    @Test
    void createRejectsNullMedicineId() {
        ConsumptionRecord record = validRecord();
        when(record.getMedicineId()).thenReturn(null);
        prepareValidCreation();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verify(medicines, never()).existsById(anyString());
    }

    @Test
    void createRejectsBlankMedicineId() {
        ConsumptionRecord record = validRecord();
        when(record.getMedicineId()).thenReturn(" ");
        prepareValidCreation();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void createRejectsUnknownMedicine() {
        ConsumptionRecord record = validRecord();
        when(medicines.existsById("m1")).thenReturn(false);
        when(hospitals.findById("h1"))
                .thenReturn(Optional.of(validHospital()));

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
    }

    @Test
    void createRejectsNullDate() {
        ConsumptionRecord record = validRecord();
        when(record.getDate()).thenReturn(null);
        prepareValidCreation();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void createRejectsFutureDate() {
        ConsumptionRecord record = validRecord();
        when(record.getDate()).thenReturn(LocalDate.now().plusDays(1));
        prepareValidCreation();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void createRejectsZeroOrNegativeQuantity() {
        ConsumptionRecord record = validRecord();
        when(record.getQuantityUsed()).thenReturn(0);
        prepareValidCreation();

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> controller.create(record));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatusCode());
    }

    @Test
    void createSavesValidRecordAndUsesHospitalClassification() {
        ConsumptionRecord record = validRecord();
        prepareValidCreation();

        when(records.save(record)).thenReturn(record);

        ConsumptionRecord result = controller.create(record);

        assertSame(record, result);
        verify(record).setId(null);
        verify(record).setSimulated(false);
        verify(records).save(record);
        verify(access).assertHospitalAccess("h1");
    }
}
