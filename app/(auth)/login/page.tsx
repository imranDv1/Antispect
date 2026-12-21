import LoginForm from "@/components/forms/login";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const instant = false;

const LogInPage = async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (session) {
    redirect("/");
  }

  return (
    <div className="w-full">
      <LoginForm />
    </div>
  );
};

export default LogInPage;
