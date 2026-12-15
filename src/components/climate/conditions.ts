export const CONDITION_CONFIG: Record<string, { label: string; icon: string }> =
  {
    sunny: { label: "Sunny", icon: "meteocons:clear-day-fill" },
    "clear-night": { label: "Clear", icon: "meteocons:clear-night-fill" },
    partlycloudy: {
      label: "Partly Cloudy",
      icon: "meteocons:partly-cloudy-day-fill",
    },
    cloudy: { label: "Cloudy", icon: "meteocons:overcast-fill" },
    fog: { label: "Fog", icon: "meteocons:fog-fill" },
    rainy: { label: "Rainy", icon: "meteocons:rain-fill" },
    pouring: { label: "Heavy Rain", icon: "meteocons:overcast-rain-fill" },
    snowy: { label: "Snowy", icon: "meteocons:snow-fill" },
    "snowy-rainy": { label: "Sleet", icon: "meteocons:sleet-fill" },
    lightning: { label: "Thunderstorm", icon: "meteocons:thunderstorms-fill" },
    "lightning-rainy": {
      label: "Thunderstorm",
      icon: "meteocons:thunderstorms-fill",
    },
    hail: { label: "Hail", icon: "meteocons:hail-fill" },
    windy: { label: "Windy", icon: "meteocons:wind-fill" },
    "windy-variant": { label: "Windy", icon: "meteocons:wind-fill" },
    exceptional: { label: "Exceptional", icon: "meteocons:extreme-fill" },
  };
