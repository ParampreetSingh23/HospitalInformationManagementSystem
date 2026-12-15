import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email("Enter a valid email address.")),
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(72, "Password is too long.")
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      "Password is too long.",
    ),
});
export type LoginInput = z.infer<typeof loginSchema>;
