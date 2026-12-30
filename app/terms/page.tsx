import Link from "next/link";
import { FileText, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Terms of Service | APEX Store",
  description: "Commercial purchase terms, hardware warranties, and platform guidelines for APEX Store.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-950 py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Storefront</span>
        </Link>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">Terms of Service</h1>
              <p className="text-xs font-mono text-slate-400">Last Updated: January 1, 2026</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">1. Storefront &amp; Pricing</h2>
            <p>
              All hardware specifications, stock counts, and pricing displayed on APEX Store are subject to availability
              and server-side inventory validation prior to order confirmation.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">2. Payments &amp; Fulfillment</h2>
            <p>
              Live payment sessions execute through Stripe Checkout. When Stripe test credentials are not configured,
              checkout requests operate in evaluation mode without processing real monetary charges.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">3. Returns &amp; Hardware Warranty</h2>
            <p>
              APEX precision hardware includes a standard 2-year manufacturer defect warranty and 30-day return coverage
              for unopened or defective items.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
