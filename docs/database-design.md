# Database design (MongoDB)

| Collection | Key fields |
|---|---|
| users | name, email (unique), passwordHash, role, hospitalId |
| hospitals | name, facilityCode, address, latitude, longitude, active |
| medicines | name, strength, dosageForm, unit, supplierLeadTimeDays, safetyStockDays, targetStockDays |
| inventory_batches | hospitalId, medicineId, batchNumber (unique per facility+medicine), quantity, expiryDate, status |
| consumption_records | hospitalId, medicineId, date, quantityUsed, simulated |
| stock_movements | type, quantity (signed), batchId, reference, performedBy (audit trail) |
| transfer_proposals | source/destination hospital, medicineId, batchId, quantity, status, createdBy, decidedBy |

Inventory is stored per batch. A proposed transfer is not stock until approved and the movements are written.
