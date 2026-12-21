import { Suspense } from "react"

import { LoadingState } from "@/components/loading-state"
import { MessageView } from "@/components/message-view"

export default function MessagePage() {
  return (
    <Suspense fallback={<LoadingState label="Opening the email" />}>
      <MessageView />
    </Suspense>
  )
}