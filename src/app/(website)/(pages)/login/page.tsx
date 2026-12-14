import LoginForm from "@/src/app/(website)/component/layout/LoginForm";

// /login?registered=1 shows the "registration successful" message.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ registered?: string }> }) {
  const { registered } = await searchParams;
  return <LoginForm justRegistered={registered === "1"} />;
}
