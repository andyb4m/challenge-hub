import type { Metadata } from "next";
import { findChallengeByTokenServer } from "@/lib/challenges/invite-server";
import { challengeSummary } from "@/lib/challenges/scoring";
import { JoinContent } from "./join-content";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const challenge = await findChallengeByTokenServer(token);

  if (!challenge) {
    return { title: "Invite | Challenge Hub" };
  }

  const title = `You're invited: ${challenge.name}`;
  const description = challenge.description || challengeSummary(challenge);

  return {
    title: `${title} | Challenge Hub`,
    description,
    openGraph: {
      title,
      description,
      siteName: "Challenge Hub",
      type: "website",
      images: ["/icons/icon-512.png"],
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default async function JoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-5 py-8">
      <JoinContent token={token} />
    </main>
  );
}
