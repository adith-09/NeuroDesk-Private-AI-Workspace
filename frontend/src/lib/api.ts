const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
    });
    if (!res.ok) {
      throw new Error(`API error ${res.status}: ${res.statusText}`);
    }
    return await res.json();
  } catch (err) {
    console.warn(`Fetch error for ${endpoint}, using fallback:`, err);
    throw err;
  }
}

export async function uploadFileApi(endpoint: string, formData: FormData): Promise<any> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(`Upload error: ${res.statusText}`);
  }
  return await res.json();
}

export async function scanDesktopProcesses() {
  return fetchApi<{ status: string; detected_count: number; items: any[] }>("/api/context/scan-desktop", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function switchContextScenario(scenario: string) {
  return fetchApi<{ status: string; scenario: string }>(`/api/context/scenario/${scenario}`, {
    method: "POST",
  });
}
