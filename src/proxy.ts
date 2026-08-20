import { clerkMiddleware } from "@clerk/nextjs/server";

// Current Clerk guidance keeps authorization beside the protected resource.
// Every booking, trip, seat, and concierge handler performs its own auth check.
export default clerkMiddleware();

export const config = {
  matcher: [
    "/((?!studio(?:/|$)|_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/__clerk/(.*)",
    "/(api|trpc)(.*)",
  ],
};
