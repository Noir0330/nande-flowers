import { Suspense } from "react";
import { PasswordRecoveryScreen } from "@/features/auth/components/PasswordRecoveryScreen";

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <PasswordRecoveryScreen mode="request" />
    </Suspense>
  );
}
