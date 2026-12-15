import { privateRoute } from "@/lib/access";
import { dashboard } from "@/features/dashboard/service";
export const GET = privateRoute((actor) => dashboard(actor));
