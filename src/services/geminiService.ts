export interface TripPlanRequest {
  travelType: "backpacking" | "bikepacking";
  cities: string[];
  durationDays: number;
  startingCity?: string;
}

export async function generateTripPlan(request: TripPlanRequest): Promise<string> {
  const response = await fetch("/api/gemini/trip-plan", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || "Unable to generate your itinerary at this time. Please try again later.");
  }

  const data = await response.json();
  return data.text;
}
