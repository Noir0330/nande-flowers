import { Suspense } from "react";
import { PasswordRecoveryScreen } from "@/features/auth/components/PasswordRecoveryScreen";

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <PasswordRecoveryScreen mode="confirm" />
    </Suspense>
  );
}
