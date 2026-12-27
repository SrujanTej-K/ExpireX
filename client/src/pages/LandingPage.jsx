import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ScanLine,
  BellRing,
  FolderLock,
  CalendarDays,
  Apple,
  Pill,
  Laptop,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">ExpireX</span>
          </Link>

          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Tesseract.js OCR &amp; Gemini AI
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-[1.1]">
              Never Miss an Expiry or Warranty Date
            </h1>
            <p className="mt-6 text-lg text-slate-600 leading-relaxed">
              Snap a photo of any grocery label, medicine strip, or electronics invoice. ExpireX
              extracts dates automatically, structures them with Gemini AI, stores your receipts
              safely, and alerts you before it&apos;s too late.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                {user ? 'Open Dashboard' : 'Get Started Free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                  Sign In to Account
                </Link>
              )}
            </div>
          </div>

          {/* Visual Showcase: Groceries, Medicines, Electronics */}
          <div className="mt-16 grid gap-6 md:grid-cols-3">
            {/* Grocery Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Apple className="h-6 w-6" />
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Safe • 24d left
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">Groceries &amp; Pantry</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Track packaged food, dairy, and pantry staples with smart Best-Before and PKD date
                detection.
              </p>
              <div className="mt-5 rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">Item</span>
                  <span className="font-semibold text-slate-800">Organic Almond Milk</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Manufactured</span>
                  <span className="font-medium text-slate-700">Nov 12, 2026</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Expires On</span>
                  <span className="font-semibold text-emerald-700">Jan 02, 2027</span>
                </div>
              </div>
            </div>

            {/* Medicine Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <Pill className="h-6 w-6" />
                </div>
                <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  Expiring Soon • 6d left
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">Medicines &amp; Health</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Keep family prescriptions, supplements, and first-aid kits safe with batch numbers
                and expiry alerts.
              </p>
              <div className="mt-5 rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">Item</span>
                  <span className="font-semibold text-slate-800">Vitamin D3 2000 IU</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Batch No.</span>
                  <span className="font-medium text-slate-700">B-4092X</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Expires On</span>
                  <span className="font-semibold text-amber-700">Dec 14, 2026</span>
                </div>
              </div>
            </div>

            {/* Electronics Card */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Laptop className="h-6 w-6" />
                </div>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Warranty Active • 280d
                </span>
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">Electronics &amp; Appliances</h3>
              <p className="mt-1.5 text-sm text-slate-600">
                Archive invoices, serial numbers, and warranty cards so you never lose coverage when
                repairs are needed.
              </p>
              <div className="mt-5 rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-500">Device</span>
                  <span className="font-semibold text-slate-800">Sony WH-1000XM5</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Serial No.</span>
                  <span className="font-medium text-slate-700">SN-9928104</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Warranty Ends</span>
                  <span className="font-semibold text-sky-700">Sep 15, 2027</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Card Benefits Overview */}
      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Built for calm, effortless household clarity
            </h2>
            <p className="mt-3 text-slate-600">
              Everything you need to cut food waste, stay safe with medications, and claim
              warranties on time.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <ScanLine className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Smart OCR + Gemini AI</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Client-side Tesseract.js reads messy packaging text while Gemini AI separates MFG,
                EXP, and warranty dates.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-white">
                <BellRing className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Multi-Channel Reminders</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Automatic 14-day, 7-day, and expiry-day alerts via in-app notifications, email, and
                browser push.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-600 text-white">
                <FolderLock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Private Documents Vault</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Store bills, receipts, and warranty cards securely in Supabase Storage with instant
                preview and download.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 text-white">
                <CalendarDays className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">Color-Coded Calendar</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                See upcoming grocery expiries, medicine deadlines, and warranty end dates on one
                interactive monthly view.
              </p>
            </div>
          </div>

          {/* Pipeline Strip */}
          <div className="mt-14 rounded-2xl border border-slate-200 bg-slate-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h3 className="text-lg font-bold">How the Smart Scan Pipeline Works</h3>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  1. Upload Photo/Bill
                </span>
                <span className="text-slate-500">→</span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  2. Tesseract.js OCR
                </span>
                <span className="text-slate-500">→</span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  3. Gemini AI Structuring
                </span>
                <span className="text-slate-500">→</span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  4. Verify &amp; Save
                </span>
              </div>
            </div>
            <Link
              to={user ? '/items/new' : '/register'}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-400"
            >
              Try Smart Scan
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ExpireX — Smart Expiry &amp; Warranty Management System
          </div>
          <p className="text-xs text-slate-500">
            Built with React, Tailwind CSS, Tesseract.js, Gemini AI &amp; Supabase
          </p>
        </div>
      </footer>
    </div>
  );
}
