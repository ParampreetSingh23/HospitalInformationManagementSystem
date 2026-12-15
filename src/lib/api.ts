export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api/" + path, init);
  if (response.status === 401) {
    window.location.replace("/login");
    throw new Error("Sign in to continue.");
  }
  const result = await response.json();
  if (!response.ok)
    throw new Error(
      result.error?.message ??
        "Unable to complete this request. Please try again.",
    );
  return result as T;
}

export async function save<T>(
  path: string,
  method: "POST" | "PATCH" | "PUT",
  input: unknown,
) {
  const { data } = await api<{ data: T }>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return data;
}
