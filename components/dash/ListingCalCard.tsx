import Link from "next/link";
import type { ListingMonth } from "@/lib/listing-calendar";
import { nextMoment } from "@/lib/rules/listing-calendar";
import { marketOf } from "@/lib/season";

/** Today page: one line on this month's listing plan, linking to the Listing calendar. */
export function ListingCalCard({ token, account, country, months }: { token: string; account: string; country?: string; months: Record<string, ListingMonth> }) {
  const thisMonth = new Date().toISOString().slice(0, 7);
  const list = Object.values(months).filter((m) => m.month === thisMonth);
  const waiting = list.filter((m) => m.status === "draft" && m.plan.changes.length).length;
  const worse = Object.values(months).filter((m) => m.status === "live" && m.result?.verdict === "worse").length;
  const moment = nextMoment(marketOf(country), new Date());
  const name = new Date().toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  return (
    <section className="rd-card">
      <h3>Listing calendar</h3>
      <p className="fine">
        {worse ? `${worse} listing change${worse > 1 ? "s" : ""} didn't help. Rocco suggests putting the old text back. ` : ""}
        {waiting ? `${waiting} product${waiting > 1 ? "s have" : " has"} ${name}'s changes ready for your yes.` : list.length ? `${name}'s listings are planned.` : `Rocco plans your best sellers' listings for what shoppers search in ${name}.`}
        {moment ? ` ${moment.name} starts in ${moment.daysToStart} days.` : ""}
      </p>
      <p><Link className="btn small" href={`/w/${token}/listings?account=${account}`}>{waiting ? "Review this month's changes" : list.length ? "Open the listing calendar" : "Plan this month"}</Link></p>
    </section>
  );
}
