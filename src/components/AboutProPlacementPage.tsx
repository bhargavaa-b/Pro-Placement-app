import React from 'react';
import {
  LogIn,
  Check,
  Minus,
  ArrowRight,
  Code2,
  Brain,
  Calendar,
  Gamepad2,
} from 'lucide-react';
import { ThreeLlionLogo } from './ThreeLlionLogo';
import { ProPlacementAppLogo } from './ProPlacementAppLogo';
import { NetworkingGlobe3D } from './NetworkingGlobe3D';
import { LegalModalType } from './LegalModals';
import { BlackRedMicIcon } from './ContentsList';

interface AboutProPlacementPageProps {
  onProceedToLogin: () => void;
  onOpenLegalModal?: (modal: LegalModalType) => void;
}

const CAPABILITIES = [
  {
    index: '01',
    title: '3,000+ DSA Engineering Hub',
    summary:
      'Structured data structures and algorithms bank covering arrays, graphs, dynamic programming, and system coding patterns with verified solution walkthroughs.',
    icon: Code2,
    badgeBg:
      'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
  },
  {
    index: '02',
    title: '10,000+ Aptitude Arena',
    summary:
      'Quantitative aptitude, logical deduction, and verbal reasoning drills engineered for online screening assessments across top recruiters.',
    icon: Brain,
    badgeBg:
      'bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-purple-500/25',
  },
  {
    index: '03',
    title: 'Multi-Accent Voice Coach',
    summary:
      'Real-time spoken English practice with live waveform response, speech transcription, and pronunciation fluency coaching for HR and technical rounds.',
    icon: BlackRedMicIcon,
    badgeBg:
      'bg-gradient-to-br from-zinc-900 via-neutral-900 to-red-950 text-red-500 border border-red-500/30 shadow-red-500/20',
  },
  {
    index: '04',
    title: '270-Day Structured Syllabus',
    summary:
      'A disciplined 9-month execution calendar uniting daily coding targets, daily aptitude targets, and communication tasks with 24-hour streak accountability.',
    icon: Calendar,
    badgeBg:
      'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25',
  },
  {
    index: '05',
    title: 'Byte Runner Logic & Interview Suite',
    summary:
      'Infinite procedural spatial logic puzzles alongside an ATS-compliant resume builder and a 5-stage technical and HR interview framework.',
    icon: Gamepad2,
    badgeBg:
      'bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-800 text-white shadow-blue-500/25',
  },
];

const COMPARISON_ROWS = [
  {
    dimension: 'Preparation Structure',
    others: 'Scattered problem lists with no daily pacing or completion roadmap',
    proPlacement:
      'Guided 270-day (9-month) daily curriculum uniting DSA, aptitude, and voice tasks',
  },
  {
    dimension: 'Communication & HR Rounds',
    others: 'Text-only coding editors; spoken interview fluency is ignored',
    proPlacement:
      'Integrated Voice Coach with live audio waveform capture and spoken feedback',
  },
  {
    dimension: 'Screening Readiness',
    others: 'Separate tools needed for aptitude tests, resumes, and coding prep',
    proPlacement:
      'All-in-one suite: 10,000+ aptitude drills, 3,000+ DSA problems, ATS resume & logic arena',
  },
  {
    dimension: 'Habit & Consistency',
    others: 'Passive accounts where learners stall without daily accountability',
    proPlacement:
      '24-hour active streak enforcement ensuring consistent daily execution',
  },
  {
    dimension: 'Workspace Environment',
    others: 'Ad-cluttered feeds, distracting forums, and upsell paywalls',
    proPlacement:
      'Focused, engineering-grade studio with multi-device cloud sync and zero distractions',
  },
];

export const AboutProPlacementPage: React.FC<AboutProPlacementPageProps> = ({
  onProceedToLogin,
  onOpenLegalModal,
}) => {
  return (
    <div className="relative min-h-screen overflow-x-clip pp-ambient-bg text-[#18181B] flex flex-col font-sans selection:bg-[#D4AF37] selection:text-white">
      {/* Subtle architectural grid layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 pp-architectural-grid"
      />

      {/* Top Navigation Bar — Clean 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/90 px-3 sm:px-8 py-3 sm:py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#top"
            className="text-base sm:text-lg font-bold tracking-tight text-[#0B2545] whitespace-nowrap shrink-0"
          >
            Pro Placement
          </a>

          <nav
            aria-label="About sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#what-it-is"
              className="hover:text-[#0B2545] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              What It Is
            </a>
            <a
              href="#why-pro-placement"
              className="hover:text-[#0B2545] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Why Pro Placement
            </a>
            <a
              href="#how-different"
              className="hover:text-[#0B2545] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Differs
            </a>
            <a
              href="#about-3llion"
              className="hover:text-[#0B2545] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              3LLION
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onProceedToLogin}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-[#07162B] via-[#0B2545] to-[#1D4E89] hover:from-[#0B2545] hover:via-[#13315C] hover:to-[#2563EB] rounded-lg transition-all whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <LogIn className="w-4 h-4" />
              <span>Candidate Login</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-12 sm:pb-16 space-y-16 sm:space-y-20"
      >
        {/* Upper Portion: Editorial Hero Text -> Candidate Login Section -> High-Graphics Technical Globe */}
        <div className="space-y-6">
          {/* 1. Hero Text */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span>Pro Placement Suite</span>
                <span aria-hidden="true">·</span>
                <span>A Project by 3LLION</span>
                <span aria-hidden="true">·</span>
                <span>Founded by Bhargava B</span>
              </div>

              <h1
                className="font-bold tracking-tight text-[#0B2545] leading-[1.1] max-w-2xl"
                style={{
                  fontSize: 'clamp(1.65rem, 3.4vw, 3.25rem)',
                  textWrap: 'balance',
                }}
              >
                A unified placement engineering environment built to turn preparation into offers.
              </h1>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-end space-y-5">
              <p className="text-base text-slate-600 leading-relaxed">
                Pro Placement brings technical coding, aptitude mastery, spoken interview coaching,
                logical puzzle training, and structured daily accountability into one cohesive workspace—crafted
                by 3LLION for engineering candidates who take career readiness seriously.
              </p>

              <div className="flex flex-wrap items-center gap-3.5">
                <a
                  href="#what-it-is"
                  className="px-5 py-3 bg-white hover:bg-slate-50 text-[#0B2545] font-semibold text-sm rounded-xl border border-slate-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Explore Platform</span>
                </a>
              </div>
            </div>
          </section>

          {/* 2. Candidate Login Banner (In Between Text and 3D Globe) */}
          <section
            aria-label="Candidate Login Banner"
            className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#07162B] via-[#0F2F5E] to-[#1D4E89] border border-[#D4AF37]/35 px-4 py-4 sm:px-8 sm:py-5 text-white shadow-lg"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
            />

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <ProPlacementAppLogo size="md" />
                <h2
                  className="text-base sm:text-xl font-bold tracking-tight text-white leading-snug"
                  style={{ textWrap: 'balance' }}
                >
                  Start developing your skills today
                </h2>
              </div>

              <button
                type="button"
                onClick={onProceedToLogin}
                aria-label="Open Candidate Login"
                className="w-full md:w-auto px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-[#0B2545] font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                <span>Candidate Login</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* 3. High-Graphics 3D Technical Globe Showcase */}
          <section aria-label="Technical 3D Network Globe">
            <div className="relative w-full h-[350px] sm:h-[420px] lg:h-[440px] rounded-2xl overflow-hidden border border-[#D4AF37]/30 bg-gradient-to-br from-[#020817] via-[#071D3D] to-[#123A70] shadow-2xl">
              <NetworkingGlobe3D className="w-full h-full" />

              {/* Fixed Center Full-Circle Transparent Glass-Polymorphic 3LLION Medallion */}
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-4 pb-16 sm:pb-4">
                <div className="relative rounded-full p-[1.5px] bg-gradient-to-br from-white/75 via-[#38BDF8]/55 to-[#D4AF37]/65 shadow-[0_16px_48px_rgba(3,8,20,0.75)]">
                  <div className="relative flex items-center justify-center w-36 h-36 sm:w-52 sm:h-52 p-3.5 sm:p-5 overflow-hidden rounded-full bg-gradient-to-br from-white/55 via-sky-100/40 to-white/25 border border-white/50 shadow-[inset_0_2px_4px_rgba(255,255,255,0.88),inset_0_-2px_6px_rgba(56,189,248,0.32)]">
                    {/* Polymorphic curved glass specular reflection */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-10 -left-8 w-56 h-28 rounded-full -rotate-12 bg-gradient-to-b from-white/55 to-transparent"
                    />
                    <ThreeLlionLogo
                      transparentBg
                      zoom
                      className="relative z-10 w-full h-full"
                    />
                  </div>
                </div>
              </div>

              {/* Subtle Top Architectural Brass Hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
              />

              {/* Bottom Brand Overlay (Solid/RGBA Scrim — Zero backdrop-filter over WebGL) */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#030812]/95 via-[#040B18]/65 to-transparent p-5 sm:p-7 flex items-end justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <ProPlacementAppLogo size="md" />
                  <div>
                    <div className="font-cinzel text-base sm:text-lg font-bold tracking-[0.16em] text-white">
                      PRO PLACEMENT
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Engineering the future
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Key Scope Metrics Bar — Full-Width Row Below Hero Split */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-y border-slate-200/90 py-8">
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B2545]">
              3,000+
            </div>
            <div className="text-xs sm:text-sm text-slate-600 mt-1">
              DSA Problems &amp; Patterns
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B2545]">
              10,000+
            </div>
            <div className="text-xs sm:text-sm text-slate-600 mt-1">
              Aptitude &amp; Reasoning Drills
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B2545]">
              270 Days
            </div>
            <div className="text-xs sm:text-sm text-slate-600 mt-1">
              9-Month Structured Syllabus
            </div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0B2545]">
              1 Suite
            </div>
            <div className="text-xs sm:text-sm text-slate-600 mt-1">
              Code, Aptitude, Voice &amp; Resume
            </div>
          </div>
        </section>

        {/* Section 1: What Is Pro Placement? — Listed One by One with Bespoke Luxury Icons, Titles & Descriptions */}
        <section id="what-it-is" className="scroll-mt-24 space-y-8">
          <div className="max-w-3xl space-y-3">
            <div className="text-xs font-semibold text-[#B8860B] tracking-wide">
              01 · Overview
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B2545]">
              What is Pro Placement?
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Pro Placement is an end-to-end placement engineering suite developed to prepare
              university students and software job seekers for every round of campus and off-campus
              technical hiring. Rather than functioning as an isolated question bank, it connects
              coding fluency, quantitative speed, spoken English articulation, spatial logic, and
              ATS-ready resumes into a single structured workspace.
            </p>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl divide-y divide-slate-100 shadow-2xs">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.index}
                  className="p-4 sm:p-8 flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-7"
                >
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums w-6">
                      {cap.index}
                    </span>
                    <div
                      className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ${cap.badgeBg} flex items-center justify-center shadow-md`}
                    >
                      <Icon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" />
                    </div>
                  </div>

                  <div className="flex-1 space-y-2">
                    <h3 className="text-lg sm:text-xl font-bold text-[#0B2545] tracking-tight">
                      {cap.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
                      {cap.summary}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Why Pro Placement? */}
        <section
          id="why-pro-placement"
          className="scroll-mt-24 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-12 space-y-8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs font-semibold text-[#B8860B] tracking-wide">
                02 · The Purpose
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B2545]">
                Why Pro Placement?
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Most capable engineering students miss top offers not because they lack effort,
                but because their preparation is fragmented across disconnected websites, unverified
                PDFs, and inconsistent routines.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-100">
              <div className="pb-5">
                <h3 className="text-base font-bold text-[#0B2545]">
                  01. Eliminates Fragmented Study
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Replaces jumping between separate coding sheets, aptitude websites, resume templates,
                  and English speaking apps with a unified workflow that tracks everything in one profile.
                </p>
              </div>
              <div className="py-5">
                <h3 className="text-base font-bold text-[#0B2545]">
                  02. Bridges Technical Skill &amp; Interview Delivery
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Solving an algorithm silently is only half the interview. Pro Placement trains both
                  algorithmic correctness and clear spoken articulation through its dedicated Voice Coach.
                </p>
              </div>
              <div className="pt-5">
                <h3 className="text-base font-bold text-[#0B2545]">
                  03. Enforces Daily Consistency Over Cramming
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  With a 270-day execution plan, daily question checklists, and 24-hour streak rules,
                  candidates build compound readiness well before placement season arrives.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: How Pro Placement Is Different From Other Platforms */}
        <section id="how-different" className="scroll-mt-24 space-y-6">
          <div className="max-w-3xl space-y-2">
            <div className="text-xs font-semibold text-[#B8860B] tracking-wide">
              03 · Comparative Advantage
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B2545]">
              How Pro Placement is different from other platforms
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Designed from first principles around complete hiring readiness rather than single-skill practice.
            </p>
          </div>

          <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden">
            {/* Mobile Stacked Comparison Cards (Zero horizontal scroll) */}
            <div className="md:hidden divide-y divide-slate-100">
              {COMPARISON_ROWS.map((row) => (
                <div key={row.dimension} className="p-4 space-y-2.5">
                  <div className="text-sm font-bold text-[#0B2545]">
                    {row.dimension}
                  </div>
                  <div className="flex items-start gap-2 text-xs text-slate-500">
                    <Minus className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-slate-600">Others:</strong> {row.others}
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-xs text-slate-800 font-medium bg-sky-50/70 border border-sky-100 rounded-xl p-2.5">
                    <Check className="w-4 h-4 text-[#0B2545] shrink-0 mt-0.5" />
                    <span>{row.proPlacement}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-[#0B2545]">
                    <th className="py-4 px-5 w-1/4">Capability Area</th>
                    <th className="py-4 px-5 w-3/8 text-slate-500">Conventional Platforms</th>
                    <th className="py-4 px-5 w-3/8 text-[#0B2545]">Pro Placement by 3LLION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.dimension} className="align-top">
                      <td className="py-4 px-5 font-semibold text-[#0B2545]">
                        {row.dimension}
                      </td>
                      <td className="py-4 px-5 text-slate-500">
                        <div className="flex items-start gap-2">
                          <Minus className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          <span>{row.others}</span>
                        </div>
                      </td>
                      <td className="py-4 px-5 text-slate-800 font-medium">
                        <div className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-[#0B2545] shrink-0 mt-0.5" />
                          <span>{row.proPlacement}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Section 4: A Project by 3LLION — Founded by Bhargava B */}
        <section
          id="about-3llion"
          className="scroll-mt-24 bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-12"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="md:col-span-5 flex flex-col items-center justify-center p-5 sm:p-8 rounded-xl bg-slate-50/80 border border-slate-200/80">
              <ThreeLlionLogo size="lg" />
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="text-xs font-semibold text-[#B8860B] tracking-wide">
                04 · Maker &amp; Vision
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B2545]">
                A Project by 3LLION
              </h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                Pro Placement is built by <strong>3LLION</strong>, a software tech startup founded by{' '}
                <strong>Bhargava B</strong>. Dedicated to engineering practical, high-craft software
                products, 3LLION designed Pro Placement to give ambitious students the clarity,
                technical depth, and daily discipline required to clear competitive engineering
                interviews with confidence.
              </p>
            </div>
          </div>
        </section>

        {/* Executive Closing Callout & Candidate Login Action */}
        <section
          aria-label="Proceed to Candidate Login"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#07162B] via-[#0F2F5E] to-[#1D4E89] border border-[#D4AF37]/30 px-5 py-10 sm:px-12 sm:py-14 text-center text-white shadow-lg"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent"
          />

          <div className="relative z-10 max-w-xl mx-auto flex flex-col items-center space-y-5">
            <ProPlacementAppLogo size="md" />
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Ready to begin your structured placement preparation?
            </h2>

            <button
              type="button"
              onClick={onProceedToLogin}
              aria-label="Open Candidate Login"
              className="mt-1 px-7 py-3.5 rounded-xl bg-white hover:bg-slate-100 text-[#0B2545] font-bold text-sm inline-flex items-center gap-2.5 shadow-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Candidate Login</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="relative z-10 border-t border-slate-200/80 bg-white/80 py-6 px-4 text-center text-xs text-slate-500 space-y-2">
        <div className="font-medium text-slate-600">
          Pro Placement · A Project by 3LLION · Founded by Bhargava B
        </div>
        {onOpenLegalModal && (
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] font-medium text-slate-500">
            <button
              type="button"
              onClick={() => onOpenLegalModal('PRIVACY')}
              className="hover:text-slate-900 underline-offset-4 hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenLegalModal('TERMS')}
              className="hover:text-slate-900 underline-offset-4 hover:underline cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
          </div>
        )}
      </footer>
    </div>
  );
};
