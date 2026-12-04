import Logo from "./Logo";

/**
 * The account page's layout, shared: a full-height split with the brand moment on the left (headline with the
 * gradient words, a lede and a visual) and the form on the right on a darker panel, a soft seam between them and
 * a fade into the footer. Stacked on a phone (brand first, compact).
 */
export default function AuthSplit({ headA, headB, lede, visual, children, below }: {
  headA: string; headB: string; lede: string; visual: React.ReactNode; children: React.ReactNode; below?: React.ReactNode;
}) {
  return (
    <div className="relative grid min-h-[calc(100vh-62px)] bg-[#07080b] lg:grid-cols-[1.15fr_1fr]">
      <div className="pointer-events-none absolute inset-y-0 left-[53.5%] hidden w-px bg-gradient-to-b from-transparent via-white/10 to-transparent lg:block" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-b from-transparent to-[#050507]" />
      {/* left: the brand moment */}
      <div className="relative flex flex-col justify-center overflow-hidden px-6 py-12 sm:px-12 lg:px-16 lg:py-14">
        <div className="pointer-events-none absolute -left-40 top-1/3 h-[520px] w-[520px] rounded-full bg-[#2e67f0]/20 blur-[120px]" />
        <div className="relative mx-auto w-full max-w-xl text-center">
          <h1 className="text-[clamp(2rem,4vw,3.3rem)] font-semibold leading-[1.1] tracking-tight">
            {headA}{" "}
            <span className="bg-gradient-to-r from-[#2e67f0] via-[#489ff1] to-[#62d4f5] bg-clip-text text-transparent">{headB}</span>
          </h1>
          <p className="mt-4 text-lg text-white/60">{lede}</p>
          <div className="mt-10 lg:mt-12">{visual}</div>
          {below && <div className="mt-10 text-left">{below}</div>}
        </div>
      </div>
      {/* right: the form */}
      <div className="relative z-20 flex items-center justify-center bg-gradient-to-r from-transparent via-[#0f1014]/80 to-[#121317] px-6 py-12 sm:px-12 lg:py-14">
        <div className="w-full max-w-md">
          <Logo />
          {children}
        </div>
      </div>
    </div>
  );
}
