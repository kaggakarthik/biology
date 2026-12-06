import { ArrowRight, Beaker, ClipboardCheck, Layers, Leaf, ShieldCheck, Sprout } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { SpecimenImage } from '../components/SpecimenImage';

export function AuthView() {
  const { signInWithGoogle, authError } = useAuth();
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [signingIn, setSigningIn] = useState(false);

  const handleAuth = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="bg-white border-b border-slate-200 px-6 lg:px-12 py-4 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            EcoGrow
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
          <a href="#materials" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Raw Fibres
          </a>
          <a href="#testing" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Lab Testing
          </a>
          <a href="#agronomy" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Seedling Trials
          </a>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={handleAuth}
            disabled={signingIn}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {signingIn ? 'Connecting...' : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Main Split Grid */}
      <main className="flex-1 max-w-[1320px] w-full mx-auto px-6 lg:px-12 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Column: Engineering Brief & Specimen Showcase */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-emerald-700">
              Smart Biodegradable Pot Design & Fabrication System
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
              Digital engineering workflow for natural-fibre and waste-paper seedling pots.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Manage raw material characterization, parametric mould composition, 10-stage hydraulic
              fabrication tracking, mechanical & biodegradation testing, and live plant growth trials
              in one unified Cloud SQL laboratory workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SpecimenImage
              src="/src/assets/images/ecogrow_raw_fibres_1796551302781.jpg"
              alt="Raw cellulosic waste paper and natural fibre specimens"
              caption="01. Fibre & Pulp Matrix"
              className="aspect-[4/3]"
            />
            <SpecimenImage
              src="/src/assets/images/ecogrow_pot_prototype_1796551303004.jpg"
              alt="Molded biodegradable coir and recycled paper seedling pot"
              caption="02. Moulded Prototype"
              className="aspect-[4/3]"
            />
            <SpecimenImage
              src="/src/assets/images/ecogrow_seedling_trial_1796551312789.jpg"
              alt="Tomato seedling growing inside biodegradable pot"
              caption="03. Agronomy Observation"
              className="aspect-[4/3]"
            />
          </div>

          <div id="workflow" className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-200">
            <div>
              <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-sm">
                <Layers className="h-4 w-4 text-emerald-700" />
                <span>7 Core Fibres</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Paper, coir, banana, jute, husk, starch & water
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-sm">
                <Beaker className="h-4 w-4 text-emerald-700" />
                <span>10-Step Process</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Pulping to hydraulic press & QC inspection
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-sm">
                <ClipboardCheck className="h-4 w-4 text-emerald-700" />
                <span>7 Lab Metrics</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Compression, absorption & 30-day decay
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-slate-900 font-semibold text-sm">
                <Sprout className="h-4 w-4 text-emerald-700" />
                <span>Live Agronomy</span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Seedling height, leaves & plastic offset
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Researcher Login / Registration Card */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  {mode === 'signin' ? 'Researcher Sign In' : 'Register Lab Account'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Access EcoGrow fabrication records & experimental database
                </p>
              </div>
            </div>

            {/* Segmented Mode Selector */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'signin'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Existing Researcher
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                New Lab Registration
              </button>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs text-slate-600">
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>
                    {mode === 'signin'
                      ? 'Verified Google Workspace Authentication'
                      : 'Instant Lab Workspace Provisioning'}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {mode === 'signin'
                    ? 'Sign in with your Google account to load saved compositions, manufacturing batches, test logs, and cost reports from Cloud SQL.'
                    : 'Register automatically with your Google account. Three editable baseline pot compositions and sample experimental trials are provisioned on first entry.'}
                </p>
              </div>

              {authError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleAuth}
                disabled={signingIn}
                className="w-full flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
              >
                <span>
                  {signingIn
                    ? 'Authenticating...'
                    : mode === 'signin'
                    ? 'Continue with Google'
                    : 'Register & Open Lab Workspace'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
              <span>PostgreSQL Cloud SQL Storage</span>
              <span aria-hidden="true">·</span>
              <span>10 Engineering Modules</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
