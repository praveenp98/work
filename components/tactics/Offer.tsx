import { WaitlistForm } from "@/components/WaitlistForm";
import { googleOn } from "@/lib/google";
import { GUARANTEE_DAYS } from "@/lib/guarantee";
import { tacticsOn } from "@/lib/payments";
import { TACTICS_PRICE } from "@/lib/pricing";
import { TACTICS } from "@/lib/tactics";
import { BuyLibrary } from "./BuyLibrary";

/** What the library costs, or the waitlist while checkout is off. */
export function Offer() {
  if (!tacticsOn()) return (
    <>
      <p>The full library isn&apos;t on sale yet. Leave your email and I&apos;ll tell you when it is.</p>
      <WaitlistForm source="tactics-library" cta="Tell me when it opens" />
    </>
  );
  return (
    <>
      <p>All {TACTICS.length} tactics, here and in Claude, plus every new one while you subscribe. Cancel anytime. Not useful? Money back within {GUARANTEE_DAYS} days.</p>
      <BuyLibrary annual={TACTICS_PRICE.annual} monthly={TACTICS_PRICE.monthly} signIn={googleOn()} />
      <p className="fine">Already included in Hire Rocco and Rocco Agency.</p>
    </>
  );
}
