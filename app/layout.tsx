import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Interview Coach — Practice with purpose",description:"Personalized interview practice and actionable feedback."};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
