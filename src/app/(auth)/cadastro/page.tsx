import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Criar conta" };

export default function CadastroPage() {
  return (
    <Suspense>
      <AuthForm mode="register" />
    </Suspense>
  );
}
