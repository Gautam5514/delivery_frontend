import AuthPage from "./AuthPage";

export const metadata = { title: "Sign in", robots: { index: false } };

// Gallery links in our emails carry the guest's address. Pages that need a host
// account send people here with ?as=host.
export default async function LoginPage({ searchParams }) {
  const { email, as } = await searchParams;
  return <AuthPage initialEmail={typeof email === "string" ? email : ""} initialRole={as === "host" ? "admin" : "user"} />;
}
