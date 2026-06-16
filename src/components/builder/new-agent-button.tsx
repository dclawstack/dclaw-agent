"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { createAgent } from "@/app/builder-actions";
import { Button } from "@/components/ui/button";

export function NewAgentButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      onClick={() =>
        start(async () => {
          const id = await createAgent("Untitled agent");
          router.push(`/builder/${id}`);
        })
      }
      disabled={pending}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
      New agent
    </Button>
  );
}
