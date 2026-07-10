import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton genérico: header + tabla. Sirve para pacientes / atenciones / comprobantes. */
export function TablePageSkeleton() {
  return (
    <div className="space-y-6">
      <SectionHeaderSkeleton />
      <FiltersRowSkeleton />
      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border/60 px-4 py-3">
          <Skeleton className="h-4 w-40" />
        </div>
        <ul className="divide-y divide-border/40">
          {Array.from({ length: 6 }).map((_, i) => (
            <li
              key={i}
              className="grid grid-cols-[72px_1fr_140px_100px_120px] items-center gap-4 px-4 py-3"
            >
              <Skeleton className="h-4 w-14" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-8 w-24 justify-self-end" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Skeleton para dashboards con cards KPI + charts. */
export function DashboardPageSkeleton() {
  return (
    <div className="space-y-6">
      <SectionHeaderSkeleton />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <Skeleton className="mt-6 h-3 w-24" />
            <Skeleton className="mt-3 h-8 w-32" />
            <Skeleton className="mt-3 h-3 w-40" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="mt-2 h-3 w-56" />
          <Skeleton className="mt-6 h-56 w-full" />
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-2 h-3 w-40" />
          <div className="mt-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-2 w-2 rounded-full" />
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Skeleton para agenda con time-grid o tabla temporal. */
export function AgendaPageSkeleton() {
  return (
    <div className="space-y-6">
      <SectionHeaderSkeleton />
      <FiltersRowSkeleton />
      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="grid grid-cols-[80px_1fr] divide-x divide-border/60">
          <div className="p-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="mb-4 h-4 w-12" />
            ))}
          </div>
          <div className="p-3 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-14 flex-1 rounded-lg" />
                <Skeleton className="h-14 flex-1 rounded-lg" />
                <Skeleton className="h-14 flex-1 rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Skeleton para vista de detalle (paciente, atención, comprobante). */
export function DetailPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-4 w-32" />
      <div>
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-64" />
        <Skeleton className="mt-2 h-3 w-80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm lg:col-span-1">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-3 h-6 w-32 rounded-full" />
          <div className="mt-6 space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm lg:col-span-2 space-y-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  );
}

function SectionHeaderSkeleton() {
  return (
    <div>
      <Skeleton className="h-3 w-24" />
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-32" />
      </div>
    </div>
  );
}

function FiltersRowSkeleton() {
  return (
    <div className="flex flex-wrap items-end gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <Skeleton className="h-3 w-14" />
          <Skeleton className="h-10 w-40" />
        </div>
      ))}
    </div>
  );
}
