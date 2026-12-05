import { Compass, Eye, PhoneCall, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { AWARENESS_PATTERNS } from '../lib/examples';
import type { TranslationBundle } from '../lib/i18n';

interface AwarenessPageProps {
  t: TranslationBundle;
  onOpenScanner: () => void;
  onOpenBeforeYouPay: () => void;
}

const PRACTICE_SCENARIOS = [
  {
    id: 'scenario-1',
    prompt:
      '"Hi Mom, I dropped my phone in water and am texting from a friend\'s number. Can you send $450 right now? Please don\'t call, the speaker is broken."',
    tactic: 'Family Emergency Pretend + Rushing + Telling You Not to Call',
    lesson:
      'Always call your family member on their real saved phone number before sending any money.',
  },
  {
    id: 'scenario-2',
    prompt:
      '"Delivery Notice: Your parcel cannot be delivered due to an incomplete address. Pay a small $0.85 fee at parcel-track.top within 12 hours."',
    tactic: 'Tiny Fee Trap + Lookalike Web Link + Time Countdown',
    lesson:
      'Scammers ask for a tiny fee just to steal your full bank card number on a fake website.',
  },
  {
    id: 'scenario-3',
    prompt:
      '"Your bank noticed an unauthorized transfer. Stay on the line with our agent and read back the 6-digit code we just texted you to cancel it."',
    tactic: 'Fear Framing + Bank Impersonation + OTP Code Theft',
    lesson:
      'Reading that 6-digit OTP code aloud gives the scammer permission to take money out of your bank account.',
  },
];

export function AwarenessPage({ t, onOpenScanner, onOpenBeforeYouPay }: AwarenessPageProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-14 pb-16">
      {/* Intro Split */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch border-b border-[#FAF8F4]/15 pb-12">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-4">
          <p className="text-base font-bold text-[#D4A843]">{t.awareness.kicker}</p>
          <h1 className="text-3xl font-bold leading-tight text-[#FAF8F4] sm:text-4xl">
            {t.awareness.heading}
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-[#CBD3DF]">
            {t.awareness.subtitle}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenScanner}
              className="rounded-xl bg-[#D4A843] px-6 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer"
            >
              {t.awareness.testMsgBtn}
            </button>
            <button
              type="button"
              onClick={onOpenBeforeYouPay}
              className="rounded-xl border border-[#FAF8F4]/25 px-6 py-3.5 text-base font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[50px] cursor-pointer"
            >
              {t.awareness.checklistBtn}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[240px] overflow-hidden rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/awareness_brass_compass_1796450017748.jpg"
                alt="Brass pocket compass on calm study desk"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center bg-[#111B2E] p-8 text-center">
                <Compass className="h-10 w-10 text-[#D4A843] mb-3" aria-hidden="true" />
                <p className="text-lg font-bold text-[#FAF8F4]">{t.awareness.kicker}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Six Common Scam Patterns */}
      <section className="space-y-6">
        <div className="space-y-2 max-w-2xl">
          <h2 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">
            {t.awareness.patternsTitle}
          </h2>
          <p className="text-base text-[#CBD3DF]">{t.awareness.patternsSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {AWARENESS_PATTERNS.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-base font-bold text-[#D4A843]">{item.number}.</span>
                <h3 className="text-xl font-bold text-[#FAF8F4]">{item.title}</h3>
              </div>
              <p className="rounded-xl bg-[#0B1220] px-4 py-3 text-base italic text-[#E5BE5E]">
                {item.scammerHook}
              </p>
              <p className="text-base leading-relaxed text-[#CBD3DF]">{item.realTruth}</p>
              <p className="text-sm text-[#A3AEBE] pt-1">
                {t.awareness.safeRuleLabel}{' '}
                <span className="text-[#FAF8F4] font-semibold">{item.safeAction}</span>
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Spot the Trap Practice */}
      <section className="space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">
            {t.awareness.practiceTitle}
          </h2>
          <p className="text-base text-[#CBD3DF]">{t.awareness.practiceSubtitle}</p>
        </div>

        <div className="space-y-4">
          {PRACTICE_SCENARIOS.map((sc) => {
            const revealed = Boolean(revealedIds[sc.id]);
            return (
              <div
                key={sc.id}
                className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-4"
              >
                <p className="text-base sm:text-lg leading-relaxed text-[#FAF8F4]">{sc.prompt}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleReveal(sc.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D4A843]/60 bg-[#0B1220] px-5 py-3 text-base font-bold text-[#D4A843] hover:bg-[#172238] min-h-[48px] cursor-pointer"
                  >
                    <Eye className="h-5 w-5" aria-hidden="true" />
                    <span>{revealed ? t.awareness.hideBtn : t.awareness.revealBtn}</span>
                  </button>
                </div>

                {revealed && (
                  <div className="rounded-xl border border-[#FAF8F4]/12 bg-[#0B1220] p-4 space-y-2">
                    <p className="text-sm font-bold text-[#E5BE5E]">
                      {t.awareness.tacticsUsedLabel} {sc.tactic}
                    </p>
                    <p className="text-base text-[#CBD3DF]">{sc.lesson}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Emergency Recovery Checklist */}
      <section className="rounded-2xl border-2 border-red-400/45 bg-red-950/25 p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5 text-red-200">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          <h2 className="text-xl sm:text-2xl font-bold text-[#FAF8F4]">
            {t.awareness.emergencyTitle}
          </h2>
        </div>
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-base text-[#CBD3DF]">
          <li className="rounded-xl bg-[#0B1220]/85 p-4">
            <span className="font-mono font-bold text-[#D4A843]">01. </span>
            Call your bank&apos;s fraud team immediately using the phone number on the back of your
            bank card to freeze cards or stop pending transfers.
          </li>
          <li className="rounded-xl bg-[#0B1220]/85 p-4">
            <span className="font-mono font-bold text-[#D4A843]">02. </span>
            If you typed a password on a link, change that password right away—and change it on any
            other account using the same password.
          </li>
          <li className="rounded-xl bg-[#0B1220]/85 p-4">
            <span className="font-mono font-bold text-[#D4A843]">03. </span>
            If you installed a screen-sharing app (like AnyDesk or TeamViewer), uninstall it and
            disconnect Wi-Fi while you secure your accounts.
          </li>
          <li className="rounded-xl bg-[#0B1220]/85 p-4">
            <span className="font-mono font-bold text-[#D4A843]">04. </span>
            Report the scam to your local cybercrime helpline (for example, 1930 / cybercrime.gov.in
            in India, or reportfraud.ftc.gov in the US).
          </li>
        </ol>
        <div className="flex items-center gap-2 pt-1 text-sm text-[#E2E8F0]">
          <PhoneCall className="h-5 w-5 text-[#D4A843] shrink-0" aria-hidden="true" />
          <span>{t.awareness.emergencyNote}</span>
        </div>
      </section>
    </div>
  );
}
