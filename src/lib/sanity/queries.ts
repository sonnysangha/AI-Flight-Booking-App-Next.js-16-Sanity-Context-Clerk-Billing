import { defineQuery } from "next-sanity";

export const FLIGHTS_BY_ROUTE_AND_DATES_QUERY = defineQuery(/* groq */ `
  *[
    _type == "flight" &&
    salesStatus == "open" &&
    operationalStatus in ["scheduled", "delayed"] &&
    departureLocalDate in $dates &&
    origin._ref in *[_type == "airport" && iataCode == $originIata]._id &&
    destination._ref in *[_type == "airport" && iataCode == $destinationIata]._id &&
    count(cabinFares[cabinClass == $cabinClass && remainingSeats > 0]) > 0
  ] | order(departureAt asc) {
    _id,
    _rev,
    _type,
    flightNumber,
    origin->{
      "id": _id,
      "iata": iataCode,
      name,
      city,
      country,
      timezone
    },
    destination->{
      "id": _id,
      "iata": iataCode,
      name,
      city,
      country,
      timezone
    },
    departureAt,
    arrivalAt,
    departureLocalDate,
    arrivalLocalDate,
    departureLocalTime,
    arrivalLocalTime,
    durationMinutes,
    salesStatus,
    operationalStatus,
    "aircraftName": coalesce(aircraft->name, aircraftName, "A350 Horizon"),
    "aircraftRevision": aircraft->_rev,
    inventoryRevision,
    "farePolicyId": farePolicy._ref,
    cabinFares[]{
      cabinClass,
      currency,
      baseFareMinor,
      remainingSeats
    },
    seatLayoutSnapshot[]{
      seatCode,
      cabinClass,
      row,
      column,
      position,
      product,
      accessible,
      blocked
    }
  }
`);

export const NEXT_FLIGHTS_BY_ROUTE_QUERY = defineQuery(/* groq */ `
  *[
    _type == "flight" &&
    salesStatus == "open" &&
    operationalStatus in ["scheduled", "delayed"] &&
    departureLocalDate > $afterDate &&
    origin._ref in *[_type == "airport" && iataCode == $originIata]._id &&
    destination._ref in *[_type == "airport" && iataCode == $destinationIata]._id &&
    count(cabinFares[cabinClass == $cabinClass && remainingSeats > 0]) > 0
  ] | order(departureAt asc, _id asc)[0...40] {
    _id,
    _rev,
    _type,
    flightNumber,
    origin->{
      "id": _id,
      "iata": iataCode,
      name,
      city,
      country,
      timezone
    },
    destination->{
      "id": _id,
      "iata": iataCode,
      name,
      city,
      country,
      timezone
    },
    departureAt,
    arrivalAt,
    departureLocalDate,
    arrivalLocalDate,
    departureLocalTime,
    arrivalLocalTime,
    durationMinutes,
    salesStatus,
    operationalStatus,
    "aircraftName": coalesce(aircraft->name, aircraftName, "A350 Horizon"),
    "aircraftRevision": aircraft->_rev,
    inventoryRevision,
    "farePolicyId": farePolicy._ref,
    cabinFares[]{
      cabinClass,
      currency,
      baseFareMinor,
      remainingSeats
    },
    seatLayoutSnapshot[]{
      seatCode,
      cabinClass,
      row,
      column,
      position,
      product,
      accessible,
      blocked
    }
  }
`);

/**
 * Cursor pagination deliberately uses the ordered (departureAt, _id) pair.
 * The static 25-record slice supports the public endpoint's maximum page size
 * of 24 while avoiding progressively slower deep offset slices.
 */
export const UPCOMING_FLIGHTS_QUERY = defineQuery(/* groq */ `
  *[
    _type == "flight" &&
    salesStatus == "open" &&
    operationalStatus in ["scheduled", "delayed"] &&
    departureAt > $now &&
    (!defined($originIata) || origin._ref in *[_type == "airport" && iataCode == $originIata]._id) &&
    (!defined($destinationIata) || destination._ref in *[_type == "airport" && iataCode == $destinationIata]._id) &&
    count(cabinFares[cabinClass == $cabinClass && remainingSeats > 0]) > 0 &&
    (
      !defined($cursorDepartureAt) ||
      departureAt > $cursorDepartureAt ||
      (departureAt == $cursorDepartureAt && _id > $cursorId)
    )
  ] | order(departureAt asc, _id asc)[0...25] {
    _id,
    _rev,
    _type,
    flightNumber,
    origin->{
      "id": _id,
      "iata": iataCode,
      name,
      city,
      country,
      timezone
    },
    destination->{
      "id": _id,
      "iata": iataCode,
      name,
      city,
      country,
      timezone
    },
    departureAt,
    arrivalAt,
    departureLocalDate,
    arrivalLocalDate,
    departureLocalTime,
    arrivalLocalTime,
    durationMinutes,
    salesStatus,
    operationalStatus,
    "aircraftName": coalesce(aircraft->name, aircraftName, "A350 Horizon"),
    "aircraftRevision": aircraft->_rev,
    inventoryRevision,
    "farePolicyId": farePolicy._ref,
    cabinFares[]{
      cabinClass,
      currency,
      baseFareMinor,
      remainingSeats
    },
    seatLayoutSnapshot[]{
      seatCode,
      cabinClass,
      row,
      column,
      position,
      product,
      accessible,
      blocked
    }
  }
`);

export const FARE_POLICY_QUERY = defineQuery(/* groq */ `
  *[_type == "farePolicy" && currency == "USD" && active == true] | order(activeFrom desc, _updatedAt desc)[0]{
    _id,
    _rev,
    _type,
    currency,
    revision,
    proSeatDiscountPercent,
    "proSeatDiscountRate": coalesce(proSeatDiscountRate, proSeatDiscountPercent / 100, 0.2),
    seatFeeRules[]{
      cabinClass,
      position,
      product,
      feeMinor,
      label
    }
  }
`);

export const SEAT_CLAIMS_BY_FLIGHTS_QUERY = defineQuery(/* groq */ `
  *[
    _type == "seatState" &&
    flightId in $flightIds
  ]{
    _id,
    _rev,
    _type,
    flight,
    flightId,
    seatCode,
    cabinClass,
    row,
    column,
    position,
    product,
    accessible,
    blocked,
    status,
    seatFeeMinor,
    heldByBookingId,
    holdOwnerKey,
    holdExpiresAt,
    bookingId,
    inventoryRevision,
    updatedAt
  }
`);

export const USER_TRIPS_QUERY = defineQuery(/* groq */ `
  *[
    _type == "ticket" &&
    ownerClerkUserId == $userId &&
    booking._ref in *[
      _type == "booking" &&
      ownerClerkUserId == $userId &&
      status == "confirmed"
    ]._id
  ] | order(issuedAt desc) {
    _id,
    _rev,
    _type,
    ownerClerkUserId,
    booking,
    bookingId,
    ticketNumber,
    issuedAt,
    passengerFullName,
    tripType,
    cabinClass,
    segments,
    quote
  }
`);
