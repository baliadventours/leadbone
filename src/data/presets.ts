export interface CountryOption {
  name: string;
  flag: string;
  code: string;
}

export const COUNTRIES: CountryOption[] = [
  { name: "Indonesia", flag: "🇮🇩", code: "ID" },
  { name: "Thailand", flag: "🇹🇭", code: "TH" },
  { name: "Vietnam", flag: "🇻🇳", code: "VN" },
  { name: "Malaysia", flag: "🇲🇾", code: "MY" },
  { name: "Singapore", flag: "🇸🇬", code: "SG" },
  { name: "Philippines", flag: "🇵🇭", code: "PH" },
  { name: "Japan", flag: "🇯🇵", code: "JP" },
  { name: "South Korea", flag: "🇰🇷", code: "KR" },
  { name: "Australia", flag: "🇦🇺", code: "AU" },
  { name: "India", flag: "🇮🇳", code: "IN" },
  { name: "United Arab Emirates", flag: "🇦🇪", code: "AE" },
  { name: "United Kingdom", flag: "🇬🇧", code: "GB" },
  { name: "United States", flag: "🇺🇸", code: "US" },
  { name: "Canada", flag: "🇨🇦", code: "CA" },
  { name: "France", flag: "🇫🇷", code: "FR" },
  { name: "Italy", flag: "🇮🇹", code: "IT" },
  { name: "Spain", flag: "🇪🇸", code: "ES" },
  { name: "Portugal", flag: "🇵🇹", code: "PT" },
  { name: "Germany", flag: "🇩🇪", code: "DE" },
  { name: "Netherlands", flag: "🇳🇱", code: "NL" },
  { name: "Greece", flag: "🇬🇷", code: "GR" },
  { name: "Turkey", flag: "🇹🇷", code: "TR" },
  { name: "Mexico", flag: "🇲🇽", code: "MX" },
  { name: "Brazil", flag: "🇧🇷", code: "BR" },
  { name: "New Zealand", flag: "🇳🇿", code: "NZ" },
];

export const CATEGORY_SUGGESTIONS = [
  "Tour agency",
  "Travel agency",
  "Tour operator",
  "Hotel",
  "Boutique hotel",
  "Villa rental",
  "Resort",
  "Restaurant",
  "Cafe",
  "Beach club",
  "Spa",
  "Dive center",
  "Surf school",
  "Car rental",
  "Scooter rental",
  "Airport transfer",
  "Cooking class",
  "Yoga studio",
  "Wedding planner",
  "Event organizer",
  "Coffee shop",
  "Real estate agency",
  "Dental clinic",
  "Gym",
];

export const CITY_SUGGESTIONS: Record<string, string[]> = {
  Indonesia: ["Denpasar", "Ubud", "Canggu", "Seminyak", "Bogor Regency", "Jakarta", "Yogyakarta", "Bandung", "Lombok", "Labuan Bajo"],
  Thailand: ["Bangkok", "Phuket", "Chiang Mai", "Krabi", "Koh Samui", "Pattaya"],
  Vietnam: ["Ho Chi Minh City", "Hanoi", "Da Nang", "Hoi An", "Nha Trang", "Phu Quoc"],
  Malaysia: ["Kuala Lumpur", "Penang", "Langkawi", "Kota Kinabalu", "Johor Bahru"],
  Singapore: ["Singapore", "Orchard", "Marina Bay", "Sentosa"],
  Japan: ["Tokyo", "Kyoto", "Osaka", "Fukuoka", "Sapporo", "Okinawa"],
  Australia: ["Sydney", "Melbourne", "Brisbane", "Perth", "Cairns", "Gold Coast"],
  "United States": ["New York", "Los Angeles", "Miami", "San Francisco", "Austin", "Honolulu"],
  "United Kingdom": ["London", "Edinburgh", "Manchester", "Bath", "Oxford"],
  Italy: ["Rome", "Florence", "Venice", "Milan", "Amalfi", "Naples"],
  Spain: ["Barcelona", "Madrid", "Seville", "Palma de Mallorca", "Valencia"],
  France: ["Paris", "Nice", "Lyon", "Bordeaux", "Marseille"],
};

export const QUICK_SEARCHES = [
  { category: "Tour agency", city: "Bogor Regency", country: "Indonesia" },
  { category: "Tour agency", city: "Denpasar", country: "Indonesia" },
  { category: "Tour operator", city: "Ubud", country: "Indonesia" },
  { category: "Dive center", city: "Labuan Bajo", country: "Indonesia" },
];

export function getCountryFlag(countryName: string): string {
  const found = COUNTRIES.find(
    (c) => c.name.toLowerCase() === countryName.trim().toLowerCase()
  );
  return found?.flag ?? "";
}
