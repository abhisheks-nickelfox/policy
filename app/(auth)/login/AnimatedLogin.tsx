'use client';

import { useEffect, useRef, Suspense } from 'react';
import gsap from 'gsap';
import { LoginButton } from '@/features/auth/components/LoginButton';

const FEATURES = [
  'Track your policy acknowledgements in one place',
  'Get deadline reminders before policies expire',
  'Instantly see new and updated documents',
];

export function AnimatedLogin() {
  // Left panel refs
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const copyHeadingRef = useRef<HTMLHeadingElement>(null);
  const copySubtitleRef = useRef<HTMLParagraphElement>(null);
  const featuresRef = useRef<HTMLUListElement>(null);
  const leftFooterRef = useRef<HTMLParagraphElement>(null);

  // Right panel refs
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const mobileLogoRef = useRef<HTMLDivElement>(null);
  const welcomeHeadingRef = useRef<HTMLDivElement>(null);
  const ssoCardRef = useRef<HTMLDivElement>(null);
  const footerNoteRef = useRef<HTMLParagraphElement>(null);

  // Orb refs
  const orb1Ref = useRef<HTMLDivElement>(null);
  const orb2Ref = useRef<HTMLDivElement>(null);
  const orb3Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      // ── Initial hidden states ──────────────────────────────────
      gsap.set(leftPanelRef.current, { x: -70, opacity: 0 });
      gsap.set(rightPanelRef.current, { x: 70, opacity: 0 });
      gsap.set(logoRef.current, { y: -16, opacity: 0, scale: 0.8 });
      gsap.set(copyHeadingRef.current, { y: 32, opacity: 0 });
      gsap.set(copySubtitleRef.current, { y: 20, opacity: 0 });
      gsap.set(Array.from(featuresRef.current?.children ?? []), { x: -28, opacity: 0 });
      gsap.set(leftFooterRef.current, { opacity: 0 });
      gsap.set(mobileLogoRef.current, { y: -16, opacity: 0 });
      gsap.set(welcomeHeadingRef.current, { y: 28, opacity: 0 });
      gsap.set(ssoCardRef.current, { y: 24, opacity: 0, scale: 0.97 });
      gsap.set(footerNoteRef.current, { opacity: 0 });

      // ── Entrance timeline ──────────────────────────────────────
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

      tl
        // Panels slide in together
        .to(leftPanelRef.current, { x: 0, opacity: 1, duration: 0.75 }, 0)
        .to(rightPanelRef.current, { x: 0, opacity: 1, duration: 0.75 }, 0.08)

        // Left: logo pops in
        .to(
          logoRef.current,
          { y: 0, opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.6)' },
          0.4
        )

        // Left: heading lines
        .to(copyHeadingRef.current, { y: 0, opacity: 1, duration: 0.55 }, 0.55)
        .to(copySubtitleRef.current, { y: 0, opacity: 1, duration: 0.45 }, 0.68)

        // Left: feature bullets stagger
        .to(
          Array.from(featuresRef.current?.children ?? []),
          {
            x: 0,
            opacity: 1,
            duration: 0.42,
            stagger: 0.1,
          },
          0.78
        )

        // Left footer
        .to(leftFooterRef.current, { opacity: 1, duration: 0.4 }, 1.15)

        // Right: mobile logo
        .to(mobileLogoRef.current, { y: 0, opacity: 1, duration: 0.4 }, 0.42)

        // Right: welcome heading
        .to(welcomeHeadingRef.current, { y: 0, opacity: 1, duration: 0.5 }, 0.5)

        // Right: SSO card bounces in
        .to(
          ssoCardRef.current,
          { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.4)' },
          0.65
        )

        // Right: footer note
        .to(footerNoteRef.current, { opacity: 1, duration: 0.4 }, 0.9);

      // ── Continuous floating orbs ───────────────────────────────
      gsap.to(orb1Ref.current, {
        y: -30,
        x: 14,
        duration: 4.5,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      });
      gsap.to(orb2Ref.current, {
        y: 24,
        x: -18,
        duration: 5.8,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: 1.5,
      });
      gsap.to(orb3Ref.current, {
        y: -20,
        x: 22,
        duration: 4.0,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: 0.8,
      });
    });

    return () => ctx.revert();
  }, []);

  return (
    <div className="flex h-full w-full">
      {/* ────────────────────────────────────────────────────────────
          LEFT PANEL — branding
      ──────────────────────────────────────────────────────────── */}
      <div
        ref={leftPanelRef}
        className="bg-accent relative hidden flex-col justify-between overflow-hidden p-10 lg:flex lg:w-[45%] lg:shrink-0"
      >
        {/* Grid pattern */}
        <div className="pointer-events-none absolute inset-0 opacity-10">
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="login-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#login-grid)" />
          </svg>
        </div>

        {/* Floating ambient orbs */}
        <div
          ref={orb1Ref}
          className="pointer-events-none absolute top-20 -right-16 h-72 w-72 rounded-full bg-white/10 blur-3xl"
        />
        <div
          ref={orb2Ref}
          className="pointer-events-none absolute -bottom-24 -left-16 h-96 w-96 rounded-full bg-white/8 blur-3xl"
        />
        <div
          ref={orb3Ref}
          className="pointer-events-none absolute top-1/2 left-1/2 h-56 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/5 blur-2xl"
        />

        {/* Logo */}
        <div ref={logoRef} className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[var(--radius-md)] bg-white/20 shadow-lg ring-1 ring-white/10">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <span className="text-lg font-bold text-white">NFX Policies</span>
        </div>

        {/* Copy */}
        <div className="relative space-y-5">
          <div>
            <h2 ref={copyHeadingRef} className="text-3xl leading-tight font-bold text-white">
              Stay compliant.
              <br />
              Stay informed.
            </h2>
            <p ref={copySubtitleRef} className="mt-3 text-base text-white/70">
              Your central hub for reading, tracking, and acknowledging all company policies.
            </p>
          </div>

          <ul ref={featuresRef} className="space-y-3">
            {FEATURES.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/20 shadow-sm">
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="white"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <span className="text-sm text-white/80">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p ref={leftFooterRef} className="relative text-xs text-white/40">
          Nickelfox Internal · Confidential
        </p>
      </div>

      {/* ────────────────────────────────────────────────────────────
          RIGHT PANEL — sign-in form
      ──────────────────────────────────────────────────────────── */}
      <div
        ref={rightPanelRef}
        className="bg-surface flex flex-1 flex-col items-center justify-center overflow-y-auto p-6 sm:p-10"
      >
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div ref={mobileLogoRef} className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="bg-accent flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] text-white">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <span className="text-text-primary text-base font-bold">NFX Policies</span>
          </div>

          {/* Heading */}
          <div ref={welcomeHeadingRef} className="mb-8">
            <h1 className="text-text-primary text-2xl font-bold">Welcome back</h1>
            <p className="text-text-secondary mt-1.5 text-sm">
              Sign in with your Nickelfox account to continue.
            </p>
          </div>

          {/* SSO Card */}
          <div
            ref={ssoCardRef}
            className="border-border bg-surface-alt rounded-[var(--radius-lg)] border p-6 shadow-sm"
          >
            <p className="text-text-disabled mb-4 text-xs font-semibold tracking-widest uppercase">
              Single Sign-On
            </p>
            <Suspense>
              <LoginButton />
            </Suspense>
          </div>

          {/* Footer note */}
          <p ref={footerNoteRef} className="text-text-disabled mt-8 text-center text-xs">
            By signing in you agree to our internal usage policies.
          </p>
        </div>
      </div>
    </div>
  );
}
