import { PricingTable } from "@clerk/nextjs";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckIcon, SeatIcon, SparkIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "AeroDesk Pro", description: "AI flight concierge and 20% off paid seat-selection fees for $19 per month." };

export default function ProPage() {
  return (
    <main id="main-content" className="pro-page">
      <section className="pro-hero">
        <div className="pro-hero-inner">
          <div className="pro-hero-copy">
            <Badge><SparkIcon />AeroDesk Pro</Badge>
            <h1>Your private flight desk.</h1>
            <p>Plan in plain English with the AI concierge, then save 20% on paid seat selection in every cabin.</p>
            <div className="pro-price"><strong>$19</strong><span>USD<br />monthly</span></div>
            <div className="pro-hero-actions">
              <Button asChild size="lg"><a href="#pricing">Choose Pro</a></Button>
              <Button asChild variant="outline"><Link href="/#concierge">Preview concierge</Link></Button>
            </div>
          </div>
          <div className="pro-benefits">
            <article>
              <div className="pro-benefit-icon"><SparkIcon /></div><span>01</span>
              <h2>AI flight concierge</h2>
              <p>Search route, cabin, budget, time, and seat preferences through Sanity Context.</p>
              <ul><li><CheckIcon />Structured itineraries</li><li><CheckIcon />Live seat checks</li><li><CheckIcon />Approval-based holds</li></ul>
            </article>
            <article>
              <div className="pro-benefit-icon"><SeatIcon /></div><span>02</span>
              <h2>20% off seat fees</h2>
              <p>Save on window, aisle, extra-legroom, lie-flat, and suite selections.</p>
              <ul><li><CheckIcon />Both flight legs</li><li><CheckIcon />Every cabin</li><li><CheckIcon />Applied server-side</li></ul>
            </article>
          </div>
        </div>
      </section>
      <section id="pricing" className="pricing-section">
        <div className="pricing-heading">
          <Badge>Secure Clerk billing</Badge>
          <h2>One plan. Two useful advantages.</h2>
          <p>This demo uses Clerk’s test gateway. Manage or cancel the plan from your protected account.</p>
        </div>
        <div className="clerk-pricing-wrap"><PricingTable for="user" highlightedPlan="pro" newSubscriptionRedirectUrl="/pro/success" /></div>
      </section>
      <section className="pro-fine-print">
        <strong>Clear pricing boundary</strong>
        <p>Pro reduces optional seat-selection surcharges only. Base cabin fares are never discounted.</p>
        <Button asChild variant="outline"><Link href="/account">Manage subscription</Link></Button>
      </section>
    </main>
  );
}
