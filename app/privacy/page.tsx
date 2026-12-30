import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy | APEX Store",
  description: "Data protection, payment security, and telemetry privacy practices for APEX Store.",
};

export default function PrivacyPage() {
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
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-white">Privacy Policy</h1>
              <p className="text-xs font-mono text-slate-400">Effective Date: January 1, 2026</p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">1. Order &amp; Checkout Information</h2>
            <p>
              When placing an order, APEX Store collects only the fulfillment details needed to process delivery
              (name, shipping address, and contact email). Payment card processing is delegated to Stripe Checkout
              under PCI-DSS Level 1 compliance; raw card credentials are never stored on our servers.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">2. Local Cart &amp; Session Persistence</h2>
            <p>
              Shopping bag contents and evaluation session preferences are stored locally in your browser via
              `localStorage` so your cart persists across page reloads without tracking cookies.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-300 leading-relaxed">
            <h2 className="text-base font-bold text-white">3. Data Retention &amp; Contact</h2>
            <p>
              You may request deletion or export of order records at any time through our merchant administration portal
              or via GitHub at github.com/manthanank.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
