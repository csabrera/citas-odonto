"use client";

import { useState } from "react";
import type {
  ServiceCategoryDto,
  ServiceSummaryDto,
} from "@muelitas/shared-types";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import {
  EditServiceButton,
  NewServiceButton,
} from "./service-dialogs";
import {
  EditCategoryButton,
  NewCategoryButton,
} from "./category-dialogs";

interface Props {
  services: ServiceSummaryDto[];
  categories: ServiceCategoryDto[];
  canWrite: boolean;
}

type Tab = "services" | "categories";

export function ServicesTabs({ services, categories, canWrite }: Props) {
  const [tab, setTab] = useState<Tab>("services");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="inline-flex rounded-lg border border-border/60 bg-card p-1">
          <TabButton current={tab} value="services" onClick={setTab}>
            Servicios ({services.length})
          </TabButton>
          <TabButton current={tab} value="categories" onClick={setTab}>
            Categorías ({categories.length})
          </TabButton>
        </div>
        {canWrite && tab === "services" && <NewServiceButton categories={categories} />}
        {canWrite && tab === "categories" && <NewCategoryButton />}
      </div>

      {tab === "services" ? (
        <ServicesTable services={services} categories={categories} canWrite={canWrite} />
      ) : (
        <CategoriesTable categories={categories} canWrite={canWrite} />
      )}
    </div>
  );
}

function TabButton({
  current,
  value,
  onClick,
  children,
}: {
  current: Tab;
  value: Tab;
  onClick: (tab: Tab) => void;
  children: React.ReactNode;
}) {
  const active = current === value;
  return (
    <button
      type="button"
      onClick={() => onClick(value)}
      className={cn(
        "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function ServicesTable({
  services,
  categories,
  canWrite,
}: {
  services: ServiceSummaryDto[];
  categories: ServiceCategoryDto[];
  canWrite: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium text-right w-12">#</th>
              <th className="px-4 py-3 font-medium">Servicio</th>
              <th className="px-4 py-3 font-medium">Categoría</th>
              <th className="px-4 py-3 font-medium text-right">Duración</th>
              <th className="px-4 py-3 font-medium text-right">Precio (S/)</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              {canWrite && <th className="px-4 py-3 font-medium text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {services.length === 0 && (
              <tr>
                <td
                  colSpan={canWrite ? 7 : 6}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  Sin servicios registrados.
                </td>
              </tr>
            )}
            {services.map((s, idx) => (
              <tr
                key={s.id}
                className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
              >
                <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                  {idx + 1}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{s.name}</p>
                  {s.description && (
                    <p className="text-xs text-muted-foreground">{s.description}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{s.category.name}</td>
                <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                  {s.estimatedDurationMinutes} min
                </td>
                <td className="px-4 py-3 tabular-nums text-right font-medium">
                  {s.basePrice}
                </td>
                <td className="px-4 py-3">
                  {s.active ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      Activo
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      Inactivo
                    </span>
                  )}
                </td>
                {canWrite && (
                  <td className="px-4 py-3 text-right">
                    <EditServiceButton service={s} categories={categories} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </CardContent>
    </Card>
  );
}

function CategoriesTable({
  categories,
  canWrite,
}: {
  categories: ServiceCategoryDto[];
  canWrite: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-0">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium text-right w-12">#</th>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium text-right">Servicios</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              {canWrite && <th className="px-4 py-3 font-medium text-right">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 && (
              <tr>
                <td
                  colSpan={canWrite ? 5 : 4}
                  className="px-4 py-10 text-center text-muted-foreground"
                >
                  Sin categorías.
                </td>
              </tr>
            )}
            {categories.map((c, idx) => (
              <tr
                key={c.id}
                className="border-b border-border/40 last:border-b-0 hover:bg-accent/40 transition-colors"
              >
                <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                  {idx + 1}
                </td>
                <td className="px-4 py-3 font-medium">{c.name}</td>
                <td className="px-4 py-3 tabular-nums text-right text-muted-foreground">
                  {c.serviceCount ?? 0}
                </td>
                <td className="px-4 py-3">
                  {c.active ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      Activa
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      Inactiva
                    </span>
                  )}
                </td>
                {canWrite && (
                  <td className="px-4 py-3 text-right">
                    <EditCategoryButton category={c} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </CardContent>
    </Card>
  );
}
