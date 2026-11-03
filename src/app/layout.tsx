import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Belajar Arduino - Mohamad Ricky Merdeka",
  description: "Sebuah media pembelajaran sensor, transduser dan mikrokontroler",
  keywords: ["Merdeka", "Ricky", "Merdeka", "Sensor", "Transduser"],
  authors: [{ name: "Mr.M Team" }],
  openGraph: {
    title: "Belajar Arduino - Mohamad Ricky Merdeka",
    description: "Sebuah media pembelajaran sensor, transduser dan mikrokontroler",
    url: "https://mrmerdeka.wordpress.com",
    siteName: "mrmerdeka.wordpress.com",
    type: "website",
  },
  twitter: {
    card: "Belajar Arduino - Mohamad Ricky Merdeka",
    title: "Belajar Arduino - Mohamad Ricky Merdeka",
    description: "Sebuah media pembelajaran sensor, transduser dan mikrokontroler",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
