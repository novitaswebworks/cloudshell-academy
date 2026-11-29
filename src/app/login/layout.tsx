import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Log In",
  description: "Log in to your CloudShell Academy account to pick up your courses where you left off."
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
