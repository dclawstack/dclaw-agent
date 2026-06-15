"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { runAgent } from "@/app/actions";

export function RunAgentButton({ ticketId }: { ticketId: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    startTransition(async () => {
      await runAgent(ticketId);
      router.refresh();
    });
  }

  return (
    <Button onClick={handleClick} disabled={pending} size="sm">
      {pending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Play className="h-4 w-4" />
      )}
      {pending ? "Running…" : "Run agent"}
    </Button>
  );
}
