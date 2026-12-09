import type { Metadata } from "next";
import TopBar from "../../../components/layout/TopBar";
import InsightsAdmin from "../../../components/admin/InsightsAdmin";

export const metadata: Metadata = { title: "Quản trị nhận định · VN Market Terminal" };
export default function AdminInsightsPage() { return <><TopBar active="dashboard" /><InsightsAdmin /></>; }
