/** Demo data the API starts with.*/

import type { ParkingRequest } from '@cargovibe/shared';

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * ISO timestamp `hours` from now. Negative values are in the past.
 * Times are relative rather than hardcoded so the demo data never goes stale -
 */
function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * MILLISECONDS_PER_HOUR).toISOString();
}

/**
 * Ids are fixed and readable rather than UUIDs.
 * Real requests created through the API get generated UUIDs.
 */
export function createSeedParkingRequests(): ParkingRequest[] {
  return [
    {
      id: 'parking_1001',
      driverName: 'Hans Bauer',
      licensePlate: 'HH-CV 1234',
      truckType: 'semi',
      requestedFrom: hoursFromNow(2),
      requestedUntil: hoursFromNow(14),
      status: 'pending',
      note: 'Kuehlauflieger, Stromanschluss benoetigt',
    },
    {
      id: 'parking_1002',
      driverName: 'Miriam Kessler',
      licensePlate: 'MS-TR 890',
      truckType: 'solo',
      requestedFrom: hoursFromNow(5),
      requestedUntil: hoursFromNow(11),
      status: 'pending',
    },
    {
      id: 'parking_1003',
      driverName: 'Piotr Nowak',
      licensePlate: 'HH-LG 4471',
      truckType: 'tanker',
      requestedFrom: hoursFromNow(8),
      requestedUntil: hoursFromNow(20),
      status: 'pending',
      note: 'ADR Klasse 3, Gefahrgut',
    },
    {
      id: 'parking_1004',
      driverName: 'Ayse Demir',
      licensePlate: 'NI-VK 2210',
      truckType: 'semi',
      requestedFrom: hoursFromNow(26),
      requestedUntil: hoursFromNow(38),
      status: 'pending',
    },
    {
      id: 'parking_1005',
      driverName: 'Dragan Ilic',
      licensePlate: 'HB-SP 7788',
      truckType: 'semi',
      requestedFrom: hoursFromNow(1),
      requestedUntil: hoursFromNow(13),
      status: 'approved',
      parkingSpotId: 'A-12',
      note: 'Ankunft ggf. verspaetet',
    },
    {
      id: 'parking_1006',
      driverName: 'Lukas Fischer',
      licensePlate: 'MS-KL 3095',
      truckType: 'solo',
      requestedFrom: hoursFromNow(3),
      requestedUntil: hoursFromNow(9),
      status: 'approved',
      parkingSpotId: 'B-04',
    },
    {
      id: 'parking_1007',
      driverName: 'Ion Popescu',
      licensePlate: 'HH-RE 5512',
      truckType: 'tanker',
      requestedFrom: hoursFromNow(12),
      requestedUntil: hoursFromNow(30),
      status: 'approved',
      parkingSpotId: 'C-01',
      note: 'Tankreinigung vor Abfahrt eingeplant',
    },
    {
      id: 'parking_1008',
      driverName: 'Marek Kowalski',
      licensePlate: 'HH-DP 6620',
      truckType: 'semi',
      requestedFrom: hoursFromNow(-3),
      requestedUntil: hoursFromNow(9),
      status: 'checked_in',
      parkingSpotId: 'A-07',
    },
    {
      id: 'parking_1009',
      driverName: 'Stefan Brandt',
      licensePlate: 'OS-GT 1180',
      truckType: 'solo',
      requestedFrom: hoursFromNow(-6),
      requestedUntil: hoursFromNow(2),
      status: 'checked_in',
      parkingSpotId: 'B-11',
      note: 'Fahrerwechsel vor Ort',
    },
    {
      id: 'parking_1010',
      driverName: 'Elena Marinescu',
      licensePlate: 'MS-BF 4402',
      truckType: 'semi',
      requestedFrom: hoursFromNow(-28),
      requestedUntil: hoursFromNow(-16),
      status: 'checked_out',
      parkingSpotId: 'A-03',
    },
    {
      id: 'parking_1011',
      driverName: 'Tomas Varga',
      licensePlate: 'HH-WS 9931',
      truckType: 'tanker',
      requestedFrom: hoursFromNow(-20),
      requestedUntil: hoursFromNow(-8),
      status: 'checked_out',
      parkingSpotId: 'C-05',
      note: 'Ohne Beanstandung abgereist',
    },
    {
      id: 'parking_1012',
      driverName: 'Nils Andersen',
      licensePlate: 'SH-QP 7043',
      truckType: 'solo',
      requestedFrom: hoursFromNow(4),
      requestedUntil: hoursFromNow(52),
      status: 'rejected',
      note: 'Maximale Standzeit von 24 Stunden ueberschritten',
    },
  ];
}
