import { env } from "@/lib/env";
export function AdminBrand() {
  return <span className="starter-admin-brand">{env.NEXT_PUBLIC_APP_NAME}</span>;
}
