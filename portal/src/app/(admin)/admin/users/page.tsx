import { RequireAuth } from "@/features/auth/components/RequireAuth";
import { UsersAccessScreen } from "@/features/users/components/UsersAccessScreen";

export default function UsersPage() {
  return (
    <RequireAuth permission="users:read">
      <UsersAccessScreen />
    </RequireAuth>
  );
}
