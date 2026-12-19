import type { Metadata } from "next";
import TrackLookupForm from "@/components/track/TrackLookupForm";

export const metadata: Metadata = {
  title: "Lacak Pesanan — Araya System",
  description:
    "Lacak status tagihan dan pesanan menggunakan kode lacak 8 digit di Araya System Universitas Pasundan",
};

export default function TrackPage() {
  return <TrackLookupForm />;
}
