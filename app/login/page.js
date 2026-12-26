import AuthPage from "./AuthPage";

export const metadata = { title: "Sign in", robots: { index: false } };

// Gallery links in our emails carry the guest's address.
export default async function LoginPage({ searchParams }) {
  const { email } = await searchParams;
  return <AuthPage initialEmail={typeof email === "string" ? email : ""} />;
}
