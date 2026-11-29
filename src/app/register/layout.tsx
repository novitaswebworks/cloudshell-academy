import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Create an Account",
  description: "Join Rootcamp to learn Linux commands, containerized architectures, and Git workflows with live interactive sandboxes and AI tutoring."
};

export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
