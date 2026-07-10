/**
 * Panel visual del login (60% desktop). Composición institucional
 * al estilo TailAdmin/Vercel/Linear: fondo primary, halos difusos,
 * patrón geométrico, marca grande, y una tarjeta translúcida con
 * el diferenciador de valor. Sin foto stock — todo SVG/gradient.
 */
export function LoginHero({ brandName = "muelitas" }: { brandName?: string }) {
  return (
    <div className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col">
      {/* Halos de color */}
      <div
        aria-hidden
        className="absolute -left-32 -top-20 h-96 w-96 rounded-full bg-white/10 blur-[100px]"
      />
      <div
        aria-hidden
        className="absolute -right-24 top-1/2 h-96 w-96 rounded-full bg-brand/40 blur-[120px]"
      />
      <div
        aria-hidden
        className="absolute -bottom-40 left-1/3 h-[420px] w-[420px] rounded-full bg-white/5 blur-[140px]"
      />

      {/* Grid pattern */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.08]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
        }}
      />

      {/* Molar abstracto ultra-sutil */}
      <svg
        aria-hidden
        className="absolute right-8 top-8 h-40 w-40 opacity-15"
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.8"
      >
        <path d="M60 70 Q60 40 100 40 Q140 40 140 70" />
        <path d="M55 75 Q100 55 145 75" />
        <path d="M70 78 L60 160" />
        <path d="M100 78 L100 165" />
        <path d="M130 78 L140 160" />
        <ellipse cx="100" cy="72" rx="42" ry="6" />
      </svg>

      {/* Contenido principal */}
      <div className="relative z-10 flex h-full flex-col justify-between p-12 xl:p-16">
        {/* Top: logo lock-up */}
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-lg border border-white/30 bg-white/10 backdrop-blur-sm">
            <MolarIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
              Sistema clínico
            </p>
            <p className="display -mt-0.5 text-lg leading-none">
              {brandName}<span className="text-brand">.</span>
            </p>
          </div>
        </div>

        {/* Middle: pitch */}
        <div className="max-w-lg">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-white/60">
            Gestión clínica moderna
          </p>
          <h2 className="mt-6 text-4xl font-medium leading-[1.15] tracking-tight xl:text-5xl">
            Todo el flujo de tu clínica dental en un mismo lugar.
          </h2>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/70">
            Agenda, historia clínica, atenciones y cobros — pensado para
            equipos que quieren dejar el papel y ganar tiempo con los
            pacientes.
          </p>

          {/* Features */}
          <ul className="mt-10 space-y-3 text-sm">
            <FeatureItem>Agenda visual con calendario por sillón</FeatureItem>
            <FeatureItem>Historia clínica y odontograma seguros</FeatureItem>
            <FeatureItem>Comprobantes y cobros por Yape / Plin / efectivo</FeatureItem>
          </ul>
        </div>

        {/* Bottom */}
        <div className="flex items-baseline justify-between border-t border-white/15 pt-6 text-[11px] uppercase tracking-[0.18em] text-white/60">
          <span className="capitalize">Clínica {brandName}</span>
          <span className="num">Lima · PE</span>
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 ring-1 ring-white/20">
        <svg
          className="h-3 w-3 text-white"
          viewBox="0 0 12 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M2.5 6.5L5 9L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="text-white/85">{children}</span>
    </li>
  );
}

function MolarIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 3.5c-2 0-3 1.5-3 3.5 0 1.7.5 2.5.5 4 0 2 0 5.5 1.2 8.5.4 1 1.4 1.5 2 .5.5-1 .5-3 1-4.5.3-.7 1-.7 1.3 0 .5 1.5.5 3.5 1 4.5.6 1 1.6.5 2-.5C15.5 15.5 15.5 12 15.5 10c0-1.5.5-2.3.5-4 0-2-1-3.5-3-3.5-1 0-1.5.4-2.5.4S9 3.5 8 3.5z" />
    </svg>
  );
}
