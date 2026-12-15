import { privateRoute } from "@/lib/access";
export const GET = privateRoute(async (actor) => actor);
