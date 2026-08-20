import { BillIcon } from "@sanity/icons/Bill";
import { CalendarIcon } from "@sanity/icons/Calendar";
import { DatabaseIcon } from "@sanity/icons/Database";
import { DocumentTextIcon } from "@sanity/icons/DocumentText";
import { EarthGlobeIcon } from "@sanity/icons/EarthGlobe";
import { LockIcon } from "@sanity/icons/Lock";
import { MasterDetailIcon } from "@sanity/icons/MasterDetail";
import { RobotIcon } from "@sanity/icons/Robot";
import { StackIcon } from "@sanity/icons/Stack";
import { TagIcon } from "@sanity/icons/Tag";
import {
  CONTEXT_SCHEMA_TYPE_NAME,
  CONVERSATION_SCHEMA_TYPE_NAME,
} from "@sanity/context/studio";
import type { StructureResolver } from "sanity/structure";

const readOnlyDocumentList = (
  S: Parameters<StructureResolver>[0],
  type: string,
  title: string,
) =>
  S.documentList()
    .title(title)
    .schemaType(type)
    .filter(`_type == $type`)
    .params({ type });

export const structure: StructureResolver = (S) =>
  S.list()
    .title("Operations desk")
    .items([
      S.listItem()
        .title("Live schedule")
        .icon(CalendarIcon)
        .child(
          S.documentTypeList("flight")
            .title("Flights")
            .defaultOrdering([{ field: "departureAt", direction: "asc" }]),
        ),
      S.divider(),
      S.listItem()
        .title("Fleet & fares")
        .icon(EarthGlobeIcon)
        .child(
          S.list()
            .title("Fleet & fares")
            .items([
              S.documentTypeListItem("airport")
                .title("Airports")
                .icon(EarthGlobeIcon),
              S.documentTypeListItem("aircraftTemplate")
                .title("Aircraft templates")
                .icon(MasterDetailIcon),
              S.documentTypeListItem("cabinProduct")
                .title("Cabin products")
                .icon(StackIcon),
              S.documentTypeListItem("farePolicy")
                .title("Fare policies")
                .icon(BillIcon),
            ]),
        ),
      S.listItem()
        .title("Concierge knowledge")
        .icon(RobotIcon)
        .child(
          S.list()
            .title("Concierge knowledge")
            .items([
              S.documentTypeListItem("travelPolicy")
                .title("Travel policies")
                .icon(DocumentTextIcon),
              S.documentTypeListItem("membershipBenefit")
                .title("Membership benefits")
                .icon(TagIcon),
              S.documentTypeListItem(CONTEXT_SCHEMA_TYPE_NAME)
                .title("Sanity Context configurations")
                .icon(DatabaseIcon),
            ]),
        ),
      S.divider(),
      S.listItem()
        .title("Protected system records")
        .icon(LockIcon)
        .child(
          S.list()
            .title("Protected system records · read only")
            .items([
              S.listItem()
                .title("Bookings")
                .icon(LockIcon)
                .child(readOnlyDocumentList(S, "booking", "Bookings")),
              S.listItem()
                .title("Tickets")
                .icon(DocumentTextIcon)
                .child(readOnlyDocumentList(S, "ticket", "Tickets")),
              S.listItem()
                .title("Sparse seat claims")
                .icon(MasterDetailIcon)
                .child(
                  readOnlyDocumentList(S, "seatState", "Sparse seat claims"),
                ),
              S.listItem()
                .title("Sanitized Insight conversations")
                .icon(RobotIcon)
                .child(
                  readOnlyDocumentList(
                    S,
                    CONVERSATION_SCHEMA_TYPE_NAME,
                    "Sanitized Insight conversations",
                  ),
                ),
            ]),
        ),
    ]);
