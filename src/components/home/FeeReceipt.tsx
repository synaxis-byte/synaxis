"use client";
import { useState } from "react";
import { computeFee, earlyBirdOffer, feeLabel, formatRs, type FeeSettings } from "@/lib/fees";
import { formatDate } from "@/lib/dates";

/**
 * Fees as a café receipt (torn paper, mono type, slight tilt). The school-type and team-size toggles update the
 * order live (prices from computeFee). Early-bird lines (struck regular prices, red discount, savings) and the
 * regular-only version are both rendered and switched by html[data-eb] (data-eb-only), so the receipt flips
 * itself at the deadline. Heuser-only lines are always rendered and open/close smoothly.
 */
function Row({ label, children, className = "", eb }: { label: React.ReactNode; children: React.ReactNode; className?: string; eb?: "on" | "after" }) {
  return (
    <div data-eb-only={eb} className={`flex items-baseline justify-between gap-3 py-1.5 ${className}`}>
      <dt className="min-w-0">{label}</dt>
      <dd className="whitespace-nowrap text-right">{children}</dd>
    </div>
  );
}
/** Opens and closes by height (grid 0fr ↔ 1fr), so what is below glides instead of jumping. */
const fold = (open: boolean) =>
  `grid transition-[grid-template-rows,opacity,visibility] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"}`;
const Was = ({ v }: { v: number }) => <s className="mr-2 max-sm:last:mr-0 text-[#8A8578] decoration-[1.5px]">{formatRs(v)}</s>;

function Toggle<T>({ legend, options, value, onPick }: { legend: string; options: { v: T; label: React.ReactNode }[]; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#6B6457]">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={legend}>
        {options.map(({ v, label }) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onPick(v)}
            className={`h-11 min-w-12 whitespace-nowrap rounded-md border-2 px-2 text-xs font-bold transition-colors sm:h-10 sm:px-3 sm:text-sm ${value === v ? "border-[#2B2620] bg-[#2B2620] text-[#FBF7EE]" : "border-[#CFC6B4] hover:border-[#2B2620]"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function FeeReceipt({ s, teamMin, teamMax }: { s: FeeSettings; teamMin: number; teamMax: number }) {
  const sizes = Array.from({ length: teamMax - teamMin + 1 }, (_, i) => teamMin + i);
  const [n, setN] = useState(teamMin);
  const [heuser, setHeuser] = useState(false);
  const o = earlyBirdOffer(s, n);
  const hasEb = o.saving > 0;
  // the same team as an internal delegation, at the deadline (last early-bird moment) and just after it
  const deadline = new Date(s.early_bird_deadline).getTime();
  const after = computeFee(s, n, new Date(deadline + 1), "internal");
  const on = hasEb ? computeFee(s, n, new Date(deadline), "internal") : after;
  const offOn = on.internalDiscount ?? 0, offAfter = after.internalDiscount ?? 0;
  const savedOn = o.saving + (heuser ? offOn : 0);
  const pct = (saved: number) => (o.regular > 0 ? Math.floor((saved / o.regular) * 100) : 0);

  /** One delegate's price: the struck higher price, then what they pay. */
  const each = (f: typeof on, struck: number) => {
    const pays = f.perDelegate - (heuser ? (f.internalPerDelegate ?? 0) : 0);
    const was = heuser ? f.perDelegate : struck;
    return <>{was > pays && <><s>{formatRs(was)}</s> </>}<span className="whitespace-nowrap">{formatRs(pays)}</span></>;
  };
  /** All delegates: the struck regular price, then what the team pays. */
  const all = (f: typeof on, off: number) => {
    const pays = f.delegatesTotal - (heuser ? off : 0);
    return n * s.regular_fee > pays ? <><span className="block sm:inline"><Was v={n * s.regular_fee} /></span><b>{formatRs(pays)}</b></> : formatRs(pays);
  };
  const heuserRow = (f: typeof on, off: number, eb: "on" | "after") =>
    off > 0 && (
      <div data-eb-only={eb} aria-hidden={!heuser} className={`${fold(heuser)} grid-cols-[minmax(0,1fr)_auto] gap-x-3 font-bold text-[#C8102E]`}>
        <dt className="min-h-0 overflow-hidden"><span className="block py-1.5">Heuser student discount: −{formatRs(f.internalPerDelegate ?? 0)} × {n}</span></dt>
        <dd className="min-h-0 overflow-hidden whitespace-nowrap text-right"><span className="block py-1.5">−{formatRs(off)}</span></dd>
      </div>
    );

  return (
    <div className="receipt-wrap">
      <div className="receipt font-mono text-[13px] text-[#2B2620] sm:text-sm">
        <p className="text-center text-base font-extrabold tracking-[0.18em]">LUCKY CAT CAFÉ</p>
        <p className="text-center text-[11px] tracking-[0.2em] text-[#6B6457]">ORDER #SYN-S1 · TEAM REGISTRATION</p>
        <p className="my-3 border-t-2 border-dashed border-[#CFC6B4]" />

        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {s.internal_discount > 0 && (
            <Toggle legend="School" options={[{ v: false, label: "Other schools" }, { v: true, label: "Heuser students" }]} value={heuser} onPick={setHeuser} />
          )}
          <Toggle legend="Team size" options={sizes.map((k) => ({ v: k, label: k }))} value={n} onPick={setN} />
        </div>
        <p className="my-3 border-t-2 border-dashed border-[#CFC6B4]" />

        <dl aria-live="polite">
          <Row label="1 × Delegation fee">
            {hasEb && s.delegation_fee_regular !== s.delegation_fee_early ? (
              <>
                <span data-eb-only="on"><Was v={s.delegation_fee_regular} /><b className="text-[#C8102E]">{feeLabel(s.delegation_fee_early)}</b></span>
                <span data-eb-only="after">{formatRs(s.delegation_fee_regular)}</span>
              </>
            ) : (
              formatRs(s.delegation_fee_regular)
            )}
          </Row>
          <Row label={<>{n} × Delegate <span className="block text-[#6B6457] sm:inline">@ <span data-eb-only="on">{each(on, s.regular_fee)}</span><span data-eb-only="after">{each(after, s.regular_fee)}</span></span></>}>
            <span data-eb-only="on">{all(on, offOn)}</span>
            <span data-eb-only="after">{all(after, offAfter)}</span>
          </Row>
          {hasEb && (
            <Row label={<>Early-bird discount <span className="text-[11px]">(by {formatDate(s.early_bird_deadline)})</span></>} className="font-bold text-[#C8102E]" eb="on">
              −{formatRs(o.saving)}
            </Row>
          )}
          {heuserRow(on, offOn, "on")}
          {heuserRow(after, offAfter, "after")}
          <Row label={<b className="text-base tracking-[0.12em]">TOTAL</b>} className="mt-2 border-t-2 border-dashed border-[#CFC6B4] pt-3 text-base">
            <span data-eb-only="on"><b className="text-xl">{formatRs(heuser ? on.total : on.total + offOn)}</b></span>
            <span data-eb-only="after"><b className="text-xl">{formatRs(heuser ? after.total : after.total + offAfter)}</b></span>
          </Row>
        </dl>
        {(hasEb || offOn > 0) && (
          <div data-eb-only="on" aria-hidden={savedOn === 0} className={fold(savedOn > 0)}>
            <div className="min-h-0 overflow-hidden">
              <p className="mt-3 rounded-md bg-[#C8102E] px-3 py-2 text-center font-bold text-white">Team of {n}: you save {formatRs(savedOn)} ({pct(savedOn)}%)</p>
            </div>
          </div>
        )}
        {offAfter > 0 && (
          <div data-eb-only="after" aria-hidden={!heuser} className={fold(heuser)}>
            <div className="min-h-0 overflow-hidden">
              <p className="mt-3 rounded-md bg-[#C8102E] px-3 py-2 text-center font-bold text-white">Team of {n}: you save {formatRs(offAfter)} ({pct(offAfter)}%)</p>
            </div>
          </div>
        )}
        <p className="mt-4 text-center text-[11px] tracking-[0.2em] text-[#6B6457]">Exact total shown before you submit.</p>
        <span aria-hidden className="receipt-stamp">Thank you · Come again</span>
      </div>
    </div>
  );
}
