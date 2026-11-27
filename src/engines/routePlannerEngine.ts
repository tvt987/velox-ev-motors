import {
  PETROL_REFERENCE_VND_PER_LITER,
  SUPERCHARGER_TARIFF_VND_PER_KWH,
} from '../data/veloxCatalog';
import type {
  BuildConfig,
  RouteId,
  RoutePlannerInput,
  RoutePlanResult,
  SuperchargerStopPlan,
  VietnamRouteSpec,
} from '../types/velox';
import {
  computeAirDensity,
  computeBatteryThermalFactor,
  computeBuildSpec,
  computeHvacPowerKw,
} from './evPhysics';

const GRAVITY_MS2 = 9.80665;
const USABLE_BATTERY_FRACTION = 0.95;
const DRIVETRAIN_EFFICIENCY = 0.91;
const BASE_AUX_POWER_KW = 0.45;
const PASSENGER_AVG_KG = 75;
const LUGGAGE_PER_EXTRA_PAX_KG = 12;
const MIN_SAFE_ARRIVAL_SOC_PCT = 15;
const DC_LOSS_FACTOR = 1.08;

export const VIETNAM_SUPERCHARGER_ROUTES: VietnamRouteSpec[] = [
  {
    id: 'hcm-phanthiet',
    region: 'south',
    originEn: 'Ho Chi Minh City',
    originVi: 'TP.HCM',
    destinationEn: 'Phan Thiet',
    destinationVi: 'Phan Thiết',
    highwayEn: 'CT01 Dau Giay – Phan Thiet Expressway',
    highwayVi: 'Cao tốc CT01 Dầu Giây – Phan Thiết',
    distanceKm: 198,
    elevationGainM: 120,
    typicalAmbientC: 33,
    originCoords: [194, 464],
    destinationCoords: [240, 444],
    waypoints: [
      [194, 464],
      [216, 456],
      [240, 444],
    ],
    elevationProfile: [12, 35, 68, 95, 112, 85, 45, 18],
    superchargers: [
      {
        id: 'sc-daugiay',
        nameEn: 'Dau Giay CT01 Hub (350 kW)',
        nameVi: 'Trạm Siêu Sạc Dầu Giây CT01 (350 kW)',
        distanceFromStartKm: 72,
        powerKw: 350,
        stalls: 12,
        mapX: 214,
        mapY: 456,
      },
      {
        id: 'sc-hamtan',
        nameEn: 'Ham Tan Coastal Hub (350 kW)',
        nameVi: 'Trạm Siêu Sạc Hàm Tân (350 kW)',
        distanceFromStartKm: 146,
        powerKw: 350,
        stalls: 8,
        mapX: 229,
        mapY: 449,
      },
    ],
  },
  {
    id: 'hcm-dalat',
    region: 'south',
    originEn: 'Ho Chi Minh City',
    originVi: 'TP.HCM',
    destinationEn: 'Da Lat',
    destinationVi: 'Đà Lạt',
    highwayEn: 'CT01 Dau Giay – QL20 Bao Loc & Prenn Pass',
    highwayVi: 'Cao tốc Dầu Giây – QL20 Đèo Bảo Lộc & Prenn',
    distanceKm: 308,
    elevationGainM: 1520,
    typicalAmbientC: 21,
    originCoords: [194, 464],
    destinationCoords: [232, 412],
    waypoints: [
      [194, 464],
      [212, 452],
      [220, 434],
      [232, 412],
    ],
    elevationProfile: [15, 70, 140, 320, 820, 950, 1180, 1520],
    superchargers: [
      {
        id: 'sc-dl-daugiay',
        nameEn: 'Dau Giay Interchange (350 kW)',
        nameVi: 'Siêu Sạc Ngã Ba Dầu Giây (350 kW)',
        distanceFromStartKm: 74,
        powerKw: 350,
        stalls: 12,
        mapX: 211,
        mapY: 452,
      },
      {
        id: 'sc-baoloc',
        nameEn: 'Bao Loc Highland Lounge (350 kW)',
        nameVi: 'Siêu Sạc Cao Nguyên Bảo Lộc (350 kW)',
        distanceFromStartKm: 192,
        powerKw: 350,
        stalls: 10,
        mapX: 221,
        mapY: 433,
      },
    ],
  },
  {
    id: 'hcm-nhatrang',
    region: 'south',
    originEn: 'Ho Chi Minh City',
    originVi: 'TP.HCM',
    destinationEn: 'Nha Trang',
    destinationVi: 'Nha Trang',
    highwayEn: 'CT01 Phan Thiet – Vinh Hao – Cam Lam Expressway',
    highwayVi: 'Cao tốc CT01 Phan Thiết – Vĩnh Hảo – Cam Lâm',
    distanceKm: 432,
    elevationGainM: 480,
    typicalAmbientC: 32,
    originCoords: [194, 464],
    destinationCoords: [274, 392],
    waypoints: [
      [194, 464],
      [240, 444],
      [264, 422],
      [274, 392],
    ],
    elevationProfile: [12, 95, 180, 290, 410, 320, 140, 25],
    superchargers: [
      {
        id: 'sc-nt-phanthiet',
        nameEn: 'Phan Thiet CT01 SuperHub (350 kW)',
        nameVi: 'Trạm Siêu Sạc Phan Thiết CT01 (350 kW)',
        distanceFromStartKm: 196,
        powerKw: 350,
        stalls: 16,
        mapX: 240,
        mapY: 444,
      },
      {
        id: 'sc-camranh',
        nameEn: 'Cam Ranh Bay SuperHub (350 kW)',
        nameVi: 'Trạm Siêu Sạc Vịnh Cam Ranh (350 kW)',
        distanceFromStartKm: 352,
        powerKw: 350,
        stalls: 12,
        mapX: 268,
        mapY: 412,
      },
    ],
  },
  {
    id: 'hn-halong',
    region: 'north',
    originEn: 'Hanoi',
    originVi: 'Hà Nội',
    destinationEn: 'Ha Long',
    destinationVi: 'Hạ Long',
    highwayEn: 'CT04 Hanoi – Hai Phong – Ha Long Expressway',
    highwayVi: 'Cao tốc CT04 Hà Nội – Hải Phòng – Hạ Long',
    distanceKm: 156,
    elevationGainM: 85,
    typicalAmbientC: 25,
    originCoords: [175, 92],
    destinationCoords: [224, 96],
    waypoints: [
      [175, 92],
      [201, 98],
      [224, 96],
    ],
    elevationProfile: [18, 22, 34, 48, 65, 52, 30, 15],
    superchargers: [
      {
        id: 'sc-haiphong',
        nameEn: 'Hai Phong CT04 Oasis (350 kW)',
        nameVi: 'Trạm Siêu Sạc Hải Phòng CT04 (350 kW)',
        distanceFromStartKm: 98,
        powerKw: 350,
        stalls: 12,
        mapX: 202,
        mapY: 98,
      },
    ],
  },
  {
    id: 'hn-sapa',
    region: 'north',
    originEn: 'Hanoi',
    originVi: 'Hà Nội',
    destinationEn: 'Sa Pa',
    destinationVi: 'Sa Pa',
    highwayEn: 'CT05 Noi Bai – Lao Cai & QL4D Alpine Ascent',
    highwayVi: 'Cao tốc CT05 Nội Bài – Lào Cai & Đèo QL4D',
    distanceKm: 318,
    elevationGainM: 1650,
    typicalAmbientC: 14,
    originCoords: [175, 92],
    destinationCoords: [125, 42],
    waypoints: [
      [175, 92],
      [158, 74],
      [139, 55],
      [125, 42],
    ],
    elevationProfile: [20, 95, 180, 260, 410, 740, 1280, 1650],
    superchargers: [
      {
        id: 'sc-yenbai',
        nameEn: 'Yen Bai CT05 Plaza (350 kW)',
        nameVi: 'Siêu Sạc Cao Tốc Yên Bái CT05 (350 kW)',
        distanceFromStartKm: 148,
        powerKw: 350,
        stalls: 10,
        mapX: 155,
        mapY: 71,
      },
      {
        id: 'sc-laocai',
        nameEn: 'Lao Cai Alpine Gateway (350 kW)',
        nameVi: 'Siêu Sạc Cửa Ngõ Lào Cai (350 kW)',
        distanceFromStartKm: 268,
        powerKw: 350,
        stalls: 12,
        mapX: 136,
        mapY: 51,
      },
    ],
  },
  {
    id: 'dn-quynhon',
    region: 'central',
    originEn: 'Da Nang',
    originVi: 'Đà Nẵng',
    destinationEn: 'Quy Nhon',
    destinationVi: 'Quy Nhơn',
    highwayEn: 'CT01 Da Nang – Quang Ngai – Hoai Nhon Corridor',
    highwayVi: 'Cao tốc CT01 Đà Nẵng – Quảng Ngãi – Hoài Nhơn',
    distanceKm: 302,
    elevationGainM: 360,
    typicalAmbientC: 30,
    originCoords: [248, 252],
    destinationCoords: [272, 330],
    waypoints: [
      [248, 252],
      [259, 282],
      [268, 308],
      [272, 330],
    ],
    elevationProfile: [14, 65, 155, 240, 360, 220, 110, 22],
    superchargers: [
      {
        id: 'sc-quangngai',
        nameEn: 'Quang Ngai CT01 Hub (350 kW)',
        nameVi: 'Trạm Siêu Sạc Quảng Ngãi CT01 (350 kW)',
        distanceFromStartKm: 136,
        powerKw: 350,
        stalls: 10,
        mapX: 259,
        mapY: 284,
      },
      {
        id: 'sc-bongson',
        nameEn: 'Bong Son Coastal Hub (350 kW)',
        nameVi: 'Trạm Siêu Sạc Bồng Sơn (350 kW)',
        distanceFromStartKm: 224,
        powerKw: 350,
        stalls: 8,
        mapX: 268,
        mapY: 309,
      },
    ],
  },
];

export function getVietnamRouteById(routeId: RouteId): VietnamRouteSpec {
  return (
    VIETNAM_SUPERCHARGER_ROUTES.find((r) => r.id === routeId) ??
    VIETNAM_SUPERCHARGER_ROUTES[1]
  );
}

/**
 * Exact gravitational potential energy climb penalty in kWh:
 * E_climb = (m * g * deltaH) / (3,600,000 * eta_drivetrain)
 */
export function computeClimbEnergyKwh(
  totalMassKg: number,
  elevationGainM: number,
  drivetrainEfficiency = DRIVETRAIN_EFFICIENCY,
): number {
  const safeMass = Math.max(800, totalMassKg);
  const safeGain = Math.max(0, elevationGainM);
  const kwh = (safeMass * GRAVITY_MS2 * safeGain) / (3_600_000 * drivetrainEfficiency);
  return Number(kwh.toFixed(2));
}

/**
 * Realistic 800V DC Supercharger time curve (10–80% fast plateau, tapered above 80%).
 */
export function computeSuperchargeMinutes(
  startSocPct: number,
  targetSocPct: number,
  stationPowerKw: number,
  vehiclePeakKw: number,
  rated10to80Min: number,
): number {
  const start = Math.max(2, Math.min(95, startSocPct));
  const target = Math.max(start, Math.min(95, targetSocPct));
  const deltaSoc = target - start;
  if (deltaSoc <= 0) return 0;

  const effectivePeak = Math.min(stationPowerKw, vehiclePeakKw);
  const powerScale = vehiclePeakKw / Math.max(100, effectivePeak);

  // Portion within 10-80% rapid plateau vs tapered portion above 80%
  const fastDelta = Math.max(0, Math.min(target, 80) - start);
  const taperDelta = Math.max(0, target - Math.max(start, 80));

  const fastMins = (fastDelta / 70) * rated10to80Min * powerScale;
  // Above 80% SOC lithium-ion/solid-state charge rate tapers ~2.1x slower
  const taperMins = (taperDelta / 70) * rated10to80Min * 2.1 * powerScale;

  return Math.max(4, Math.round(fastMins + taperMins));
}

/**
 * Deterministic Vietnam Inter-City EV Supercharger Route & Charging Physics Simulator.
 */
export function planVietnamEvRoute(
  config: BuildConfig,
  input: RoutePlannerInput,
): RoutePlanResult {
  const spec = computeBuildSpec(config);
  const route = getVietnamRouteById(input.routeId);

  const speedKmh = Math.max(60, Math.min(140, input.speedKmh));
  const passengers = Math.max(1, Math.min(5, Math.round(input.passengers)));
  const departureSocPct = Math.max(40, Math.min(100, Math.round(input.departureSocPct)));
  const chargingTariff = input.chargingTariffVndPerKwh ?? SUPERCHARGER_TARIFF_VND_PER_KWH;
  const petrolPrice = input.petrolPriceVndPerLiter ?? PETROL_REFERENCE_VND_PER_LITER;

  const payloadKg = passengers * PASSENGER_AVG_KG + Math.max(0, passengers - 1) * LUGGAGE_PER_EXTRA_PAX_KG;
  const totalMassKg = spec.effectiveWeightKg + payloadKg;

  const speedMs = speedKmh / 3.6;
  const airDensity = computeAirDensity(route.typicalAmbientC);
  const thermalFactor = computeBatteryThermalFactor(route.typicalAmbientC);
  const usableBatteryKwh = Number(
    (spec.model.batteryGrossKwh * USABLE_BATTERY_FRACTION * thermalFactor).toFixed(1),
  );

  // Flat cruise energy over route distance
  const aeroPowerKw =
    (0.5 * airDensity * spec.effectiveCd * spec.model.frontalAreaM2 * speedMs * speedMs * speedMs) /
    1000;
  const rollingPowerKw =
    (spec.rollingResistanceCoeff * totalMassKg * GRAVITY_MS2 * speedMs) / 1000;
  const hvacAuxPowerKw = BASE_AUX_POWER_KW + computeHvacPowerKw(route.typicalAmbientC, input.hvacMode);
  const flatBatteryPowerKw = (aeroPowerKw + rollingPowerKw) / DRIVETRAIN_EFFICIENCY + hvacAuxPowerKw;

  const driveHours = route.distanceKm / speedKmh;
  const flatEnergyKwh = Number((flatBatteryPowerKw * driveHours).toFixed(2));
  const climbEnergyKwh = computeClimbEnergyKwh(totalMassKg, route.elevationGainM);

  const totalTripEnergyKwh = Number((flatEnergyKwh + climbEnergyKwh).toFixed(2));
  const avgWhPerKm = Math.round((totalTripEnergyKwh / route.distanceKm) * 1000);

  const singleChargeArrivalSocPct = Math.round(
    departureSocPct - (totalTripEnergyKwh / usableBatteryKwh) * 100,
  );

  const stops: SuperchargerStopPlan[] = [];
  let currentSoc = departureSocPct;
  let coveredKm = 0;

  // Decide if 350 kW Supercharger stop(s) are needed to guarantee >= 15% destination reserve
  if (singleChargeArrivalSocPct < MIN_SAFE_ARRIVAL_SOC_PCT) {
    const orderedStations = [...route.superchargers].sort(
      (a, b) => a.distanceFromStartKm - b.distanceFromStartKm,
    );

    for (let i = 0; i < orderedStations.length; i += 1) {
      const station = orderedStations[i];
      const remainingAfterCurrentKm = route.distanceKm - coveredKm;
      const energyForRestOfTripKwh =
        (remainingAfterCurrentKm / route.distanceKm) * totalTripEnergyKwh;
      const projectedEndSoc = currentSoc - (energyForRestOfTripKwh / usableBatteryKwh) * 100;

      if (projectedEndSoc >= MIN_SAFE_ARRIVAL_SOC_PCT) {
        break;
      }

      const legKm = Math.max(0, station.distanceFromStartKm - coveredKm);
      const legEnergyKwh = (legKm / route.distanceKm) * totalTripEnergyKwh;
      const socAtStation = currentSoc - (legEnergyKwh / usableBatteryKwh) * 100;

      // If next station is still comfortably reachable and we have plenty of SOC (>45%), prefer stopping further along
      const nextStation = orderedStations[i + 1];
      if (nextStation) {
        const legToNextKm = nextStation.distanceFromStartKm - coveredKm;
        const energyToNextKwh = (legToNextKm / route.distanceKm) * totalTripEnergyKwh;
        const socAtNext = currentSoc - (energyToNextKwh / usableBatteryKwh) * 100;
        if (socAtNext >= 18 && socAtStation > 48) {
          continue;
        }
      }

      const arrivalSocPct = Math.max(6, Math.round(socAtStation));
      const remainingFromStationKm = route.distanceKm - station.distanceFromStartKm;
      const energyRemainingFromStationKwh =
        (remainingFromStationKm / route.distanceKm) * totalTripEnergyKwh;
      const socNeededForRemainder = (energyRemainingFromStationKwh / usableBatteryKwh) * 100;

      // Target 80% optimal fast-charge ceiling (or higher if ultra-long/steep leg demands it)
      const desiredTarget = Math.min(
        90,
        Math.max(80, Math.ceil(socNeededForRemainder + MIN_SAFE_ARRIVAL_SOC_PCT + 4)),
      );
      const departSocPct = Math.max(arrivalSocPct + 10, Math.min(90, desiredTarget));
      const energyAddedKwh = Number(
        (((departSocPct - arrivalSocPct) / 100) * usableBatteryKwh).toFixed(1),
      );
      const chargeMinutes = computeSuperchargeMinutes(
        arrivalSocPct,
        departSocPct,
        station.powerKw,
        spec.model.peakChargeKw,
        spec.model.charge10to80Min,
      );

      stops.push({
        station,
        arrivalSocPct,
        departSocPct,
        energyAddedKwh,
        chargeMinutes,
        peakUsedKw: Math.min(station.powerKw, spec.model.peakChargeKw),
      });

      currentSoc = departSocPct;
      coveredKm = station.distanceFromStartKm;
    }
  }

  const finalLegKm = Math.max(0, route.distanceKm - coveredKm);
  const finalLegEnergyKwh = (finalLegKm / route.distanceKm) * totalTripEnergyKwh;
  const finalArrivalSocPct =
    stops.length === 0
      ? singleChargeArrivalSocPct
      : Math.max(5, Math.round(currentSoc - (finalLegEnergyKwh / usableBatteryKwh) * 100));

  const totalChargeMinutes = stops.reduce((acc, s) => acc + s.chargeMinutes, 0);
  // Real-world average traffic/ramp factor ~1.12x pure cruise time
  const estimatedDriveMinutes = Math.round((route.distanceKm / speedKmh) * 60 * 1.12);
  const totalTripMinutes = estimatedDriveMinutes + totalChargeMinutes;

  const evChargingCostVnd = Math.round(totalTripEnergyKwh * DC_LOSS_FACTOR * chargingTariff);

  // Comparable luxury petrol SUV trip fuel adjusted for highway speed & mountain climbing
  const petrolSpeedFactor = 1 + Math.max(0, (speedKmh - 90) / 100) * 0.42;
  const petrolClimbLiters = (route.elevationGainM / 1000) * 2.4 * (totalMassKg / 2200);
  const petrolLiters =
    (route.distanceKm / 100) * spec.model.comparablePetrolLPer100Km * petrolSpeedFactor +
    petrolClimbLiters;
  const petrolCostVnd = Math.round(petrolLiters * petrolPrice);
  const petrolSavingsVnd = Math.max(0, petrolCostVnd - evChargingCostVnd);

  const co2SavedKg = Number(
    Math.max(0, petrolLiters * 2.31 - totalTripEnergyKwh * DC_LOSS_FACTOR * 0.42).toFixed(1),
  );

  return {
    route,
    totalMassKg,
    usableBatteryKwh,
    flatEnergyKwh,
    climbEnergyKwh,
    totalTripEnergyKwh,
    avgWhPerKm,
    singleChargeArrivalSocPct,
    finalArrivalSocPct,
    reachableNonStop: stops.length === 0 && singleChargeArrivalSocPct >= MIN_SAFE_ARRIVAL_SOC_PCT,
    stopsRequired: stops.length,
    stops,
    totalChargeMinutes,
    ratedCharge10to80Min: spec.model.charge10to80Min,
    estimatedDriveMinutes,
    totalTripMinutes,
    evChargingCostVnd,
    petrolCostVnd,
    petrolSavingsVnd,
    co2SavedKg,
  };
}
