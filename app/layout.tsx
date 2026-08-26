import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

export const metadata: Metadata = { title:{default:"MetaScope — Image Metadata Intelligence",template:"%s · MetaScope"},description:"Securely extract EXIF, GPS, camera and technical data hidden in your images.",openGraph:{title:"MetaScope",description:"Image metadata intelligence, without the guesswork.",type:"website"} };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body><ThemeProvider>{children}</ThemeProvider></body></html>}
