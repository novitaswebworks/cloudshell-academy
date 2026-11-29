import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Profile Settings",
  description: "Configure your CloudShell Academy profile, secure your account credentials, and check your earned learning medals and rank."
};

export default function SettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
