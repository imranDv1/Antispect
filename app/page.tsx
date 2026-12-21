
import { auth } from "@/lib/auth";
import VideoRoom from "@/components/video-room";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export const instant = false;

export default async function Home() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/sign-in");
  }

  return <VideoRoom />;
}
