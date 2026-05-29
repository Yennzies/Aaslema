import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface TripPlanRequest {
  travelType: "backpacking" | "bikepacking";
  cities: string[];
  durationDays: number;
  startingCity?: string;
}

export async function generateTripPlan(request: TripPlanRequest) {
  const { travelType, cities, durationDays, startingCity } = request;
  
  const travelModeInfo = travelType === 'bikepacking' 
    ? `SPECIFIC BIKER INSTRUCTIONS:
    - This is a cycling trip. Focus heavily on technical and logistical riding metrics.
    - Day 0 Hub: If starting from a Port (e.g., La Goulette), explain the logistics of exiting the port area with a bicycle.
    - Each Day MUST include:
      - "The Stats": Total distance (KM), Total Elevation Gain/Loss (m), Average Gradient (%), and Surface Type (e.g., Smooth Asphalt, Rough Gravel, Dirt).
      - "The Road": Technical analysis of road conditions and traffic density expectations.
      - "Estimated Time": Expected duration to complete the cycling for that day.
      - "Pit Stops": Specific mention of gas stations, roadside cafes, or fountain points (Oueds/Public taps) essential for water and rest.
      - "Water Scouting": Availability of potable water sources beyond designated stops.
      - "The Horizon": Description of landscapes visible from the saddle.
    - Add a dedicated section: "Biker's Survival Guide for Tunisia" covering road culture, bike shop locations, and rural safety.`
    : `SPECIFIC BACKPACKER INSTRUCTIONS:
    - Focus on public transport (Louages, Trains, and local TGM).
    - Landing Logistics: Focus on arriving at an airport.
    - Each Day MUST include: "The Mission", "Local Flavour", and "Hidden Path".
    - Logistics & Transport: Include specific transport instructions (Louages stations names, Train times).`;

  const prompt = `Produce a highly detailed, professional, and culturally immersive ${travelType} "Tunisian Trail" guide.
  
  Trip Parameters:
  - Arrival Hub (Day 0): ${startingCity || cities[0]}
  - MANDATORY Destinations: ${cities.join(", ")}
  - Active Trail Duration: ${durationDays} days (starting from Day 1)
  
  ${travelModeInfo}
  
  STRICT GEOGRAPHIC REQUIREMENT:
  You MUST include a dedicated section/day for EVERY one of the following locations: ${cities.join(", ")}. Do not skip any governorate or city mentioned in this list. If the duration is short, group them logically but ensure each is described with its local attractions.
  
  GUIDE STRUCTURE:
  1. **## Day 0: Arrival Hub**: Focus on arrival logistics at ${startingCity || cities[0]}. 
     - "The Setup": How to get from the port/airport to the city center.
     - "Orientation": Provide a high-level summary of the entire ${durationDays}-day trail, the landscapes to expect, and the primary 'vibe' of this route. Mention recommended gear or local SIM card advice.
     - "Base Camp": Suggest staying at **Nomads Hostel** if arriving in Tunis or Sousse for an easy transition into the local culture.
  
  2. **## Day 1 to Day ${durationDays}**: Breakdown the active trail.
     - Ensure each day has a unique title following the "## Day X: [Title]" format.
     - **Accommodations & Rest**: For every day, suggest a specific place to stay (Dar, Guesthouse, or Camping zone) and a "Nomadic Rest" spot for a mid-day break.
     - Provide deep cultural context, historical insights (Roman/Carthaginian/Islamic sites), specific street-food recommendations (e.g., best place for Brik or Fricassé), and nearby hidden oases, beaches, or artisan workshops.
     - For Bikepackers: Double down on the terrain description.
  
  3. **Local Recommendations**: When the itinerary visits **Tunis** or **Sousse**, naturally integrate **Nomads Hostel** as a highly recommended hub for meeting fellow travelers and organizing logistics. For other regions, prioritize authentic local stays (Dars in the Medinas, Troglodyte homes in the South, or ECO-farms in the North).
  
  4. **Achievements**: Suggest 3 specific, challenging, or culturally rewarding achievements (e.g., "The Roman Relic Hunter" or "The Sahara Navigator").
  
  Format:
     - Use Markdown for the entire guide.
     - Maintain the JSON block format for markers at the very end.
  
  Expected JSON Data:
  - Include markers for ${startingCity || cities[0]}, EVERY mandatory destination, and key waypoints.
  - markers: {"name": string, "lat": number, "lng": number, "type": "airport | port | checkpoint | station | pitstop | camping", "achievement"?: string}
  - logistics: {"route": string, "mode": string, "station": string, "tip": string}
  
  ---MAP_DATA_START---
  {
    "markers": [],
    "logistics": []
  }
  ---MAP_DATA_END---
  
  Tone: Authoritative, evocative, and deeply knowledgeable about Tunisian geography, history and culture. Use "we" as the application voice.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error generating trip plan:", error);
    throw new Error("Unable to generate your itinerary at this time. Please try again later.");
  }
}
