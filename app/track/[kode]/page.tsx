import type { Metadata } from "next";
import OrderTrackView from "@/components/track/OrderTrackView";

export const metadata: Metadata = {
  title: "Detail Pesanan & Pembayaran — Araya System",
  description:
    "Status invoice, pembayaran Midtrans Sandbox, dan progres pesanan Araya System Universitas Pasundan",
};

interface TrackDetailPageProps {
  params: Promise<{ kode: string }>;
}

export default async function TrackDetailPage({
  params,
}: TrackDetailPageProps) {
  const { kode } = await params;
  return <OrderTrackView kode={kode.trim()} />;
}
