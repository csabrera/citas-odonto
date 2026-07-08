import { redirect } from "next/navigation";
import { readAccessToken } from "@/lib/session";

export default function RootPage() {
  const token = readAccessToken();
  redirect(token ? "/panel" : "/login");
}
