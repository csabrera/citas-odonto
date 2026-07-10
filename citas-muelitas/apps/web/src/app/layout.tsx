import type { Metadata } from "next";
import { Inter_Tight, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import NextTopLoader from "nextjs-toploader";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

/*
 * Sistema tipográfico de 3 roles:
 * - Instrument Serif → wordmark y titulares literarios (voz "libreta clínica")
 * - Inter Tight → toda la UI operativa
 * - JetBrains Mono → firma numérica: S/, HH:MM, DNIs, correlativos
 */

const displaySerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-display",
  display: "swap",
});

const bodySans = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "muelitas. — sistema clínico dental",
  description: "Agenda, historia, atenciones y cobros para clínicas dentales.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`${displaySerif.variable} ${bodySans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {/*
            Barra de progreso durante cualquier navegación entre rutas.
            Se pinta con el color --primary configurado por la clínica.
            El shadow aporta ese halo característico de tipo YouTube/GitHub.
          */}
          <NextTopLoader
            color="hsl(var(--primary))"
            height={2.5}
            crawlSpeed={200}
            showSpinner={false}
            easing="ease"
            speed={300}
            shadow="0 0 10px hsl(var(--primary)), 0 0 5px hsl(var(--primary))"
            zIndex={1600}
          />
          {children}
          <Toaster
            position="top-right"
            richColors
            closeButton
            toastOptions={{ duration: 3500 }}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
