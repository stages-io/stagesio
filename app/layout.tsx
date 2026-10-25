import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "./contexts/ThemeContext";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://interviewstages.com"),
  title: "Interview Stages — Know every step of the job application process",
  description:
    "See real interview processes shared by candidates. Track stages from application to offer across hundreds of companies and roles.",
  openGraph: {
    title: "Interview Stages — Know every step of the job application process",
    description:
      "See real interview processes shared by candidates. Track stages from application to offer across hundreds of companies and roles.",
    url: "https://interviewstages.com",
    siteName: "Interview Stages",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Interview Stages — Know every step of the job application process",
    description:
      "See real interview processes shared by candidates. Track stages from application to offer across hundreds of companies and roles.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Blocking script reads localStorage before first paint to prevent theme flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme')||( window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.className=t;}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${inter.variable} ${poppins.variable} antialiased font-sans`}>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
