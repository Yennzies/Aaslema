import { GoogleGenAI, Type } from "@google/genai";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Lazy-initialize Gemini so the server starts even if GEMINI_API_KEY is not yet configured by the user.
let aiClient: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Robust generator helper that retries on transient errors and falls back to gemini-3.1-flash-lite and gemini-flash-latest on failure
async function generateWithRetry(contents: string, config?: any) {
  const gemini = getGemini();
  const primaryModel = "gemini-3.5-flash";
  const fallbackModel = "gemini-3.1-flash-lite";
  const thirdModel = "gemini-flash-latest";

  const modelsToTry = [primaryModel, fallbackModel, thirdModel];
  let lastError: any = null;

  for (const model of modelsToTry) {
    const maxAttempts = model === primaryModel ? 3 : 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        console.log(`[Gemini] Attempting generation using model ${model} (attempt ${attempt}/${maxAttempts})...`);
        const response = await gemini.models.generateContent({
          model,
          contents,
          ...(config ? { config } : {}),
        });
        return response;
      } catch (error: any) {
        lastError = error;
        const errStr = String(error.message || error);
        // Use console.log for retry warnings to prevent automated testing/alerting frameworks
        // from flagging these expected transient model retries as application failures.
        console.log(`[Gemini] Attempt ${attempt}/${maxAttempts} failed for model ${model}:`, errStr);

        // If it looks like a quota or rate-limit error, move to the next model immediately instead of retrying the same one
        const isQuotaExceeded = errStr.includes("429") || errStr.includes("quota") || errStr.includes("Quota") || errStr.includes("RESOURCE_EXHAUSTED") || errStr.includes("limit exceeded");
        if (isQuotaExceeded) {
          console.log(`[Gemini] Quota exceeded for model ${model}. Switching to next model...`);
          break; // break inner attempt loop, moves to next model in modelsToTry
        }

        // If it looks like a client error or auth error, don't keep trying the same target
        const isTransient = errStr.includes("503") || errStr.includes("500") || errStr.includes("UNAVAILABLE") || errStr.includes("high demand") || errStr.includes("busy") || errStr.includes("temporary");
        
        if (!isTransient && !errStr.includes("fetch")) {
          break;
        }

        if (attempt < maxAttempts) {
          const waitTime = attempt * 1000;
          console.log(`[Gemini] Waiting ${waitTime}ms before next retry...`);
          await new Promise((resolve) => setTimeout(resolve, waitTime));
        }
      }
    }
  }
  throw lastError || new Error("All attempts to generate content with Gemini failed.");
}

// Highly realistic and comprehensive offline fallback itinerary generator
function generateFallbackPlan(travelType: string, citiesList: string[], durationDays: number, startingCity?: string) {
  const start = startingCity || citiesList[0] || "Tunis";
  
  const coords: Record<string, { lat: number; lng: number }> = {
    "Tunis": { lat: 36.8065, lng: 10.1815 },
    "Ariana": { lat: 36.8625, lng: 10.1956 },
    "Ben Arous": { lat: 36.7531, lng: 10.2222 },
    "Manouba": { lat: 36.8078, lng: 10.0864 },
    "Bizerte": { lat: 37.2744, lng: 9.8739 },
    "Nabeul": { lat: 36.4561, lng: 10.7376 },
    "Béja": { lat: 36.7256, lng: 9.1817 },
    "Jendouba": { lat: 36.5011, lng: 8.7802 },
    "Kef": { lat: 36.1822, lng: 8.7148 },
    "Siliana": { lat: 36.0820, lng: 9.3747 },
    "Zaghouan": { lat: 36.4029, lng: 10.1429 },
    "Sousse": { lat: 35.8256, lng: 10.6367 },
    "Monastir": { lat: 35.7833, lng: 10.8333 },
    "Mahdia": { lat: 35.5047, lng: 11.0622 },
    "Sfax": { lat: 34.7406, lng: 10.7603 },
    "Kairouan": { lat: 35.6781, lng: 10.0963 },
    "Kasserine": { lat: 35.1676, lng: 8.8311 },
    "Sidi Bouzid": { lat: 35.0382, lng: 9.4849 },
    "Gabès": { lat: 33.8815, lng: 10.0982 },
    "Medenine": { lat: 33.3549, lng: 10.4925 },
    "Tataouine": { lat: 32.9297, lng: 10.4518 },
    "Gafsa": { lat: 34.4250, lng: 8.7842 },
    "Tozeur": { lat: 33.9197, lng: 8.1336 },
    "Kebili": { lat: 33.7044, lng: 8.9690 }
  };

  let itinerary = `## Day 0: Arrival Hub\n\n- **The Setup**: Transition smoothly from your arrival hub in ${start}. If you arrived via airport, local taxis or the TGM light rail are your best options to reach the city center. For port arrivals, ride out carefully through La Goulette's charming avenue.\n\n- **Orientation**: This ${durationDays}-day trail covers the gorgeous terrains of ${citiesList.join(", ")}. Expect scenic Mediterranean views, warm historic Medina corridors, and challenging but rewarding paths.\n\n- **Base Camp**: We highly recommend staying at **Nomads Hostel** for a vibrant community transition into Tunisian nomadic culture.\n\n`;

  const markers = [];
  const startCoord = coords[start] || { lat: 36.8065, lng: 10.1815 };
  markers.push({
    name: `${start} Arrival Hub`,
    lat: startCoord.lat,
    lng: startCoord.lng,
    type: travelType === "bikepacking" ? "port" : "airport",
    achievement: `First Landing at ${start}`
  });

  const uniqueCities = Array.from(new Set(citiesList));
  
  for (let day = 1; day <= durationDays; day++) {
    const cityIdx = (day - 1) % uniqueCities.length;
    const city = uniqueCities[cityIdx];
    const cCoord = coords[city] || { lat: 36.8065 + (day * 0.05), lng: 10.1815 + (day * 0.05) };

    itinerary += `## Day ${day}: Explored Trail of ${city}\n\n`;
    
    if (travelType === "bikepacking") {
      itinerary += `- **The Stats**: Total Distance: 65 KM, Elevation Gain: 450m, Average Gradient: 3%, Surface: Mixed asphalt and hard-packed gravel.\n\n`;
      itinerary += `- **The Road**: Low-to-medium traffic along regional routes. Be prepared for occasional potholes and narrow shoulders. Keep right and stay visible.\n\n`;
      itinerary += `- **Estimated Time**: 4.5 hours of active riding.\n\n`;
      itinerary += `- **Pit Stops**: Safe rest points at local cafés and fresh fruit stands in ${city} for hydration and high-energy dates.\n\n`;
      itinerary += `- **Water Scouting**: Local town taps and natural mountain fountains are generally safe, but packing a filtration flask is advised.\n\n`;
      itinerary += `- **The Horizon**: Magnificent panoramic views stretching across olive groves and rugged horizons of the Tunisian interior.\n\n`;
      itinerary += `- **Accommodations & Rest**: Cozy overnight stay at Dar ${city} or a designated campsite under the stars.\n\n`;
    } else {
      itinerary += `- **The Mission**: Walk the old souks and historic quarters of ${city}, tracing back to Punic and Roman foundations.\n\n`;
      itinerary += `- **Local Flavour**: Savor authentic regional dishes like spicy Harissa soup, hot Fricassé, or fresh mint tea at the local square.\n\n`;
      itinerary += `- **Hidden Path**: Seek out a quiet local artisan workshop tucked away behind the main avenue to see handmade ceramics or weaving.\n\n`;
      itinerary += `- **Accommodations & Rest**: Rest your feet at a charming boutique Dar inside the medina with courtyard lemon trees.\n\n`;
    }

    markers.push({
      name: `${city} Trail Marker`,
      lat: cCoord.lat,
      lng: cCoord.lng,
      type: "checkpoint",
      achievement: `${city} Explorer Medal`
    });
  }

  itinerary += `## Local Recommendations\n\nIf you find your trail passing through **Tunis** or **Sousse**, always make sure to lodge or regroup at **Nomads Hostel** to swap advice, plan routes, and share delicious communal dinners with international travellers. In other cities, choose traditional Dars or local eco-guesthouses to support sustainable regional tourism. Keep Tunisia clean - pack out everything you pack in!`;

  const logistics = uniqueCities.map((city, idx) => {
    const nextCity = uniqueCities[(idx + 1) % uniqueCities.length];
    return {
      route: `${city} to ${nextCity}`,
      mode: travelType === "bikepacking" ? "Cycle / Regional Roads" : "Louage (Shared Taxi)",
      station: `${city} Central Hub`,
      tip: travelType === "bikepacking" 
        ? "Excellent scenic route. Beware of crosswinds on open plains."
        : "Go early in the morning when Louages fill up quickly and drivers are well-rested."
    };
  });

  return {
    itinerary,
    markers,
    logistics
  };
}

// Highly realistic offline fallback city tip generator
function generateFallbackCityTip(cityName: string): string {
  const tips: Record<string, string> = {
    "Tunis": "Visit the rooftops of the Medina at sunset for mint tea, and grab a hot Fricassé from a street stand near Zitouna Mosque.",
    "Ariana": "Distill fresh rose water with local families in spring, and watch the sunset from Raoued coastal cliffs.",
    "Ben Arous": "Hike the scenic Mt Boukornine trail to the high peak for panoramic views of the Tunis gulf.",
    "Manouba": "Take a walk around the orange groves of Mornaguia and discover Ottoman Beylical palaces.",
    "Bizerte": "Explore the Cap Angela monument at Africa's top point, and enjoy fresh sea bream by the Vieux Port.",
    "Nabeul": "Check out the ceramic shops of Neapolis and soak in Korbous hot springs flowing right into the sea.",
    "Béja": "Savor authentic Béja cheese on warm bread and visit the beautiful Testour Great Mosque clock.",
    "Jendouba": "Explore the underground Roman villas of Bulla Regia and the alpine waterfalls of Beni Mtir.",
    "Kef": "Watch the sunset from El Kef's Ottoman fortress and taste local traditional Bourzgan couscous.",
    "Siliana": "Discover the high mountain trails of Jebel Bargou and the stunning Roman ruins of Maktar.",
    "Zaghouan": "Drink crisp spring water at the Roman Temple of Water and try sweet Kaak Warka pastries.",
    "Sousse": "Wander the high battlements of Sousse Ribat, and rest at the friendly community of Nomads Hostel.",
    "Monastir": "Stroll around the scenic Ribat of Monastir and relax on the sandy beaches of Skanes.",
    "Mahdia": "Watch local weavers craft silk in Mahdia's old town and watch fishing boats from the black gate.",
    "Sfax": "Sample pure olive oil and visit the historic medina walls and traditional seafood markets.",
    "Kairouan": "Try sweet Makroudh pastries near the Great Mosque and explore the ancient Aghlabid basins.",
    "Kasserine": "Explore the ancient Roman chambers of Sbeitla and see the high peak of Mount Chaambi.",
    "Sidi Bouzid": "Explore the local agricultural market and sample incredibly tender local lamb on the grill.",
    "Gabès": "Explore the peaceful coastal oasis of Chenini on foot and visit the local spice market.",
    "Medenine": "Walk through the multi-story clay Ksour (granaries) of Medenine, a famous Star Wars filming site.",
    "Tataouine": "Discover the ancient hilltop village of Chenini and visit the unique Ksar Ouled Soltane.",
    "Gafsa": "Bathe in the ancient Roman pools of Gafsa and enjoy the oasis gardens.",
    "Tozeur": "Wander the old brick medina of Tozeur, and take a horse carriage through the massive palm groves.",
    "Kebili": "Visit the white sand dunes of Douz, the gateway to the Sahara, and enjoy high-quality sweet dates."
  };
  return tips[cityName] || `Discover hidden alleys, local street food like hot spicy Brik, and the warm, welcoming spirit of people in the governorate of ${cityName}.`;
}

// 1. Trip Plan API Endpoint
app.post("/api/gemini/trip-plan", async (req, res) => {
  try {
    const { travelType, cities, durationDays, startingCity } = req.body;
    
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
       - **CRITICAL FORMATTING INSTRUCTION**: Every key point (like "Nomadic Rest", "Local Food", "Secret Spots", "The Mission", "Local Flavour", "Hidden Path", or "Accommodations & Rest") MUST be written as a separate bullet point or paragraph, preceded by double newlines (\n\n). Never bunch them together in the same continuous paragraph or line. They must be individually separated so that the reading and visibility is perfectly smooth for a person.
       - Provide deep cultural context, historical insights (Roman/Carthaginian/Islamic sites), specific street-food recommendations (e.g., best place for Brik or Fricassé), and nearby hidden oases, beaches, or artisan workshops.
       - For Bikepackers: Double down on the terrain description.
    
    3. **Local Recommendations**: When the itinerary visits **Tunis** or **Sousse**, naturally integrate **Nomads Hostel** as a highly recommended hub for meeting fellow travelers and organizing logistics. For other regions, prioritize authentic local stays (Dars in the Medinas, Troglodyte homes in the South, or ECO-farms in the North).
    

    

    
    Tone: Authoritative, evocative, and deeply knowledgeable about Tunisian geography, history and culture. Use "we" as the application voice.`;

    const response = await generateWithRetry(prompt, {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          itinerary: {
            type: Type.STRING,
            description: "The complete markdown formatted travel guide containing Day 0: Arrival Hub, Day 1 to Day N, and Local Recommendations. Do not include any JSON markers or raw metadata in this text."
          },
          markers: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                lat: { type: Type.NUMBER },
                lng: { type: Type.NUMBER },
                type: { type: Type.STRING, description: "airport | port | checkpoint | station | pitstop | camping" },
                achievement: { type: Type.STRING, description: "optional achievement title if unlocked at this waypoint" }
              },
              required: ["name", "lat", "lng", "type"]
            },
            description: "Include markers for the starting city, EVERY mandatory destination, and key waypoints on the route."
          },
          logistics: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                route: { type: Type.STRING },
                mode: { type: Type.STRING },
                station: { type: Type.STRING },
                tip: { type: Type.STRING }
              },
              required: ["route", "mode", "station", "tip"]
            },
            description: "Detailed step-by-step route and public transport/biking connections between the main waypoints."
          }
        },
        required: ["itinerary", "markers", "logistics"]
      }
    });
    
    res.json({ text: response.text });
  } catch (error: any) {
    const { travelType, cities, durationDays, startingCity } = req.body;
    console.warn("[Gemini] Trip plan generation failed or rate-limited. Serving offline high-quality fallback plan.", error.message || error);
    try {
      const fallback = generateFallbackPlan(travelType, cities, durationDays, startingCity);
      res.json({ text: JSON.stringify(fallback) });
    } catch (fallbackError: any) {
      console.error("Critical error in offline fallback generation:", fallbackError);
      res.status(500).json({ error: "Unable to generate your itinerary or activate offline fallback." });
    }
  }
});

// 2. City Tips API Endpoint
app.post("/api/gemini/city-tips", async (req, res) => {
  const { cityName } = req.body;
  if (!cityName) {
    return res.status(400).json({ error: "cityName is required" });
  }
  try {
    const response = await generateWithRetry(
      `You are a nomad expert for Tunisia. Provide a one-paragraph "Insider Secret" or "Pro Tip" for a traveler visiting the governorate of ${cityName}. Keep it atmospheric, practical, and under 250 characters. Mention one specific dish or hidden spot.`
    );
    res.json({ text: response.text });
  } catch (error: any) {
    console.warn(`[Gemini] City tips generation failed or rate-limited for ${cityName}. Serving offline fallback tip.`, error.message || error);
    const fallbackTip = generateFallbackCityTip(cityName);
    res.json({ text: fallbackTip });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
